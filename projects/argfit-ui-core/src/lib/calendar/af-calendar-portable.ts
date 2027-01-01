import type { AfCalendarEvent, AfCalendarResource } from '../types/calendar.types';
import {
  afCalendarAddDays,
  afCalendarDiffDays,
  afCalendarParseCivilDate,
} from './af-calendar-date';
import { afCalendarHasAssignmentConflict } from './af-calendar-booking';
import { afCalendarExpandRecurrence } from './af-calendar-recurrence';

const colors = ['training', 'match', 'gym', 'video', 'medical', 'neutral'];
const states = [
  'normal',
  'tentative',
  'pending',
  'syncing',
  'conflict',
  'cancelled',
  'readonly',
  'error',
];
const time = (v: string) => typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const date = (v: string) => typeof v === 'string' && !!afCalendarParseCivilDate(v);
const text = (v: unknown) => typeof v === 'string' && !!v.trim();
const units = (v: number) => Number.isSafeInteger(v) && v > 0;
const privateName =
  /^_|hold|retention|sourceVersion|token|secret|password|internal|^constructor$|^prototype$/i;

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function portable(value: unknown, depth = 0): unknown {
  check(depth < 16, 'Campo personalizado demasiado profundo.');
  if (Array.isArray(value)) return value.map((v) => portable(v, depth + 1));
  if (value && typeof value === 'object') {
    check(Object.getPrototypeOf(value) === Object.prototype, 'Usa campos JSON simples.');
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !privateName.test(k))
        .map(([k, v]) => [k, portable(v, depth + 1)]),
    );
  }
  check(
    value === null || ['boolean', 'string'].includes(typeof value) || Number.isFinite(value),
    'Campo no serializable.',
  );
  return value;
}

function base(item: AfCalendarEvent | AfCalendarResource) {
  check(text(item.id) && text(item.title), 'Falta identificador o título.');
  check(item.subtitle === undefined || typeof item.subtitle === 'string', 'Subtítulo inválido.');
  check(item.colorToken === undefined || colors.includes(item.colorToken), 'Color inválido.');
  const { id, title, subtitle, colorToken } = item;
  return { id, title, subtitle, colorToken };
}

export function portableResource(item: AfCalendarResource): AfCalendarResource {
  const { parentId, capacity, icon, businessHours } = item;
  check(
    (parentId === undefined || text(parentId)) &&
      (icon === undefined || text(icon)) &&
      (capacity === undefined || units(capacity)),
    'Recurso inválido.',
  );
  return {
    ...base(item),
    parentId,
    capacity,
    icon,
    businessHours: businessHours?.map(({ days, start, end }) => {
      check(
        Array.isArray(days) &&
          days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
          time(start) &&
          (time(end) || end === '24:00') &&
          start !== end,
        'Horario de recurso inválido.',
      );
      return { days, start, end };
    }),
  };
}

export function portableEvent(item: AfCalendarEvent, keys: readonly string[]): AfCalendarEvent {
  const {
    kind,
    date: day,
    endDate,
    timeZone,
    state,
    type,
    seriesId,
    occurrenceId,
    resourceId,
    recurrence,
  } = item;
  check(
    date(day) && (kind === 'all-day' || kind === 'timed'),
    'Revisa la fecha y el tipo de evento.',
  );
  const start = item.start ?? (kind === 'all-day' ? '00:00' : '');
  const end = item.end ?? (kind === 'all-day' ? '00:00' : '');
  check(
    kind === 'all-day'
      ? (start === '' || time(start)) && (end === '' || end === '24:00' || time(end))
      : time(start) && (time(end) || end === '24:00') && start !== end,
    'Horario inválido.',
  );
  check(
    endDate === undefined ||
      (date(endDate) && endDate > day && afCalendarDiffDays(day, endDate) <= 3660),
    'Fin inválido.',
  );
  check(
    [seriesId, occurrenceId, type, resourceId, timeZone].every((v) => v === undefined || text(v)) &&
      (state === undefined || states.includes(state)),
    'Campos de evento inválidos.',
  );
  if (timeZone) new Intl.DateTimeFormat('en', { timeZone });
  const seen = new Set<string>();
  const assignments = item.assignments?.map(({ resourceId, quantity }) => {
    check(text(resourceId) && !seen.has(resourceId) && units(quantity), 'Asignación inválida.');
    seen.add(resourceId);
    return { resourceId, quantity };
  });
  check(!afCalendarHasAssignmentConflict(item), 'Asignaciones contradictorias.');
  const event: AfCalendarEvent = {
    ...base(item),
    kind,
    date: day,
    start,
    end,
    endDate,
    timeZone,
    state,
    type,
    colorToken: item.colorToken ?? 'neutral',
    seriesId,
    occurrenceId,
    resourceId,
    assignments,
  };
  check(
    item.meta === undefined ||
      (!!item.meta && typeof item.meta === 'object' && !Array.isArray(item.meta)),
    'Campos propios inválidos.',
  );
  const fields = Object.entries(item.meta ?? {}).filter(
    ([k]) => keys.includes(k) && !privateName.test(k),
  );
  const meta = fields.length
    ? (portable(Object.fromEntries(fields)) as AfCalendarEvent['meta'])
    : undefined;
  if (recurrence === undefined) return { ...event, meta };
  const { rrule, exceptions, rDates, exDates } = recurrence;
  check(
    text(rrule) &&
      [rDates, exDates].every((v) => v === undefined || (Array.isArray(v) && v.every(date))),
    'Serie no válida.',
  );
  check(
    exceptions === undefined ||
      (!!exceptions && typeof exceptions === 'object' && !Array.isArray(exceptions)),
    'Excepciones inválidas.',
  );
  const changes =
    exceptions &&
    Object.fromEntries(
      Object.entries(exceptions).map(([key, change]) => {
        check(date(key), 'Fecha de excepción inválida.');
        if (change === null) return [key, null];
        check(typeof change === 'object' && !Array.isArray(change), 'Excepción inválida.');
        const clean = portableEvent({ ...event, ...change, recurrence: undefined }, keys);
        const fields = Object.entries(clean).filter(
          ([k]) =>
            Object.hasOwn(change, k) &&
            !['id', 'seriesId', 'occurrenceId', 'recurrence'].includes(k),
        );
        return [key, Object.fromEntries(fields)];
      }),
    );
  const result = { ...event, meta, recurrence: { rrule, exceptions: changes, rDates, exDates } };
  afCalendarExpandRecurrence(
    { ...result, occurrenceId: undefined },
    { start: day, end: afCalendarAddDays(day, 1) },
  );
  return result;
}
