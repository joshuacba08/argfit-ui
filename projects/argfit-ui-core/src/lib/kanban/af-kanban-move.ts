import type { AfKanbanCard, AfKanbanColumn, AfKanbanMoveEvent } from '../types/kanban.types';

/**
 * Semántica de movimiento del kanban, sin DOM.
 *
 * Vivía duplicada palabra por palabra en los dos renderers: 180 líneas que
 * tenían que coincidir y que nada obligaba a coincidir. Acá se resuelve una
 * sola vez y los renderers sólo aportan el gesto.
 *
 * La regla que ordena todo: **los índices que entran son los que ve la
 * persona**. Tanto el arrastre como los botones trabajan sobre la lista
 * filtrada, porque es la única que está en pantalla; la traducción al orden
 * real del tablero pasa acá dentro. Mezclar las dos listas era el origen de
 * que subir una tarjeta con un filtro activo no hiciera nada visible.
 */

export type AfKanbanMoveDirection = 'up' | 'down' | 'previous-column' | 'next-column';

export interface AfKanbanBoardOptions {
  readonly cardIdKey: keyof AfKanbanCard;
  readonly columnIdKey: keyof AfKanbanCard;
  /** `undefined` o `'all'` no filtran nada. */
  readonly activeFilter?: string;
  readonly allowReorder: boolean;
  readonly allowCrossColumnMove: boolean;
}

export function afKanbanCardId(card: AfKanbanCard, key: keyof AfKanbanCard): string {
  const value = card[key];
  return typeof value === 'string' ? value : String(value ?? '');
}

export function afKanbanCardColumnId(card: AfKanbanCard, key: keyof AfKanbanCard): string {
  const value = card[key];
  return typeof value === 'string' ? value : String(value ?? '');
}

export function afKanbanMatchesFilter(card: AfKanbanCard, activeFilter: string | undefined): boolean {
  if (!activeFilter || activeFilter === 'all') return true;
  return (card.category ?? '').toLowerCase() === activeFilter.toLowerCase();
}

/** Tarjetas de la columna en el orden real del tablero. */
export function afKanbanCardsForColumn(
  cards: readonly AfKanbanCard[],
  columnId: string,
  options: AfKanbanBoardOptions,
): readonly AfKanbanCard[] {
  return cards.filter((card) => afKanbanCardColumnId(card, options.columnIdKey) === columnId);
}

/** Tarjetas de la columna que están en pantalla. */
export function afKanbanVisibleCards(
  cards: readonly AfKanbanCard[],
  columnId: string,
  options: AfKanbanBoardOptions,
): readonly AfKanbanCard[] {
  return afKanbanCardsForColumn(cards, columnId, options).filter((card) =>
    afKanbanMatchesFilter(card, options.activeFilter),
  );
}

export function afKanbanNeighborColumnId(
  columns: readonly AfKanbanColumn[],
  columnId: string,
  direction: 'previous-column' | 'next-column',
): string | undefined {
  const enabled = columns.filter((column) => !column.disabled);
  const index = enabled.findIndex((column) => column.id === columnId);
  if (index === -1) return undefined;
  return enabled[index + (direction === 'previous-column' ? -1 : 1)]?.id;
}

/**
 * `true` cuando el movimiento tiene un destino visible distinto del actual.
 *
 * Se mide contra la lista visible: con un filtro activo, la primera tarjeta en
 * pantalla no se puede subir aunque arriba quede una oculta. Antes el botón
 * quedaba habilitado y al pulsarlo no pasaba nada.
 */
export function afKanbanCanMove(
  cards: readonly AfKanbanCard[],
  columns: readonly AfKanbanColumn[],
  card: AfKanbanCard,
  direction: AfKanbanMoveDirection,
  options: AfKanbanBoardOptions,
): boolean {
  if (card.disabled) return false;

  const columnId = afKanbanCardColumnId(card, options.columnIdKey);
  const visible = afKanbanVisibleCards(cards, columnId, options);
  const index = visible.findIndex(
    (candidate) =>
      afKanbanCardId(candidate, options.cardIdKey) === afKanbanCardId(card, options.cardIdKey),
  );
  if (index === -1) return false;

  if (direction === 'up') return options.allowReorder && index > 0;
  if (direction === 'down') return options.allowReorder && index < visible.length - 1;
  return options.allowCrossColumnMove && !!afKanbanNeighborColumnId(columns, columnId, direction);
}

/** Intención de un botón de mover, resuelta contra lo que está en pantalla. */
export function afKanbanMoveByDirection(
  cards: readonly AfKanbanCard[],
  columns: readonly AfKanbanColumn[],
  card: AfKanbanCard,
  direction: AfKanbanMoveDirection,
  options: AfKanbanBoardOptions,
): AfKanbanMoveEvent | undefined {
  if (!afKanbanCanMove(cards, columns, card, direction, options)) return undefined;

  const fromColumnId = afKanbanCardColumnId(card, options.columnIdKey);
  const visible = afKanbanVisibleCards(cards, fromColumnId, options);
  const fromVisibleIndex = visible.findIndex(
    (candidate) =>
      afKanbanCardId(candidate, options.cardIdKey) === afKanbanCardId(card, options.cardIdKey),
  );

  if (direction === 'up' || direction === 'down') {
    return afKanbanMove(cards, columns, {
      fromColumnId,
      toColumnId: fromColumnId,
      fromVisibleIndex,
      toVisibleIndex: fromVisibleIndex + (direction === 'up' ? -1 : 1),
      options,
    });
  }

  const toColumnId = afKanbanNeighborColumnId(columns, fromColumnId, direction);
  if (!toColumnId) return undefined;

  return afKanbanMove(cards, columns, {
    fromColumnId,
    toColumnId,
    fromVisibleIndex,
    // Al cambiar de columna la tarjeta entra al final de lo que se ve.
    toVisibleIndex: afKanbanVisibleCards(cards, toColumnId, options).length,
    options,
  });
}

