import { describe, expect, it } from 'vitest';
import type { AfCalendarEvent, AfCalendarResource } from '../types/calendar.types';
import { afCalendarExport, afCalendarPreviewImport } from './af-calendar-exchange';
import { afCalendarPrintModel } from './af-calendar-print';
import { afCalendarExpandRecurrence } from './af-calendar-recurrence';

const base: AfCalendarEvent = {
  id: 'a',
  date: '2026-08-12',
  start: '22:00',
  end: '01:00',
  kind: 'timed',
  title: 'Campo',
  colorToken: 'training',
};
const resources: AfCalendarResource[] = [
  { id: 'g', title: 'Sede' },
  { id: 'r', parentId: 'g', title: 'Pista', capacity: 3 },
];
const empty = { timeZone: 'UTC', events: [], metaKeys: ['load', 'plan', 'holdId', '_internal'] };
const session = {
  ...base,
  assignments: [{ resourceId: 'r', quantity: 2 }],
  meta: { load: 7, plan: { name: 'A', token: 'private' }, holdId: 'private', _internal: true },
  sourceVersion: 'private',
};
const data = { ...empty, events: [session], resources };
const json = afCalendarExport('json', data).text;

describe('Calendar · intercambio controlado', () => {
  it('conserva campos públicos, cantidades y jerarquía, sin credenciales ni versiones', () => {
    expect(json).not.toMatch(/private|sourceVersion|_internal|holdId/);
    const review = afCalendarPreviewImport('json', json, empty);
    expect(review.errors).toEqual([]);
    expect(review.events).toMatchObject([
      { assignments: session.assignments, meta: { load: 7, plan: { name: 'A' } } },
    ]);
    expect(review.resources).toMatchObject(resources);
    expect(afCalendarExport('json', { ...data, metaKeys: [] }).text).not.toContain('"meta"');
    const again = afCalendarPreviewImport('json', json, data);
    expect(again.events).toHaveLength(0);
    expect(again.resources).toHaveLength(0);
    expect(again.duplicates).toHaveLength(3);
  });
  it('conserva series y filtra también las excepciones', () => {
    const recurrence = {
      rrule: 'FREQ=WEEKLY;COUNT=3',
      exDates: ['2026-08-19'],
      exceptions: {
        '2026-08-26': {
          title: 'Revisión',
          sourceVersion: 'private',
          meta: { load: 3, token: 'private' },
        },
      },
    };
    const text = afCalendarExport('json', { ...empty, events: [{ ...base, recurrence }] }).text;
    expect(text).not.toContain('private');
    expect(
      afCalendarPreviewImport('json', text, empty).events[0].recurrence?.exceptions?.['2026-08-26'],
    ).toEqual({ title: 'Revisión', meta: { load: 3 } });
    for (const f of ['ics', 'csv'] as const)
      expect(() => afCalendarExport(f, { ...empty, events: [{ ...base, recurrence }] })).toThrow();
  });
  it('distingue conflictos de identidad y capacidad, incluso dentro del archivo', () => {
    const edited = afCalendarPreviewImport('json', json, {
      ...data,
      events: [{ ...session, title: 'Otro' }],
    });
    expect(edited.conflicts).toEqual(['Campo']);
    const other = { ...session, id: 'b' };
    const batch = afCalendarExport('json', { ...data, events: [session, other] });
    expect(afCalendarPreviewImport('json', batch.text, empty).conflicts[0]).toContain('Pista');
    expect(afCalendarPreviewImport('json', json, { ...data, events: [other] }).events).toEqual([]);
    expect(
      afCalendarPreviewImport('json', json, {
        ...data,
        events: [{ ...other, date: '2026-08-13', start: '01:00', end: '02:00' }],
      }).conflicts,
    ).toEqual([]);
  });
  it('rechaza versiones, ciclos, fechas imposibles y asignaciones malformadas', () => {
    for (const bad of [
      '{',
      json.replace('"version": 1', '"version": 2'),
      json.replace('2026-08-12', '2026-02-30'),
      json.replace('"parentId": "g"', '"parentId": "r"'),
      json.replace('"quantity": 2', '"quantity": -1'),
    ])
      expect(afCalendarPreviewImport('json', bad, empty).errors.length).toBeGreaterThan(0);
  });
  it('CSV escapa fórmulas y respeta comillas, saltos, ocurrencias y zona de origen', () => {
    const first = {
      ...base,
      title: '  =A1,"B"\nC',
      subtitle: "'texto",
      seriesId: 's',
      occurrenceId: '1',
    };
    const current = { ...empty, events: [first, { ...first, occurrenceId: '2' }] };
    const file = afCalendarExport('csv', current);
    expect(file.text).toContain("'  =A1,");
    expect(afCalendarPreviewImport('csv', file.text, empty).events).toMatchObject(current.events);
    expect(afCalendarPreviewImport('csv', file.text, current).duplicates).toHaveLength(2);
    expect(afCalendarPreviewImport('csv', file.text + '"bad', empty).errors).toHaveLength(1);
    expect(file.warnings[0]).toContain('asignaciones');
  });
  it('ICS usa UTC, escapa texto, pliega por octeto y conserva el día final exclusivo', () => {
    const current = {
      ...data,
      timeZone: 'America/Argentina/Buenos_Aires',
      events: [
        { ...base, title: '🚴 Entrenamiento;\\,\n'.repeat(8) },
        { ...base, id: 'b', kind: 'all-day' as const, endDate: '2026-08-16' },
      ],
    };
    const file = afCalendarExport('ics', current);
    expect(file.text).toContain('DTSTART:20260813T010000Z');
    expect(file.text).toContain('DTEND;VALUE=DATE:20260816');
    expect(
      file.text.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75),
    ).toBe(true);
    const review = afCalendarPreviewImport('ics', file.text, { ...current, events: [] });
    expect(review.errors).toEqual([]);
    expect(review.events[0]).toMatchObject({
      date: base.date,
      title: current.events[0].title,
      start: '22:00',
      end: '01:00',
    });
    expect(review.events[1].endDate).toBe('2026-08-16');
    expect(afCalendarPreviewImport('ics', file.text, current).duplicates).toHaveLength(2);
    expect(
      afCalendarPreviewImport('ics', file.text.replace('DTSTAMP:', 'RRULE:'), empty).errors,
    ).toHaveLength(1);
  });
  it('impide exportar un intervalo horario que no podría reimportar como ICS', () => {
    expect(() =>
      afCalendarExport('ics', {
        ...empty,
        events: [{ ...base, start: '00:00', end: '24:00' }],
      }),
    ).toThrow(/24 horas/);
  });

  it('respeta la asignación de una excepción incluso si la serie no tiene recursos', () => {
    const series = {
      ...base,
      id: 'other',
      date: '2026-08-05',
      recurrence: {
        rrule: 'FREQ=WEEKLY',
        exceptions: { '2026-08-12': { assignments: session.assignments } },
      },
    };
    const review = afCalendarPreviewImport('json', json, { ...data, events: [series] });
    expect(review.conflicts[0]).toContain('Pista');
  });

  it('rechaza un instante local ambiguo al generar ICS', () => {
    expect(() =>
      afCalendarExport('ics', {
        ...data,
        timeZone: 'America/New_York',
        events: [{ ...base, date: '2026-11-01', start: '01:30', end: '02:30' }],
      }),
    ).toThrow(/ambigua/);
  });
});

