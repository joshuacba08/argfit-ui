import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AfAutocompleteOption } from '../types/autocomplete.types';
import {
  afAutocompleteCanCreate,
  afAutocompleteCreateText,
  afAutocompleteNearEnd,
  afAutocompleteNextIndex,
  AfAutocompletePageGuard,
  AfAutocompleteSearchScheduler,
  afFilterAutocompleteOptions,
  afResolveAutocompleteSelection,
} from './af-autocomplete-state';

const OPTIONS: readonly AfAutocompleteOption[] = [
  { value: 'squat', label: 'Sentadilla búlgara', searchText: 'pierna unilateral' },
  { value: 'press', label: 'Press banca', hint: 'Pecho' },
  { value: 'row', label: 'Remo con barra' },
];

describe('af-autocomplete state', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('filters locally ignoring case and accents, including hint and searchText', () => {
    expect(afFilterAutocompleteOptions(OPTIONS, 'BULGARA', 'local').map((o) => o.value)).toEqual(['squat']);
    expect(afFilterAutocompleteOptions(OPTIONS, 'pecho', 'local').map((o) => o.value)).toEqual(['press']);
    expect(afFilterAutocompleteOptions(OPTIONS, 'unilateral', 'local').map((o) => o.value)).toEqual(['squat']);
    expect(afFilterAutocompleteOptions(OPTIONS, '   ', 'local')).toBe(OPTIONS);
  });

  it('keeps remote results untouched because the server already filtered them', () => {
    expect(afFilterAutocompleteOptions(OPTIONS, 'zzz', 'remote')).toBe(OPTIONS);
  });

  it('resolves the selection from the page, then the provided option, then the remembered one', () => {
    const outside: AfAutocompleteOption = { value: 'deadlift', label: 'Peso muerto' };
    expect(afResolveAutocompleteSelection('press', OPTIONS, null, null)?.label).toBe('Press banca');
    expect(afResolveAutocompleteSelection('deadlift', OPTIONS, outside, null)).toBe(outside);
    expect(afResolveAutocompleteSelection('deadlift', OPTIONS, null, outside)).toBe(outside);
    expect(afResolveAutocompleteSelection('deadlift', OPTIONS, { value: 'x', label: 'X' }, null)).toBeNull();
    expect(afResolveAutocompleteSelection('', OPTIONS, outside, outside)).toBeNull();
  });

  it('offers creation only when allowed and nothing already has that exact name', () => {
    expect(afAutocompleteCanCreate(false, 'Nuevo', OPTIONS)).toBe(false);
    expect(afAutocompleteCanCreate(true, 'Nuevo', OPTIONS)).toBe(true);
    expect(afAutocompleteCanCreate(true, 'press BANCA ', OPTIONS)).toBe(false);
    expect(afAutocompleteCanCreate(true, '', OPTIONS)).toBe(true);
    expect(afAutocompleteCreateText('Crear', ' Sentadilla ')).toBe('Crear «Sentadilla»');
    expect(afAutocompleteCreateText('Crear nuevo ejercicio', '')).toBe('Crear nuevo ejercicio');
  });

  it('moves the active index without wrapping', () => {
    expect(afAutocompleteNextIndex('ArrowDown', -1, 3)).toBe(0);
    expect(afAutocompleteNextIndex('ArrowDown', 2, 3)).toBe(2);
    expect(afAutocompleteNextIndex('ArrowUp', -1, 3)).toBe(2);
    expect(afAutocompleteNextIndex('ArrowUp', 0, 3)).toBe(0);
    expect(afAutocompleteNextIndex('Home', 2, 3)).toBe(0);
    expect(afAutocompleteNextIndex('End', 0, 3)).toBe(2);
    expect(afAutocompleteNextIndex('PageDown', -1, 20, 5)).toBe(4);
    expect(afAutocompleteNextIndex('PageDown', 18, 20, 5)).toBe(19);
    expect(afAutocompleteNextIndex('PageUp', 14, 20, 5)).toBe(9);
    expect(afAutocompleteNextIndex('PageUp', 0, 20, 5)).toBe(0);
    expect(afAutocompleteNextIndex('a', 0, 3)).toBeUndefined();
    expect(afAutocompleteNextIndex('ArrowDown', -1, 0)).toBeUndefined();
  });

  it('detects the end of the list with a threshold', () => {
    expect(afAutocompleteNearEnd({ scrollTop: 150, clientHeight: 40, scrollHeight: 200 }, 40)).toBe(true);
    expect(afAutocompleteNearEnd({ scrollTop: 100, clientHeight: 40, scrollHeight: 200 }, 40)).toBe(false);
    expect(afAutocompleteNearEnd({ scrollTop: 0, clientHeight: 200, scrollHeight: 120 }, 40)).toBe(true);
  });

  it('claims each page once per query and offset', () => {
    const guard = new AfAutocompletePageGuard();
    expect(guard.claim('sent', 20)).toBe(true);
    expect(guard.claim('sent', 20)).toBe(false);
    expect(guard.claim('sent', 40)).toBe(true);
    expect(guard.claim('press', 40)).toBe(true);
    guard.reset();
    expect(guard.claim('press', 40)).toBe(true);
  });

  it('debounces searches, trims them, honours the minimum length and skips repeats', () => {
    vi.useFakeTimers();
    const emitted: string[] = [];
    const scheduler = new AfAutocompleteSearchScheduler((query) => emitted.push(query));

    scheduler.schedule('s', 250, 2);
    vi.advanceTimersByTime(300);
    expect(emitted).toEqual([]);

    scheduler.schedule('se', 250, 2);
    scheduler.schedule('sen ', 250, 2);
    vi.advanceTimersByTime(249);
    expect(emitted).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(emitted).toEqual(['sen']);

    scheduler.schedule('sen', 250, 2);
    vi.advanceTimersByTime(250);
    expect(emitted).toEqual(['sen']);

    scheduler.emitNow('', 0);
    expect(emitted).toEqual(['sen', '']);
    expect(scheduler.lastQuery).toBe('');

    scheduler.schedule('press', 250, 0);
    scheduler.cancel();
    vi.advanceTimersByTime(500);
    expect(emitted).toEqual(['sen', '']);
  });
});
