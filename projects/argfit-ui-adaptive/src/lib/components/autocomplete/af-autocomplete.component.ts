import {
  booleanAttribute,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  contentChild,
  forwardRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import {
  AfPlatformService,
  type AfAutocompleteEmptyTemplate,
  type AfAutocompleteFooterTemplate,
  type AfAutocompleteLoadMoreEvent,
  type AfAutocompleteOption,
  type AfAutocompleteOptionTemplate,
  type AfAutocompleteSearchMode,
  type AfControlSize,
  type AfValidationState,
} from '@argfit-ui/core';
import { AfAutocompleteDesktopComponent } from '@argfit-ui/desktop';
import { AfAutocompleteMobileComponent } from '@argfit-ui/mobile';

import {
  AfAutocompleteEmptyDirective,
  AfAutocompleteFooterDirective,
  AfAutocompleteOptionDirective,
} from './af-autocomplete-slots.directive';

/**
 * Combobox adaptativo para catálogos grandes: búsqueda directa al escribir, paginación
 * por scroll y creación rápida.
 *
 * Desktop escribe sobre el propio campo y abre un listbox anclado; mobile abre una hoja
 * con la búsqueda enfocada. El componente no consulta nada: emite `searchChange` y
 * `loadMore`, y la aplicación responde con `options`, `loading`, `loadingMore` y
 * `hasMore`. Funciona con `[(ngModel)]` y formularios reactivos sobre el ID elegido.
 */
@Component({
  selector: 'af-autocomplete',
  imports: [AfAutocompleteDesktopComponent, AfAutocompleteMobileComponent],
  templateUrl: './af-autocomplete.component.html',
  styleUrl: './af-autocomplete.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AfAutocompleteComponent),
      multi: true,
    },
  ],
})
export class AfAutocompleteComponent implements ControlValueAccessor {
  private readonly platform = inject(AfPlatformService);
  private readonly cdr = inject(ChangeDetectorRef);

  /** Etiqueta visible accesible. */
  readonly label = input<string | undefined>(undefined);
  /** Texto del campo vacío. En mobile también es el texto del disparador sin selección. */
  readonly placeholder = input<string | undefined>(undefined);
  /** Placeholder del campo de búsqueda de la hoja mobile. Por defecto usa `placeholder`. */
  readonly searchPlaceholder = input<string | undefined>(undefined);
  /** ID de la opción seleccionada; `''` sin selección. */
  readonly value = input<string>('');
  /** Opción resuelta cuando `value` no está en la página cargada (edición, otra búsqueda). */
  readonly selectedOption = input<AfAutocompleteOption | null>(null);
  /** Opciones de la búsqueda actual, acumuladas página a página. */
  readonly options = input<readonly AfAutocompleteOption[]>([]);
  /** `remote` delega el filtrado en la aplicación; `local` filtra `options` sin tildes ni mayúsculas. */
  readonly searchMode = input<AfAutocompleteSearchMode>('remote');
  /** Milisegundos de espera antes de emitir `searchChange`. */
  readonly debounceTime = input(250);
  /** Caracteres mínimos para buscar. Con `0`, abrir el control ya pide la primera página. */
  readonly minSearchLength = input(0);
  /** Carga inicial o nueva búsqueda. Sin resultados previos muestra un skeleton; con resultados los conserva. */
  readonly loading = input(false, { transform: booleanAttribute });
  /** Carga de la página siguiente, al pie de la lista. */
  readonly loadingMore = input(false, { transform: booleanAttribute });
  /** El servidor tiene más páginas para el término actual. */
  readonly hasMore = input(false, { transform: booleanAttribute });
  /** Distancia en px al final de la lista que dispara `loadMore`. */
  readonly scrollThreshold = input(40);
  /** Muestra una acción para borrar la selección. */
  readonly clearable = input(true, { transform: booleanAttribute });
  /** Ofrece una acción de creación rápida al final de la lista cuando lo escrito no existe. */
  readonly allowCreate = input(false, { transform: booleanAttribute });
  /** Etiqueta base de la creación rápida; se completa con el término: `Crear «…»`. */
  readonly createLabel = input('Crear');
  /** Texto cuando la búsqueda no devuelve ítems. */
  readonly emptyText = input('Sin resultados');
  /** Anuncio accesible mientras se busca sin resultados previos. */
  readonly loadingText = input('Buscando…');
  /** Texto del pie mientras llega la página siguiente. */
  readonly loadingMoreText = input('Cargando más resultados…');
  /** Nombre accesible de la acción de limpiar. */
  readonly clearLabel = input('Limpiar selección');
  readonly error = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly state = input<AfValidationState>('default');
  readonly size = input<AfControlSize>('md');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);

  /** ID elegido, o `''` al limpiar. */
  readonly valueChange = output<string>();
  /** Opción completa elegida, o `null` al limpiar. */
  readonly optionSelect = output<AfAutocompleteOption | null>();
  /** Término recortado y con *debounce* para consultar el servidor. */
  readonly searchChange = output<string>();
  /** Pedido de la página siguiente, una vez por página mientras `hasMore` sea `true`. */
  readonly loadMore = output<AfAutocompleteLoadMoreEvent>();
  /** Se activó la creación rápida; lleva el texto escrito. */
  readonly createRequest = output<string>();
  readonly focusChange = output<boolean>();

  private readonly optionDirective = contentChild(AfAutocompleteOptionDirective);
  private readonly emptyDirective = contentChild(AfAutocompleteEmptyDirective);
  private readonly footerDirective = contentChild(AfAutocompleteFooterDirective);

  protected readonly isMobile = this.platform.isMobile;
  protected readonly optionTemplate = computed<AfAutocompleteOptionTemplate | undefined>(
    () => this.optionDirective()?.templateRef as AfAutocompleteOptionTemplate | undefined,
  );
  protected readonly emptyTemplate = computed<AfAutocompleteEmptyTemplate | undefined>(
    () => this.emptyDirective()?.templateRef,
  );
  protected readonly footerTemplate = computed<AfAutocompleteFooterTemplate | undefined>(
    () => this.footerDirective()?.templateRef,
  );

  /** Sigue a `value` y se deja pisar por el usuario o por el formulario. */
  private readonly internalValue = linkedSignal(() => this.value());
  private readonly cvaDisabled = signal(false);

  private onChange: (value: string) => void = () => {
    /* noop */
  };
  private onTouched: () => void = () => {
    /* noop */
  };

  protected resolvedValue(): string {
    return this.internalValue();
  }

  protected resolvedDisabled(): boolean {
    return this.disabled() || this.cvaDisabled();
  }

  protected onInternalValueChange(next: string): void {
    this.internalValue.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
  }

  protected onInternalFocusChange(focused: boolean): void {
    if (!focused) {
      this.onTouched();
    }
    this.focusChange.emit(focused);
  }

  writeValue(value: string | null | undefined): void {
    this.internalValue.set(value ?? '');
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
    this.cdr.markForCheck();
  }
}
