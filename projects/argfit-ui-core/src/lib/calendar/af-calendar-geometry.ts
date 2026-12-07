import type { AfCalendarDensity } from '../types/calendar.types';

import { AF_CALENDAR_SLOT_MINUTES } from './af-calendar-time';

/**
 * Conversión entre minutos y píxeles de la grilla.
 *
 * La altura de slot viene del token de densidad, no de medir el DOM: así el
 * layout es determinista, no necesita `ResizeObserver` y no salta al hidratar.
 */

/** Altura de slot por densidad, en píxeles. Espeja los tokens `--af-calendar-slot-height-*`. */
export const AF_CALENDAR_SLOT_HEIGHT_PX: Readonly<Record<AfCalendarDensity, number>> = {
  compact: 24,
  comfortable: 32,
  touch: 44,
};

export function afCalendarMinutesToPixels(
  minutes: number,
  slotHeightPx: number,
  slotMinutes: number = AF_CALENDAR_SLOT_MINUTES,
): number {
  return (minutes / slotMinutes) * slotHeightPx;
}

export function afCalendarPixelsToMinutes(
  pixels: number,
  slotHeightPx: number,
  slotMinutes: number = AF_CALENDAR_SLOT_MINUTES,
): number {
  if (slotHeightPx <= 0) return 0;
  return (pixels / slotHeightPx) * slotMinutes;
}

export function afCalendarSlotHeight(density: AfCalendarDensity): number {
  return AF_CALENDAR_SLOT_HEIGHT_PX[density];
}

/**
 * Alto de celda de mes por defecto, en píxeles. Espeja el `min-height` del CSS.
 *
 * Es el valor con el que se calcula la capacidad cuando el consumidor no pide
 * otro: cambiar uno sin el otro deja la celda con más chips de los que entran.
 */
export const AF_CALENDAR_MONTH_CELL_PX = 104;

/** Alto del número de día más su separación, descontado de la celda. */
const MONTH_CELL_HEADER_PX = 24;

/** Padding vertical de la celda. */
const MONTH_CELL_PADDING_PX = 8;

/** Alto de un chip de mes más su gap, por densidad. */
export const AF_CALENDAR_MONTH_CHIP_PX: Readonly<Record<AfCalendarDensity, number>> = {
  compact: 18,
  comfortable: 22,
  touch: 28,
};

/**
 * Actividades que caben en una celda de mes antes de colapsar en «+N más».
 *
 * Estaba fijo en 3 para cualquier densidad y cualquier alto: en `compact` los
 * chips miden 18 px y sobraba una fila entera sin usar, y en `touch` miden 28 y
 * el tercero se cortaba por abajo. Se deriva de la densidad, igual que la altura
 * de slot, para que el layout siga siendo determinista y no haya que medir el
 * DOM ni esperar un `ResizeObserver`.
 */
export function afCalendarMonthCapacity(
  density: AfCalendarDensity,
  cellHeightPx: number = AF_CALENDAR_MONTH_CELL_PX,
): number {
  const usable = cellHeightPx - MONTH_CELL_HEADER_PX - MONTH_CELL_PADDING_PX;
  return Math.max(1, Math.floor(usable / AF_CALENDAR_MONTH_CHIP_PX[density]));
}
