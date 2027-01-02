import {
  afCalendarAddDays,
  afCalendarClock,
  afCalendarDateLabel,
  afCalendarDayOfWeek,
  afCalendarLongDate,
  afCalendarTimelineTracks,
  afCalendarToHhMm,
  afCalendarToMinutes,
  type AfCalendarEvent,
  type AfCalendarLabels,
  type AfCalendarResourceLayout,
  type AfCalendarTimelineItem,
  type AfCalendarTimelineLane,
  type AfCalendarVisibleRange,
} from '@argfit-ui/core';

export interface TimelineRow {
  lane: AfCalendarTimelineLane;
  items: readonly AfCalendarTimelineItem[];
  track: number;
}

export interface TimelineTick {
  index: number;
  date: string;
  title: string;
  subtitle: string;
  lane?: AfCalendarTimelineLane;
}

export interface TimelineBlock {
  key: string;
  item: AfCalendarTimelineItem;
  source?: string;
  group?: AfCalendarEvent[];
  x: number;
  y: number;
  w: number;
  h: number;
  date: string;
}

export function timelineRows(lanes: AfCalendarTimelineLane[], hourly: boolean, unit: number) {
  const rows: TimelineRow[] = [];
  for (const lane of lanes) {
    afCalendarTimelineTracks(lane, hourly, unit).forEach((items, track) =>
      rows.push({ lane, items, track }),
    );
  }
  return rows;
}

export function timelineTick(
  index: number,
  range: AfCalendarVisibleRange,
  lanes: AfCalendarTimelineLane[],
  layout: AfCalendarResourceLayout,
  hourly: boolean,
  labels: AfCalendarLabels,
): TimelineTick {
  const first = layout === 'date-first';
  const days = range.days;
  const column = layout !== 'rows';
  const lane = column
    ? lanes[first ? index % lanes.length : Math.floor(index / days.length)]
    : undefined;
  const date =
    days[
      column ? (first ? Math.floor(index / lanes.length) : index % days.length) : hourly ? 0 : index
    ];
  const number = afCalendarDateLabel(date, labels, 'day', String(+date.slice(8)));
  const month = afCalendarDateLabel(
    date,
    labels,
    'shortMonth',
    labels.monthsShort[+date.slice(5, 7) - 1],
  );
  const day = labels.weekdaysShort[afCalendarDayOfWeek(date)] + ' ' + number;
  const resource = lane?.node?.resource.title ?? labels.timeline?.unassigned ?? 'Sin asignar';
  if (lane)
    return { index, date, lane, title: first ? day : resource, subtitle: first ? resource : day };
  return {
    index,
    date,
    title: hourly ? afCalendarClock(afCalendarToHhMm(index * 60), labels) : day,
    subtitle: hourly ? '' : month,
  };
}

export function timelineAnchorIndex(
  range: AfCalendarVisibleRange,
  layout: AfCalendarResourceLayout,
  laneCount: number,
  hourly: boolean,
  start: string,
) {
  if (hourly) return Math.floor(afCalendarToMinutes(start) / 60);
  const date = Math.max(
    0,
    range.days.findIndex((d) => d >= range.anchorDate),
  );
  return layout === 'date-first' ? date * laneCount : date;
}

/** Fusionar solapes visuales evita blancos táctiles pequeños en las columnas estrechas. */
export function columnBlocks(
  tick: TimelineTick,
  range: AfCalendarVisibleRange,
  unit: number,
  hour: number,
) {
  const dateIndex = range.days.indexOf(tick.date);
  const blocks: TimelineBlock[] = [];
  const source = tick.lane?.node?.resource.id;
  const items = (tick.lane?.items ?? []).filter((i) => i.from < dateIndex + 1 && i.to > dateIndex);
  const top = (i: AfCalendarTimelineItem) =>
    i.event.kind === 'all-day' ? 0 : 1 + Math.max(0, i.from - dateIndex) * 24;
  items.sort((a, b) => top(a) - top(b));
  for (const item of items) {
    const all = item.event.kind === 'all-day';
    const y = Math.round(top(item) * hour);
    const end = all
      ? hour
      : Math.max(y + 48, Math.round((1 + Math.min(1, item.to - dateIndex) * 24) * hour));
    const last = blocks.at(-1);
    if (last && last.y + last.h > y) {
      (last.group ??= [last.item.event]).push(item.event);
      last.h = Math.max(last.h, end - last.y);
    } else
      blocks.push({
        key: JSON.stringify([source, tick.date, item.key]),
        item,
        source,
        date: tick.date,
        x: tick.index * unit,
        y,
        w: unit,
        h: end - y,
      });
  }
  return blocks;
}

export function eventDescription(e: AfCalendarEvent, labels: AfCalendarLabels) {
  return [
    e.title,
    afCalendarLongDate(e.date, labels),
    e.kind === 'all-day'
      ? labels.allDay
      : afCalendarClock(e.start, labels) + ' – ' + afCalendarClock(e.end, labels),
    labels.stateLabels[e.state ?? 'normal'],
  ].join(', ');
}

export function shiftedSlot(
  e: AfCalendarEvent,
  days: number,
  minutes: number,
  resourceId?: string,
) {
  const all = e.kind === 'all-day';
  const start = afCalendarToMinutes(e.start) + (all ? 0 : minutes);
  const delta = days + (all ? 0 : Math.floor(start / 1440));
  const duration = afCalendarToMinutes(e.end) - afCalendarToMinutes(e.start);
  const time = ((start % 1440) + 1440) % 1440;
  return {
    date: afCalendarAddDays(e.date, delta),
    kind: e.kind,
    resourceId,
    start: all ? e.start : afCalendarToHhMm(time),
    end: all ? e.end : afCalendarToHhMm(time + (duration < 0 ? duration + 1440 : duration)),
    endDate: all ? afCalendarAddDays(e.endDate ?? afCalendarAddDays(e.date, 1), delta) : undefined,
  };
}
