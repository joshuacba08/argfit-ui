import type {
  AfCalendarAssignment,
  AfCalendarAvailabilityResult,
  AfCalendarBookingCheck,
  AfCalendarLocalAvailability,
  AfCalendarWindow,
} from '../types/calendar-booking.types';
import type { AfCalendarEvent, AfCalendarResource } from '../types/calendar.types';
import {
  afCalendarAddDays,
  afCalendarDayOfWeek,
  afCalendarParseCivilDate,
} from './af-calendar-date';
import { afCalendarInterval } from './af-calendar-mutation';

type Schedule = Pick<AfCalendarEvent, 'date' | 'start' | 'end' | 'endDate' | 'kind'>;
type Assigned = Pick<AfCalendarEvent, 'resourceId' | 'assignments'>;

/** La forma heredada solo puede duplicar una asignación de una unidad. */
export function afCalendarHasAssignmentConflict(item: Assigned): boolean {
  const { resourceId, assignments } = item;
  return (
    !!resourceId &&
    !!assignments &&
    (assignments.length !== 1 ||
      assignments[0].resourceId !== resourceId ||
      assignments[0].quantity !== 1)
  );
}

export function afCalendarAssignments(item: Assigned): readonly AfCalendarAssignment[] {
  return (
    item.assignments ?? (item.resourceId ? [{ resourceId: item.resourceId, quantity: 1 }] : [])
  );
}

export function afCalendarBookingWindow(event: Schedule): AfCalendarWindow {
  if (event.kind === 'all-day') {
    return {
      start: event.date + 'T00:00',
      end: (event.endDate ?? afCalendarAddDays(event.date, 1)) + 'T00:00',
    };
  }
  const interval = afCalendarInterval(event.date, event.start, event.end, '');
  return { start: interval.start, end: interval.end };
}

function validTime(time: string): boolean {
  return (
    /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) &&
    !!afCalendarParseCivilDate(time.slice(0, 10))
  );
}

function validWindow(span: AfCalendarWindow): boolean {
  return span.start < span.end && validTime(span.start) && validTime(span.end);
}

// Un instante civil puede tener cero o dos interpretaciones al cambiar el huso.
// Se prueban los desplazamientos a ambos lados del día, sin usar la zona del navegador.
function uniqueWallTime(time: string, formatter: Intl.DateTimeFormat): boolean {
  const wall = Date.parse(time + ':00Z');
  const format = (ms: number) => {
    const parts = Object.fromEntries(formatter.formatToParts(ms).map((p) => [p.type, p.value]));
    return (
      parts['year'] +
      '-' +
      parts['month'] +
      '-' +
      parts['day'] +
      'T' +
      parts['hour'] +
      ':' +
      parts['minute']
    );
  };
  const offsets = new Set(
    [-1, 0, 1].map((delta) => {
      const ms = wall + delta * 86400000;
      return Date.parse(format(ms) + ':00Z') - ms;
    }),
  );
  return [...offsets].filter((offset) => format(wall - offset) === time).length === 1;
}

function intersects(a: AfCalendarWindow, b: AfCalendarWindow): boolean {
  return a.start < b.end && b.start < a.end;
}

function contains(a: AfCalendarWindow, b: AfCalendarWindow): boolean {
  return a.start <= b.start && a.end >= b.end;
}

function windows(query: AfCalendarWindow, spans: readonly AfCalendarWindow[]): AfCalendarWindow[] {
  const points = new Set([query.start, query.end]);
  for (const { start, end } of spans) {
    if (start > query.start && start < query.end) points.add(start);
    if (end > query.start && end < query.end) points.add(end);
  }
  const sorted = [...points].sort();
  return sorted.slice(1).map((end, i) => ({ start: sorted[i], end }));
}

function openingHours(resource: AfCalendarResource, query: AfCalendarWindow): AfCalendarWindow[] {
  if (!resource.businessHours) return [query];
  const result: AfCalendarWindow[] = [];
  for (
    let date = afCalendarAddDays(query.start.slice(0, 10), -1);
    date <= query.end.slice(0, 10);
    date = afCalendarAddDays(date, 1)
  ) {
    for (const hours of resource.businessHours) {
      if (hours.days.includes(afCalendarDayOfWeek(date))) {
        result.push(
          afCalendarBookingWindow({ kind: 'timed', date, start: hours.start, end: hours.end }),
        );
      }
    }
  }
  return result;
}

function localUsage(
  { query, holdId }: AfCalendarBookingCheck,
  data: AfCalendarLocalAvailability,
  id: string,
) {
  const usage: (AfCalendarWindow & { quantity: number })[] = [];
  for (const event of data.events) {
    if (
      event.state === 'cancelled' ||
      (event.id === query.eventId &&
        event.occurrenceId === query.occurrenceId &&
        event.seriesId === query.seriesId)
    )
      continue;
    const allocated = afCalendarAssignments(event).filter((item) => item.resourceId === id);
    if (allocated.length)
      usage.push({
        ...afCalendarBookingWindow(event),
        quantity: allocated.reduce((n, item) => n + item.quantity, 0),
      });
  }
  for (const hold of data.holds ?? []) {
    if (hold.resourceId === id && (!holdId || hold.holdId !== holdId)) usage.push(hold);
  }
  return usage;
}

