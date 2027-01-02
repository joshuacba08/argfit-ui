import { afCalendarClock } from './af-calendar-format';
import type { AfCalendarInteractionOrigin } from '../types/calendar-mutation.types';
import type { AfCalendarLabels } from '../types/calendar.types';

import { afCalendarAddDays, afCalendarLongDate } from './af-calendar-date';
import type { AfCalendarLayoutBounds } from './af-calendar-layout';
import {
  AF_CALENDAR_MIN_DURATION_MINUTES,
  AF_CALENDAR_SNAP_MINUTES,
  afCalendarClamp,
  afCalendarSnap,
  afCalendarToHhMm,
} from './af-calendar-time';

/**
 * Máquina de estados headless de arrastre, resize y creación por rango.
 *
 * Vive en core y no toca el DOM: los dos renderers comparten exactamente las
 * mismas reglas de imantado, mínimo y recorte, y esas reglas se pueden testear
 * sin puntero ni navegador — que es la única forma realista de probarlas.
 */

export type AfCalendarInteractionMode = 'move' | 'resize-start' | 'resize-end' | 'create';

export interface AfCalendarInteractionState {
  readonly mode: AfCalendarInteractionMode;
  readonly origin: AfCalendarInteractionOrigin;
  /** `null` mientras se dibuja un rango nuevo: todavía no hay evento. */
  readonly eventKey?: string;
  readonly eventId: string | null;
  readonly date: string;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly resourceId?: string;
  readonly kind: 'timed' | 'all-day';
  readonly endDate?: string;
  readonly anchorEndDate?: string;
  readonly durationDays: number;
  /**
   * Duración de pared del evento al empezar.
   *
   * Se conserva al cambiar de día: mover un entrenamiento de 90 minutos al
   * jueves lo deja de 90 minutos, no de 90 minutos menos lo que se recortó
   * contra el borde de la grilla.
   */
  readonly durationMinutes: number;
  /** Valores originales: cada delta se aplica sobre el ancla, no acumulativo. */
  readonly anchorDate: string;
  readonly anchorStartMinutes: number;
  readonly anchorEndMinutes: number;
  readonly anchorResourceId?: string;
  /** `false` hasta superar el umbral: un click no es un arrastre. */
  readonly active: boolean;
}

export interface AfCalendarInteractionSource {
  readonly mode: AfCalendarInteractionMode;
  readonly origin: AfCalendarInteractionOrigin;
  readonly eventKey?: string;
  readonly eventId?: string;
  readonly date: string;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly resourceId?: string;
  readonly kind?: 'timed' | 'all-day';
  readonly endDate?: string;
}

/**
 * Delta a aplicar sobre el ancla.
 *
 * La columna llega ya resuelta: solo el renderer sabe si el eje horizontal son
 * días o recursos, y el motor no tiene por qué enterarse.
 */
export interface AfCalendarInteractionDelta {
  readonly minutes: number;
  readonly date?: string;
  readonly resourceId?: string;
  readonly days?: number;
}

/** Reglas públicas y vendor-neutral compartidas por puntero y teclado. */
export interface AfCalendarInteractionConstraints {
  readonly snapMinutes?: number;
  readonly minDurationMinutes?: number;
  readonly maxDurationMinutes?: number;
}

export function afCalendarBeginInteraction(
  source: AfCalendarInteractionSource,
): AfCalendarInteractionState {
  const kind = source.kind ?? 'timed';
  const endDate =
    kind === 'all-day' ? (source.endDate ?? afCalendarAddDays(source.date, 1)) : undefined;
  return {
    mode: source.mode,
    origin: source.origin,
    eventId: source.eventId ?? null,
    eventKey: source.eventKey,
    date: source.date,
    startMinutes: source.startMinutes,
    endMinutes: source.endMinutes,
    resourceId: source.resourceId,
    kind,
    endDate,
    anchorEndDate: endDate,
    durationDays: endDate ? dayDistance(source.date, endDate) : 0,
    durationMinutes: source.endMinutes - source.startMinutes,
    anchorDate: source.date,
    anchorStartMinutes: source.startMinutes,
    anchorEndMinutes: source.endMinutes,
    anchorResourceId: source.resourceId,
    active: false,
  };
}

/** Marca la interacción como real una vez superado el umbral de arrastre. */
export function afCalendarActivateInteraction(
  state: AfCalendarInteractionState,
): AfCalendarInteractionState {
  return state.active ? state : { ...state, active: true };
}

export interface AfCalendarInteractionConversion {
  readonly kind: 'timed' | 'all-day';
  readonly date: string;
  readonly startMinutes?: number;
  readonly durationMinutes?: number;
  readonly durationDays?: number;
}

/**
 * Cambia de lane usando fecha civil y geometría absoluta.
 *
 * Se llama en cada frame mientras el puntero cruza el límite, por lo que no
 * acumula deltas ni produce saltos al volver a la grilla horaria.
 */
