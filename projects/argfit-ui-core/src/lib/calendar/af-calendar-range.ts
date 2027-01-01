import { afCalendarDateLabel } from './af-calendar-format';
import type { AfCalendarDayLoad } from '../types/calendar-widget.types';
import type {
  AfCalendarEvent,
  AfCalendarLabels,
  AfCalendarView,
  AfCalendarTimelineScale,
  AfCalendarVisibleRange,
  AfCalendarWeekday,
} from '../types/calendar.types';

import {
  afCalendarAddDays,
  afCalendarAddMonths,
  afCalendarDayOfWeek,
  afCalendarStartOfMonth,
  afCalendarStartOfWeek,
} from './af-calendar-date';
import { afCalendarResolveEndMinutes, afCalendarToMinutes } from './af-calendar-time';

/**
 * Resolución del rango visible y navegación entre rangos.
 *
 * La semana laboral no es un motor aparte: es la vista `week` con `hiddenDays`.
 * `resources` tampoco lo es: es un día con columnas por recurso.
 */

export interface AfCalendarRangeOptions {
  readonly timelineScale?: AfCalendarTimelineScale;
  /** En móvil, la grilla horaria avanza por grupos de tres días visibles. */
  readonly mobile?: boolean;
  readonly firstDay: AfCalendarWeekday;
  readonly hiddenDays: readonly AfCalendarWeekday[];
  readonly labels: AfCalendarLabels;
  readonly timeZone: string;
}

/**
 * Días que cada vista abarca antes de descontar los ocultos.
 *
 * `month` no está acá: su alto depende del mes y lo resuelve `afCalendarMonthSpan`.
 */
const VIEW_SPAN: Readonly<Record<AfCalendarView, number>> = {
  day: 1,
  'three-day': 3,
  week: 7,
  'work-week': 7,
  // Valor nominal: la grilla de mes usa `monthSpan`, que mide el mes real.
  month: 42,
  year: 365,
  agenda: 7,
  resources: 1,
  timeline: 7,
  'resource-timeline': 7,
};

/** Semanas que ocupa un mes en la grilla: 4, 5 o 6 según dónde caiga el día 1. */
export function afCalendarMonthWeeks(
  anchorDate: string,
  firstDay: AfCalendarWeekday = 1,
): number {
  const first = afCalendarStartOfMonth(anchorDate);
  const offset = (afCalendarDayOfWeek(first) - firstDay + 7) % 7;
  const year = Number(anchorDate.slice(0, 4));
  const month = Number(anchorDate.slice(5, 7));
  const daysInMonth = new Date(year, month, 0).getDate();
  return Math.ceil((offset + daysInMonth) / 7);
}

/**
 * Días de la grilla de mes.
 *
 * Seis semanas fijas dejaban una fila entera de días del mes siguiente colgando
 * abajo en la mayoría de los meses: ocupa un sexto de la superficie y no
 * pertenece al mes que el usuario está mirando. La grilla crece solo cuando el
 * mes de verdad la necesita.
 */
function monthSpan(anchorDate: string, firstDay: AfCalendarWeekday): number {
  return afCalendarMonthWeeks(anchorDate, firstDay) * 7;
}

function viewSpan(view: AfCalendarView, anchorDate: string, firstDay: AfCalendarWeekday): number {
  if (view === 'year') {
    const year = Number(anchorDate.slice(0, 4));
    return new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
  }
  return view === 'month' ? monthSpan(anchorDate, firstDay) : VIEW_SPAN[view];
}

/** Días ocultos implícitos de cada vista, sumados a los del consumidor. */
const VIEW_HIDDEN_DAYS: Partial<Record<AfCalendarView, readonly AfCalendarWeekday[]>> = {
  'work-week': [0, 6],
};

function compactColumns(view: AfCalendarView, options: AfCalendarRangeOptions) {
  return options.mobile && ['three-day', 'week', 'work-week', 'resources'].includes(view);
}

