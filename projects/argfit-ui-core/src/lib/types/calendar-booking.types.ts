import type { AfCalendarEvent, AfCalendarResource } from './calendar.types';
import type { AfCalendarEventSaveIntent } from './calendar-event-type.types';
import type { AfCalendarInteractionOrigin } from './calendar-mutation.types';

export interface AfCalendarAssignment {
  readonly resourceId: string;
  readonly quantity: number;
}

/** Hora civil YYYY-MM-DDTHH:mm en la zona de la consulta. Fin exclusivo. */
export interface AfCalendarWindow {
  readonly start: string;
  readonly end: string;
}

export interface AfCalendarBookingOptions {
  readonly mode: 'local' | 'remote';
  readonly holds?: boolean;
  /** Sin filtro, cualquier tipo puede reservar. Los eventos sin asignación siguen siendo ordinarios. */
  readonly types?: readonly string[];
  readonly stepMinutes?: number;
}

export interface AfCalendarAvailabilityRequest extends AfCalendarWindow {
  /** Consultas independientes para el alcance visible. Incluye la ocurrencia editada. */
  readonly visibleOccurrences?: readonly AfCalendarAvailabilityRequest[];
  readonly recurrenceScope?: import('./calendar-mutation.types').AfCalendarRecurrenceScope;
  readonly requestId: string;
  readonly timeZone: string;
  readonly assignments: readonly AfCalendarAssignment[];
  readonly eventId?: string;
  readonly occurrenceId?: string;
  readonly seriesId?: string;
  readonly sourceVersion?: string;
  readonly typeId: string;
}

export interface AfCalendarOccupancy extends AfCalendarWindow, AfCalendarAssignment {
  readonly holdId?: string;
}

export interface AfCalendarLocalAvailability extends AfCalendarWindow {
  readonly mode: 'local';
  /** Todas las ocurrencias que intersectan la cobertura, también las que no se dibujan. */
  readonly events: readonly AfCalendarEvent[];
  readonly blocks?: readonly (AfCalendarWindow & { readonly resourceId?: string })[];
  readonly holds?: readonly AfCalendarOccupancy[];
  readonly timeZone: string;
}

export interface AfCalendarRemoteAvailability {
  /** While a matching read is in flight, slots cannot authorize a booking. */
  readonly pending?: boolean;
  readonly occurrences?: readonly AfCalendarRemoteAvailability[];
  readonly mode: 'remote';
  readonly requestId: string;
  /** Saldo final, excluida la reserva en edición. No se descuenta otra vez la agenda. */
  readonly slots: readonly (AfCalendarWindow & {
    readonly resourceId: string;
    readonly free: number;
  })[];
  readonly error?: string;
}

export type AfCalendarAvailability = AfCalendarLocalAvailability | AfCalendarRemoteAvailability;

export interface AfCalendarAvailabilityResult {
  readonly pending?: boolean;
  readonly status: 'available' | 'unknown' | 'blocked' | 'invalid';
  readonly message: string;
  readonly resourceId?: string;
  readonly interval?: AfCalendarWindow;
  readonly missing?: number;
}

export interface AfCalendarBookingRequest extends AfCalendarEventSaveIntent {
  /** La aplicación comprueba el resto de la serie antes de confirmar. */
  readonly requiresSeriesValidation?: true;
  readonly requestId: string;
  readonly action: 'hold' | 'release' | 'confirm' | 'reschedule' | 'cancel';
  readonly selection: AfCalendarAvailabilityRequest;
  readonly previous?: AfCalendarEvent;
  readonly holdId?: string;
  readonly origin: AfCalendarInteractionOrigin | 'editor';
}

export type AfCalendarBookingState = { readonly requestId: string } & (
  | { readonly status: 'pending' | 'confirmed' | 'released' }
  | { readonly status: 'held'; readonly holdId: string; readonly expiresAt: number }
  | { readonly status: 'rejected' | 'expired' | 'error'; readonly message: string }
);

export interface AfCalendarBookingCheck {
  readonly query: AfCalendarAvailabilityRequest;
  readonly resources: readonly AfCalendarResource[];
  readonly availability?: AfCalendarAvailability;
  readonly holdId?: string;
}