export function afCalendarConvertInteraction(
  state: AfCalendarInteractionState,
  conversion: AfCalendarInteractionConversion,
): AfCalendarInteractionState {
  if (conversion.kind === 'all-day') {
    const durationDays = Math.max(1, conversion.durationDays ?? (state.durationDays || 1));
    const endDate = afCalendarAddDays(conversion.date, durationDays);
    return {
      ...state,
      kind: 'all-day',
      date: conversion.date,
      endDate,
      // La conversion reancla el tramo civil completo. El ancla de dias se mide
      // siempre contra `anchorDate`/`anchorEndDate`: dejarlos apuntando al dia
      // previo a la conversion daba duraciones de un dia mas de las debidas, y
      // viniendo de un evento temporizado `anchorEndDate` no existia.
      anchorDate: conversion.date,
      anchorEndDate: endDate,
      durationDays,
      startMinutes: 0,
      endMinutes: 24 * 60,
    };
  }

  const durationMinutes = Math.max(
    AF_CALENDAR_MIN_DURATION_MINUTES,
    conversion.durationMinutes ?? (state.durationMinutes || 60),
  );
  const startMinutes = conversion.startMinutes ?? state.startMinutes;
  return {
    ...state,
    kind: 'timed',
    date: conversion.date,
    startMinutes,
    endMinutes: startMinutes + durationMinutes,
    durationMinutes,
    durationDays: 0,
    endDate: undefined,
  };
}

export function afCalendarApplyDelta(
  state: AfCalendarInteractionState,
  delta: AfCalendarInteractionDelta,
  bounds: AfCalendarLayoutBounds,
  constraints: AfCalendarInteractionConstraints = {},
): AfCalendarInteractionState {
  const snapMinutes = Math.max(1, constraints.snapMinutes ?? AF_CALENDAR_SNAP_MINUTES);
  const minDuration = Math.max(
    1,
    constraints.minDurationMinutes ?? AF_CALENDAR_MIN_DURATION_MINUTES,
  );
  const maxDuration = Math.max(
    minDuration,
    constraints.maxDurationMinutes ?? bounds.maxMinutes - bounds.minMinutes,
  );
  const minutes = afCalendarSnap(delta.minutes, snapMinutes);
  const min = bounds.minMinutes;
  const max = bounds.maxMinutes;

  if (state.kind === 'all-day') {
    const days = delta.days ?? 0;
    const anchorEndDate =
      state.anchorEndDate ?? state.endDate ?? afCalendarAddDays(state.anchorDate, 1);
    if (state.mode === 'resize-start') {
      const candidate = afCalendarAddDays(state.anchorDate, days);
      const latest = afCalendarAddDays(anchorEndDate, -1);
      const date = candidate < latest ? candidate : latest;
      return { ...state, date, durationDays: dayDistance(date, anchorEndDate) };
    }
    if (state.mode === 'resize-end') {
      const candidate = afCalendarAddDays(anchorEndDate, days);
      const earliest = afCalendarAddDays(state.anchorDate, 1);
      const endDate = candidate > earliest ? candidate : earliest;
      return { ...state, endDate, durationDays: dayDistance(state.anchorDate, endDate) };
    }
    const date = delta.date ?? afCalendarAddDays(state.anchorDate, days);
    return {
      ...state,
      date,
      endDate: afCalendarAddDays(date, state.durationDays),
    };
  }

  if (state.mode === 'resize-start') {
    const startMinutes = afCalendarClamp(
      state.anchorStartMinutes + minutes,
      Math.max(min, state.anchorEndMinutes - maxDuration),
      state.anchorEndMinutes - minDuration,
    );
    return {
      ...state,
      startMinutes,
      endMinutes: state.anchorEndMinutes,
      durationMinutes: state.anchorEndMinutes - startMinutes,
    };
  }

  if (state.mode === 'resize-end') {
    const endMinutes = afCalendarClamp(
      state.anchorEndMinutes + minutes,
      state.anchorStartMinutes + minDuration,
      Math.min(max, state.anchorStartMinutes + maxDuration),
    );
    return {
      ...state,
      startMinutes: state.anchorStartMinutes,
      endMinutes,
      durationMinutes: endMinutes - state.anchorStartMinutes,
    };
  }

  if (state.mode === 'create') {
    const edge = state.anchorStartMinutes + minutes;
    // El borde se recorta antes de derivar la duracion: recortar despues deja
    // un rango que vuelve a exceder el maximo al pegarse contra la grilla.
    let startMinutes = afCalendarClamp(
      Math.min(state.anchorStartMinutes, edge),
      min,
      max - minDuration,
    );
    let endMinutes = Math.max(startMinutes + minDuration, Math.max(state.anchorStartMinutes, edge));
    endMinutes = afCalendarClamp(endMinutes, startMinutes + minDuration, max);
    if (endMinutes - startMinutes > maxDuration) {
      endMinutes = startMinutes + maxDuration;
    }
    return {
      ...state,
      date: delta.date ?? state.date,
      resourceId: delta.resourceId ?? state.resourceId,
      startMinutes,
      endMinutes,
      durationMinutes: endMinutes - startMinutes,
    };
  }

  const startMinutes = afCalendarClamp(
    state.anchorStartMinutes + minutes,
    min,
    max - state.durationMinutes,
  );
  return {
    ...state,
    date: delta.date ?? state.date,
    resourceId: delta.resourceId ?? state.resourceId,
    startMinutes,
    endMinutes: startMinutes + state.durationMinutes,
  };
}

