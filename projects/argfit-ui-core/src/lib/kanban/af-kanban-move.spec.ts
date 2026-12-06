import { describe, expect, it } from 'vitest';

import type { AfKanbanCard, AfKanbanColumn } from '../types/kanban.types';

import {
  afKanbanCanMove,
  afKanbanMove,
  afKanbanMoveByDirection,
  afKanbanNeighborColumnId,
  afKanbanVisibleCards,
  type AfKanbanBoardOptions,
} from './af-kanban-move';

const COLUMNS: readonly AfKanbanColumn[] = [
  { id: 'todo', label: 'Por hacer' },
  { id: 'doing', label: 'En curso' },
  { id: 'done', label: 'Hecho', disabled: true },
];

const card = (id: string, columnId: string, category = 'fuerza'): AfKanbanCard => ({
  id,
  columnId,
  title: id,
  category,
});

/** Las categorías se entrelazan para que el filtro deje huecos en el orden. */
const CARDS: readonly AfKanbanCard[] = [
  card('c1', 'todo', 'fuerza'),
  card('c2', 'todo', 'cardio'),
  card('c3', 'todo', 'fuerza'),
  card('d1', 'doing', 'cardio'),
  card('d2', 'doing', 'fuerza'),
];

const options = (over: Partial<AfKanbanBoardOptions> = {}): AfKanbanBoardOptions => ({
  cardIdKey: 'id',
  columnIdKey: 'columnId',
  allowReorder: true,
  allowCrossColumnMove: true,
  ...over,
});

const ids = (cards: readonly AfKanbanCard[], columnId: string): string[] =>
  cards.filter((item) => item.columnId === columnId).map((item) => item.id);

const byId = (id: string): AfKanbanCard => CARDS.find((item) => item.id === id) as AfKanbanCard;

describe('afKanbanVisibleCards', () => {
  it('keeps every card when no filter is active', () => {
    expect(ids(afKanbanVisibleCards(CARDS, 'todo', options()), 'todo')).toEqual(['c1', 'c2', 'c3']);
    expect(ids(afKanbanVisibleCards(CARDS, 'todo', options({ activeFilter: 'all' })), 'todo')).toEqual([
      'c1',
      'c2',
      'c3',
    ]);
  });

  it('matches the category regardless of case', () => {
    const visible = afKanbanVisibleCards(CARDS, 'todo', options({ activeFilter: 'FUERZA' }));
    expect(visible.map((item) => item.id)).toEqual(['c1', 'c3']);
  });
});

describe('afKanbanNeighborColumnId', () => {
  it('skips disabled columns', () => {
    expect(afKanbanNeighborColumnId(COLUMNS, 'doing', 'next-column')).toBeUndefined();
    expect(afKanbanNeighborColumnId(COLUMNS, 'doing', 'previous-column')).toBe('todo');
  });

  it('has no neighbour past the ends', () => {
    expect(afKanbanNeighborColumnId(COLUMNS, 'todo', 'previous-column')).toBeUndefined();
  });
});

describe('afKanbanCanMove', () => {
  it('offers both directions to a card in the middle', () => {
    expect(afKanbanCanMove(CARDS, COLUMNS, byId('c2'), 'up', options())).toBe(true);
    expect(afKanbanCanMove(CARDS, COLUMNS, byId('c2'), 'down', options())).toBe(true);
  });

  it('refuses to move past the ends of the list', () => {
    expect(afKanbanCanMove(CARDS, COLUMNS, byId('c1'), 'up', options())).toBe(false);
    expect(afKanbanCanMove(CARDS, COLUMNS, byId('c3'), 'down', options())).toBe(false);
  });

  it('measures the ends against what is on screen, not the whole column', () => {
    // Con el filtro, c3 es la última visible aunque el tablero tenga a c2
    // debajo: ofrecer «bajar» prometía un movimiento que no se vería.
    const filtered = options({ activeFilter: 'cardio' });
    expect(afKanbanCanMove(CARDS, COLUMNS, byId('c2'), 'up', filtered)).toBe(false);
    expect(afKanbanCanMove(CARDS, COLUMNS, byId('c2'), 'down', filtered)).toBe(false);
  });

  it('honours the permission inputs and the disabled card', () => {
    expect(
      afKanbanCanMove(CARDS, COLUMNS, byId('c2'), 'up', options({ allowReorder: false })),
    ).toBe(false);
    expect(
      afKanbanCanMove(
        CARDS,
        COLUMNS,
        byId('c1'),
        'next-column',
        options({ allowCrossColumnMove: false }),
      ),
    ).toBe(false);
    expect(
      afKanbanCanMove([...CARDS, { ...byId('c1'), id: 'cx', disabled: true }], COLUMNS, {
        ...byId('c1'),
        id: 'cx',
        disabled: true,
      }, 'down', options()),
    ).toBe(false);
  });
});

