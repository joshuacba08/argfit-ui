import type {
  AfCalendarDataset,
  AfCalendarExchangeFormat,
  AfCalendarImportReview,
} from '../types/calendar-exchange.types';
import type { AfCalendarEvent, AfCalendarResource } from '../types/calendar.types';
import { afCalendarEventKey } from './af-calendar-range';
import { afCalendarResourceTree } from './af-calendar-timeline';
import {
  afCalendarBookingWindow,
  afCalendarAssignments,
  afCalendarCheckAvailability,
} from './af-calendar-booking';
import { afCalendarPrepareEvents } from './af-calendar-display';
import { afCalendarExpandRecurrence } from './af-calendar-recurrence';
import { afCalendarAddDays } from './af-calendar-date';
import { readCsv, readIcs, writeCsv, writeIcs } from './af-calendar-codecs';
import { portableEvent, portableResource } from './af-calendar-portable';

function losses(format: AfCalendarExchangeFormat) {
  return format === 'json'
    ? ['Solo se incluyen campos propios autorizados. Se excluyen versiones y datos internos.']
    : [
        'Sin recursos, asignaciones, reglas de repetición ni campos propios.',
        ...(format === 'ics'
          ? ['Eventos simples en UTC o de día completo. Sin tipo, estado ni color.']
          : []),
      ];
}

