import { describe, expect, it } from 'vitest';

import type { AfOrderListItem } from '../types/order-list.types';

import {
  afOrderListCanMove,
  afOrderListMovableIds,
  afOrderListMove,
  afOrderListPresentIds,
} from './af-order-list-move';

const item = (id: string, extra: Partial<AfOrderListItem> = {}): AfOrderListItem => ({
  id,
  label: id,
  ...extra,
});

const ITEMS: readonly AfOrderListItem[] = [item('a'), item('b'), item('c'), item('d')];

const ids = (change: ReturnType<typeof afOrderListMove>): readonly string[] =>
  change!.items.map((entry) => entry.id);

describe('afOrderListPresentIds', () => {
  it('descarta los ids que ya no están en la lista', () => {
    expect(afOrderListPresentIds(ITEMS, ['a', 'fantasma', 'c'])).toEqual(['a', 'c']);
  });

  it('conserva el orden en que los dio el consumidor', () => {
    expect(afOrderListPresentIds(ITEMS, ['c', 'a'])).toEqual(['c', 'a']);
  });
});

describe('afOrderListMovableIds', () => {
  it('deja afuera los items deshabilitados', () => {
    const items = [item('a'), item('b', { disabled: true }), item('c')];
    expect(afOrderListMovableIds(items, ['a', 'b', 'c'])).toEqual(['a', 'c']);
  });
});

describe('afOrderListMove', () => {
  it('sube un item suelto', () => {
    expect(ids(afOrderListMove(ITEMS, ['c'], 'up'))).toEqual(['a', 'c', 'b', 'd']);
  });

  it('baja un item suelto', () => {
    expect(ids(afOrderListMove(ITEMS, ['b'], 'down'))).toEqual(['a', 'c', 'b', 'd']);
  });

  it('sube un bloque contiguo entero', () => {
    expect(ids(afOrderListMove(ITEMS, ['c', 'd'], 'up'))).toEqual(['a', 'c', 'd', 'b']);
  });

  it('sube una selección con huecos sin juntarla', () => {
    // `a` y `c` no son vecinos: subir uno no los pega, cada uno sube un lugar.
    expect(ids(afOrderListMove(ITEMS, ['b', 'd'], 'up'))).toEqual(['b', 'a', 'd', 'c']);
  });

  it('lleva la selección al inicio conservando su orden relativo', () => {
    expect(ids(afOrderListMove(ITEMS, ['d', 'b'], 'top'))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('lleva la selección al final conservando su orden relativo', () => {
    expect(ids(afOrderListMove(ITEMS, ['c', 'a'], 'bottom'))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('informa como movido sólo lo que cambió de lugar', () => {
    // `a` ya estaba arriba: la selección entera no es la respuesta.
    expect(afOrderListMove(ITEMS, ['a', 'c'], 'up')!.movedIds).toEqual(['c']);
  });

  it('limpia los ids fantasma de la selección que emite', () => {
    expect(afOrderListMove(ITEMS, ['a', 'fantasma'], 'down')!.selectedIds).toEqual(['a']);
  });

  it('no mueve un item deshabilitado', () => {
    const items = [item('a'), item('b', { disabled: true }), item('c')];
    expect(afOrderListMove(items, ['b'], 'up')).toBeUndefined();
    expect(afOrderListMove(items, ['b'], 'bottom')).toBeUndefined();
  });

  it('mueve lo seleccionado que sí se puede y deja quieto lo bloqueado', () => {
    const items = [item('a'), item('b', { disabled: true }), item('c')];
    const change = afOrderListMove(items, ['b', 'c'], 'top')!;
    expect(ids(change)).toEqual(['c', 'a', 'b']);
    expect(change.movedIds).toEqual(['c']);
  });

  it('es un no-movimiento cuando la selección ya está en el borde', () => {
    expect(afOrderListMove(ITEMS, ['a'], 'up')).toBeUndefined();
    expect(afOrderListMove(ITEMS, ['a'], 'top')).toBeUndefined();
    expect(afOrderListMove(ITEMS, ['d'], 'down')).toBeUndefined();
    expect(afOrderListMove(ITEMS, ['d'], 'bottom')).toBeUndefined();
  });

  it('es un no-movimiento cuando el bloque entero ya está en el borde', () => {
    expect(afOrderListMove(ITEMS, ['a', 'b'], 'up')).toBeUndefined();
    expect(afOrderListMove(ITEMS, ['a', 'b'], 'top')).toBeUndefined();
  });

  it('es un no-movimiento sin selección', () => {
    expect(afOrderListMove(ITEMS, [], 'up')).toBeUndefined();
  });

  it('es un no-movimiento cuando la lista entera está seleccionada', () => {
    expect(afOrderListMove(ITEMS, ['a', 'b', 'c', 'd'], 'down')).toBeUndefined();
  });

  it('no toca la lista que recibe', () => {
    const original = [...ITEMS];
    afOrderListMove(ITEMS, ['c'], 'up');
    expect(ITEMS).toEqual(original);
  });

  it('devuelve la dirección que se pidió', () => {
    expect(afOrderListMove(ITEMS, ['c'], 'bottom')!.direction).toBe('bottom');
  });
});

describe('afOrderListCanMove', () => {
  it('coincide con que el movimiento exista, que es una sola definición', () => {
    for (const direction of ['up', 'down', 'top', 'bottom'] as const) {
      for (const selection of [[], ['a'], ['d'], ['b'], ['a', 'd'], ['a', 'b', 'c', 'd']]) {
        expect(afOrderListCanMove(ITEMS, selection, direction)).toBe(
          afOrderListMove(ITEMS, selection, direction) !== undefined,
        );
      }
    }
  });
});