export interface AfCalendarKeyboardDelta {
  /** Minutos a sumar sobre el estado actual. */
  readonly minutes: number;
  /** Columnas a desplazar; el renderer resuelve a qué día o recurso equivalen. */
  readonly columns: number;
  /**
   * Lleva la ocurrencia contra un borde de la grilla.
   *
   * Los minutos exactos dependen de los límites y de la duración, así que los
   * resuelve `afCalendarKeyboardMinutes`, no la tabla de teclas.
   */
  readonly edge?: 'start' | 'end';
}

/**
 * Traduce una tecla a un desplazamiento.
 *
 * Es la contraparte del arrastre: toda intención disponible con el mouse tiene
 * un camino equivalente sin arrastre, o la release no se acepta.
 */
export function afCalendarKeyboardDelta(
  key: string,
  shiftKey = false,
  rtl = false,
): AfCalendarKeyboardDelta | null {
  const step = shiftKey ? 60 : AF_CALENDAR_SNAP_MINUTES;
  if (rtl) key = key === 'ArrowLeft' ? 'ArrowRight' : key === 'ArrowRight' ? 'ArrowLeft' : key;
  switch (key) {
    case 'ArrowUp':
      return { minutes: -step, columns: 0 };
    case 'ArrowDown':
      return { minutes: step, columns: 0 };
    case 'ArrowLeft':
      return { minutes: 0, columns: -1 };
    case 'ArrowRight':
      return { minutes: 0, columns: 1 };
    // Un paso grueso sin acorde: `Shift` + flecha hace lo mismo, pero exige dos
    // teclas a la vez y eso deja afuera a quien escribe con un solo dedo o con
    // un puntero de boca.
    case 'PageUp':
      return { minutes: -60, columns: 0 };
    case 'PageDown':
      return { minutes: 60, columns: 0 };
    case 'Home':
      return { minutes: 0, columns: 0, edge: 'start' };
    case 'End':
      return { minutes: 0, columns: 0, edge: 'end' };
    default:
      return null;
  }
}

/**
 * Minutos relativos al ancla que corresponden a una tecla.
 *
 * El teclado desplaza desde donde quedó la ocurrencia, no desde el ancla, y
 * cada delta se aplica igual sobre el ancla: la conversión vive acá para que
 * los dos renderers no la repitan con criterios distintos.
 */
export function afCalendarKeyboardMinutes(
  delta: AfCalendarKeyboardDelta,
  state: AfCalendarInteractionState,
  bounds: AfCalendarLayoutBounds,
): number {
  if (delta.edge === 'start') return bounds.minMinutes - state.anchorStartMinutes;
  if (delta.edge === 'end') {
    // `End` lleva el final contra el borde: en resize mueve ese borde, y al
    // mover conserva la duración y apoya el bloque entero contra el fondo.
    const target =
      state.mode === 'resize-end'
        ? bounds.maxMinutes - state.anchorEndMinutes
        : bounds.maxMinutes - state.durationMinutes - state.anchorStartMinutes;
    return target;
  }
  return state.startMinutes - state.anchorStartMinutes + delta.minutes;
}

/** Estado propuesto en la forma que consume el constructor de intenciones. */
export function afCalendarProposedInterval(state: AfCalendarInteractionState): {
  date: string;
  start: string;
  end: string;
  resourceId?: string;
  kind?: 'timed' | 'all-day';
  endDate?: string;
} {
  return {
    date: state.date,
    start: afCalendarToHhMm(state.startMinutes),
    end: afCalendarToHhMm(state.endMinutes),
    resourceId: state.resourceId,
    kind: state.kind,
    endDate: state.endDate,
  };
}

function dayDistance(start: string, end: string): number {
  const [startYear, startMonth, startDay] = start.split('-').map(Number);
  const [endYear, endMonth, endDay] = end.split('-').map(Number);
  return Math.max(
    1,
    Math.round(
      (Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(startYear, startMonth - 1, startDay)) /
        86_400_000,
    ),
  );
}

/**
 * Texto para la live region.
 *
 * Cada paso del modo mover se anuncia: sin esto, quien navega con lector no
 * tiene forma de saber dónde quedó el evento que está moviendo.
 */
export function afCalendarInteractionAnnouncement(
  title: string,
  state: AfCalendarInteractionState,
  labels: AfCalendarLabels,
): string {
  return labels.moveAnnouncement
    .replace('{title}', title)
    .replace('{day}', afCalendarLongDate(state.date, labels))
    .replace('{start}', afCalendarClock(afCalendarToHhMm(state.startMinutes), labels))
    .replace('{end}', afCalendarClock(afCalendarToHhMm(state.endMinutes), labels));
}