function mobileDates(view: AfCalendarView, anchor: string, options: AfCalendarRangeOptions, direction: 1 | -1) {
  const hidden = hiddenDaysFor(view, options.hiddenDays);
  const result: string[] = [];
  // El límite cubre incluso calendarios con un único día laborable por semana.
  for (let i = 0; i < 21 && result.length < 3; i++) {
    const date = afCalendarAddDays(anchor, direction === 1 ? i : -1 - i);
    if (!hidden.has(afCalendarDayOfWeek(date))) result.push(date);
  }
  return result;
}

function rangeStart(view: AfCalendarView, anchorDate: string, firstDay: AfCalendarWeekday): string {
  if (view === 'year') return anchorDate.slice(0, 4) + '-01-01';
  if (view === 'week' || view === 'work-week') return afCalendarStartOfWeek(anchorDate, firstDay);
  if (view === 'month') return afCalendarStartOfWeek(afCalendarStartOfMonth(anchorDate), firstDay);
  return anchorDate;
}

function hiddenDaysFor(
  view: AfCalendarView,
  hiddenDays: readonly AfCalendarWeekday[],
): ReadonlySet<AfCalendarWeekday> {
  return new Set([...(VIEW_HIDDEN_DAYS[view] ?? []), ...hiddenDays]);
}

export function afCalendarMonthCells(
  anchorDate: string,
  firstDay: AfCalendarWeekday = 1,
): readonly string[] {
  const start = afCalendarStartOfWeek(afCalendarStartOfMonth(anchorDate), firstDay);
  return Array.from({ length: monthSpan(anchorDate, firstDay) }, (_, index) =>
    afCalendarAddDays(start, index),
  );
}

function rangeTitle(
  view: AfCalendarView,
  anchorDate: string,
  days: readonly string[],
  labels: AfCalendarLabels,
): string {
  const monthIndex = (date: string): number => Number(date.slice(5, 7)) - 1;
  const dayNumber = (date: string): number => Number(date.slice(8, 10));
  const year = (date: string): string => date.slice(0, 4);
  const display = labels.display;
  if (display && (display.locale || display.calendar || display.numberingSystem)) {
    if (view === 'year' || view === 'month') return afCalendarDateLabel(anchorDate,labels,view,anchorDate);
    const from = days[0] ?? anchorDate;
    const to = days.at(-1) ?? from;
    const label = afCalendarDateLabel(from,labels,'long',from);
    return from === to ? label : label + ' – ' + afCalendarDateLabel(to,labels,'long',to);
  }

  if (view === 'month') {
    return `${labels.months[monthIndex(anchorDate)]} ${year(anchorDate)}`;
  }

  if (view === 'year') return year(anchorDate);
  const first = days[0] ?? anchorDate;
  const last = days[days.length - 1] ?? first;

  if (first === last) {
    const weekday = labels.weekdaysShort[afCalendarDayOfWeek(first)];
    return `${weekday} ${dayNumber(first)} ${labels.months[monthIndex(first)]} ${year(first)}`;
  }
  if (first.slice(0, 7) === last.slice(0, 7)) {
    return `${dayNumber(first)}–${dayNumber(last)} ${labels.months[monthIndex(first)]} ${year(first)}`;
  }
  return (
    `${dayNumber(first)} ${labels.monthsShort[monthIndex(first)]} – ` +
    `${dayNumber(last)} ${labels.monthsShort[monthIndex(last)]} ${year(last)}`
  );
}

/**
 * Ventana visible de la vista.
 *
 * `days` ya excluye los días ocultos; `start` y `end` describen el rango
 * completo que la aplicación debe cargar, con `end` exclusivo.
 */
