import { describe, expect, it } from 'vitest';

import type { AfCalendarEvent } from '../types/calendar.types';

import { AF_CALENDAR_DEFAULT_LABELS } from './af-calendar-labels';
import {
  afCalendarEventDuration,
  afCalendarEventKey,
  afCalendarEventsOn,
  afCalendarMonthCells,
  afCalendarNavigate,
  afCalendarVisibleRange,
  afCalendarWeekLoad,
  type AfCalendarRangeOptions,
  afCalendarMonthWeeks,
} from './af-calendar-range';

const options: AfCalendarRangeOptions = {
  firstDay: 1,
  hiddenDays: [],
  labels: AF_CALENDAR_DEFAULT_LABELS,
  timeZone: 'America/Argentina/Buenos_Aires',
};

const event = (over: Partial<AfCalendarEvent> = {}): AfCalendarEvent => ({
  id: 'e1',
  date: '2026-08-12',
  start: '09:00',
  end: '10:30',
  kind: 'timed',
  title: 'Entrenamiento',
  colorToken: 'training',
  ...over,
});

describe('afCalendarVisibleRange', () => {
  it('uses a civil year including leap day, with an exclusive end', () => {
    const range = afCalendarVisibleRange('year', '2028-02-29', options);
    expect(range.days).toHaveLength(366);
    expect(range.start).toBe('2028-01-01');
    expect(range.end).toBe('2029-01-01');
    expect(afCalendarNavigate('year', '2028-02-29', 1, options)).toBe('2029-02-28');
  });

  it('keeps the same occurrence across Sunday and separates siblings in a series', () => {
    const span = event({ kind: 'all-day', date: '2026-08-16', endDate: '2026-08-18',
      seriesId: 'series', occurrenceId: 'one' });
    const [monday] = afCalendarEventsOn([span], '2026-08-17');
    expect(afCalendarEventKey(monday)).toBe(afCalendarEventKey(span));
    expect(afCalendarEventKey({ ...span, occurrenceId: 'two' })).not.toBe(afCalendarEventKey(span));
    expect(afCalendarEventsOn([span], '2026-08-18')).toEqual([]);
  });

  it('spans a single day', () => {
    const range = afCalendarVisibleRange('day', '2026-08-12', options);
    expect(range.days).toEqual(['2026-08-12']);
    expect(range.start).toBe('2026-08-12');
    expect(range.end).toBe('2026-08-13');
  });

  it('spans three days from the anchor, not from the week start', () => {
    const range = afCalendarVisibleRange('three-day', '2026-08-12', options);
    expect(range.days).toEqual(['2026-08-12', '2026-08-13', '2026-08-14']);
  });

  it('snaps the week to the configured first day', () => {
    const range = afCalendarVisibleRange('week', '2026-08-12', options);
    expect(range.days).toHaveLength(7);
    expect(range.days[0]).toBe('2026-08-10');
    expect(range.end).toBe('2026-08-17');
  });

  it('treats work-week as week plus implicit hidden days', () => {
    const range = afCalendarVisibleRange('work-week', '2026-08-12', options);
    expect(range.days).toEqual([
      '2026-08-10',
      '2026-08-11',
      '2026-08-12',
      '2026-08-13',
      '2026-08-14',
    ]);
    // The loading window still covers the full week — only rendering shrinks.
    expect(range.end).toBe('2026-08-17');
  });

  it('honours consumer hidden days on any view', () => {
    const range = afCalendarVisibleRange('week', '2026-08-12', { ...options, hiddenDays: [3] });
    expect(range.days).not.toContain('2026-08-12');
    expect(range.days).toHaveLength(6);
  });

  it('covers 42 cells in month view', () => {
    const range = afCalendarVisibleRange('month', '2026-08-12', options);
    expect(range.days).toHaveLength(42);
    expect(range.days[0]).toBe('2026-07-27');
  });

  it('carries the declared time zone through untouched', () => {
    expect(afCalendarVisibleRange('day', '2026-08-12', options).timeZone).toBe(
      'America/Argentina/Buenos_Aires',
    );
  });

  it('titles the range', () => {
    expect(afCalendarVisibleRange('day', '2026-08-12', options).title).toBe('Mié 12 Agosto 2026');
    expect(afCalendarVisibleRange('week', '2026-08-12', options).title).toBe('10–16 Agosto 2026');
    expect(afCalendarVisibleRange('month', '2026-08-12', options).title).toBe('Agosto 2026');
    expect(afCalendarVisibleRange('week', '2026-08-31', options).title).toBe('31 Ago – 6 Sep 2026');
  });
});

