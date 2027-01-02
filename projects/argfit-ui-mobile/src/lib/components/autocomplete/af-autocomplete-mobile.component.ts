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

import { AfDialogMobileComponent } from '../dialog/af-dialog-mobile.component';

let nextAfMobileAutocompleteId = 0;

/**
 * Autocompletado táctil: un disparador con el valor elegido abre una hoja con el campo
 * de búsqueda ya enfocado y una lista de objetivos de 44 px.
 *
 * Un desplegable anclado sobre el campo no funciona en un teléfono: el teclado virtual
 * tapa la mitad inferior de la pantalla, que es donde aparecería. La hoja bloquea el
 * scroll del fondo (lo hace `af-dialog-mobile`) y la lista contiene su propio
 * desplazamiento, así que el scroll infinito no arrastra la página.
 */
@Component({
  selector: 'af-autocomplete-mobile',
  imports: [NgTemplateOutlet, AfIconComponent, AfLiveRegionComponent, AfDialogMobileComponent],
  templateUrl: './af-autocomplete-mobile.component.html',
  styleUrl: './af-autocomplete-mobile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-autocomplete-mobile',
    '[attr.data-size]': 'size()',
    '[attr.data-state]': 'effectiveState()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfAutocompleteMobileComponent implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly defaultId = `af-autocomplete-mobile-${++nextAfMobileAutocompleteId}`;
  private readonly pageGuard = new AfAutocompletePageGuard();
  private readonly scheduler = new AfAutocompleteSearchScheduler((query) => this.searchChange.emit(query));
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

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
  readonly searchPlaceholder = input<string | undefined>(undefined);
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

  private readonly searchRef = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly listRef = viewChild<ElementRef<HTMLElement>>('list');

  protected readonly sheetOpen = signal(false);
  protected readonly query = signal('');
  protected readonly activeIndex = signal(-1);
  private readonly remembered = linkedSignal<string, AfAutocompleteOption | null>({
    source: this.value,
    computation: (value, previous) => (previous?.value?.value === value ? previous.value : null),
  });

  protected readonly resolvedId = computed(() => this.inputId() ?? this.defaultId);
  protected readonly labelId = computed(() => `${this.resolvedId()}-label`);
  protected readonly sheetId = computed(() => `${this.resolvedId()}-sheet`);
  protected readonly searchId = computed(() => `${this.resolvedId()}-search`);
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
  protected readonly triggerText = computed(
    () => this.selection()?.label ?? this.placeholder() ?? 'Buscá una opción',
  );
  protected readonly sheetTitle = computed(() => this.label() ?? this.placeholder() ?? 'Buscar');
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
  protected readonly hasListbox = computed(() => this.sheetOpen() && this.itemCount() > 0 && !this.showSkeleton());
  protected readonly activeDescendant = computed(() => {
    const index = this.activeIndex();
    if (!this.hasListbox() || index < 0 || index >= this.itemCount()) {
      return null;
    }
    return index < this.visibleOptions().length ? this.optionId(index) : this.createId();
  });
  protected readonly showClear = computed(() => this.clearable() && !this.disabled() && this.value() !== '');
  protected readonly announcement = computed(() => {
    if (!this.sheetOpen() || this.loading() || this.belowMinLength()) {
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
    close: () => this.closeSheet(),
  }));

  constructor() {
    inject(AfThemeService);

    effect(() => {
      this.options();
      this.hasMore();
      this.loadingMore();
      if (!this.sheetOpen()) {
        return;
      }
      afterNextRender(() => this.checkLoadMore(), { injector: this.injector });
    });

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
    if (this.focusTimer) {
      clearTimeout(this.focusTimer);
    }
  }

  protected optionId(index: number): string {
    return `${this.resolvedId()}-option-${index}`;
  }

  protected isSelected(option: AfAutocompleteOption): boolean {
    return option.value === this.value();
  }

  protected openSheet(): void {
    if (this.disabled() || this.sheetOpen()) {
      return;
    }
    this.query.set('');
    this.activeIndex.set(-1);
    this.pageGuard.reset();
    this.sheetOpen.set(true);
    this.focusChange.emit(true);
    this.scheduler.emitNow('', this.minSearchLength());

    // La trampa de foco de la hoja enfoca su primer control al renderizar; el campo de
    // búsqueda lo toma después para que el teclado virtual aparezca de entrada.
    afterNextRender(
      () => {
        this.focusTimer = setTimeout(() => {
          this.focusTimer = null;
          this.searchRef()?.nativeElement.focus();
        });
      },
      { injector: this.injector },
    );
  }

  protected onSheetOpenChange(open: boolean): void {
    if (!open) {
      this.closeSheet();
    }
  }

  protected closeSheet(): void {
    if (!this.sheetOpen()) {
      return;
    }
    this.scheduler.cancel();
    this.sheetOpen.set(false);
    this.query.set('');
    this.activeIndex.set(-1);
    this.focusChange.emit(false);
  }

  protected onQueryInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.query.set(text);
    this.activeIndex.set(-1);
    this.scheduler.schedule(text, this.debounceTime(), this.minSearchLength());
  }

  protected clearQuery(): void {
    this.query.set('');
    this.activeIndex.set(-1);
    this.scheduler.schedule('', 0, this.minSearchLength());
    this.searchRef()?.nativeElement.focus();
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'PageUp':
      case 'PageDown':
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        this.moveActive(event.key);
        return;
      case 'Home':
      case 'End':
        if (this.activeIndex() >= 0) {
          event.preventDefault();
          this.moveActive(event.key);
        }
        return;
      case 'Enter': {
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
    }
  }

  protected chooseOption(option: AfAutocompleteOption): void {
    if (option.disabled) {
      return;
    }
    this.remembered.set(option);
    this.closeSheet();
    this.valueChange.emit(option.value);
    this.optionSelect.emit(option);
  }

  protected requestCreate(): void {
    const term = this.query().trim();
    this.closeSheet();
    this.createRequest.emit(term);
  }

  protected clear(): void {
    if (this.disabled() || this.value() === '') {
      return;
    }
    this.remembered.set(null);
    this.valueChange.emit('');
    this.optionSelect.emit(null);
  }

  protected onListScroll(): void {
    this.checkLoadMore();
  }

  private moveActive(key: string): void {
    const list = this.listRef()?.nativeElement;
    const row = key === 'PageUp' || key === 'PageDown'
      ? list?.querySelector<HTMLElement>('[role="option"]')
      : undefined;
    const page = list && row?.offsetHeight ? Math.floor(list.clientHeight / row.offsetHeight) : 1;
    const next = afAutocompleteNextIndex(key, this.activeIndex(), this.itemCount(), page);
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
    if (!this.sheetOpen() || !this.hasMore() || this.loading() || this.loadingMore() || this.belowMinLength()) {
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
}
