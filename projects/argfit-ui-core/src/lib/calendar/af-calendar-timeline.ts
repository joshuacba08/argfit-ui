import type {
  AfCalendarEvent,
  AfCalendarResource,
  AfCalendarVisibleRange,
} from '../types/calendar.types';
import { afCalendarAssignments } from './af-calendar-booking';
import { afCalendarAddDays } from './af-calendar-date';
import { afCalendarEventKey } from './af-calendar-range';
import { afCalendarResolveEndMinutes, afCalendarToMinutes } from './af-calendar-time';

export interface AfCalendarResourceNode {
  readonly resource: AfCalendarResource;
  readonly depth: number;
  readonly group: boolean;
  /** Límite exclusivo del subárbol en el recorrido en profundidad. */
  readonly end: number;
}

/** El orden declarado entre hermanos es estable aun si un hijo precede a su padre. */
export function afCalendarResourceTree(
  resources: readonly AfCalendarResource[],
): AfCalendarResourceNode[] {
  const ids = new Set(resources.map((r) => r.id));
  if (ids.size !== resources.length || ids.has(''))
    throw new Error('Cada recurso necesita un identificador único.');
  const children = new Map<string | undefined, AfCalendarResource[]>();
  for (const r of resources) {
    if (r.parentId !== undefined && !ids.has(r.parentId))
      throw new Error('Grupo de recursos inexistente.');
    let list = children.get(r.parentId);
    if (!list) children.set(r.parentId, (list = []));
    list.push(r);
  }
  const nodes: AfCalendarResourceNode[] = [];
  function visit(parent: string | undefined, depth: number) {
    for (const resource of children.get(parent) ?? []) {
      const node = { resource, depth, group: children.has(resource.id), end: 0 };
      nodes.push(node);
      visit(resource.id, depth + 1);
      node.end = nodes.length;
    }
  }
  visit(undefined, 0);
  if (nodes.length !== resources.length)
    throw new Error('Revisa los ciclos en los grupos de recursos.');
  return nodes;
}

export function afCalendarResourceSlice(
  nodes: readonly AfCalendarResourceNode[],
  selected: string,
  collapsed: readonly string[],
): AfCalendarResourceNode[] {
  const start = selected ? nodes.findIndex((node) => node.resource.id === selected) : -1;
  const end = start < 0 ? nodes.length : nodes[start].end;
  const hidden = new Set(collapsed);
  const result: AfCalendarResourceNode[] = [];
  for (let i = Math.max(0, start); i < end; ) {
    const node = nodes[i];
    result.push(node);
    i = node.group && hidden.has(node.resource.id) ? node.end : i + 1;
  }
  return result;
}

/** Índices montados. El foco puede quedar fuera del margen sin montar el tramo intermedio. */
export function afCalendarVirtualIndices(
  count: number,
  size: number,
  offset: number,
  viewport: number,
  margin: number,
  pinned = -1,
): number[] {
  const first = Math.max(0, Math.floor(offset / size) - margin);
  const end = Math.min(count, Math.ceil((offset + viewport) / size) + margin);
  const indices = Array.from({ length: Math.max(0, end - first) }, (_, i) => first + i);
  if (pinned >= 0 && pinned < count) {
    if (pinned < first) indices.unshift(pinned);
    else if (pinned >= end) indices.push(pinned);
  }
  return indices;
}

export interface AfCalendarTimelineItem {
  readonly event: AfCalendarEvent;
  readonly key: string;
  /** Coordenadas en días visibles. El final es exclusivo. */
  readonly from: number;
  readonly to: number;
}

export interface AfCalendarTimelineLane {
  readonly node?: AfCalendarResourceNode;
  readonly items: readonly AfCalendarTimelineItem[];
  readonly count: number;
  /** Actividad por hora o fecha, sin sumar dos veces la misma reserva. */
  readonly activity?: ReadonlyMap<number, number>;
}

function lowerBound(days: readonly string[], date: string) {
  let low = 0,
    high = days.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (days[mid] < date) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** Indexa una vez por rango. Una reserva múltiple cuenta una sola vez en cada antecesor. */
export function afCalendarTimelineLanes(
  range: AfCalendarVisibleRange,
  events: readonly AfCalendarEvent[],
  nodes: readonly AfCalendarResourceNode[],
): Map<string, AfCalendarTimelineLane> {
  const { days } = range;
  const lanes = new Map<
    string,
    {
      node?: AfCalendarResourceNode;
      items: AfCalendarTimelineItem[];
      count: number;
      activity?: Map<number, number>;
    }
  >();
  const grouped = range.view === 'resource-timeline';
  if (grouped) for (const node of nodes) lanes.set(node.resource.id, { node, items: [], count: 0 });
  const unassigned = { items: [] as AfCalendarTimelineItem[], count: 0 };
  const seen = new Set<string>();
  for (const event of events) {
    const day = lowerBound(days, event.date);
    const all = event.kind === 'all-day';
    const shown = days[day] === event.date;
    const from = day + (all || !shown ? 0 : afCalendarToMinutes(event.start) / 1440);
    const end = all
      ? 0
      : event.end < event.start
        ? 1440 + afCalendarToMinutes(event.end)
        : afCalendarResolveEndMinutes(event.start, event.end);
    const to = all
      ? lowerBound(days, event.endDate ?? afCalendarAddDays(event.date, 1))
      : end > 1440
        ? lowerBound(days, afCalendarAddDays(event.date, 1)) +
          (days[shown ? day + 1 : day] === afCalendarAddDays(event.date, 1) ? end / 1440 - 1 : 0)
        : day + (shown ? end / 1440 : 0);
    if (to <= from || from >= days.length) continue;
    const key = afCalendarEventKey(event);
    if (seen.has(key)) continue;
    seen.add(key);
    const item = { event, from, to, key };
    const counted = new Set<string>();
    if (grouped)
      for (const assignment of afCalendarAssignments(event)) {
        let id: string | undefined = assignment.resourceId;
        if (lanes.get(id)?.node?.group) continue;
        while (id && !counted.has(id)) {
          const lane = lanes.get(id);
          if (!lane) break;
          counted.add(id);
          lane.count++;
          if (!lane.node?.group) lane.items.push(item);
          else {
            const factor = days.length === 1 ? 24 : 1;
            const histogram = (lane.activity ??= new Map());
            for (let i = Math.floor(from * factor); i < Math.ceil(to * factor); i++)
              histogram.set(i, (histogram.get(i) ?? 0) + 1);
          }
          id = lane.node?.resource.parentId;
        }
      }
    if (!counted.size) {
      unassigned.items.push(item);
      unassigned.count++;
    }
  }
  if (!grouped || unassigned.count) lanes.set('', unassigned);
  for (const lane of lanes.values()) lane.items.sort((a, b) => a.from - b.from || b.to - a.to);
  return lanes;
}

/** Empaquetado por carril. En escalas largas, cada actividad ocupa como mínimo su fecha. */
export function afCalendarTimelineTracks(
  lane: AfCalendarTimelineLane,
  hourly: boolean,
  unit: number,
) {
  const tracks: AfCalendarTimelineItem[][] = [];
  const ends: number[] = [];
  for (const item of lane.items) {
    const from = hourly ? item.from * 24 : Math.floor(item.from);
    const to = hourly ? Math.max(item.to * 24, from + 52 / unit) : Math.ceil(item.to);
    let index = ends.findIndex((end) => end <= from);
    if (index < 0) {
      index = tracks.length;
      tracks.push([]);
    }
    ends[index] = to;
    tracks[index].push({ ...item, from, to });
  }
  if (!tracks.length) tracks.push([]);
  return tracks;
}
