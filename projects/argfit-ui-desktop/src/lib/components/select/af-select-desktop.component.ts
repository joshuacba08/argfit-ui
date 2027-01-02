import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';

import {
  afAutocompleteNearEnd,
  afAutocompleteNextIndex,
  AfAutocompletePageGuard,
  afNormalizeAutocompleteText,
  AfThemeService,
  type AfControlSize,
  type AfFormOption,
  type AfSelectLoadMoreEvent,
  type AfSelectSearchMode,
  type AfValidationState,
} from '@argfit-ui/core';
import { AfIconComponent, AfLiveRegionComponent } from '@argfit-ui/primitives';

import { AfAnchoredPanel } from '../../overlay/af-anchored-panel';
import { AF_DESKTOP_BASE_STYLES } from '../../providers/af-desktop-base-styles';

let nextAfDesktopSelectId = 0;

const PAGE_SIZE = 10;
const TYPEAHEAD_RESET_MS = 500;

/**
 * Select de escritorio: un combobox que no se edita, con la lista anclada debajo.
 *
 * Con `searchable`, el foco pasa al buscador del panel mientras está abierto y vuelve al
 * campo al cerrar. Comparte teclado y desplegable con `af-autocomplete`.
 */
@Component({
  selector: 'af-select-desktop',
  imports: [AfIconComponent, AfLiveRegionComponent],
  templateUrl: './af-select-desktop.component.html',
  styleUrl: './af-select-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-select-desktop',
    '[attr.data-size]': 'size()',
    '[attr.data-state]': 'effectiveState()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-open]': 'open() ? "" : null',
  },
})
export class AfSelectDesktopComponent implements OnDestroy {
  private readonly defaultSelectId = `af-select-desktop-${++nextAfDesktopSelectId}`;
  private readonly injector = inject(Injector);
  private readonly pageGuard = new AfAutocompletePageGuard();
  private readonly overlay = new AfAnchoredPanel({
    view: inject(DOCUMENT).defaultView,
    anchor: () => this.triggerRef().nativeElement,
    panel: () => this.panelRef()?.nativeElement,
    gap: 8,
    maxHeight: 320,
    fit: 'content',
    width: 'grow',
  });
  private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private typeaheadTimer: ReturnType<typeof setTimeout> | null = null;
  private typeahead = '';
  private focused = false;

  private readonly triggerRef = viewChild.required<ElementRef<HTMLElement>>('trigger');
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly listRef = viewChild<ElementRef<HTMLElement>>('list');
  private readonly searchRef = viewChild<ElementRef<HTMLInputElement>>('search');

