import type { TemplateRef } from '@angular/core';

import type { AfIconName } from './icon.types';

/**
 * Contrato público de `AfCalendar`.
 *
 * El calendario es una superficie de presentación: recibe ocurrencias ya
 * resueltas por la aplicación o un motor de series opcional. Proyecta los horarios
 * en la zona declarada y emite intenciones tipadas. La aplicación persiste los cambios.
 *
 * Todas las fechas son civiles (`YYYY-MM-DD`) y todas las horas son de pared
 * (`HH:mm`) dentro de la zona declarada por el consumidor. El fin de un
 * intervalo es **exclusivo**.
 */

export type AfCalendarView =
  | 'day'
  | 'three-day'
  | 'week'
  | 'work-week'
  | 'month'
  | 'year'
  | 'agenda'
  | 'resources'
  | 'timeline'
  | 'resource-timeline';

export type AfCalendarTimelineScale = 'day' | 'week' | 'month' | 'year';
export type AfCalendarResourceLayout = 'rows' | 'date-first' | 'resource-first';

/** Altura de slot: 24 px, 32 px y 44 px respectivamente. */
export type AfCalendarDensity = 'compact' | 'comfortable' | 'touch';

export type AfCalendarEventKind = 'timed' | 'all-day';

/**
 * Estado de sincronización o disponibilidad de una ocurrencia.
 *
 * El renderer nunca comunica el estado solo con color: siempre lo acompaña con
 * icono, trama o texto.
 */
export type AfCalendarEventState =
  | 'normal'
  | 'tentative'
  | 'pending'
  | 'syncing'
  | 'conflict'
  | 'cancelled'
  | 'readonly'
  | 'error';

/**
 * Token semántico de color de evento. El consumidor pasa un token, nunca CSS
 * arbitrario: cada valor resuelve a `--af-event-<token>-{accent,bg,border}`.
 */
export type AfCalendarColorToken = 'training' | 'match' | 'gym' | 'video' | 'medical' | 'neutral';

/** Día de la semana, 0 = domingo (misma convención que `Date#getDay`). */
export type AfCalendarWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface AfCalendarDisplay {
  readonly timeZone?: string;
  readonly locale?: string;
  readonly calendar?: string;
  readonly numberingSystem?: string;
  readonly hour12?: boolean;
  readonly direction?: 'ltr' | 'rtl';
}

export interface AfCalendarRecurrence {
  readonly rrule: string;
  readonly rDates?: readonly string[];
  readonly exDates?: readonly string[];
  /** Clave civil original. null cancela la ocurrencia. */
  readonly exceptions?: Readonly<Record<string, Partial<Omit<AfCalendarEvent,
    'id' | 'seriesId' | 'occurrenceId' | 'recurrence' | 'sourceTimeZone'>> | null>>;
}

export type AfCalendarRecurrenceEngine = (
  event: AfCalendarEvent, range: Pick<AfCalendarVisibleRange, 'start' | 'end'>
) => readonly AfCalendarEvent[];

export interface AfCalendarEvent {
  readonly timeZone?: string;
  readonly sourceTimeZone?: string;
  readonly recurrence?: AfCalendarRecurrence;
  readonly assignments?: readonly import('./calendar-booking.types').AfCalendarAssignment[];
  readonly id: string;
  /** Fecha civil `YYYY-MM-DD`. */
  readonly date: string;
  /** Hora de pared `HH:mm`. Ignorada cuando `kind` es `all-day`. */
  readonly start: string;
  /** Hora de pared exclusiva. Si es anterior al inicio, termina al día siguiente. Ignorada en `all-day`. */
  readonly end: string;
  readonly kind: AfCalendarEventKind;
  /** Fin civil exclusivo de un evento all-day. Por defecto, `date + 1 día`. */
  readonly endDate?: string;
  readonly title: string;
  readonly colorToken: AfCalendarColorToken;
  /** Identidad de la ocurrencia dentro de una serie. */
  readonly occurrenceId?: string;
  /** Identidad de la serie. La expansión la resuelve la aplicación. */
  readonly seriesId?: string;
  readonly subtitle?: string;
  /** `AfCalendarEventTypeDefinition['id']` cuando hay registro de tipos. */
  readonly type?: string;
  readonly state?: AfCalendarEventState;
  readonly resourceId?: string;
  /** Versión opaca para detectar conflictos; viaja en la intención. */
  readonly sourceVersion?: string;
  /** Campos propios del tipo. El componente no los interpreta. */
  readonly meta?: Readonly<Record<string, unknown>>;
}

export interface AfCalendarResource {
  /** Los nodos con hijos agrupan recursos. Solo las hojas admiten reservas. */
  readonly parentId?: string;
  /** Sin valor, el recurso es exclusivo. */
  readonly capacity?: number;
  /** Si se especifican, solo se puede reservar dentro de estas ventanas locales. Domingo = 0. */
  readonly businessHours?: readonly { readonly days: readonly number[]; readonly start: string; readonly end: string }[];
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly colorToken?: AfCalendarColorToken;
  readonly icon?: AfIconName;
}

/**
 * Ventana visible tras aplicar vista, ancla y días ocultos. Es lo que dispara
 * la carga de datos en la aplicación.
 */
