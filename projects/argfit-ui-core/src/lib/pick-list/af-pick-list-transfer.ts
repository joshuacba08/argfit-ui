import type {
  AfPickListChange,
  AfPickListItem,
  AfPickListSelectedIds,
  AfPickListTransferDirection,
} from '../types/pick-list.types';

/**
 * Semántica de transferencia de `AfPickList`, sin DOM y sin renderer.
 *
 * Estaba escrita dos veces, idéntica línea por línea entre escritorio y móvil,
 * y nada obligaba a que las dos copias siguieran coincidiendo. Es el mismo
 * reparto que `af-kanban-move.ts` y `af-order-list-move.ts`: el renderer decide
 * cómo se ve y qué se anuncia, acá se decide qué se mueve.
 *
 * Tres reglas que el componente no tenía:
 *
 * - La selección de la lista que no se tocó se conserva. El cambio devolvía las
 *   dos vacías, así que asignar borraba una selección que seguía siendo válida
 *   y que todavía se veía en la otra columna.
 * - Un id que ya está en la lista destino no se transfiere. Las dos columnas son
 *   listas aparte y nada garantiza que no compartan un id; al transferirlo, el
 *   destino quedaba con el id dos veces y el `track item.id` de la plantilla se
 *   rompe con claves duplicadas.
 * - Los ids que no están en su lista se descartan. Una selección que sobrevivió
 *   a un cambio de `sourceItems` volvía con ids fantasma que el consumidor
 *   tenía que limpiar por su cuenta.
 */

export interface AfPickListTransferState<TItem extends AfPickListItem = AfPickListItem> {
  readonly sourceItems: readonly TItem[];
  readonly targetItems: readonly TItem[];
  readonly sourceSelectedIds: AfPickListSelectedIds;
  readonly targetSelectedIds: AfPickListSelectedIds;
}

/** La columna de la que sale el movimiento, y si arrastra la selección o la lista entera. */
const ORIGIN: Readonly<Record<AfPickListTransferDirection, { from: 'source' | 'target'; all: boolean }>> = {
  toTarget: { from: 'source', all: false },
  toSource: { from: 'target', all: false },
  allToTarget: { from: 'source', all: true },
  allToSource: { from: 'target', all: true },
};

/** Ids seleccionados que existen en la lista, en el orden en que los dio el consumidor. */
export function afPickListPresentIds(
  items: readonly AfPickListItem[],
  selectedIds: AfPickListSelectedIds,
): readonly string[] {
  const present = new Set(items.map((item) => item.id));
  return selectedIds.filter((id) => present.has(id));
}

/**
 * Items que la transferencia puede mover: no deshabilitados y que no estén ya en
 * la lista destino.
 */
export function afPickListMovableItems<TItem extends AfPickListItem>(
  state: AfPickListTransferState<TItem>,
  direction: AfPickListTransferDirection,
): readonly TItem[] {
  const origin = ORIGIN[direction];
  const items = origin.from === 'source' ? state.sourceItems : state.targetItems;
  const destination = origin.from === 'source' ? state.targetItems : state.sourceItems;
  const taken = new Set(destination.map((item) => item.id));
  const selected = new Set(
    origin.from === 'source' ? state.sourceSelectedIds : state.targetSelectedIds,
  );

  return items.filter(
    (item) =>
      item.disabled !== true &&
      !taken.has(item.id) &&
      (origin.all || selected.has(item.id)),
  );
}

export function afPickListCanTransfer<TItem extends AfPickListItem>(
  state: AfPickListTransferState<TItem>,
  direction: AfPickListTransferDirection,
): boolean {
  return afPickListTransfer(state, direction) !== undefined;
}

/**
 * Aplica la transferencia, o `undefined` si no mueve nada.
 *
 * Que el no-movimiento sea `undefined` en vez del estado igual es lo que deja a
 * `afPickListCanTransfer` y al emisor de eventos compartir una sola definición
 * de «se puede»: antes había una condición para habilitar el botón y otra para
 * armar el cambio, y mantenerlas de acuerdo quedaba en manos de quien las leyera.
 */
export function afPickListTransfer<TItem extends AfPickListItem>(
  state: AfPickListTransferState<TItem>,
  direction: AfPickListTransferDirection,
): AfPickListChange<TItem> | undefined {
  const moved = afPickListMovableItems(state, direction);

  if (moved.length === 0) {
    return undefined;
  }

  const movedIds = moved.map((item) => item.id);
  const movedSet = new Set(movedIds);
  const toTarget = ORIGIN[direction].from === 'source';

  const from = (toTarget ? state.sourceItems : state.targetItems).filter(
    (item) => !movedSet.has(item.id),
  );
  const to = [...(toTarget ? state.targetItems : state.sourceItems), ...moved];

  const sourceItems = toTarget ? from : to;
  const targetItems = toTarget ? to : from;

  return {
    sourceItems,
    targetItems,
    movedIds,
    direction,
    sourceSelectedIds: afPickListPresentIds(sourceItems, state.sourceSelectedIds),
    targetSelectedIds: afPickListPresentIds(targetItems, state.targetSelectedIds),
  };
}