describe('afCalendarNavigate', () => {
  it('steps by the view span', () => {
    expect(afCalendarNavigate('day', '2026-08-12', 1, options)).toBe('2026-08-13');
    expect(afCalendarNavigate('three-day', '2026-08-12', 1, options)).toBe('2026-08-15');
    expect(afCalendarNavigate('week', '2026-08-12', -1, options)).toBe('2026-08-05');
    expect(afCalendarNavigate('work-week', '2026-08-12', 1, options)).toBe('2026-08-19');
    expect(afCalendarNavigate('month', '2026-08-12', 1, options)).toBe('2026-09-01');
  });

  it('normalises the month anchor so navigation is reversible', () => {
    // Conservar el dia del mes hacia que ida y vuelta no cerraran: desde el 31
    // de enero, avanzar daba el 28 de febrero y volver, el 28 de enero.
    const forward = afCalendarNavigate('month', '2026-01-31', 1, options);
    expect(forward).toBe('2026-02-01');
    expect(afCalendarNavigate('month', forward, -1, options)).toBe('2026-01-01');

    let anchor = '2026-01-15';
    for (let step = 0; step < 14; step += 1) anchor = afCalendarNavigate('month', anchor, 1, options);
    for (let step = 0; step < 14; step += 1) anchor = afCalendarNavigate('month', anchor, -1, options);
    expect(anchor).toBe('2026-01-01');
  });

  it('keeps the rendered month stable across a round trip from a short month', () => {
    const anchor = afCalendarNavigate(
      'month',
      afCalendarNavigate('month', '2026-03-31', -1, options),
      1,
      options,
    );
    expect(afCalendarVisibleRange('month', anchor, options).title).toBe('Marzo 2026');
  });
});

describe('afCalendarMonthCells', () => {
  it('returns six full weeks starting on the configured first day', () => {
    const cells = afCalendarMonthCells('2026-08-12', 1);
    expect(cells).toHaveLength(42);
    expect(cells[0]).toBe('2026-07-27');
    expect(cells[41]).toBe('2026-09-06');
  });
});

describe('event helpers', () => {
  it('filters by date and optionally by resource', () => {
    const events = [
      event({ id: 'a', resourceId: 'r1' }),
      event({ id: 'b', resourceId: 'r2' }),
      event({ id: 'c', date: '2026-08-13' }),
    ];
    expect(afCalendarEventsOn(events, '2026-08-12').map((e) => e.id)).toEqual(['a', 'b']);
    expect(afCalendarEventsOn(events, '2026-08-12', 'r2').map((e) => e.id)).toEqual(['b']);
  });

  it('includes a multi-day all-day event until its exclusive end date', () => {
    const multi = event({ kind: 'all-day', date: '2026-08-12', endDate: '2026-08-15' });
    expect(afCalendarEventsOn([multi], '2026-08-12')).toHaveLength(1);
    expect(afCalendarEventsOn([multi], '2026-08-14')).toHaveLength(1);
    expect(afCalendarEventsOn([multi], '2026-08-15')).toHaveLength(0);
  });

  it('measures duration and treats all-day as zero', () => {
    expect(afCalendarEventDuration(event())).toBe(90);
    expect(afCalendarEventDuration(event({ kind: 'all-day' }))).toBe(0);
  });

  it('sums minutes per day and normalises against the peak', () => {
    const load = afCalendarWeekLoad(
      [
        event({ id: 'a', date: '2026-08-10', start: '09:00', end: '11:00' }),
        event({ id: 'b', date: '2026-08-11', start: '09:00', end: '10:00' }),
        event({ id: 'c', date: '2026-08-11', kind: 'all-day' }),
      ],
      ['2026-08-10', '2026-08-11', '2026-08-12'],
    );
    expect(load.map((day) => day.minutes)).toEqual([120, 60, 0]);
    expect(load.map((day) => day.eventCount)).toEqual([1, 1, 0]);
    expect(load[0].intensity).toBe(1);
    expect(load[1].intensity).toBe(0.5);
  });
});

