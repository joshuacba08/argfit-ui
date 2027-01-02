import type { AfAutocompleteOption, AfAutocompleteSearchMode } from '../types/autocomplete.types';

/**
 * Lógica compartida por los dos renderers de `af-autocomplete`.
 *
 * Vive en `core` y sin Angular para que desktop y mobile decidan exactamente lo mismo
 * sobre qué se ve, cuándo se busca y cuándo se pide otra página: la diferencia entre
 * plataformas queda en la presentación.
 */

/** Minúsculas y sin tildes: «Sentadilla búlgara» y «sentadilla bulgara» son lo mismo. */
export function afNormalizeAutocompleteText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase().trim();
}

/**
 * Lo que se ve para un término. En modo `remote` el servidor ya filtró y la lista se
 * muestra tal cual llega; filtrarla de nuevo escondería resultados que el servidor
 * encontró por otros campos.
 */
export function afFilterAutocompleteOptions<TData>(
  options: readonly AfAutocompleteOption<TData>[],
  query: string,
  mode: AfAutocompleteSearchMode,
): readonly AfAutocompleteOption<TData>[] {
  if (mode === 'remote') {
    return options;
  }

  const needle = afNormalizeAutocompleteText(query);
  if (needle === '') {
    return options;
  }

  return options.filter((option) =>
    afNormalizeAutocompleteText([option.label, option.hint ?? '', option.searchText ?? ''].join(' ')).includes(needle),
  );
}

/**
 * La opción que corresponde a `value`. La página cargada puede no contenerla (otra
 * búsqueda, otra página), así que se busca también en `selectedOption`, que la
 * aplicación resuelve, y en la última opción que eligió el usuario.
 */
export function afResolveAutocompleteSelection<TData>(
  value: string,
  options: readonly AfAutocompleteOption<TData>[],
  selectedOption: AfAutocompleteOption<TData> | null,
  remembered: AfAutocompleteOption<TData> | null,
): AfAutocompleteOption<TData> | null {
  if (!value) {
    return null;
  }

  return (
    options.find((option) => option.value === value) ??
    (selectedOption?.value === value ? selectedOption : null) ??
    (remembered?.value === value ? remembered : null)
  );
}

/**
 * Si corresponde ofrecer la creación rápida: con `allowCreate`, mientras no haya una
 * opción que ya se llame exactamente como lo escrito.
 */
export function afAutocompleteCanCreate(
  allowCreate: boolean,
  query: string,
  options: readonly AfAutocompleteOption<unknown>[],
): boolean {
  if (!allowCreate) {
    return false;
  }

  const needle = afNormalizeAutocompleteText(query);
  return needle === '' || !options.some((option) => afNormalizeAutocompleteText(option.label) === needle);
}

/** Texto de la acción de creación: «Crear «Sentadilla búlgara»» o sólo la etiqueta. */
export function afAutocompleteCreateText(createLabel: string, query: string): string {
  const term = query.trim();
  return term ? `${createLabel} «${term}»` : createLabel;
}

/**
 * A qué posición lleva una tecla dentro de `count` ítems, o `undefined` si la tecla no
 * mueve. No da la vuelta y no saltea opciones deshabilitadas, igual que `af-listbox`:
 * se anuncian como tales y saltearlas escondería que existen.
 */
export function afAutocompleteNextIndex(key: string, current: number, count: number, pageSize = 1): number | undefined {
  if (count === 0) {
    return undefined;
  }

  switch (key) {
    case 'PageDown':
      return Math.min(Math.max(current, -1) + Math.max(1, pageSize), count - 1);
    case 'PageUp':
      return Math.max(current - Math.max(1, pageSize), 0);
    case 'ArrowDown':
      return current < 0 ? 0 : Math.min(current + 1, count - 1);
    case 'ArrowUp':
      return current < 0 ? count - 1 : Math.max(current - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return undefined;
  }
}

/** Métricas de scroll de la lista. */
export interface AfAutocompleteScrollMetrics {
  readonly scrollTop: number;
  readonly clientHeight: number;
  readonly scrollHeight: number;
}

/** La lista llegó a `threshold` píxeles del final (o no tiene scroll y entra completa). */
export function afAutocompleteNearEnd(metrics: AfAutocompleteScrollMetrics, threshold: number): boolean {
  return metrics.scrollTop + metrics.clientHeight >= metrics.scrollHeight - Math.max(0, threshold);
}

/**
 * Garantiza un único `loadMore` por página: el pedido se identifica por término y
 * cantidad de opciones, así que sólo se repite cuando llegó la página anterior o
 * cambió la búsqueda.
 */
export class AfAutocompletePageGuard {
  private lastRequestKey: string | null = null;

  /** Devuelve `true` si este pedido no se hizo todavía y lo registra. */
  claim(query: string, offset: number): boolean {
    const key = `${query}\u0000${offset}`;
    if (key === this.lastRequestKey) {
      return false;
    }
    this.lastRequestKey = key;
    return true;
  }

  reset(): void {
    this.lastRequestKey = null;
  }
}

/**
 * Programa la emisión de `searchChange` con *debounce*, respeta la longitud mínima y no
 * repite el término que ya se pidió. El término se emite recortado: los espacios al
 * borde no cambian una búsqueda.
 */
export class AfAutocompleteSearchScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastEmitted: string | null = null;

  constructor(private readonly emit: (query: string) => void) {}

  /** El término cumple la longitud mínima. Un término vacío sólo vale con mínimo 0. */
  static accepts(query: string, minSearchLength: number): boolean {
    const length = query.trim().length;
    return minSearchLength <= 0 || length >= minSearchLength;
  }

  schedule(query: string, delay: number, minSearchLength: number): void {
    this.cancel();
    if (!AfAutocompleteSearchScheduler.accepts(query, minSearchLength)) {
      return;
    }
    if (delay <= 0) {
      this.flush(query);
      return;
    }
    this.timer = setTimeout(() => this.flush(query), delay);
  }

  /** Emite ya, sin esperar; se usa al abrir para cargar la primera página. */
  emitNow(query: string, minSearchLength: number): void {
    this.cancel();
    if (AfAutocompleteSearchScheduler.accepts(query, minSearchLength)) {
      this.flush(query);
    }
  }

  cancel(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /** Último término emitido, o `null` si todavía no se buscó nada. */
  get lastQuery(): string | null {
    return this.lastEmitted;
  }

  private flush(query: string): void {
    this.timer = null;
    const term = query.trim();
    if (term === this.lastEmitted) {
      return;
    }
    this.lastEmitted = term;
    this.emit(term);
  }
}
