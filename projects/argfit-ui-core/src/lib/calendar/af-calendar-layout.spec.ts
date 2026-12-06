import { describe, expect, it } from 'vitest';

import type { AfCalendarEvent } from '../types/calendar.types';

import {
  afCalendarAllDayLanes,
  afCalendarBoundaryGroups,
  afCalendarLayoutDay,
  afCalendarMonthOverflow,
  afCalendarNormalizeBounds,
} from './af-calendar-layout';
import { AF_CALENDAR_DEFAULT_LABELS } from './af-calendar-labels';

const bounds = { minMinutes: 420, maxMinutes: 1320 };

const event = (id: string, start: string, end: string, over: Partial<AfCalendarEvent> = {}): AfCalendarEvent => ({
  id,
  date: '2026-08-12',
  start,
  end,
  kind: 'timed',
  title: id,
  colorToken: 'training',
  ...over,
});

describe('afCalendarLayoutDay', () => {
  it('gives a lone event the full width', () => {
    const [laid] = afCalendarLayoutDay([event('a', '09:00', '10:00')], bounds);
    expect(laid.column).toBe(0);
    expect(laid.columns).toBe(1);
    expect(laid.topMinutes).toBe(540);
    expect(laid.durationMinutes).toBe(60);
  });

  it('splits overlapping events into columns', () => {
    const laid = afCalendarLayoutDay(
      [event('a', '09:00', '11:00'), event('b', '10:00', '12:00')],
      bounds,
    );
    expect(laid.map((item) => item.column)).toEqual([0, 1]);
    expect(laid.every((item) => item.columns === 2)).toBe(true);
  });

  it('reuses a column once the previous event has ended', () => {
    const laid = afCalendarLayoutDay(
      [
        event('a', '09:00', '10:00'),
        event('b', '09:30', '11:00'),
        event('c', '10:00', '11:00'),
      ],
      bounds,
    );
    // a and c share column 0 because a ends exactly when c starts (exclusive end).
    expect(laid.find((item) => item.event.id === 'c')?.column).toBe(0);
    expect(laid.every((item) => item.columns === 2)).toBe(true);
  });

  it('starts a new cluster when there is no overlap, so width is not wasted', () => {
    const laid = afCalendarLayoutDay(
      [event('a', '09:00', '10:00'), event('b', '10:00', '11:00'), event('c', '10:15', '11:00')],
      bounds,
    );
    expect(laid.find((item) => item.event.id === 'a')?.columns).toBe(1);
    expect(laid.find((item) => item.event.id === 'b')?.columns).toBe(2);
  });

  it('is deterministic for identical intervals', () => {
    const input = [event('b', '09:00', '10:00'), event('a', '09:00', '10:00')];
    const first = afCalendarLayoutDay(input, bounds).map((item) => item.event.id);
    const second = afCalendarLayoutDay([...input].reverse(), bounds).map((item) => item.event.id);
    expect(first).toEqual(['a', 'b']);
    expect(second).toEqual(first);
  });

  it('drops all-day events and events outside the bounds', () => {
    const laid = afCalendarLayoutDay(
      [
        event('allday', '00:00', '00:00', { kind: 'all-day' }),
        event('early', '05:00', '06:00'),
        event('late', '23:00', '24:00'),
        event('inside', '09:00', '10:00'),
      ],
      bounds,
    );
    expect(laid.map((item) => item.event.id)).toEqual(['inside']);
  });

  it('clips events that cross a bound but keeps them reachable', () => {
    const [laid] = afCalendarLayoutDay([event('a', '06:00', '08:00')], bounds);
    expect(laid.topMinutes).toBe(420);
    expect(laid.durationMinutes).toBe(60);
  });

  it('identifies both clipped edges and groups a session that begins after the grid', () => {
    const overnight = event('overnight', '23:45', '01:45');
    const wholeDay = event('extended', '00:00', '23:59');
    const before = event('before', '06:00', '07:00');
    const events = [overnight, wholeDay, before];
    expect(afCalendarLayoutDay(events, bounds)).toMatchObject([
      { event: wholeDay, startsBeforeGrid: true, endsAfterGrid: true },
    ]);
    expect(afCalendarBoundaryGroups(events, bounds, AF_CALENDAR_DEFAULT_LABELS)).toMatchObject([
      { edge: 'before', label: 'Antes de las 07:00 (1)', events: [before] },
      { edge: 'after', label: 'Después de las 22:00 (1)', events: [overnight] },
    ]);
  });
});

