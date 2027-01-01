import type { AfCalendarPrintOptions } from '../types/calendar-exchange.types';
import { afCalendarAssignments, afCalendarBookingWindow } from './af-calendar-booking';
import {
  afCalendarParseCivilDate,
  afCalendarDayOfWeek,
  afCalendarDiffDays,
  afCalendarAddDays,
} from './af-calendar-date';
import { afCalendarPrepareEvents } from './af-calendar-display';
import { afCalendarResourceTree, afCalendarResourceSlice } from './af-calendar-timeline';

/** Una fila por ocurrencia, independiente de las filas o columnas montadas. */
export function afCalendarPrintModel(data: AfCalendarPrintOptions) {
  const { start, end, hiddenDays = [], resourceId } = data;
  if (
    !afCalendarParseCivilDate(start) ||
    !afCalendarParseCivilDate(end) ||
    start >= end ||
    afCalendarDiffDays(start, end) > 366
  )
    throw new Error('Elige un intervalo de 1 a 366 días.');
  const timeZone = data.displayZone ?? data.timeZone;
  const nodes = afCalendarResourceTree(data.resources ?? []);
  const names = new Map(nodes.map((n) => [n.resource.id, n.resource.title]));
  if (resourceId && !names.has(resourceId)) throw new Error('Revisa el recurso seleccionado.');
  const allowed = new Set(
    afCalendarResourceSlice(nodes, resourceId ?? '', []).map((n) => n.resource.id),
  );
  // El motor usa la fecha de inicio. Una sesión nocturna puede comenzar la víspera.
  const items = afCalendarPrepareEvents(
    data.events,
    { start: afCalendarAddDays(start, -1), end, timeZone },
    data.timeZone,
    data.recurrence,
  );
  const rows = items
    .flatMap((event) => {
      const assignments = afCalendarAssignments(event);
      if (resourceId && !assignments.some((a) => allowed.has(a.resourceId))) return [];
      const interval = afCalendarBookingWindow(event);
      let day = event.date > start ? event.date : start;
      while (day < end && day + 'T00:00' < interval.end) {
        if (!hiddenDays.includes(afCalendarDayOfWeek(day))) {
          return [
            {
              event,
              ...interval,
              resources: assignments.map(
                (a) =>
                  (names.get(a.resourceId) ?? a.resourceId) +
                  (a.quantity > 1 ? ' × ' + a.quantity : ''),
              ),
            },
          ];
        }
        day = afCalendarAddDays(day, 1);
      }
      return [];
    })
    .sort((a, b) => a.start.localeCompare(b.start) || a.event.title.localeCompare(b.event.title));
  return {
    start,
    end,
    timeZone,
    resource: resourceId ? names.get(resourceId) : undefined,
    hiddenDays,
    rows,
  };
}