export function afCalendarExport(format: AfCalendarExchangeFormat, data: AfCalendarDataset) {
  const { timeZone, metaKeys = [] } = data;
  const events = data.events.map((e) => portableEvent(e, metaKeys));
  const resources = data.resources?.map(portableResource) ?? [];
  afCalendarResourceTree(resources);
  if (format !== 'json' && events.some((e) => e.recurrence))
    throw new Error('Usa JSON para conservar las series o exporta ocurrencias resueltas.');
  const text =
    format === 'json'
      ? JSON.stringify({ version: 1, timeZone, events, resources }, null, 2)
      : format === 'csv'
        ? writeCsv(events, timeZone)
        : writeIcs(events, timeZone);
  return {
    format,
    text,
    warnings: losses(format),
    mime: { json: 'application/json', csv: 'text/csv', ics: 'text/calendar' }[format],
  };
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

function comparable(
  e: AfCalendarEvent,
  format: AfCalendarExchangeFormat,
  zone: string,
  keys: readonly string[],
) {
  if (format === 'ics') return writeIcs([e], zone).replace(/DTSTAMP:.*\r\n/, '');
  if (format === 'csv') return writeCsv([e], zone);
  return canonical({ ...portableEvent(e, keys), timeZone: e.timeZone ?? zone });
}

function reservation(
  event: AfCalendarEvent,
  byResource: ReadonlyMap<string, readonly AfCalendarEvent[]>,
  series: readonly AfCalendarEvent[],
  resources: readonly AfCalendarResource[],
  timeZone: string,
) {
  const assignments = afCalendarAssignments(event);
  if (!assignments.length || event.state === 'cancelled') return;
  const window = {
    timeZone,
    start: event.date,
    end: event.endDate ?? afCalendarAddDays(event.date, 2),
  };
  const [projected] = afCalendarPrepareEvents([event], window, timeZone);
  const span = afCalendarBookingWindow(projected);
  // Las excepciones pueden reasignar recursos. Solo las series requieren expansión.
  const relevant = new Set(series);
  for (const { resourceId } of assignments) {
    for (const item of byResource.get(resourceId) ?? []) {
      if (item.timeZone && item.timeZone !== timeZone) relevant.add(item);
      else {
        const other = afCalendarBookingWindow(item);
        if (other.start < span.end && span.start < other.end) relevant.add(item);
      }
    }
  }
  const events = afCalendarPrepareEvents(
    [...relevant],
    {
      timeZone,
      start: afCalendarAddDays(span.start.slice(0, 10), -1),
      end: afCalendarAddDays(span.end.slice(0, 10), 1),
    },
    timeZone,
    afCalendarExpandRecurrence,
  );
  const result = afCalendarCheckAvailability({
    query: { ...span, assignments, timeZone, requestId: 'import', typeId: event.type ?? '' },
    resources,
    availability: { mode: 'local', ...span, timeZone, events },
  });
  return result.status === 'available' ? undefined : result.message;
}

/** Propuesta aditiva. Nunca sobrescribe una identidad ni modifica los datos de la aplicación. */
export function afCalendarPreviewImport(
  format: AfCalendarExchangeFormat,
  text: string,
  data: AfCalendarDataset,
): AfCalendarImportReview {
  const { timeZone, metaKeys = [] } = data;
  const resources: AfCalendarResource[] = [],
    events: AfCalendarEvent[] = [];
  const errors: string[] = [],
    conflicts: string[] = [],
    duplicates: string[] = [];
  const warnings = new Set(losses(format));
  const message = (e: unknown) => (e instanceof Error ? e.message : 'Archivo no válido.');
  try {
    text = text.replace(/^\uFEFF/, '');
    const source =
      format === 'json'
        ? JSON.parse(text)
        : {
            version: 1,
            timeZone,
            resources: [],
            events: format === 'csv' ? readCsv(text) : readIcs(text, timeZone, warnings),
          };
    if (
      source?.version !== 1 ||
      typeof source.timeZone !== 'string' ||
      !Array.isArray(source.resources) ||
      !Array.isArray(source.events)
    )
      throw new Error('Se requiere Calendar JSON versión 1.');
    new Intl.DateTimeFormat('en', { timeZone: source.timeZone });
    if (source.timeZone !== timeZone && format === 'json')
      warnings.add('Se conservan los horarios originales de ' + source.timeZone + '.');
    const known = new Map(data.resources?.map((r) => [r.id, r]));
    for (const item of source.resources) {
      const r = portableResource(item);
      const current = known.get(r.id);
      if (current)
        (canonical(portableResource(current)) === canonical(r) ? duplicates : conflicts).push(
          'Recurso · ' + r.title,
        );
      else {
        resources.push(r);
        known.set(r.id, r);
      }
    }
    const leaves = afCalendarResourceTree([...known.values()])
      .filter((n) => !n.group)
      .map((n) => n.resource);
    const identities = new Map(data.events.map((e) => [afCalendarEventKey(e), e]));
    const byResource = new Map<string, AfCalendarEvent[]>();
    const series: AfCalendarEvent[] = [];
    function index(event: AfCalendarEvent) {
      if (event.recurrence && !event.occurrenceId) {
        series.push(event);
        return;
      }
      for (const { resourceId } of afCalendarAssignments(event)) {
        const entries = byResource.get(resourceId) ?? [];
        entries.push(event);
        byResource.set(resourceId, entries);
      }
    }
    data.events.forEach(index);
    for (const [i, item] of source.events.entries()) {
      try {
        const e = portableEvent(
          source.timeZone !== timeZone && item.timeZone === undefined
            ? { ...item, timeZone: source.timeZone }
            : item,
          metaKeys,
        );
        const key = afCalendarEventKey(e),
          current = identities.get(key);
        if (current) {
          const same =
            comparable(current, format, timeZone, metaKeys) ===
            comparable(e, format, timeZone, metaKeys);
          (same ? duplicates : conflicts).push(e.title);
          continue;
        }
        if (e.recurrence) warnings.add('La aplicación debe validar la serie completa al guardar.');
        const reason = reservation(e, byResource, series, leaves, timeZone);
        if (reason) conflicts.push(e.title + ' · ' + reason);
        else {
          identities.set(key, e);
          events.push(e);
          index(e);
        }
      } catch (error) {
        errors.push('Evento ' + (i + 1) + ' · ' + message(error));
      }
    }
  } catch (error) {
    errors.push(message(error));
  }
  return { events, resources, duplicates, conflicts, errors, warnings: [...warnings] };
}
