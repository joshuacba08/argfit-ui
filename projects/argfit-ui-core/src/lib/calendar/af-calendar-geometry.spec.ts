import { describe, expect, it } from 'vitest';

import {
    AF_CALENDAR_MONTH_CELL_PX,
    AF_CALENDAR_SLOT_HEIGHT_PX,
    afCalendarMonthCapacity,
    afCalendarMinutesToPixels,
    afCalendarPixelsToMinutes,
    afCalendarSlotHeight,
} from './af-calendar-geometry';

describe('af-calendar-geometry', () => {
  it('mirrors the density tokens', () => {
    expect(afCalendarSlotHeight('compact')).toBe(24);
    expect(afCalendarSlotHeight('comfortable')).toBe(32);
    expect(afCalendarSlotHeight('touch')).toBe(44);
    expect(Object.keys(AF_CALENDAR_SLOT_HEIGHT_PX)).toHaveLength(3);
  });

  it('converts minutes to pixels against the 30 minute slot', () => {
    expect(afCalendarMinutesToPixels(30, 32)).toBe(32);
    expect(afCalendarMinutesToPixels(90, 32)).toBe(96);
    expect(afCalendarMinutesToPixels(15, 44)).toBe(22);
  });

  it('round-trips pixels back to minutes', () => {
    expect(afCalendarPixelsToMinutes(96, 32)).toBe(90);
    expect(afCalendarPixelsToMinutes(afCalendarMinutesToPixels(75, 24), 24)).toBe(75);
  });

  it('returns zero minutes rather than dividing by a zero slot height', () => {
    expect(afCalendarPixelsToMinutes(100, 0)).toBe(0);
  });
});

describe('afCalendarMonthCapacity', () => {
  it('keeps three chips at the default cell height and comfortable density', () => {
    expect(afCalendarMonthCapacity('comfortable')).toBe(3);
    expect(afCalendarMonthCapacity('comfortable', AF_CALENDAR_MONTH_CELL_PX)).toBe(3);
  });

  it('fits one more chip in compact and one fewer in touch', () => {
    // Era un 3 fijo: en compact sobraba una fila sin usar y en touch el tercer
    // chip quedaba cortado por abajo.
    expect(afCalendarMonthCapacity('compact')).toBe(4);
    expect(afCalendarMonthCapacity('touch')).toBe(2);
  });

  it('grows with the cell height', () => {
    expect(afCalendarMonthCapacity('comfortable', 200)).toBe(7);
    expect(afCalendarMonthCapacity('compact', 200)).toBe(9);
  });

  it('never drops below one chip, however small the cell', () => {
    expect(afCalendarMonthCapacity('touch', 0)).toBe(1);
    expect(afCalendarMonthCapacity('comfortable', -40)).toBe(1);
  });
});
