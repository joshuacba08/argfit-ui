import { AF_CALENDAR_DEFAULT_LABELS as labels } from './af-calendar-labels';
import { afCalendarNavigate, afCalendarVisibleRange } from './af-calendar-range';
import {
  afCalendarResourceSlice,
  afCalendarResourceTree,
  afCalendarTimelineLanes,
  afCalendarTimelineTracks,
  afCalendarVirtualIndices,
} from './af-calendar-timeline';
import type { AfCalendarEvent, AfCalendarTimelineScale } from '../types/calendar.types';

const options = { firstDay: 1 as const, hiddenDays: [], labels, timeZone: 'UTC' };
const range = (timelineScale: AfCalendarTimelineScale) =>
  afCalendarVisibleRange('resource-timeline', '2024-02-29', { ...options, timelineScale });
const tree = afCalendarResourceTree([
  { id: 'a', title: 'Sala', parentId: 'group' },
  { id: 'root', title: 'Club' },
  { id: 'group', title: 'Sede', parentId: 'root' },
  { id: 'b', title: 'Material', parentId: 'group' },
]);
const item: AfCalendarEvent = {
  id: 'e',
  date: '2024-02-29',
  title: 'Clase',
  start: '08:00',
  end: '09:00',
  kind: 'timed',
  colorToken: 'match',
  assignments: [
    { resourceId: 'a', quantity: 1 },
    { resourceId: 'b', quantity: 6 },
  ],
};

describe('Calendar Timeline', () => {
  it('uses civil ranges rather than padded month grids', () => {
    expect(range('day').days).toEqual(['2024-02-29']);
    expect(range('week').start).toBe('2024-02-26');
    expect(range('month').days).toHaveLength(29);
    expect(range('month').end).toBe('2024-03-01');
    expect(range('year').days).toHaveLength(366);
    expect(
      afCalendarNavigate('timeline', '2024-02-29', 1, { ...options, timelineScale: 'month' }),
    ).toBe('2024-03-01');
  });
  it('keeps tree order, focused subtrees and collapsed parents independent', () => {
    expect(tree.map((n) => n.depth)).toEqual([0, 1, 2, 2]);
    expect(afCalendarResourceSlice(tree, 'group', [])).toHaveLength(3);
    expect(afCalendarResourceSlice(tree, '', ['group'])).toHaveLength(2);
    expect(afCalendarResourceSlice(tree, 'b', ['root'])).toEqual([tree[3]]);
    expect(() => afCalendarResourceTree([{ id: 'a', title: 'A', parentId: 'a' }])).toThrow();
    expect(() => afCalendarResourceTree([{ id: 'a', title: 'A', parentId: 'missing' }])).toThrow();
    expect(() => afCalendarResourceTree([tree[0].resource, tree[0].resource])).toThrow();
  });
  it('counts distinct occurrences, preserves quantities and ignores data outside the window', () => {
    const lanes = afCalendarTimelineLanes(
      range('day'),
      [item, item, { ...item, occurrenceId: 'x' }, { ...item, id: 'before', date: '2024-02-28' }],
      tree,
    );
    expect(lanes.get('root')?.count).toBe(2);
    expect(lanes.get('group')?.items).toHaveLength(0);
    expect(lanes.get('b')?.items[0].event.assignments?.[1].quantity).toBe(6);
  });
  it('clips to visible dates, including overnight spans, without discarding unassigned activities', () => {
    const lanes = afCalendarTimelineLanes(
      range('day'),
      [
        { ...item, id: 'span', kind: 'all-day', date: '2024-02-25', endDate: '2024-03-01' },
        {
          ...item,
          id: 'night',
          date: '2024-02-28',
          start: '23:30',
          end: '01:00',
          assignments: undefined,
        },
      ],
      tree,
    );
    expect(lanes.get('a')!.items[0]).toMatchObject({ from: 0, to: 1 });
    expect(lanes.get('')!.items[0].to).toBeCloseTo(1 / 24);
  });
  it('puts adjacent activities in one track, splitting overlaps', () => {
    const lanes = afCalendarTimelineLanes(
      range('day'),
      [
        item,
        { ...item, id: 'b', start: '09:00', end: '10:00' },
        { ...item, id: 'c', start: '08:15' },
      ],
      tree,
    );
    expect(
      afCalendarTimelineTracks(lanes.get('a')!, true, 120).map((track) => track.length),
    ).toEqual([2, 1]);
    expect(afCalendarTimelineTracks(lanes.get('b')!, false, 100)).toHaveLength(3);
  });
  it('bounds both dimensions independently of dataset size while pinning focus', () => {
    const visible = afCalendarVirtualIndices(200, 68, 2400, 520, 2, 1);
    expect(visible[0]).toBe(1);
    expect(visible.length).toBeLessThanOrEqual(14);
    expect(afCalendarVirtualIndices(400, 68, 2400, 520, 2, 1)).toEqual(visible);
    expect(afCalendarVirtualIndices(120000, 180, 30000, 390, 1).length).toBeLessThanOrEqual(6);
  });
});
