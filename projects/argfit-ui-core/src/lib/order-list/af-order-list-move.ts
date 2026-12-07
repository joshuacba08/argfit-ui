import type {
  AfOrderListItem,
  AfOrderListMoveDirection,
  AfOrderListReorderChange,
  AfOrderListSelectedIds,
} from '../types/order-list.types';

/**
 * Semántica de reordenamiento de `AfOrderList`, sin DOM y sin renderer.
 *
 * Estaba escrita dos veces, idéntica línea por línea entre escritorio y móvil,
 * y nada obligaba a que las dos copias siguieran coincidiendo. Es el mismo
 * reparto que `af-kanban-move.ts`: el renderer decide cómo se ve y qué se
 * anuncia, acá se decide qué se mueve.
 *
 * Dos reglas que el componente no tenía:
 *
 * - Un item deshabilitado no se mueve. Un click no lo puede seleccionar, pero
 *   `selectedIds` entra por input, así que la selección podía arrastrar algo
 *   que la lista declara bloqueado.
 * - Lo que se informa como movido es lo que efectivamente cambió de lugar. Con
 *   la selección entera adentro, quien anima o resalta `movedIds` señala items
 *   que no se movieron.
 */

/** Ids seleccionados que existen en la lista, en el orden en que los dio el consumidor. */
export function afOrderListPresentIds(
  items: readonly AfOrderListItem[],
  selectedIds: AfOrderListSelectedIds,
): readonly string[] {
  const present = new Set(items.map((item) => item.id));
  return selectedIds.filter((id) => present.has(id));
}

/** Ids que los controles pueden mover: presentes y no deshabilitados. */
export function afOrderListMovableIds(
  items: readonly AfOrderListItem[],
  selectedIds: AfOrderListSelectedIds,
): readonly string[] {
  const movable = new Set(
    items.filter((item) => item.disabled !== true).map((item) => item.id),
  );
  return selectedIds.filter((id) => movable.has(id));
}

export function afOrderListCanMove(
  items: readonly AfOrderListItem[],
  selectedIds: AfOrderListSelectedIds,
  direction: AfOrderListMoveDirection,
): boolean {
  return afOrderListMove(items, selectedIds, direction) !== undefined;
}

/**
 * Aplica el movimiento, o `undefined` si no cambia nada.
 *
 * Que el no-movimiento sea `undefined` en vez de la lista igual es lo que deja
 * a `afOrderListCanMove` y al emisor de eventos compartir una sola definición
 * de «se puede»: antes había una condición para habilitar el botón y otra para
 * reordenar, y mantenerlas de acuerdo quedaba en manos de quien las leyera.
 */
export function afOrderListMove(
  items: readonly AfOrderListItem[],
  selectedIds: AfOrderListSelectedIds,
  direction: AfOrderListMoveDirection,
): AfOrderListReorderChange | undefined {
  const movable = new Set(afOrderListMovableIds(items, selectedIds));
  if (movable.size === 0) return undefined;

  const next = reorder(items, movable, direction);
  const before = new Map(items.map((item, index) => [item.id, index]));
  const movedIds = next
    .filter((item, index) => movable.has(item.id) && before.get(item.id) !== index)
    .map((item) => item.id);

  if (movedIds.length === 0) return undefined;

  return {
    items: next,
    movedIds,
    selectedIds: afOrderListPresentIds(items, selectedIds),
    direction,
  };
}

function reorder(
  items: readonly AfOrderListItem[],
  movable: ReadonlySet<string>,
  direction: AfOrderListMoveDirection,
): readonly AfOrderListItem[] {
  // Los extremos conservan el orden relativo del bloque que viaja: llevar tres
  // items al inicio no es lo mismo que apilarlos en el orden en que se los
  // seleccionó.
  if (direction === 'top') {
    return [...items.filter((item) => movable.has(item.id)), ...items.filter((item) => !movable.has(item.id))];
  }

  if (direction === 'bottom') {
    return [...items.filter((item) => !movable.has(item.id)), ...items.filter((item) => movable.has(item.id))];
  }

  const next = [...items];

  if (direction === 'up') {
    // De arriba hacia abajo, para que un bloque contiguo suba entero y no se
    // desarme al pisarse consigo mismo.
    for (let index = 1; index < next.length; index += 1) {
      if (movable.has(next[index]!.id) && !movable.has(next[index - 1]!.id)) {
        [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
      }
    }

    return next;
  }

  for (let index = next.length - 2; index >= 0; index -= 1) {
    if (movable.has(next[index]!.id) && !movable.has(next[index + 1]!.id)) {
      [next[index], next[index + 1]] = [next[index + 1]!, next[index]!];
    }
  }

  return next;
}
