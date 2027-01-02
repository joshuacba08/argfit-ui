import type {
  AfCalendarEvent,
  AfCalendarRecurrenceEngine,
  AfCalendarVisibleRange,
} from '../types/calendar.types';
import { afCalendarInstants, afCalendarWallTime } from './af-calendar-format';
import { afCalendarAddDays } from './af-calendar-date';
import { afCalendarEventKey } from './af-calendar-range';

export function afCalendarProjectEvent(
  event: AfCalendarEvent,
  source: string,
  target: string,
): AfCalendarEvent {
  const zone = event.timeZone ?? source;
  if (event.kind === 'all-day' || zone === target) return event;
  const next = event.end === '24:00' || event.end < event.start;
  const endDate = next ? afCalendarAddDays(event.date, 1) : event.date;
  const convert = (date: string, time: string) => {
    const [ms] = afCalendarInstants(date + 'T' + time, zone);
    if (ms === undefined)
      throw new RangeError('Hora local inexistente en ' + zone + ' · ' + date + ' ' + time);
    return afCalendarWallTime(ms, target);
  };
  const start = convert(event.date, event.start);
  const end = convert(endDate, event.end === '24:00' ? '00:00' : event.end);
  const date = start.slice(0, 10);
  return {
    ...event,
    date,
    start: start.slice(11),
    end: end.slice(0, 10) !== date && end.endsWith('T00:00') ? '24:00' : end.slice(11),
    sourceTimeZone: event.sourceTimeZone ?? zone,
    timeZone: target,
  };
}

export function afCalendarPrepareEvents(
  events: readonly AfCalendarEvent[],
  range: Pick<AfCalendarVisibleRange, 'start' | 'end' | 'timeZone'>,
  source: string,
  engine?: AfCalendarRecurrenceEngine,
): readonly AfCalendarEvent[] {
  if (
    !engine &&
    range.timeZone === source &&
    !events.some((event) => event.timeZone && event.timeZone !== source)
  )
    return events;
  // El cambio de huso puede mover una ocurrencia al día anterior o siguiente.
  const window = {
    start: afCalendarAddDays(range.start, -2),
    end: afCalendarAddDays(range.end, 2),
  };
  const items = new Map<string, AfCalendarEvent>();
  for (const event of events) {
    const expand = event.recurrence && event.occurrenceId == null && engine;
    const list = expand ? expand(event, window) : [event];
    for (const item of list) {
      const value = afCalendarProjectEvent(item, source, range.timeZone);
      if (
        expand &&
        (value.date >= range.end ||
          (value.endDate ?? afCalendarAddDays(value.date, 1)) <= range.start)
      )
        continue;
      const key = afCalendarEventKey(value);
      if (!expand || !items.has(key)) items.set(key, value);
    }
  }
  return [...items.values()];
}
