import { describe, expect, it } from 'vitest';

import type { AfResolvedListboxOption } from '../types/selection.types';
import { afListboxFilter, afListboxMoveIndex, afListboxTabbableKey } from './af-listbox-navigation';

const option = (key: string, selected = false): AfResolvedListboxOption => ({
  key,
  value: key,
  label: key,
  searchText: `${key} ayuda`,
  selected,
});

describe('af-listbox-navigation', () => {
  it('filtra por el texto de búsqueda sin distinguir mayúsculas', () => {
    expect(afListboxFilter([option('a'), option('b')], ' B ').map((item) => item.key)).toEqual(['b']);
    expect(afListboxFilter([option('a')], 'AYUDA')).toHaveLength(1);
  });

  it('prefiere lo enfocado, después lo elegido, después lo primero', () => {
    const options = [option('a'), option('b', true), option('c')];

    expect(afListboxTabbableKey(options, 'c')).toBe('c');
    expect(afListboxTabbableKey(options, 'fantasma')).toBe('b');
    expect(afListboxTabbableKey([option('a')], undefined)).toBe('a');
    expect(afListboxTabbableKey([], undefined)).toBeUndefined();
  });

  it('se queda en los extremos', () => {
    expect(afListboxMoveIndex('ArrowUp', 0, 3)).toBe(0);
    expect(afListboxMoveIndex('ArrowDown', 2, 3)).toBe(2);
    expect(afListboxMoveIndex('End', 0, 3)).toBe(2);
    expect(afListboxMoveIndex('x', 0, 3)).toBeUndefined();
  });
});
