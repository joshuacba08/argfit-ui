import type {
  AfCalendarEvent,
  AfCalendarResource,
  AfCalendarRecurrenceEngine,
} from './calendar.types';

export type AfCalendarExchangeFormat = 'json' | 'csv' | 'ics';

export interface AfCalendarDataset {
  readonly timeZone: string;
  readonly events: readonly AfCalendarEvent[];
  readonly resources?: readonly AfCalendarResource[];
  /** Lista explícita de campos de negocio portables en meta. */
  readonly metaKeys?: readonly string[];
}

export interface AfCalendarImportReview {
  readonly events: readonly AfCalendarEvent[];
  readonly resources: readonly AfCalendarResource[];
  readonly duplicates: readonly string[];
  readonly conflicts: readonly string[];
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export interface AfCalendarPrintOptions extends AfCalendarDataset {
  /** Intervalo civil de impresión, fin exclusivo. */
  readonly start: string;
  readonly end: string;
  readonly displayZone?: string;
  readonly hiddenDays?: readonly number[];
  readonly resourceId?: string;
  readonly recurrence?: AfCalendarRecurrenceEngine;
}