const unknown: AfCalendarAvailabilityResult = {
  status: 'unknown',
  message: 'Disponibilidad pendiente',
};
const invalid: AfCalendarAvailabilityResult = {
  status: 'invalid',
  message: 'Revisa los recursos y las cantidades',
};

/** Una sola fuente por consulta. Nunca deduce capacidad a partir de una grilla vacía. */
export function afCalendarCheckAvailability(
  check: AfCalendarBookingCheck,
): AfCalendarAvailabilityResult {
  const { query, availability: data, resources } = check;
  if (!validWindow(query)) return { status: 'invalid', message: 'Revisa la fecha y el intervalo' };
  const seen = new Set<string>();
  for (const { resourceId, quantity } of query.assignments) {
    const resource = resources.find((item) => item.id === resourceId);
    const capacity = resource?.capacity ?? 1;
    if (
      !resource ||
      seen.has(resourceId) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      !Number.isSafeInteger(capacity) ||
      quantity > capacity
    )
      return { ...invalid, resourceId };
    seen.add(resourceId);
  }
  if (!seen.size) return { status: 'available', message: 'Sin recursos' };
  if (!data) return unknown;
  if (data.mode === 'remote') {
    if (data.requestId !== query.requestId) return unknown;
    if (data.error) return { ...unknown, message: data.error };
  } else {
    if (query.timeZone !== data.timeZone || !validWindow(data) || !contains(data, query))
      return unknown;
    if (
      data.events.some(
        (event) =>
          event.state !== 'cancelled' &&
          afCalendarHasAssignmentConflict(event) &&
          intersects(afCalendarBookingWindow(event), query) &&
          (seen.has(event.resourceId!) || event.assignments!.some((a) => seen.has(a.resourceId))),
      )
    ) {
      return { ...unknown, message: 'El recurso y las asignaciones del evento no coinciden' };
    }
    try {
      const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: query.timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });
      if (![query.start, query.end].every((time) => uniqueWallTime(time, formatter))) {
        return { ...unknown, message: 'Hora ambigua o inexistente. Verifica la zona horaria.' };
      }
    } catch {
      return { ...invalid, message: 'Zona horaria no válida' };
    }
  }
  for (const { resourceId, quantity } of query.assignments) {
    const resource = resources.find((item) => item.id === resourceId)!;
    const capacity = resource.capacity ?? 1;
    const remote =
      data.mode === 'remote'
        ? data.slots.filter((slot) => slot.resourceId === resourceId && intersects(slot, query))
        : [];
    const usage = data.mode === 'local' ? localUsage(check, data, resourceId) : [];
    const blocks =
      data.mode === 'local'
        ? (data.blocks?.filter((b) => !b.resourceId || b.resourceId === resourceId) ?? [])
        : [];
    const hours = data.mode === 'local' ? openingHours(resource, query) : [query];
    const spans = [...remote, ...usage, ...blocks, ...hours];
    if (
      !spans.every(validWindow) ||
      usage.some((u) => !Number.isSafeInteger(u.quantity) || u.quantity < 1)
    )
      return unknown;
    for (const interval of windows(query, spans)) {
      let free = capacity;
      if (data.mode === 'remote') {
        const matches = remote.filter((slot) => contains(slot, interval));
        if (
          matches.length !== 1 ||
          !Number.isSafeInteger(matches[0].free) ||
          matches[0].free < 0 ||
          matches[0].free > capacity
        ) {
          return { ...unknown, resourceId, interval };
        }
        free = matches[0].free;
      } else if (
        blocks.some((b) => intersects(b, interval)) ||
        !hours.some((h) => contains(h, interval))
      ) {
        free = 0;
      } else {
        for (const item of usage) if (intersects(item, interval)) free -= item.quantity;
      }
      if (free < quantity) {
        const missing = quantity - Math.max(0, free);
        const day =
          query.start.slice(0, 10) === query.end.slice(0, 10)
            ? ''
            : interval.start.slice(0, 10) + ' ';
        return {
          status: 'blocked',
          resourceId,
          interval,
          missing,
          message:
            resource.title +
            ' · ' +
            day +
            interval.start.slice(11) +
            ' – ' +
            interval.end.slice(11) +
            (capacity === 1 ? ' · No disponible' : ' · Faltan ' + missing + ' de ' + quantity),
        };
      }
    }
  }
  return { status: 'available', message: 'Disponibilidad para todos los recursos' };
}