describe('afKanbanMoveByDirection', () => {
  it('swaps two neighbours in the same column', () => {
    const move = afKanbanMoveByDirection(CARDS, COLUMNS, byId('c3'), 'up', options());
    expect(move?.kind).toBe('reorder');
    expect(ids(move?.cards ?? [], 'todo')).toEqual(['c1', 'c3', 'c2']);
    expect(move?.previousIndex).toBe(2);
    expect(move?.currentIndex).toBe(1);
  });

  it('reorders only what is visible and leaves hidden cards in place', () => {
    // El bug: contra el orden completo, subir c3 la intercambiaba con c2, que
    // está oculta, y en pantalla no se movía nada.
    const move = afKanbanMoveByDirection(
      CARDS,
      COLUMNS,
      byId('c3'),
      'up',
      options({ activeFilter: 'fuerza' }),
    );
    expect(ids(move?.cards ?? [], 'todo')).toEqual(['c3', 'c2', 'c1']);
    expect(afKanbanVisibleCards(move?.cards ?? [], 'todo', options({ activeFilter: 'fuerza' })).map(
      (item) => item.id,
    )).toEqual(['c3', 'c1']);
  });

  it('sends a card to the end of the next column and rewrites its column id', () => {
    const move = afKanbanMoveByDirection(CARDS, COLUMNS, byId('c1'), 'next-column', options());
    expect(move?.kind).toBe('crossColumn');
    expect(move?.card.columnId).toBe('doing');
    expect(ids(move?.cards ?? [], 'todo')).toEqual(['c2', 'c3']);
    expect(ids(move?.cards ?? [], 'doing')).toEqual(['d1', 'd2', 'c1']);
  });

  it('returns nothing when the direction has nowhere to go', () => {
    expect(afKanbanMoveByDirection(CARDS, COLUMNS, byId('c1'), 'up', options())).toBeUndefined();
    expect(
      afKanbanMoveByDirection(CARDS, COLUMNS, byId('d1'), 'next-column', options()),
    ).toBeUndefined();
  });
});

describe('afKanbanMove', () => {
  const move = (over: Record<string, unknown>) =>
    afKanbanMove(CARDS, COLUMNS, {
      fromColumnId: 'todo',
      toColumnId: 'todo',
      fromVisibleIndex: 0,
      toVisibleIndex: 0,
      options: options(),
      ...over,
    } as Parameters<typeof afKanbanMove>[2]);

  it('reports nothing for a drop that changes no position', () => {
    // Un evento que no mueve nada obliga a la aplicación a guardar y a apilar
    // un deshacer por un gesto que no hizo nada.
    expect(move({ fromVisibleIndex: 1, toVisibleIndex: 1 })).toBeUndefined();
  });

  it('clamps a target index past the end of the column', () => {
    const result = move({ fromVisibleIndex: 0, toVisibleIndex: 99 });
    expect(ids(result?.cards ?? [], 'todo')).toEqual(['c2', 'c3', 'c1']);
  });

  it('inserts before the visible card holding that place in the target column', () => {
    const result = move({ toColumnId: 'doing', fromVisibleIndex: 0, toVisibleIndex: 1 });
    expect(ids(result?.cards ?? [], 'doing')).toEqual(['d1', 'c1', 'd2']);
    expect(result?.currentIndex).toBe(1);
  });

  it('translates the target index through the filter', () => {
    // Soltar en la posición 1 de lo visible de `doing` (que con el filtro es
    // sólo d2) tiene que caer detrás de d2 en el tablero, no detrás de d1.
    const result = afKanbanMove(CARDS, COLUMNS, {
      fromColumnId: 'todo',
      toColumnId: 'doing',
      fromVisibleIndex: 0,
      toVisibleIndex: 1,
      options: options({ activeFilter: 'fuerza' }),
    });
    expect(ids(result?.cards ?? [], 'doing')).toEqual(['d1', 'd2', 'c1']);
  });

  it('refuses a reorder when reordering is off and a transfer when transfers are off', () => {
    expect(
      move({ fromVisibleIndex: 0, toVisibleIndex: 2, options: options({ allowReorder: false }) }),
    ).toBeUndefined();
    expect(
      move({ toColumnId: 'doing', options: options({ allowCrossColumnMove: false }) }),
    ).toBeUndefined();
  });

  it('keeps cards of unknown columns at the end of the board', () => {
    const orphan = card('z1', 'archived');
    const result = afKanbanMove([...CARDS, orphan], COLUMNS, {
      fromColumnId: 'todo',
      toColumnId: 'doing',
      fromVisibleIndex: 0,
      toVisibleIndex: 0,
      options: options(),
    });
    expect(result?.cards.at(-1)?.id).toBe('z1');
  });

  it('reads the id and column through the configured keys', () => {
    const custom = [
      { id: 'ignored', uid: 'a', lane: 'todo', title: 'a', columnId: 'todo' },
      { id: 'ignored', uid: 'b', lane: 'todo', title: 'b', columnId: 'todo' },
    ] as unknown as readonly AfKanbanCard[];
    const result = afKanbanMove(custom, [{ id: 'todo', label: 'Por hacer' }], {
      fromColumnId: 'todo',
      toColumnId: 'todo',
      fromVisibleIndex: 0,
      toVisibleIndex: 1,
      options: options({
        cardIdKey: 'uid' as keyof AfKanbanCard,
        columnIdKey: 'lane' as keyof AfKanbanCard,
      }),
    });
    expect(result?.movedIds).toEqual(['a']);
    expect(result?.cards.map((item) => (item as unknown as { uid: string }).uid)).toEqual(['b', 'a']);
  });
});
