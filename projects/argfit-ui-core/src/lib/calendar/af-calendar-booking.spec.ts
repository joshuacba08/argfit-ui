import type {
  AfCalendarBookingCheck,
  AfCalendarLocalAvailability,
} from '../types/calendar-booking.types';
import type { AfCalendarEvent } from '../types/calendar.types';
import { afCalendarBookingWindow, afCalendarCheckAvailability } from './af-calendar-booking';
import { afCalendarEventsOn } from './af-calendar-range';

const date = '2026-08-12';
const query = {
  requestId: 'q1',
  typeId: 'training',
  timeZone: 'Europe/Madrid',
  start: date + 'T10:00',
  end: date + 'T11:00',
  assignments: [
    { resourceId: 'room', quantity: 1 },
    { resourceId: 'band', quantity: 6 },
  ],
};
const resources = [
  { id: 'room', title: 'Sala' },
  { id: 'band', title: 'Pulsómetros', capacity: 10 },
];
const base: AfCalendarLocalAvailability = {
  mode: 'local',
  start: query.start,
  end: query.end,
  timeZone: query.timeZone,
  events: [],
};
const item: AfCalendarEvent = {
  id: 'x',
  date,
  start: '10:30',
  end: '11:30',
  kind: 'timed',
  colorToken: 'neutral',
  title: 'Clase',
  assignments: query.assignments,
};
const check = (data: Partial<AfCalendarBookingCheck> = {}) =>
  afCalendarCheckAvailability({ resources, query, availability: base, ...data });

describe('Disponibilidad de Calendar', () => {
  it('proyecta una sola ocurrencia en dos recursos', () => {
    for (const key of ['room', 'band', undefined])
      expect(afCalendarEventsOn([item], date, key)).toEqual([item]);
    expect(afCalendarEventsOn([item], date, 'other')).toEqual([]);
  });
  it('aplica límites exclusivos y conserva las fechas civiles', () => {
    expect(afCalendarBookingWindow({ ...item, start: '23:30', end: '00:30' }).end).toBe(
      '2026-08-13T00:30',
    );
    expect(afCalendarBookingWindow({ ...item, kind: 'all-day' }).end).toBe('2026-08-13T00:00');
    expect(check({ availability: { ...base, events: [{ ...item, start: '11:00' }] } }).status).toBe(
      'available',
    );
  });
  it('indica el tramo y la cantidad faltante sin sumar franjas contiguas', () => {
    const availability = {
      ...base,
      events: [
        {
          ...item,
          id: 'a',
          start: '09:30',
          end: '10:30',
          assignments: [{ resourceId: 'band', quantity: 4 }],
        },
        { ...item, assignments: [{ resourceId: 'band', quantity: 6 }] },
      ],
    };
    expect(check({ availability })).toMatchObject({
      status: 'blocked',
      missing: 2,
      resourceId: 'band',
      interval: { start: date + 'T10:30' },
    });
    expect(
      check({
        availability,
        query: { ...query, assignments: [{ resourceId: 'band', quantity: 4 }] },
      }).status,
    ).toBe('available');
  });
  it('solo admite ambas representaciones cuando describen la misma unidad', () => {
    const legacy = { ...item, resourceId: 'room' };
    const status = (quantity: number) =>
      check({
        availability: {
          ...base,
          events: [{ ...legacy, assignments: [{ resourceId: 'room', quantity }] }],
        },
      }).status;
    expect(status(1)).toBe('blocked');
    expect(status(2)).toBe('unknown');
    expect(check({ availability: { ...base, events: [legacy] } }).status).toBe('unknown');
  });

  it('respeta horarios laborables y bloqueos parciales', () => {
    expect(
      check({
        resources: [
          { ...resources[0], businessHours: [{ days: [3], start: '09:00', end: '10:45' }] },
          resources[1],
        ],
      }).status,
    ).toBe('blocked');
    expect(
      check({
        availability: { ...base, blocks: [{ start: date + 'T10:12', end: date + 'T10:24' }] },
      }).status,
    ).toBe('blocked');
  });
  it('excluye solo la ocurrencia y la retención propias', () => {
    const availability = {
      ...base,
      events: [item],
      holds: [{ ...query, resourceId: 'band', quantity: 5, holdId: 'h' }],
    };
    const own = { ...query, eventId: 'x' };
    expect(check({ availability, query: own, holdId: 'h' }).status).toBe('available');
    expect(check({ availability, query: own }).status).toBe('blocked');
    expect(
      check({ availability, query: { ...own, occurrenceId: 'other' }, holdId: 'h' }).status,
    ).toBe('blocked');
  });
  it('no presupone disponibilidad si faltan datos o son de otra consulta', () => {
    const remote = {
      mode: 'remote' as const,
      requestId: 'q1',
      slots: resources.map((r) => ({ ...query, resourceId: r.id, free: r.capacity ?? 1 })),
    };
    expect(check({ availability: remote }).status).toBe('available');
    expect(check({ availability: { ...remote, pending: true } })).toMatchObject({
      status: 'unknown', pending: true,
    });
    expect(check({ availability: { ...remote, requestId: 'old', pending: true } }).pending).toBeUndefined();
    expect(check({ availability: { ...remote, requestId: 'old' } }).status).toBe('unknown');
    expect(check({ availability: { ...remote, slots: remote.slots.slice(1) } }).status).toBe(
      'unknown',
    );
    expect(check({ availability: { ...base, end: date + 'T10:59' } }).status).toBe('unknown');
    expect(check({ availability: undefined }).status).toBe('unknown');
  });
  it('evita confirmar horas duplicadas o inexistentes en horario estacional', () => {
    for (const day of ['2026-03-29', '2026-10-25']) {
      const span = { start: day + 'T02:15', end: day + 'T03:30' };
      expect(
        check({ query: { ...query, ...span }, availability: { ...base, ...span } }).status,
      ).toBe('unknown');
    }
  });
  it('rechaza cantidades inválidas y selecciones duplicadas', () => {
    for (const quantity of [0, -1, 1.5, 11])
      expect(
        check({ query: { ...query, assignments: [{ resourceId: 'band', quantity }] } }).status,
      ).toBe('invalid');
    expect(
      check({ query: { ...query, assignments: [...query.assignments, query.assignments[0]] } })
        .status,
    ).toBe('invalid');
  });
});
