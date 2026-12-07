import { describe, expect, it } from 'vitest';

import type { AfPickListItem } from '../types/pick-list.types';

import {
  afPickListCanTransfer,
  afPickListMovableItems,
  afPickListPresentIds,
  afPickListTransfer,
  type AfPickListTransferState,
} from './af-pick-list-transfer';

const item = (id: string, extra: Partial<AfPickListItem> = {}): AfPickListItem => ({
  id,
  label: id,
  ...extra,
});

const state = (overrides: Partial<AfPickListTransferState> = {}): AfPickListTransferState => ({
  sourceItems: [item('a'), item('b'), item('c')],
  targetItems: [item('x'), item('y')],
  sourceSelectedIds: [],
  targetSelectedIds: [],
  ...overrides,
});

const ids = (items: readonly AfPickListItem[]): readonly string[] => items.map((entry) => entry.id);

describe('afPickListPresentIds', () => {
  it('descarta los ids que no están en la lista', () => {
    expect(afPickListPresentIds([item('a'), item('b')], ['a', 'fantasma'])).toEqual(['a']);
  });
});

describe('afPickListMovableItems', () => {
  it('deja afuera los items deshabilitados', () => {
    const current = state({
      sourceItems: [item('a'), item('b', { disabled: true })],
      sourceSelectedIds: ['a', 'b'],
    });
    expect(ids(afPickListMovableItems(current, 'toTarget'))).toEqual(['a']);
  });

  it('deja afuera un id que ya está en la lista destino', () => {
    const current = state({ sourceItems: [item('a'), item('x')], sourceSelectedIds: ['a', 'x'] });
    expect(ids(afPickListMovableItems(current, 'toTarget'))).toEqual(['a']);
  });

  it('con «todo» ignora la selección y toma la lista entera', () => {
    expect(ids(afPickListMovableItems(state(), 'allToTarget'))).toEqual(['a', 'b', 'c']);
  });
});

describe('afPickListTransfer', () => {
  it('mueve lo seleccionado al final de la lista destino', () => {
    const change = afPickListTransfer(state({ sourceSelectedIds: ['a', 'c'] }), 'toTarget')!;
    expect(ids(change.sourceItems)).toEqual(['b']);
    expect(ids(change.targetItems)).toEqual(['x', 'y', 'a', 'c']);
    expect(change.movedIds).toEqual(['a', 'c']);
  });

  it('conserva el orden de la lista de origen, no el de la selección', () => {
    const change = afPickListTransfer(state({ sourceSelectedIds: ['c', 'a'] }), 'toTarget')!;
    expect(change.movedIds).toEqual(['a', 'c']);
  });

  it('mueve en la otra dirección', () => {
    const change = afPickListTransfer(state({ targetSelectedIds: ['x'] }), 'toSource')!;
    expect(ids(change.sourceItems)).toEqual(['a', 'b', 'c', 'x']);
    expect(ids(change.targetItems)).toEqual(['y']);
  });

  it('conserva la selección de la lista que no se tocó', () => {
    const change = afPickListTransfer(
      state({ sourceSelectedIds: ['a'], targetSelectedIds: ['y'] }),
      'toTarget',
    )!;
    expect(change.targetSelectedIds).toEqual(['y']);
    expect(change.sourceSelectedIds).toEqual([]);
  });

  it('limpia los ids fantasma de las dos selecciones', () => {
    const change = afPickListTransfer(
      state({ sourceSelectedIds: ['a', 'fantasma'], targetSelectedIds: ['y', 'otro'] }),
      'toTarget',
    )!;
    expect(change.targetSelectedIds).toEqual(['y']);
  });

  it('nunca deja un id repetido en la lista destino', () => {
    const change = afPickListTransfer(
      state({ sourceItems: [item('a'), item('x')], sourceSelectedIds: ['a', 'x'] }),
      'toTarget',
    )!;
    const targetIds = ids(change.targetItems);
    expect(new Set(targetIds).size).toBe(targetIds.length);
  });

  it('con «todo» deja en origen sólo lo que no se puede mover', () => {
    const change = afPickListTransfer(
      state({ sourceItems: [item('a'), item('b', { disabled: true }), item('x')] }),
      'allToTarget',
    )!;
    expect(ids(change.sourceItems)).toEqual(['b', 'x']);
    expect(change.movedIds).toEqual(['a']);
  });

  it('es un no-movimiento sin selección', () => {
    expect(afPickListTransfer(state(), 'toTarget')).toBeUndefined();
  });

  it('es un no-movimiento cuando todo lo seleccionado está bloqueado', () => {
    const current = state({
      sourceItems: [item('a', { disabled: true })],
      sourceSelectedIds: ['a'],
    });
    expect(afPickListTransfer(current, 'toTarget')).toBeUndefined();
  });

  it('es un no-movimiento cuando la lista de origen está vacía', () => {
    expect(afPickListTransfer(state({ sourceItems: [] }), 'allToTarget')).toBeUndefined();
  });

  it('no toca las listas que recibe', () => {
    const current = state({ sourceSelectedIds: ['a'] });
    const before = [...current.sourceItems];
    afPickListTransfer(current, 'toTarget');
    expect(current.sourceItems).toEqual(before);
  });

  it('devuelve la dirección que se pidió', () => {
    expect(afPickListTransfer(state({ sourceSelectedIds: ['a'] }), 'toTarget')!.direction).toBe(
      'toTarget',
    );
  });
});

describe('afPickListCanTransfer', () => {
  it('coincide con que la transferencia exista, que es una sola definición', () => {
    const cases: readonly AfPickListTransferState[] = [
      state(),
      state({ sourceSelectedIds: ['a'] }),
      state({ targetSelectedIds: ['x'] }),
      state({ sourceItems: [] }),
      state({ targetItems: [] }),
      state({ sourceItems: [item('a', { disabled: true })], sourceSelectedIds: ['a'] }),
      state({ sourceItems: [item('x')], sourceSelectedIds: ['x'] }),
    ];

    for (const current of cases) {
      for (const direction of ['toTarget', 'toSource', 'allToTarget', 'allToSource'] as const) {
        expect(afPickListCanTransfer(current, direction)).toBe(
          afPickListTransfer(current, direction) !== undefined,
        );
      }
    }
  });
});
