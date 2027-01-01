import type { AfCalendarDisplay, AfCalendarLabels } from '../types/calendar.types';
const cache = new Map<string, Intl.DateTimeFormat>();
function formatter(display: AfCalendarDisplay, options: Intl.DateTimeFormatOptions) {
  const { locale = 'es-AR', calendar, numberingSystem } = display;
  const key = JSON.stringify([locale, calendar, numberingSystem, options]);
  let fmt = cache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      calendar,
      numberingSystem,
      ...options,
    });
    if (cache.size >= 80) cache.clear();
    cache.set(key, fmt);
  }
  return fmt;
}

export function afCalendarWallTime(ms: number, timeZone: string): string {
  const fmt = formatter(
    { locale: 'en-GB' },
    {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    },
  );
  const p = Object.fromEntries(fmt.formatToParts(ms).map((part) => [part.type, part.value]));
  return p['year'] + '-' + p['month'] + '-' + p['day'] + 'T' + p['hour'] + ':' + p['minute'];
}

/** Cero resultados en un salto estacional y dos en una hora repetida. */
export function afCalendarInstants(wall: string, zone: string): number[] {
  const base = Date.parse(wall + ':00Z');
  if (!Number.isFinite(base)) return [];
  const offsets = new Set(
    [-1, 0, 1].map((day) => {
      const ms = base + day * 86400000;
      return Date.parse(afCalendarWallTime(ms, zone) + ':00Z') - ms;
    }),
  );
  return [...offsets]
    .map((offset) => base - offset)
    .filter((ms) => afCalendarWallTime(ms, zone) === wall)
    .sort((a, b) => a - b);
}

export function afCalendarClock(time: string, labels: AfCalendarLabels): string {
  const display = labels.display;
  if (!display || (!display.locale && !display.numberingSystem && display.hour12 === undefined))
    return time;
  const ms = Date.parse('2000-01-01T' + time + ':00Z');
  if (!Number.isFinite(ms)) return time;
  return formatter(display, {
    hour: display.hour12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    hourCycle: display.hour12 ? 'h12' : 'h23',
  }).format(ms);
}

export function afCalendarDateLabel(
  date: string,
  labels: AfCalendarLabels,
  kind: 'long' | 'month' | 'day' | 'year' | 'shortMonth',
  fallback: string,
): string {
  const d = labels.display;
  if (!d || !date || (!d.locale && !d.calendar && !d.numberingSystem)) return fallback;
  const options: Record<typeof kind, Intl.DateTimeFormatOptions> = {
    long: { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' },
    month: { month: 'long', year: 'numeric' },
    day: { day: 'numeric' },
    year: { year: 'numeric' },
    shortMonth: { month: 'short' },
  };
  return formatter(d, options[kind]).format(Date.parse(date + 'T12:00Z'));
}

export function afCalendarDisplayLabels(
  labels: AfCalendarLabels,
  display?: AfCalendarDisplay,
): AfCalendarLabels {
  if (!display) return labels;
  if (!display.locale) return { ...labels, display };
  const weekdays = (weekday: 'short' | 'long') =>
    Array.from({ length: 7 }, (_, i) =>
      formatter(display, { weekday }).format(Date.UTC(2023, 0, 1 + i)),
    );
  return { ...labels, display, weekdaysLong: weekdays('long'), weekdaysShort: weekdays('short') };
}
