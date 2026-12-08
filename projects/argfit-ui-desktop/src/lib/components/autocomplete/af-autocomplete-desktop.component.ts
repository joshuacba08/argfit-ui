import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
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
  afAutocompleteCanCreate,
  afAutocompleteCreateText,
  afAutocompleteNearEnd,
  afAutocompleteNextIndex,
  AfAutocompletePageGuard,
  AfAutocompleteSearchScheduler,
  afFilterAutocompleteOptions,
  afResolveAutocompleteSelection,
  AfThemeService,
  type AfAutocompleteEmptyTemplate,
  type AfAutocompleteFooterTemplate,
  type AfAutocompleteLoadMoreEvent,
  type AfAutocompleteOption,
  type AfAutocompleteOptionTemplate,
  type AfAutocompleteSearchMode,
  type AfControlSize,
  type AfValidationState,
} from '@argfit-ui/core';
import { AfIconComponent, AfLiveRegionComponent } from '@argfit-ui/primitives';

let nextAfDesktopAutocompleteId = 0;

/** Separación entre el campo y el desplegable, y margen contra el borde de la ventana. */
const PANEL_GAP = 4;
const VIEWPORT_MARGIN = 8;
const PANEL_MAX_HEIGHT = 320;
const PANEL_MIN_COMFORTABLE_HEIGHT = 200;

type AfPopoverElement = HTMLElement & {
  showPopover?: () => void;
  hidePopover?: () => void;
};

function isPopoverOpen(element: HTMLElement): boolean {
  try {
    return element.matches(':popover-open');
  } catch {
    // Motores sin el pseudo-selector (jsdom, navegadores viejos) rechazan la consulta.
    return false;
  }
}

/**
 * Combobox de escritorio: se escribe directamente sobre el campo y el desplegable se
 * abre anclado debajo.
 *
 * No usa el autocompletado de PrimeNG: el contrato pide scroll infinito con un pedido
 * por página, una acción de creación dentro del listbox y plantillas proyectadas desde
 * la fachada, y las tres cosas chocan con su modelo, que guarda objetos en el valor.
 * El desplegable se muestra en la capa superior (`popover="manual"`) para que un modal
 * con `overflow` o `transform` no lo recorte; sin soporte, cae a posición absoluta.
 */