export function afCalendarVisibleRange(
  view: AfCalendarView,
  anchorDate: string,
  options: AfCalendarRangeOptions,
): AfCalendarVisibleRange {
  if (compactColumns(view, options)) {
    const days = mobileDates(view, anchorDate, options, 1);
    return {
      view, anchorDate, days,
      start: days[0] ?? anchorDate,
      end: afCalendarAddDays(days.at(-1) ?? anchorDate, 1),
      title: rangeTitle('three-day', anchorDate, days, options.labels),
      timeZone: options.timeZone,
    };
  }
  const timeline = view === 'timeline' || view === 'resource-timeline';
  const scale = timeline ? options.timelineScale ?? 'week' : view;
  const month = timeline && scale === 'month';
  const start = month ? afCalendarStartOfMonth(anchorDate)
    : options.mobile && view === 'agenda' ? afCalendarStartOfWeek(anchorDate, options.firstDay)
    : rangeStart(scale, anchorDate, options.firstDay);
  const span = month ? new Date(Date.UTC(+start.slice(0,4), +start.slice(5,7), 0)).getUTCDate()
    : viewSpan(scale, anchorDate, options.firstDay);
  const hidden = hiddenDaysFor(view, options.hiddenDays);

  const all = Array.from({ length: span }, (_, index) => afCalendarAddDays(start, index));
  const days = all.filter((date) => !hidden.has(afCalendarDayOfWeek(date)));

  return {
    view,
    anchorDate,
    start,
    end: afCalendarAddDays(start, span),
    days,
    title: rangeTitle(scale, anchorDate, days, options.labels),
    timeZone: options.timeZone,
  };
}

/**
 * Nueva fecha ancla al navegar.
 *
 * `direction` 0 no es un no-op: significa "volver a hoy" y lo resuelve el
 * llamador pasando la fecha de hoy como ancla.
 */
export function afCalendarNavigate(
  view: AfCalendarView,
  anchorDate: string,
  direction: -1 | 1,
  options: AfCalendarRangeOptions,
): string {
  if (compactColumns(view, options)) {
    if (direction < 0) return mobileDates(view, anchorDate, options, -1).at(-1) ?? anchorDate;
    const end = afCalendarVisibleRange(view, anchorDate, options).end;
    return mobileDates(view, end, options, 1)[0] ?? anchorDate;
  }
  if (view === 'timeline' || view === 'resource-timeline')
    return afCalendarNavigate(options.timelineScale ?? 'week', anchorDate, direction, {...options, mobile: false});
  // El ancla de mes se normaliza al dia 1 antes de sumar: desde el 31 de enero,
  // avanzar y volver daria el 28 de enero, y la navegacion dejaria de ser
  // reversible. Con el dia 1 como ancla, ida y vuelta siempre cierran.
  if (view === 'month') {
    return afCalendarAddMonths(afCalendarStartOfMonth(anchorDate), direction);
  }
  if (view === 'year') return afCalendarAddMonths(anchorDate, direction * 12);
  const step = view === 'week' || view === 'work-week' || view === 'agenda' ? 7 : VIEW_SPAN[view];
  return afCalendarAddDays(anchorDate, step * direction);
}

/** Una ocurrencia puede aparecer en varios recursos y días. */
export function afCalendarEventKey(event: AfCalendarEvent): string {
  return JSON.stringify([event.id, event.seriesId, event.occurrenceId]);
}

export function afCalendarEventsOn(
  events: readonly AfCalendarEvent[],
  date: string,
  resourceId?: string,
): readonly AfCalendarEvent[] {
  return events.filter((event) => {
    const occurs =
      event.kind === 'all-day'
        ? event.date <= date && date < (event.endDate ?? afCalendarAddDays(event.date, 1))
        : event.date === date;
    return occurs && (resourceId === undefined || (event.assignments
      ? event.assignments.some(item => item.resourceId === resourceId)
      : event.resourceId === resourceId));
  });
}

export function afCalendarEventDuration(event: AfCalendarEvent): number {
  if (event.kind === 'all-day') return 0;
  // El mismo fin efectivo que usa la grilla: una ocurrencia que cruza la
  // medianoche dura hasta el final del día, no cero minutos.
  return Math.max(
    0,
    afCalendarResolveEndMinutes(event.start, event.end) - afCalendarToMinutes(event.start),
  );
}

/** Minutos planificados por día, normalizados contra el pico del rango. */
export function afCalendarWeekLoad(
  events: readonly AfCalendarEvent[],
  days: readonly string[],
): readonly AfCalendarDayLoad[] {
  const perDay = days.map((date) => {
    const timed = afCalendarEventsOn(events, date).filter((event) => event.kind !== 'all-day');
    return {
      date,
      minutes: timed.reduce((total, event) => total + afCalendarEventDuration(event), 0),
      eventCount: timed.length,
    };
  });
  const peak = Math.max(1, ...perDay.map((day) => day.minutes));
  return perDay.map((day) => ({ ...day, intensity: day.minutes / peak }));
}