  readonly value = input<string>('');
  readonly options = input<readonly AfFormOption[]>([]);
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  /** §19 «Reglas de formularios»: selectores con búsqueda para listas largas. */
  readonly searchable = input(false, { transform: booleanAttribute });
  readonly searchPlaceholder = input('Buscar…');
  readonly searchEmptyText = input('Sin resultados');
  readonly searchMode = input<AfSelectSearchMode>('client');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly loadingMore = input(false, { transform: booleanAttribute });
  readonly scrollLoad = input(false, { transform: booleanAttribute });
  readonly hasMore = input(true, { transform: booleanAttribute });
  readonly scrollThreshold = input(50);
  readonly debounceTime = input(300);
  readonly selectedOption = input<AfFormOption | null>(null);
  readonly error = input<string | undefined>(undefined);
  readonly state = input<AfValidationState>('default');
  readonly size = input<AfControlSize>('md');
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);

  readonly valueChange = output<string>();
  readonly focusChange = output<boolean>();
  readonly searchChange = output<string>();
  readonly loadMore = output<AfSelectLoadMoreEvent>();
  readonly clearSearch = output<void>();

  protected readonly open = signal(false);
  protected readonly query = signal('');
  protected readonly activeIndex = signal(-1);
  /** Lo elegido manda sobre `value` aunque quien consume no lo devuelva. */
  private readonly currentValue = linkedSignal(() => this.value());
  /** La última opción elegida, por si otra búsqueda ya no la trae. */
  private readonly remembered = signal<AfFormOption | null>(null);

  protected readonly resolvedSelectId = computed(() => this.inputId() ?? this.defaultSelectId);
  protected readonly labelId = computed(() => `${this.resolvedSelectId()}-label`);
  protected readonly listboxId = computed(() => `${this.resolvedSelectId()}-listbox`);
  protected readonly hintId = computed(() => `${this.resolvedSelectId()}-hint`);
  protected readonly errorId = computed(() => `${this.resolvedSelectId()}-error`);
  protected readonly effectiveState = computed<AfValidationState>(() =>
    this.error() ? 'error' : this.state(),
  );
  protected readonly describedBy = computed(() => {
    if (this.error()) {
      return this.errorId();
    }
    if (this.hint()) {
      return this.hintId();
    }
    return null;
  });

  /** Una opción con valor vacío («Todos») es una elección, no la ausencia de una. */
  protected readonly selection = computed(() => {
    const value = this.currentValue();
    return (
      this.options().find((option) => option.value === value) ??
      [this.selectedOption(), this.remembered()].find((option) => option?.value === value) ??
      null
    );
  });
  protected readonly displayText = computed(
    () => this.selection()?.label ?? this.placeholder() ?? '',
  );
  protected readonly ariaLabel = computed(() =>
    this.label() ? null : this.placeholder() || this.displayText() || null,
  );

  protected readonly visibleOptions = computed(() => {
    const options = this.options();
    const needle = this.searchable() ? afNormalizeAutocompleteText(this.query()) : '';

    // El servidor ya filtró: volver a hacerlo escondería lo que encontró por otros campos.
    if (needle && this.searchMode() === 'server') {
      return options;
    }

    const selected = this.selectedOption();
    const all =
      selected &&
      selected.value === this.currentValue() &&
      !options.some((option) => option.value === selected.value)
        ? [selected, ...options]
        : options;

    return needle
      ? all.filter((option) => afNormalizeAutocompleteText(option.label).includes(needle))
      : all;
  });
  protected readonly hasListbox = computed(() => this.open() && this.visibleOptions().length > 0);
  protected readonly activeDescendant = computed(() => {
    const index = this.activeIndex();
    return this.hasListbox() && index >= 0 && index < this.visibleOptions().length
      ? this.optionId(index)
      : null;
  });
  protected readonly announcement = computed(() => {
    if (!this.open() || this.loading() || !this.query().trim()) {
      return '';
    }
    const count = this.visibleOptions().length;
    if (count === 0) {
      return this.searchEmptyText();
    }
    return count === 1 ? '1 resultado disponible' : `${count} resultados disponibles`;
  });

  constructor() {
    inject(AfThemeService);
    inject(AF_DESKTOP_BASE_STYLES);

    afterRenderEffect((onCleanup) => {
      if (!this.panelRef()) {
        return;
      }
      untracked(() => {
        this.overlay.show();
        this.searchRef()?.nativeElement.focus({ preventScroll: true });
        this.revealActive();
      });
      onCleanup(() => this.overlay.hide());
    });
  }

  ngOnDestroy(): void {
    this.overlay.hide();
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
    if (this.typeaheadTimer) {
      clearTimeout(this.typeaheadTimer);
    }
  }

  protected optionId(index: number): string {
    return `${this.resolvedSelectId()}-option-${index}`;
  }

  protected isSelected(option: AfFormOption): boolean {
    return option.value === this.currentValue();
  }

  protected focusTrigger(): void {
    if (!this.disabled()) {
      this.triggerRef().nativeElement.focus({ preventScroll: true });
    }
  }

  protected onFocusIn(): void {
    if (!this.focused && !this.disabled()) {
      this.focused = true;
      this.focusChange.emit(true);
    }
  }

  /** El foco pasa entre el campo y el buscador sin que el select lo pierda. */
  protected onFocusOut(event: FocusEvent): void {
    const control = event.currentTarget as HTMLElement;
    if (event.relatedTarget instanceof Node && control.contains(event.relatedTarget)) {
      return;
    }
    this.open.set(false);
    if (this.focused) {
      this.focused = false;
      this.focusChange.emit(false);
    }
  }

  protected toggle(): void {
    if (this.open()) {
      this.close();
    } else {
      this.openPanel();
    }
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (this.disabled() || this.onPanelKeydown(event) || this.loading()) {
      return;
    }

    const wasOpen = this.open();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        event.stopPropagation();
        if (wasOpen) {
          this.moveActive(event.key);
        } else {
          this.openPanel();
        }
        return;
      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();
        if (wasOpen && event.altKey) {
          this.chooseActive();
        } else if (wasOpen) {
          this.moveActive(event.key);
        } else {
          this.openPanel();
          if (this.activeIndex() < 0) {
            this.moveActive(event.key);
          }
        }
        return;
      case 'Home':
      case 'End':
        event.preventDefault();
        this.openPanel();
        this.moveActive(event.key);
        return;
      case 'Enter':
        event.preventDefault();
        if (wasOpen) {
          this.chooseActive();
        } else {
          this.openPanel();
        }
        return;
      case ' ':
        event.preventDefault();
        if (wasOpen && this.typeahead) {
          this.searchByLabel(event.key);
        } else if (wasOpen) {
          this.chooseActive();
        } else {
          this.openPanel();
        }
        return;
      case 'Tab':
        if (wasOpen) {
          this.chooseActive();
        }
        return;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          this.openPanel();
          this.searchByLabel(event.key);
        }
    }
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    if (event.isComposing || this.onPanelKeydown(event)) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();
        this.moveActive(event.key);
        return;
      case 'Home':
      case 'End':
        // Sólo se recorre la lista si ya se está navegando en ella: si no, mueven el cursor.
        if (this.activeIndex() >= 0) {
          event.preventDefault();
          this.moveActive(event.key);
        }
        return;
      case 'Enter':
        event.preventDefault();
        if (this.activeIndex() >= 0) {
          this.chooseActive();
        }
        return;
      case 'Tab':
        // El foco sigue desde el campo: el buscador está por desaparecer.
        this.close();
        return;
    }
  }

  protected onSearchInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    this.query.set(query);
    this.activeIndex.set(-1);

    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
    this.searchDebounceTimer = setTimeout(() => {
      this.searchChange.emit(query);
    }, this.debounceTime());
  }

  /** Evita que el campo pierda el foco al tocar el desplegable. */
  protected keepFocus(event: MouseEvent): void {
    if (event.target !== this.searchRef()?.nativeElement) {
      event.preventDefault();
    }
  }

  protected setActive(index: number): void {
    this.activeIndex.set(index);
  }

  protected chooseOption(option: AfFormOption): void {
    if (option.disabled) {
      return;
    }
    const changed = !this.isSelected(option);
    this.close();
    if (!changed) {
      return;
    }
    const value = String(option.value);
    this.remembered.set(option);
    this.currentValue.set(value);
    this.valueChange.emit(value);
  }

  protected onListScroll(event: Event): void {
    if (!this.scrollLoad() || !this.hasMore() || this.loading() || this.loadingMore()) {
      return;
    }
    if (!afAutocompleteNearEnd(event.target as HTMLElement, this.scrollThreshold())) {
      return;
    }
    const query = this.query();
    const offset = this.options().length;
    if (this.pageGuard.claim(query, offset)) {
      this.loadMore.emit({ query, offset });
    }
  }

  /** Teclas que valen igual en el campo y en el buscador. */
  private onPanelKeydown(event: KeyboardEvent): boolean {
    if (!this.open()) {
      return false;
    }
    switch (event.key) {
      case 'Escape':
        // Cierra sólo el desplegable: un modal que lo contiene no debe cerrarse también.
        event.preventDefault();
        event.stopPropagation();
        this.close();
        return true;
      case 'PageDown':
      case 'PageUp': {
        event.preventDefault();
        const last = this.visibleOptions().length - 1;
        const step = event.key === 'PageDown' ? PAGE_SIZE : -PAGE_SIZE;
        this.activate(Math.min(last, Math.max(0, this.activeIndex() + step)));
        return true;
      }
      default:
        return false;
    }
  }

  private openPanel(): void {
    if (this.open() || this.disabled() || this.loading()) {
      return;
    }
    this.pageGuard.reset();
    this.activeIndex.set(this.visibleOptions().findIndex((option) => this.isSelected(option)));
    this.open.set(true);
  }

  private close(): void {
    this.open.set(false);
    // Ocultarlo ya, sin esperar el render: si no, Tab entraría en un panel que se va.
    this.overlay.hide();
    this.activeIndex.set(-1);
    this.typeahead = '';
    this.focusTrigger();
  }

  private chooseActive(): void {
    const option = this.visibleOptions()[this.activeIndex()];
    if (option) {
      this.chooseOption(option);
    } else {
      this.close();
    }
  }

  private moveActive(key: string): void {
    const next = afAutocompleteNextIndex(key, this.activeIndex(), this.visibleOptions().length);
    if (next !== undefined) {
      this.activate(next);
    }
  }

  private activate(index: number): void {
    this.activeIndex.set(index);
    afterNextRender(() => this.revealActive(), { injector: this.injector });
  }

  private searchByLabel(character: string): void {
    this.typeahead += character.toLocaleLowerCase();
    if (this.typeaheadTimer) {
      clearTimeout(this.typeaheadTimer);
    }
    this.typeaheadTimer = setTimeout(() => (this.typeahead = ''), TYPEAHEAD_RESET_MS);

    const match = this.visibleOptions().findIndex(
      (option) => !option.disabled && option.label.toLocaleLowerCase().startsWith(this.typeahead),
    );
    if (match >= 0) {
      this.activate(match);
    }
  }

  private revealActive(): void {
    const id = this.activeDescendant();
    const option = id && this.listRef()?.nativeElement.querySelector(`[id="${id}"]`);
    if (option && typeof option.scrollIntoView === 'function') {
      option.scrollIntoView({ block: 'nearest' });
    }
  }
}
