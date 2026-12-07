import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';

import {
  afListboxFilter,
  afListboxMoveIndex,
  afListboxTabbableKey,
  type AfListboxSelectionMode,
  type AfResolvedListboxOption,
  type AfSelectionDensity,
} from '@argfit-ui/core';

let nextAfDesktopListboxId = 0;

@Component({
  selector: 'af-listbox-desktop',
  templateUrl: './af-listbox-desktop.component.html',
  styleUrl: './af-listbox-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-listbox-desktop',
    '[attr.data-density]': 'density()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-invalid]': 'errorText() ? "" : null',
    '[attr.data-readonly]': 'readonly() ? "" : null',
  },
})
export class AfListboxDesktopComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly defaultInputId = `af-listbox-desktop-${++nextAfDesktopListboxId}`;

  readonly options = input<readonly AfResolvedListboxOption[]>([]);
  readonly selectionMode = input<AfListboxSelectionMode>('single');
  readonly label = input<string | undefined>(undefined);
  /** Nombre de la lista cuando no hay etiqueta visible. */
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly helperText = input<string | undefined>(undefined);
  readonly errorText = input<string | undefined>(undefined);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly density = input<AfSelectionDensity>('comfortable');
  readonly inputId = input<string | undefined>(undefined);
  /** §19: selectores con búsqueda para listas largas. */
  readonly searchable = input(false, { transform: booleanAttribute });
  readonly searchPlaceholder = input('Buscar…');
  readonly searchEmptyText = input('Sin resultados');

  readonly valueChange = output<unknown>();
  readonly focusChange = output<boolean>();

  protected readonly resolvedInputId = computed(() => this.inputId() ?? this.defaultInputId);
  protected readonly labelId = computed(() => `${this.resolvedInputId()}-label`);
  protected readonly hintId = computed(() => `${this.resolvedInputId()}-hint`);
  protected readonly errorId = computed(() => `${this.resolvedInputId()}-error`);
  protected readonly emptyText = computed(() => this.placeholder() ?? 'No hay opciones disponibles.');

  protected readonly query = signal('');

  protected readonly visibleOptions = computed(() =>
    afListboxFilter(this.options(), this.searchable() ? this.query() : ''),
  );

  private readonly focusedKey = signal<string | undefined>(undefined);

  /** La lista es una sola parada de Tab; deshabilitada, ninguna. */
  protected readonly tabbableKey = computed(() =>
    this.disabled() ? undefined : afListboxTabbableKey(this.visibleOptions(), this.focusedKey()),
  );

  protected onQueryInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onToggle(option: AfResolvedListboxOption): void {
    if (this.readonly() || this.isOptionDisabled(option)) {
      return;
    }

    this.valueChange.emit(option.value);
  }

  protected onOptionFocus(event: FocusEvent, option: AfResolvedListboxOption): void {
    this.focusedKey.set(option.key);
    this.onFieldFocus(event);
  }

  /** Pasar del buscador a la lista, o entre opciones, no es entrar ni salir. */
  protected onFieldFocus(event: FocusEvent): void {
    if (!this.staysInField(event)) {
      this.focusChange.emit(true);
    }
  }

  protected onFieldBlur(event: FocusEvent): void {
    if (!this.staysInField(event)) {
      this.focusChange.emit(false);
    }
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown') {
      return;
    }

    event.preventDefault();
    this.optionElements().find((item) => item.tabIndex === 0)?.focus();
  }

  protected onOptionKeydown(event: KeyboardEvent, option: AfResolvedListboxOption): void {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      this.onToggle(option);
      return;
    }

    const items = this.optionElements();
    const index = items.indexOf(event.currentTarget as HTMLButtonElement);
    const next = afListboxMoveIndex(event.key, index, items.length);

    if (index < 0 || next === undefined) {
      return;
    }

    event.preventDefault();
    items[next]?.focus();
  }

  protected isOptionDisabled(option: AfResolvedListboxOption): boolean {
    return this.disabled() || option.disabled === true;
  }

  private staysInField(event: FocusEvent): boolean {
    const field = this.hostRef.nativeElement.querySelector('.af-listbox-desktop__field');
    return field?.contains(event.relatedTarget as Node | null) === true;
  }

  private optionElements(): HTMLButtonElement[] {
    return Array.from(this.hostRef.nativeElement.querySelectorAll<HTMLButtonElement>('[role="option"]'));
  }
}