export interface AfCalendarVisibleRange {
  readonly view: AfCalendarView;
  readonly anchorDate: string;
  /** Primer día del rango, inclusivo. */
  readonly start: string;
  /** Último día del rango + 1, **exclusivo**. */
  readonly end: string;
  /** Días efectivamente renderizados, ya sin `hiddenDays`. */
  readonly days: readonly string[];
  /** Título humano del rango, listo para la toolbar. */
  readonly title: string;
  readonly timeZone: string;
}

/**
 * Textos del calendario. Se exponen como input para que el producto controle
 * idioma y terminología sin que la librería tome una dependencia de i18n.
 */
export interface AfCalendarLabels {
  readonly reschedule?: string;
  readonly display?: AfCalendarDisplay;
  readonly scopes?: Readonly<Record<import('./calendar-mutation.types').AfCalendarRecurrenceScope, string>>;
  readonly simultaneous?: string;
  readonly selectEvents?: string;
  readonly clearSelection?: string;
  /** Longitud 7, índice 0 = domingo. */
  readonly weekdaysLong: readonly string[];
  /** Longitud 7, índice 0 = domingo. */
  readonly weekdaysShort: readonly string[];
  /** Longitud 12, índice 0 = enero. */
  readonly months: readonly string[];
  /** Longitud 12, índice 0 = enero. Abreviaturas para rangos entre meses. */
  readonly monthsShort: readonly string[];
  readonly today: string;
  readonly previous: string;
  readonly next: string;
  readonly allDay: string;
  readonly noEvents: string;
  /** Plantilla de eventos adicionales; `{count}` se reemplaza por el número. */
  readonly moreTemplate: string;
  /** Encabezado del grupo antes del rango visible. Admite `{time}` y `{count}`. */
  readonly beforeTimeTemplate?: string;
  /** Encabezado del grupo después del rango visible. Admite `{time}` y `{count}`. */
  readonly afterTimeTemplate?: string;
  /** Describe un bloque cuyo inicio queda fuera del rango visible. */
  readonly startsBeforeGrid?: string;
  /** Describe un bloque cuyo fin queda fuera del rango visible. */
  readonly endsAfterGrid?: string;
  /**
   * Texto para volver a colapsar una celda de mes expandida.
   *
   * Opcional para no romper los objetos de etiquetas ya escritos a mano; sin
   * valor, el renderer usa `'Ver menos'`.
   */
  readonly showLess?: string;
  /**
   * Plantilla del rango de una ocurrencia de varios días; `{start}` y `{end}`
   * se reemplazan por el primer y el último día. Opcional, igual que `showLess`.
   */
  readonly spanTemplate?: string;
  readonly nowIndicator: string;
  readonly moveMode: string;
  /** `{title}`, `{day}` y `{start}` se reemplazan al anunciar un movimiento. */
  readonly moveAnnouncement: string;
  readonly loading: string;
  readonly offline: string;
  readonly partial: string;
  readonly retry: string;
  readonly create: string;
  readonly viewLabels: Readonly<Record<Exclude<AfCalendarView, 'year' | 'timeline' | 'resource-timeline'>, string> & Partial<Record<AfCalendarView, string>>>;
  readonly timeline?: Partial<Record<AfCalendarResourceLayout | 'all' | 'filter' | 'scale' | 'layout' | 'unassigned' | 'activities', string>>;
  readonly stateLabels: Readonly<Record<AfCalendarEventState, string>>;
}

/** Franja temporal propuesta, antes de convertirse en intención. */
export interface AfCalendarTimeSelection {
  readonly date: string;
  readonly start: string;
  readonly end: string;
  readonly resourceId?: string;
}

export interface AfCalendarEventContext<TEvent extends AfCalendarEvent = AfCalendarEvent> {
  readonly $implicit: TEvent;
  readonly event: TEvent;
  /** `true` cuando el bloque es demasiado bajo para mostrar subtítulo. */
  readonly compact: boolean;
  readonly selected: boolean;
  readonly durationMinutes: number;
}

export type AfCalendarEventTemplate<TEvent extends AfCalendarEvent = AfCalendarEvent> = TemplateRef<
  AfCalendarEventContext<TEvent>
>;

export interface AfCalendarDayHeaderContext {
  readonly $implicit: string;
  readonly date: string;
  readonly isToday: boolean;
  readonly isWeekend: boolean;
  readonly eventCount: number;
}

export type AfCalendarDayHeaderTemplate = TemplateRef<AfCalendarDayHeaderContext>;

export interface AfCalendarCellContext extends AfCalendarDayHeaderContext {
  readonly events: readonly AfCalendarEvent[];
  readonly outside: boolean;
}
export interface AfCalendarResourceContext {
  readonly $implicit: AfCalendarResource;
  readonly date: string;
}
export interface AfCalendarPanelContext {
  readonly $implicit: AfCalendarEvent;
  readonly close: () => void;
  readonly edit?: () => void;
}
export interface AfCalendarBarContext {
  readonly $implicit: AfCalendarVisibleRange;
  readonly navigate: (step: -1 | 1) => void;
  readonly today: () => void;
  readonly changeView: (view: AfCalendarView) => void;
}
