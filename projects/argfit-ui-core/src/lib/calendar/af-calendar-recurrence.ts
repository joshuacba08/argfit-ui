import type { AfCalendarEvent, AfCalendarRecurrenceEngine } from '../types/calendar.types';
import {
  afCalendarAddDays,
  afCalendarDayOfWeek,
  afCalendarDiffDays,
  afCalendarParseCivilDate,
  afCalendarStartOfWeek,
} from './af-calendar-date';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function requireRule(valid: unknown): asserts valid {
  if (!valid)
    throw new RangeError('Regla de repetición no compatible. Revisa las fechas y la frecuencia.');
}

function parse(value: string, start: string) {
  const parts = new Map<string, string>();
  for (const field of value
    .toUpperCase()
    .replace(/^RRULE:/, '')
    .split(';')) {
    const [name, raw, extra] = field.split('=');
    requireRule(
      ['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'BYDAY'].includes(name) &&
        !parts.has(name) &&
        raw &&
        extra === undefined,
    );
    parts.set(name, raw);
  }
  const frequency = parts.get('FREQ') ?? '';
  requireRule(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(frequency));
  const positive = (key: string, fallback: number) => {
    const raw = parts.get(key);
    if (!raw) return fallback;
    requireRule(/^\d+$/.test(raw) && Number.isSafeInteger(+raw) && +raw > 0);
    return +raw;
  };
  const interval = positive('INTERVAL', 1);
  const count = positive('COUNT', Infinity);
  const until = parts.get('UNTIL')?.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  if (until) requireRule(count === Infinity && afCalendarParseCivilDate(until) && until >= start);
  const weekday = afCalendarDayOfWeek(start);
  const days = new Set(
    parts
      .get('BYDAY')
      ?.split(',')
      .map((day) => DAYS.indexOf(day)) ?? [weekday],
  );
  requireRule(
    !parts.has('BYDAY') || (frequency === 'WEEKLY' && !days.has(-1) && days.has(weekday)),
  );
  return { frequency, interval, count, until, days };
}

// Número ordinal de la fecha candidata sin recorrer día a día la historia de una serie.
function ordinal(date: string, start: string, rule: ReturnType<typeof parse>) {
  const { frequency, interval, days } = rule;
  const diff = afCalendarDiffDays(start, date);
  if (diff < 0) return 0;
  if (frequency === 'DAILY') return diff % interval ? 0 : diff / interval + 1;
  if (frequency === 'WEEKLY') {
    if (!days.has(afCalendarDayOfWeek(date))) return 0;
    const first = afCalendarStartOfWeek(start, 1);
    const offset = afCalendarDiffDays(first, date);
    const weeks = Math.floor(offset / 7);
    if (weeks % interval) return 0;
    const before = (day: number) => [...days].filter((d) => (d + 6) % 7 < day).length;
    return (
      (weeks / interval) * days.size +
      before((offset % 7) + 1) -
      before(afCalendarDiffDays(first, start))
    );
  }
  if (date.slice(8) !== start.slice(8)) return 0;
  const year = +start.slice(0, 4),
    month = +start.slice(5, 7),
    day = +start.slice(8);
  const months = (+date.slice(0, 4) - year) * 12 + +date.slice(5, 7) - month;
  const step = frequency === 'YEARLY' ? 12 * interval : interval;
  if (months % step) return 0;
  if (rule.count === Infinity || day <= 28) return months / step + 1;
  // Un 31 no se desplaza al 30 y un 29 de febrero no se convierte en 28.
  let n = 0;
  for (let i = 0; i <= months && n <= rule.count; i += step) {
    if (new Date(Date.UTC(year, month + i, 0)).getUTCDate() >= day) n++;
  }
  return n;
}

export const afCalendarExpandRecurrence: AfCalendarRecurrenceEngine = (event, range) => {
  const series = event.recurrence;
  if (!series || event.occurrenceId != null) return [event];
  requireRule(
    afCalendarParseCivilDate(event.date) &&
      afCalendarParseCivilDate(range.start) &&
      afCalendarParseCivilDate(range.end) &&
      range.start < range.end,
  );
  const rule = parse(series.rrule, event.date);
  const length =
    event.kind === 'all-day' && event.endDate ? afCalendarDiffDays(event.date, event.endDate) : 1;
  requireRule(length > 0 && length <= 3660);
  const added = new Set(series.rDates);
  const excluded = new Set(series.exDates);
  const exceptions = new Map(Object.entries(series.exceptions ?? {}));
  const candidates = new Set([...added, ...exceptions.keys()]);
  for (const date of [...candidates, ...excluded]) requireRule(afCalendarParseCivilDate(date));
  for (
    let date = afCalendarAddDays(range.start, 1 - length);
    date < range.end;
    date = afCalendarAddDays(date, 1)
  ) {
    if (date >= event.date && (!rule.until || date <= rule.until)) candidates.add(date);
  }
  const result: AfCalendarEvent[] = [];
  for (const date of candidates) {
    const change = exceptions.get(date);
    if (change === null || (excluded.has(date) && !change)) continue;
    if (!added.has(date)) {
      const n = ordinal(date, event.date, rule);
      if (!n || n > rule.count || (rule.until && date > rule.until)) continue;
    }
    const actual = change?.date ?? date;
    requireRule(afCalendarParseCivilDate(actual));
    const end = change?.endDate ?? afCalendarAddDays(actual, length);
    if (actual >= range.end || end <= range.start) continue;
    result.push({
      ...event,
      ...change,
      date: actual,
      id: event.id,
      seriesId: event.seriesId ?? event.id,
      occurrenceId: date,
      endDate: (change?.kind ?? event.kind) === 'all-day' ? end : undefined,
    });
  }
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
};