describe('Calendar · impresión sin dependencia del viewport', () => {
  const range = { ...data, start: '2026-08-13', end: '2026-08-14', resourceId: 'g' };
  it('incluye eventos nocturnos y todos los descendientes aunque no estén montados', () => {
    const events = Array.from({ length: 405 }, (_, i) => ({ ...session, id: String(i) }));
    const print = afCalendarPrintModel({ ...range, events: [...events, base] });
    expect(print.rows).toHaveLength(405);
    expect(print.rows[404].resources).toEqual(['Pista × 2']);
    expect(afCalendarPrintModel({ ...range, hiddenDays: [4] }).rows).toHaveLength(0);
    expect(
      afCalendarPrintModel({ ...range, events: [{ ...session, end: '24:00' }] }).rows,
    ).toHaveLength(0);
  });
  it('expande fuera de la fecha de origen y convierte antes de filtrar', () => {
    const result = afCalendarPrintModel({
      ...range,
      displayZone: 'Asia/Tokyo',
      recurrence: afCalendarExpandRecurrence,
      events: [{ ...session, date: '2026-08-05', recurrence: { rrule: 'FREQ=WEEKLY' } }],
    });
    expect(result.rows[0].start).toBe('2026-08-13T07:00');
    expect(() => afCalendarPrintModel({ ...range, end: range.start })).toThrow();
  });
});