describe('afCalendarMonthOverflow', () => {
  it('shows everything when it fits', () => {
    const result = afCalendarMonthOverflow([event('a', '09:00', '10:00')], 3);
    expect(result.visible).toHaveLength(1);
    expect(result.overflowCount).toBe(0);
  });

  it('reserves a slot for the overflow link', () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
      event(id, `0${index + 8}:00`, `0${index + 9}:00`),
    );
    const result = afCalendarMonthOverflow(events, 3);
    expect(result.visible.map((e) => e.id)).toEqual(['a', 'b']);
    expect(result.overflowCount).toBe(3);
  });

  it('orders all-day events before timed ones', () => {
    const result = afCalendarMonthOverflow(
      [event('timed', '09:00', '10:00'), event('allday', '00:00', '00:00', { kind: 'all-day' })],
      3,
    );
    expect(result.visible.map((e) => e.id)).toEqual(['allday', 'timed']);
  });
});

describe('afCalendarNormalizeBounds', () => {
  it('keeps a well formed range as is', () => {
    expect(afCalendarNormalizeBounds('07:00', '22:00')).toEqual({
      minMinutes: 420,
      maxMinutes: 1320,
    });
  });

  it('orders an inverted range instead of leaving the grid without height', () => {
    expect(afCalendarNormalizeBounds('22:00', '07:00')).toEqual({
      minMinutes: 420,
      maxMinutes: 1320,
    });
  });

  it('guarantees at least one band when both ends match', () => {
    const bounds = afCalendarNormalizeBounds('09:00', '09:00');
    expect(bounds.maxMinutes - bounds.minMinutes).toBeGreaterThan(0);
  });

  it('clamps out of range values to the civil day', () => {
    const bounds = afCalendarNormalizeBounds('nope', '48:00');
    expect(bounds.minMinutes).toBe(0);
    expect(bounds.maxMinutes).toBe(24 * 60);
  });

  it('never produces a range a timed event cannot occupy', () => {
    const bounds = afCalendarNormalizeBounds('24:00', '24:00');
    expect(bounds.minMinutes).toBeLessThan(bounds.maxMinutes);
    expect(bounds.maxMinutes).toBeLessThanOrEqual(24 * 60);
  });
});

describe('afCalendarLayoutDay across midnight', () => {
  it('keeps an occurrence that crosses midnight instead of dropping it', () => {
    // El filtro comparaba el fin crudo contra el inicio de la grilla: 02:00 es
    // menor que 07:00, asi que un entrenamiento nocturno desaparecia entero.
    const laid = afCalendarLayoutDay([event('night', '21:00', '02:00')], bounds);

    expect(laid).toHaveLength(1);
    expect(laid[0].topMinutes).toBe(1260);
    expect(laid[0].durationMinutes).toBe(bounds.maxMinutes - 1260);
  });

  it('lays a midnight crossing occurrence beside the ones it overlaps', () => {
    const laid = afCalendarLayoutDay(
      [event('night', '21:00', '01:00'), event('late', '20:30', '21:30')],
      bounds,
    );

    expect(laid).toHaveLength(2);
    expect(laid.every((item) => item.columns === 2)).toBe(true);
  });

  it('still renders a zero length occurrence', () => {
    const laid = afCalendarLayoutDay([event('spot', '09:00', '09:00')], bounds);

    expect(laid).toHaveLength(1);
    expect(laid[0].durationMinutes).toBeGreaterThan(0);
  });
});

