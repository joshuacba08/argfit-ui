import { describe, it, expect } from 'vitest';
import { afCalendarExpandRecurrence as expand } from './af-calendar-recurrence';
import { afCalendarPrepareEvents as prepare, afCalendarProjectEvent } from './af-calendar-display';
import { afCalendarClock, afCalendarDateLabel, afCalendarInstants } from './af-calendar-format';
import { afCalendarKeyboardDelta } from './af-calendar-interaction';
import { AF_CALENDAR_DEFAULT_LABELS } from './af-calendar-labels';
import type { AfCalendarEvent } from '../types/calendar.types';

const weekly: AfCalendarEvent = {
  id: 'team',
  title: 'Squad',
  date: '2026-03-01',
  start: '09:00',
  end: '10:30',
  kind: 'timed',
  timeZone: 'America/New_York',
  colorToken: 'training',
  recurrence: { rrule: 'FREQ=WEEKLY;COUNT=5' },
};
const march = { start: '2026-03-01', end: '2026-04-01', timeZone: 'UTC' };
const days = (rrule: string) =>
  expand({ ...weekly, recurrence: { rrule } }, march).map((e) => e.date.slice(-2));

describe('Calendar recurrence and display', () => {
  it('keeps Sunday wall time across DST and projects without changing the source', () => {
    const local = expand(weekly, march);
    expect(local.map((e) => e.start)).toEqual(Array(5).fill('09:00'));
    const utc = prepare([weekly], march, 'UTC', expand);
    expect(utc.map((e) => e.start)).toEqual(['14:00', '13:00', '13:00', '13:00', '13:00']);
    expect(utc[1].sourceTimeZone).toBe(weekly.timeZone);
    expect(afCalendarProjectEvent(utc[1], 'UTC', weekly.timeZone!).start).toBe('09:00');
    expect(weekly.start).toBe('09:00');
  });
  it('keeps occurrence identity when a replacement crosses a range boundary', () => {
    const event = {
      ...weekly,
      recurrence: {
        ...weekly.recurrence!,
        rDates: ['2026-03-08', '2026-03-09'],
        exDates: ['2026-03-15'],
        exceptions: { '2026-03-01': { date: '2026-03-10' }, '2026-03-22': null },
      },
    };
    const week = { start: '2026-03-08', end: '2026-03-15', timeZone: 'UTC' };
    const first = prepare([event], week, 'UTC', expand);
    expect(first.map((e) => e.occurrenceId)).toEqual(['2026-03-08', '2026-03-09', '2026-03-01']);
    expect(expand(event, { start: '2026-03-01', end: '2026-03-08' })).toHaveLength(0);
    expect(prepare([event], week, 'UTC', expand)).toEqual(first);
    expect(expand(event, march)).toHaveLength(4);
    const external = { ...first[0], title: 'Confirmed' };
    expect(prepare([external, event], week, 'UTC', expand)).toEqual([external, ...first.slice(1)]);
    expect(prepare([external], week, 'UTC', expand)).toEqual([external]);
  });
  it('supports ranges long after the source, COUNT, BYDAY, interval and inclusive UNTIL', () => {
    expect(days('FREQ=DAILY;INTERVAL=4;UNTIL=20260309')).toEqual(['01', '05', '09']);
    expect(days('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,MO;COUNT=4')).toEqual([
      '01',
      '09',
      '15',
      '23',
    ]);
    expect(
      expand({ ...weekly, date: '1999-01-01', recurrence: { rrule: 'FREQ=DAILY' } }, march),
    ).toHaveLength(31);
    expect(days('FREQ=WEEKLY;COUNT=1')).toEqual(['01']);
  });
  it('skips invalid civil month ends and leap dates without consuming the count', () => {
    expect(
      expand(
        { ...weekly, date: '2026-01-31', recurrence: { rrule: 'FREQ=MONTHLY;COUNT=2' } },
        march,
      )[0].date,
    ).toBe('2026-03-31');
    const leap = { ...weekly, date: '2024-02-29', recurrence: { rrule: 'FREQ=YEARLY;COUNT=2' } };
    expect(expand(leap, { start: '2025-01-01', end: '2033-01-01' }).map((e) => e.date)).toEqual([
      '2028-02-29',
    ]);
  });
  it('retains spanning all-day dates and projects adjacent timed dates into the visible range', () => {
    const all = { ...weekly, kind: 'all-day' as const, date: '2026-02-28', endDate: '2026-03-03' };
    expect(prepare([all], march, 'UTC', expand)[0]).toMatchObject({
      date: '2026-02-28',
      endDate: '2026-03-03',
    });
    const moved = prepare(
      [{ ...weekly, date: '2026-02-28', start: '23:00', end: '01:00' }],
      march,
      'UTC',
      expand,
    );
    expect(moved[0]).toMatchObject({
      date: '2026-03-01',
      start: '04:00',
      end: '06:00',
      occurrenceId: '2026-02-28',
    });
  });
  it.each([
    'FREQ=HOURLY',
    'FREQ=WEEKLY;INTERVAL=0',
    'FREQ=DAILY;COUNT=3;UNTIL=20260301',
    'FREQ=WEEKLY;BYDAY=XY',
    'FREQ=DAILY;BYMONTH=3',
  ])('rejects an unsupported rule %s', (rule) => {
    expect(() => days(rule)).toThrow(RangeError);
  });
  it('detects ambiguous and missing times without using the browser offset', () => {
    expect(afCalendarInstants('2026-03-08T02:30', weekly.timeZone!)).toHaveLength(0);
    expect(afCalendarInstants('2026-11-01T01:30', weekly.timeZone!)).toHaveLength(2);
  });
  it('localizes labels only and reverses horizontal keyboard movement', () => {
    const labels = {
      ...AF_CALENDAR_DEFAULT_LABELS,
      display: { locale: 'en-US', hour12: true, calendar: 'buddhist' },
    };
    expect(afCalendarClock('15:20', labels)).toMatch(/3:20\sPM/);
    expect(afCalendarDateLabel('2026-08-01', labels, 'year', '')).toContain('2569');
    expect(afCalendarKeyboardDelta('ArrowRight', false, true)?.columns).toBe(-1);
    expect(afCalendarKeyboardDelta('ArrowUp', false, true)).toEqual(
      afCalendarKeyboardDelta('ArrowUp'),
    );
  });
});