@Component({
  selector: 'af-autocomplete-desktop',
  imports: [NgTemplateOutlet, AfIconComponent, AfLiveRegionComponent],
  templateUrl: './af-autocomplete-desktop.component.html',
  styleUrl: './af-autocomplete-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-autocomplete-desktop',
    '[attr.data-size]': 'size()',
    '[attr.data-state]': 'effectiveState()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-open]': 'open() ? "" : null',
  },
})
export class AfAutocompleteDesktopComponent implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly defaultId = `af-autocomplete-desktop-${++nextAfDesktopAutocompleteId}`;
  private readonly pageGuard = new AfAutocompletePageGuard();
  private readonly scheduler = new AfAutocompleteSearchScheduler((query) => this.searchChange.emit(query));
  private detachViewportListeners: (() => void) | null = null;

  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly value = input<string>('');
  readonly selectedOption = input<AfAutocompleteOption | null>(null);
  readonly options = input<readonly AfAutocompleteOption[]>([]);
  readonly searchMode = input<AfAutocompleteSearchMode>('remote');
  readonly debounceTime = input(250);
  readonly minSearchLength = input(0);
  readonly loading = input(false, { transform: booleanAttribute });
  readonly loadingMore = input(false, { transform: booleanAttribute });
  readonly hasMore = input(false, { transform: booleanAttribute });
  readonly scrollThreshold = input(40);
  readonly clearable = input(true, { transform: booleanAttribute });
  readonly allowCreate = input(false, { transform: booleanAttribute });
  readonly createLabel = input('Crear');
  readonly emptyText = input('Sin resultados');
  readonly loadingText = input('Buscando…');
  readonly loadingMoreText = input('Cargando más resultados…');
  readonly clearLabel = input('Limpiar selección');
  readonly error = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly state = input<AfValidationState>('default');
  readonly size = input<AfControlSize>('md');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);
  readonly optionTemplate = input<AfAutocompleteOptionTemplate | undefined>(undefined);
  readonly emptyTemplate = input<AfAutocompleteEmptyTemplate | undefined>(undefined);
  readonly footerTemplate = input<AfAutocompleteFooterTemplate | undefined>(undefined);

  readonly valueChange = output<string>();
  readonly optionSelect = output<AfAutocompleteOption | null>();
  readonly searchChange = output<string>();
  readonly loadMore = output<AfAutocompleteLoadMoreEvent>();
  readonly createRequest = output<string>();
  readonly focusChange = output<boolean>();

  private readonly inputRef = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly controlRef = viewChild.required<ElementRef<HTMLElement>>('control');
  private readonly panelRef = viewChild<ElementRef<AfPopoverElement>>('panel');
  private readonly listRef = viewChild<ElementRef<HTMLElement>>('list');

  protected readonly open = signal(false);
  /** Lo que escribió el usuario desde que tomó el campo. */
  protected readonly query = signal('');
  /** El usuario está escribiendo: el campo muestra `query` y no la etiqueta elegida. */
  protected readonly editing = signal(false);
  protected readonly activeIndex = signal(-1);
  /** La última opción elegida, por si la página siguiente ya no la trae. */
  private readonly remembered = linkedSignal<string, AfAutocompleteOption | null>({
    source: this.value,
    computation: (value, previous) => (previous?.value?.value === value ? previous.value : null),
  });

  protected readonly resolvedId = computed(() => this.inputId() ?? this.defaultId);
  protected readonly labelId = computed(() => `${this.resolvedId()}-label`);
  protected readonly listboxId = computed(() => `${this.resolvedId()}-listbox`);
  protected readonly hintId = computed(() => `${this.resolvedId()}-hint`);
  protected readonly errorId = computed(() => `${this.resolvedId()}-error`);
  protected readonly createId = computed(() => `${this.resolvedId()}-create`);
  protected readonly effectiveState = computed<AfValidationState>(() => (this.error() ? 'error' : this.state()));
  protected readonly describedBy = computed(() => {
    if (this.error()) {
      return this.errorId();
    }
    return this.hint() ? this.hintId() : null;
  });

  protected readonly selection = computed(() =>
    afResolveAutocompleteSelection(this.value(), this.options(), this.selectedOption(), this.remembered()),
  );
  protected readonly inputText = computed(() => (this.editing() ? this.query() : (this.selection()?.label ?? '')));
  protected readonly visibleOptions = computed(() =>
    afFilterAutocompleteOptions(this.options(), this.query(), this.searchMode()),
  );
  protected readonly belowMinLength = computed(
    () => !AfAutocompleteSearchScheduler.accepts(this.query(), this.minSearchLength()),
  );
  protected readonly showSkeleton = computed(() => this.loading() && this.visibleOptions().length === 0);
  protected readonly showCreate = computed(
    () =>
      !this.belowMinLength() &&
      !this.loading() &&
      afAutocompleteCanCreate(this.allowCreate(), this.query(), this.visibleOptions()),
  );
  protected readonly createText = computed(() => afAutocompleteCreateText(this.createLabel(), this.query()));
  protected readonly showEmpty = computed(
    () => !this.belowMinLength() && !this.loading() && this.visibleOptions().length === 0,
  );
  protected readonly itemCount = computed(() =>
    this.belowMinLength() ? 0 : this.visibleOptions().length + (this.showCreate() ? 1 : 0),
  );
  protected readonly hasListbox = computed(() => this.open() && this.itemCount() > 0 && !this.showSkeleton());
  protected readonly activeDescendant = computed(() => {
    const index = this.activeIndex();
    if (!this.hasListbox() || index < 0 || index >= this.itemCount()) {
      return null;
    }
    return index < this.visibleOptions().length ? this.optionId(index) : this.createId();
  });
  protected readonly showClear = computed(
    () => this.clearable() && !this.disabled() && (this.value() !== '' || this.query() !== ''),
  );
  protected readonly announcement = computed(() => {
    if (!this.open() || this.loading() || this.belowMinLength()) {
      return '';
    }
    const count = this.visibleOptions().length;
    if (count === 0) {
      return this.emptyText();
    }
    return count === 1 ? '1 resultado disponible' : `${count} resultados disponibles`;
  });
  protected readonly minLengthText = computed(() => {
    const min = this.minSearchLength();
    return min === 1 ? 'Escribí al menos 1 carácter' : `Escribí al menos ${min} caracteres`;
  });
  protected readonly footerContext = computed(() => ({
    $implicit: this.query().trim(),
    query: this.query().trim(),
    close: () => this.closePanel(),
  }));

  constructor() {
    inject(AfThemeService);

    // El panel vive en la capa superior mientras está abierto y sigue al campo.
    effect(() => {
      if (!this.open()) {
        untracked(() => this.detachViewport());
        return;
      }
      afterNextRender(
        () => {
          this.showPanel();
          this.attachViewport();
        },
        { injector: this.injector },
      );
    });

    // Una lista que entra completa no tiene scroll: se pide la página siguiente sin esperar uno.
    effect(() => {
      this.options();
      this.hasMore();
      this.loadingMore();
      if (!this.open()) {
        return;
      }
      afterNextRender(() => this.checkLoadMore(), { injector: this.injector });
    });

    // El ítem activo queda a la vista mientras se recorre con el teclado.
    effect(() => {
      const id = this.activeDescendant();
      if (!id) {
        return;
      }
      afterNextRender(
        () => {
          const element = this.document.getElementById(id);
          if (element && typeof element.scrollIntoView === 'function') {
            element.scrollIntoView({ block: 'nearest' });
          }
        },
        { injector: this.injector },
      );
    });
  }

  ngOnDestroy(): void {
    this.scheduler.cancel();
    this.detachViewport();
  }

  protected optionId(index: number): string {
    return `${this.resolvedId()}-option-${index}`;
  }

  protected isSelected(option: AfAutocompleteOption): boolean {
    return option.value === this.value();
  }

  protected onFocus(): void {
    this.focusChange.emit(true);
    if (this.disabled()) {
      return;
    }
    this.inputRef().nativeElement.select();
    this.openPanel();
  }

  /** Un click sobre el campo ya enfocado (por ejemplo, tras cerrar con Escape) reabre la lista. */
  protected onClick(): void {
    if (!this.disabled()) {
      this.openPanel();
    }
  }

  protected onBlur(): void {
    this.focusChange.emit(false);
    this.closePanel();
    if (this.editing() && this.query().trim() === '' && this.value() !== '' && this.clearable()) {
      this.commitClear();
    }
    this.resetEditing();
  }

  protected onInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.query.set(text);
    this.editing.set(true);
    this.activeIndex.set(-1);
    this.open.set(true);
    this.scheduler.schedule(text, this.debounceTime(), this.minSearchLength());
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) {
          this.openPanel();
        }
        this.moveActive(event.key);
        return;
      }
      case 'Home':
      case 'End': {
        // Sólo se recorre la lista si ya se está navegando en ella: si no, mueven el cursor.
        if (this.open() && this.activeIndex() >= 0) {
          event.preventDefault();
          this.moveActive(event.key);
        }
        return;
      }
      case 'Enter': {
        if (!this.open()) {
          return;
        }
        const index = this.activeIndex();
        if (index >= 0 && index < this.itemCount()) {
          event.preventDefault();
          this.activateIndex(index);
        } else if (this.showCreate() && this.visibleOptions().length === 0 && this.query().trim() !== '') {
          event.preventDefault();
          this.requestCreate();
        }
        return;
      }
      case 'Escape': {
        if (this.open()) {
          // Cierra sólo el desplegable: un modal que lo contiene no debe cerrarse también.
          event.preventDefault();
          event.stopPropagation();
          this.closePanel();
        } else if (this.editing()) {
          event.preventDefault();
          event.stopPropagation();
          this.resetEditing();
        }
        return;
      }
      case 'Tab':
        this.closePanel();
        return;
    }
  }

  /** Evita que el campo pierda el foco al tocar el desplegable. */
  protected keepFocus(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }
    event.preventDefault();
  }

  protected chooseOption(option: AfAutocompleteOption): void {
    if (option.disabled) {
      return;
    }
    this.remembered.set(option);
    this.resetEditing();
    this.closePanel();
    this.valueChange.emit(option.value);
    this.optionSelect.emit(option);
  }

  protected requestCreate(): void {
    const term = this.query().trim();
    this.closePanel();
    this.createRequest.emit(term);
  }

  protected clear(): void {
    if (this.disabled()) {
      return;
    }
    const hadValue = this.value() !== '';
    this.resetEditing();
    if (hadValue) {
      this.commitClear();
    }
    this.inputRef().nativeElement.focus();
  }

  protected onListScroll(): void {
    this.checkLoadMore();
  }

  protected setActive(index: number): void {
    this.activeIndex.set(index);
  }

  protected closePanel(): void {
    this.scheduler.cancel();
    this.activeIndex.set(-1);
    this.open.set(false);
    this.hidePanel();
  }

  private openPanel(): void {
    if (this.open()) {
      return;
    }
    this.pageGuard.reset();
    this.activeIndex.set(-1);
    this.open.set(true);
    // Con `minSearchLength` 0 abrir ya carga la primera página. No se repite si ya se pidió.
    this.scheduler.emitNow(this.query(), this.minSearchLength());
  }

  private resetEditing(): void {
    this.scheduler.cancel();
    this.editing.set(false);
    this.query.set('');
  }

  private commitClear(): void {
    this.remembered.set(null);
    this.valueChange.emit('');
    this.optionSelect.emit(null);
  }

  private moveActive(key: string): void {
    const next = afAutocompleteNextIndex(key, this.activeIndex(), this.itemCount());
    if (next !== undefined) {
      this.activeIndex.set(next);
    }
  }

  private activateIndex(index: number): void {
    const options = this.visibleOptions();
    if (index < options.length) {
      this.chooseOption(options[index]);
    } else if (this.showCreate()) {
      this.requestCreate();
    }
  }

  private checkLoadMore(): void {
    if (!this.open() || !this.hasMore() || this.loading() || this.loadingMore() || this.belowMinLength()) {
      return;
    }
    const list = this.listRef()?.nativeElement;
    if (!list || this.visibleOptions().length === 0) {
      return;
    }
    if (!afAutocompleteNearEnd(list, this.scrollThreshold())) {
      return;
    }
    const query = this.query().trim();
    const offset = this.options().length;
    if (this.pageGuard.claim(query, offset)) {
      this.loadMore.emit({ query, offset });
    }
  }

  private showPanel(): void {
    const panel = this.panelRef()?.nativeElement;
    if (!panel || typeof panel.showPopover !== 'function') {
      return;
    }
    if (!isPopoverOpen(panel)) {
      panel.showPopover();
    }
    this.positionPanel();
  }

  private hidePanel(): void {
    const panel = this.panelRef()?.nativeElement;
    if (panel && typeof panel.hidePopover === 'function' && isPopoverOpen(panel)) {
      panel.hidePopover();
    }
  }

  private positionPanel(): void {
    const panel = this.panelRef()?.nativeElement;
    const view = this.document.defaultView;
    if (!panel || !view || typeof panel.showPopover !== 'function') {
      return;
    }
    const rect = this.controlRef().nativeElement.getBoundingClientRect();
    const spaceBelow = view.innerHeight - rect.bottom - PANEL_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - PANEL_GAP - VIEWPORT_MARGIN;
    const placeAbove = spaceBelow < PANEL_MIN_COMFORTABLE_HEIGHT && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(PANEL_MAX_HEIGHT, placeAbove ? spaceAbove : spaceBelow));

    panel.style.left = `${rect.left}px`;
    panel.style.width = `${rect.width}px`;
    panel.style.maxHeight = `${maxHeight}px`;
    if (placeAbove) {
      panel.style.top = 'auto';
      panel.style.bottom = `${view.innerHeight - rect.top + PANEL_GAP}px`;
    } else {
      panel.style.bottom = 'auto';
      panel.style.top = `${rect.bottom + PANEL_GAP}px`;
    }
    panel.dataset['placement'] = placeAbove ? 'top' : 'bottom';
  }

  private attachViewport(): void {
    const view = this.document.defaultView;
    if (!view || this.detachViewportListeners) {
      return;
    }
    const reposition = (event: Event) => {
      // El scroll de la propia lista no mueve el campo.
      if (event.target instanceof Node && this.panelRef()?.nativeElement.contains(event.target)) {
        return;
      }
      this.positionPanel();
    };
    view.addEventListener('scroll', reposition, { capture: true, passive: true });
    view.addEventListener('resize', reposition, { passive: true });
    this.detachViewportListeners = () => {
      view.removeEventListener('scroll', reposition, { capture: true });
      view.removeEventListener('resize', reposition);
    };
  }

  private detachViewport(): void {
    this.detachViewportListeners?.();
    this.detachViewportListeners = null;
  }
}