describe('afCalendarAllDayLanes', () => {
  const week = [
    '2026-08-10',
    '2026-08-11',
    '2026-08-12',
    '2026-08-13',
    '2026-08-14',
    '2026-08-15',
    '2026-08-16',
  ];
  const allDay = (id: string, date: string, endDate: string): AfCalendarEvent => ({
    id,
    date,
    endDate,
    start: '00:00',
    end: '24:00',
    kind: 'all-day',
    title: id,
    colorToken: 'training',
  });

  it('turns a multi-day occurrence into one spanning segment', () => {
    const { segments } = afCalendarAllDayLanes(
      [allDay('trip', '2026-08-11', '2026-08-14')],
      week,
    );
    expect(segments).toHaveLength(1);
    expect(segments[0].startIndex).toBe(1);
    expect(segments[0].span).toBe(3);
    expect(segments[0].continuesBefore).toBe(false);
    expect(segments[0].continuesAfter).toBe(false);
  });

  it('marks both ends when the occurrence outlives the visible range', () => {
    const [segment] = afCalendarAllDayLanes(
      [allDay('season', '2026-08-01', '2026-09-01')],
      week,
    ).segments;
    expect(segment.startIndex).toBe(0);
    expect(segment.span).toBe(7);
    expect(segment.continuesBefore).toBe(true);
    expect(segment.continuesAfter).toBe(true);
  });

  it('treats a single day as a one-column segment', () => {
    const [segment] = afCalendarAllDayLanes(
      [allDay('match', '2026-08-15', '2026-08-16')],
      week,
    ).segments;
    expect(segment.span).toBe(1);
    expect(segment.continuesBefore).toBe(false);
    expect(segment.continuesAfter).toBe(false);
  });

  it('defaults a missing endDate to a single day', () => {
    const { segments } = afCalendarAllDayLanes(
      [
        {
          id: 'solo',
          date: '2026-08-12',
          start: '00:00',
          end: '24:00',
          kind: 'all-day',
          title: 'solo',
          colorToken: 'training',
        },
      ],
      week,
    );
    expect(segments[0].span).toBe(1);
  });

  it('splits across a hidden day instead of spanning a column that is not there', () => {
    // Sin sábado ni domingo: una barra continua afirmaría que ocupa una
    // columna que no está en pantalla.
    const { segments } = afCalendarAllDayLanes(
      [allDay('trip', '2026-08-10', '2026-08-15')],
      [week[0], week[1], week[4]],
    );
    expect(segments).toHaveLength(2);
    expect(segments[0].span).toBe(2);
    expect(segments[0].continuesAfter).toBe(true);
    expect(segments[1].startIndex).toBe(2);
    expect(segments[1].span).toBe(1);
    expect(segments[1].continuesBefore).toBe(true);
  });

  it('stacks overlapping occurrences in separate lanes', () => {
    const { segments, laneCount } = afCalendarAllDayLanes(
      [
        allDay('a', '2026-08-10', '2026-08-14'),
        allDay('b', '2026-08-11', '2026-08-13'),
        allDay('c', '2026-08-12', '2026-08-13'),
      ],
      week,
    );
    expect(laneCount).toBe(3);
    expect(segments.map((segment) => segment.lane)).toEqual([0, 1, 2]);
  });

  it('reuses a lane once the previous occurrence ended', () => {
    const { segments, laneCount } = afCalendarAllDayLanes(
      [allDay('a', '2026-08-10', '2026-08-12'), allDay('b', '2026-08-12', '2026-08-14')],
      week,
    );
    expect(laneCount).toBe(1);
    expect(segments.every((segment) => segment.lane === 0)).toBe(true);
  });

  it('puts the longer bar on the top lane', () => {
    const { segments } = afCalendarAllDayLanes(
      [allDay('short', '2026-08-10', '2026-08-11'), allDay('long', '2026-08-10', '2026-08-15')],
      week,
    );
    expect(segments.find((segment) => segment.event.id === 'long')?.lane).toBe(0);
    expect(segments.find((segment) => segment.event.id === 'short')?.lane).toBe(1);
  });

  it('ignores timed events and occurrences outside the range', () => {
    const { segments, laneCount } = afCalendarAllDayLanes(
      [event('timed', '09:00', '10:00'), allDay('past', '2026-07-01', '2026-07-05')],
      week,
    );
    expect(segments).toEqual([]);
    expect(laneCount).toBe(0);
  });

  it('drops an occurrence whose end is not after its start', () => {
    const { segments } = afCalendarAllDayLanes(
      [allDay('broken', '2026-08-12', '2026-08-12')],
      week,
    );
    expect(segments).toEqual([]);
  });
});