export interface AfKanbanMoveRequest {
  readonly fromColumnId: string;
  readonly toColumnId: string;
  /** Posición de origen dentro de la lista visible de la columna. */
  readonly fromVisibleIndex: number;
  /** Posición de destino dentro de la lista visible de la columna destino. */
  readonly toVisibleIndex: number;
  readonly options: AfKanbanBoardOptions;
}

/**
 * Resuelve un movimiento expresado en índices visibles.
 *
 * Devuelve `undefined` cuando el movimiento no está permitido o no cambia
 * nada: emitir un evento que no mueve nada obliga a la aplicación a guardar y
 * a apilar un deshacer por un gesto que no hizo nada.
 */
export function afKanbanMove(
  cards: readonly AfKanbanCard[],
  columns: readonly AfKanbanColumn[],
  request: AfKanbanMoveRequest,
): AfKanbanMoveEvent | undefined {
  const { fromColumnId, toColumnId, fromVisibleIndex, options } = request;
  const sameColumn = fromColumnId === toColumnId;

  if (sameColumn && !options.allowReorder) return undefined;
  if (!sameColumn && !options.allowCrossColumnMove) return undefined;

  const sourceBoard = [...afKanbanCardsForColumn(cards, fromColumnId, options)];
  const sourceVisible = sourceBoard.filter((card) => afKanbanMatchesFilter(card, options.activeFilter));
  const moved = sourceVisible[fromVisibleIndex];
  if (!moved) return undefined;

  if (sameColumn) {
    const toVisibleIndex = clamp(request.toVisibleIndex, 0, sourceVisible.length - 1);
    if (toVisibleIndex === fromVisibleIndex) return undefined;

    // Las tarjetas ocultas no se mueven: conservan su lugar en el tablero y
    // sólo se reordena entre sí lo que está a la vista. Al quitar el filtro,
    // nada se corrió de donde estaba.
    const reordered = [...sourceVisible];
    reordered.splice(fromVisibleIndex, 1);
    reordered.splice(toVisibleIndex, 0, moved);
    const nextSource = weave(sourceBoard, reordered, options);

    return {
      cards: flatten(cards, columns, new Map([[fromColumnId, nextSource]]), options),
      card: moved,
      movedIds: [afKanbanCardId(moved, options.cardIdKey)],
      kind: 'reorder',
      fromColumnId,
      toColumnId,
      previousIndex: sourceBoard.indexOf(moved),
      currentIndex: nextSource.indexOf(moved),
    };
  }

  const targetBoard = [...afKanbanCardsForColumn(cards, toColumnId, options)];
  const targetVisible = targetBoard.filter((card) => afKanbanMatchesFilter(card, options.activeFilter));
  const toVisibleIndex = clamp(request.toVisibleIndex, 0, targetVisible.length);
  const previousIndex = sourceBoard.indexOf(moved);

  const nextSource = sourceBoard.filter((card) => card !== moved);
  const movedCard = { ...moved, [options.columnIdKey]: toColumnId } as AfKanbanCard;

  // El destino se expresa en lo visible: entra delante de la tarjeta que ocupa
  // ese lugar en pantalla, o al final si no hay ninguna.
  const anchor = targetVisible[toVisibleIndex];
  const insertAt = anchor ? targetBoard.indexOf(anchor) : targetBoard.length;
  const nextTarget = [...targetBoard];
  nextTarget.splice(insertAt, 0, movedCard);

  return {
    cards: flatten(
      cards,
      columns,
      new Map([
        [fromColumnId, nextSource],
        [toColumnId, nextTarget],
      ]),
      options,
    ),
    card: movedCard,
    movedIds: [afKanbanCardId(movedCard, options.cardIdKey)],
    kind: 'crossColumn',
    fromColumnId,
    toColumnId,
    previousIndex,
    currentIndex: insertAt,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/**
 * Devuelve la columna con las visibles reordenadas en sus propios lugares.
 *
 * Las ocultas quedan donde estaban: el filtro decide qué se puede reordenar,
 * no dónde termina lo que no se ve.
 */
function weave(
  board: readonly AfKanbanCard[],
  visibleOrder: readonly AfKanbanCard[],
  options: AfKanbanBoardOptions,
): readonly AfKanbanCard[] {
  let next = 0;
  return board.map((card) =>
    afKanbanMatchesFilter(card, options.activeFilter) ? visibleOrder[next++] : card,
  );
}

/** Tablero completo en orden de columnas, con las ajenas al final. */
function flatten(
  cards: readonly AfKanbanCard[],
  columns: readonly AfKanbanColumn[],
  overrides: Map<string, readonly AfKanbanCard[]>,
  options: AfKanbanBoardOptions,
): readonly AfKanbanCard[] {
  const known = new Set(columns.map((column) => column.id));
  const out: AfKanbanCard[] = [];

  for (const column of columns) {
    out.push(...(overrides.get(column.id) ?? afKanbanCardsForColumn(cards, column.id, options)));
  }
  out.push(...cards.filter((card) => !known.has(afKanbanCardColumnId(card, options.columnIdKey))));

  return out;
}