describe('afCalendarMonthWeeks', () => {
  it('uses four rows when the month fits exactly', () => {
    expect(afCalendarMonthWeeks('2027-02-10', 1)).toBe(4);
  });

  it('uses five rows for a month that spills into one extra week', () => {
    expect(afCalendarMonthWeeks('2026-12-06', 1)).toBe(5);
  });

  it('uses six rows only when the month really needs them', () => {
    expect(afCalendarMonthWeeks('2026-08-12', 1)).toBe(6);
  });

  it('follows the first day of the week', () => {
    expect(afCalendarMonthWeeks('2026-11-10', 1)).toBe(6);
    expect(afCalendarMonthWeeks('2026-11-10', 0)).toBe(5);
  });
});

describe('afCalendarVisibleRange month height', () => {
  it('renders only the weeks the month occupies', () => {
    // Seis filas fijas colgaban una semana entera del mes siguiente abajo de
    // casi todos los meses: un sexto de la superficie para algo ajeno al mes.
    expect(afCalendarVisibleRange('month', '2027-02-10', options).days).toHaveLength(28);
    expect(afCalendarVisibleRange('month', '2026-12-06', options).days).toHaveLength(35);
    expect(afCalendarVisibleRange('month', '2026-08-12', options).days).toHaveLength(42);
  });

  it('keeps the whole month inside the rendered grid', () => {
    for (const anchor of ['2027-02-10', '2026-12-06', '2026-08-12', '2026-11-10']) {
      const range = afCalendarVisibleRange('month', anchor, options);
      const month = anchor.slice(0, 7);
      const inMonth = range.days.filter((date) => date.startsWith(month));
      const daysInMonth = new Date(
        Number(anchor.slice(0, 4)),
        Number(anchor.slice(5, 7)),
        0,
      ).getDate();
      expect(inMonth).toHaveLength(daysInMonth);
    }
  });

  it('keeps start and end consistent with the rendered days', () => {
    const range = afCalendarVisibleRange('month', '2027-02-10', options);
    expect(range.start).toBe(range.days[0]);
    expect(range.end).toBe('2027-03-01');
  });
});

describe('rango compacto de AfCalendar', () => {
  const mobile = {...options, mobile:true};

  it('mantiene el paso semanal de Timeline en móvil', () => {
    expect(afCalendarNavigate('timeline', '2026-08-12', 1, mobile)).toBe('2026-08-19');
    expect(afCalendarNavigate('resource-timeline', '2026-08-12', -1, mobile)).toBe('2026-08-05');
  });

  it('carga la semana completa de la tira de Agenda y no pierde los días anteriores al ancla', () => {
    expect(afCalendarVisibleRange('agenda','2026-08-12',mobile)).toMatchObject({
      start:'2026-08-10',end:'2026-08-17',anchorDate:'2026-08-12',
    });
    expect(afCalendarVisibleRange('agenda','2026-08-12',options).start).toBe('2026-08-12');
  });

  it('avanza y retrocede por columnas visibles aunque haya un fin de semana y un feriado', () => {
    const config: AfCalendarRangeOptions = {...mobile, hiddenDays:[1]};
    const current = afCalendarVisibleRange('work-week','2026-08-14',config);
    expect(current.days).toEqual(['2026-08-14','2026-08-18','2026-08-19']);
    const next = afCalendarNavigate('work-week',current.anchorDate,1,config);
    expect(next).toBe('2026-08-20');
    expect(afCalendarNavigate('work-week',next,-1,config)).toBe(current.anchorDate);
    expect(current.end).toBe(next);
  });

  it('conserva la vista de recursos, cruza de año y acota el caso sin días hábiles', () => {
    expect(afCalendarVisibleRange('resources','2026-12-31',mobile)).toMatchObject({
      view:'resources',days:['2026-12-31','2027-01-01','2027-01-02'],
    });
    const none: AfCalendarRangeOptions = {...mobile,hiddenDays:[0,1,2,3,4,5,6]};
    expect(afCalendarVisibleRange('week','2026-12-31',none).days).toEqual([]);
    expect(afCalendarNavigate('week','2026-12-31',1,none)).toBe('2026-12-31');
  });
});
