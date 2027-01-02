import { checkVisibleSeries, seriesSelection } from './af-calendar-series-review';
import { computed, effect, inject, NgZone, signal, untracked, type Signal } from '@angular/core';
import {
  AF_CALENDAR_REQUEST_ID,
  afCalendarAssignments,
  afCalendarBookingWindow,
  afCalendarHasAssignmentConflict,
  type AfCalendarRecurrenceEngine,
  type AfCalendarRecurrenceScope,
  type AfCalendarVisibleRange,
  type AfCalendarAvailability,
  type AfCalendarAvailabilityRequest,
  type AfCalendarBookingOptions,
  type AfCalendarBookingRequest,
  type AfCalendarBookingState,
  type AfCalendarEvent,
  type AfCalendarEventDraft,
  type AfCalendarEventSaveIntent,
  type AfCalendarResource,
} from '@argfit-ui/core';

interface BookingHost {
  events: Signal<readonly AfCalendarEvent[]>;
  range: Signal<AfCalendarVisibleRange>;
  recurrence: Signal<AfCalendarRecurrenceEngine | undefined>;
  options: Signal<AfCalendarBookingOptions | undefined>;
  availability: Signal<AfCalendarAvailability | undefined>;
  resources: Signal<readonly AfCalendarResource[]>;
  timeZone: Signal<string>;
  state: Signal<AfCalendarBookingState | undefined>;
  unavailable: Signal<boolean>;
  query: (value: AfCalendarAvailabilityRequest) => void;
  send: (value: AfCalendarBookingRequest) => void;
  complete: () => void;
}

interface Hold {
  request: AfCalendarBookingRequest;
  id: string;
  expiresAt: number;
}

/** Estado transitorio de un único borrador. La aplicación es dueña de la reserva. */
export class CalendarBookingSession {
  private readonly nextId = inject(AF_CALENDAR_REQUEST_ID);
  private readonly zone = inject(NgZone);
  private readonly pending = signal<AfCalendarBookingRequest | null>(null);
  private readonly hold = signal<Hold | null>(null);
  private readonly draft = signal<AfCalendarEventDraft | null>(null);
  private readonly previous = signal<AfCalendarEvent | undefined>(undefined);
  private readonly revision = signal(0);
  private readonly now = signal(0);
  readonly scope = signal<AfCalendarRecurrenceScope>('this');
  readonly error = signal<string | undefined>(undefined);
  readonly busy = computed(() => !!this.pending());
  readonly seconds = computed(() => {
    const hold = this.hold();
    return hold ? Math.max(0, Math.ceil((hold.expiresAt - this.now()) / 1000)) : null;
  });

  constructor(private readonly host: BookingHost) {
    effect(() => {
      const query = this.query();
      const remote = this.remoteQuery();
      const hold = untracked(this.hold);
      if (hold && hold.request.selection !== query) untracked(() => this.release());
      if (remote) untracked(() => this.host.query(remote));
    });
    effect(() => {
      const state = this.host.state();
      if (state) untracked(() => this.resolve(state));
    });
    effect((cleanup) => {
      const hold = this.hold();
      if (!hold) return;
      const timer = this.zone.runOutsideAngular(() =>
        setInterval(() => {
          this.now.set(Date.now());
          if (!this.seconds() && !this.busy()) this.expire();
        }, 1000),
      );
      cleanup(() => clearInterval(timer));
    });
  }

  // Cambiar título o notas no debe renovar la retención ni disparar otra consulta.
  private readonly selection = computed(
    () => {
      const draft = this.draft();
      const options = this.host.options();
      if (!draft || !options) return null;
      const previous = this.previous();
      const assignments =
        options.types && !options.types.includes(draft.typeId) ? [] : afCalendarAssignments(draft);
      if (
        !assignments.length &&
        !(
          previous &&
          (afCalendarAssignments(previous).length || previous.resourceId) &&
          (!options.types || options.types.includes(previous.type ?? ''))
        )
      )
        return null;
      const base = {
        ...afCalendarBookingWindow(draft),
        timeZone: this.host.timeZone(),
        assignments,
        typeId: draft.typeId,
        eventId: previous?.id,
        occurrenceId: previous?.occurrenceId,
        seriesId: previous?.seriesId,
        sourceVersion: previous?.sourceVersion,
      };
      if (
        !draft.date ||
        !((previous?.seriesId && this.scope() !== 'this') || (!previous && draft.recurrence))
      )
        return base;
      try {
        return seriesSelection(
          base,
          draft,
          previous,
          this.scope(),
          this.host.events(),
          this.host.range(),
          this.host.recurrence(),
        );
      } catch {
        return { ...base, visibleOccurrences: [] };
      }
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );

  readonly query = computed<AfCalendarAvailabilityRequest | null>(() => {
    this.revision();
    const selection = this.selection();
    if (!selection) return null;
    const requestId = this.nextId();
    if (!('visibleOccurrences' in selection) || !selection.visibleOccurrences)
      return { ...selection, requestId };
    return {
      ...selection,
      requestId,
      visibleOccurrences: selection.visibleOccurrences.map((s, i) => ({
        ...s,
        requestId: requestId + '-' + i,
      })),
    };
  });

  readonly remoteQuery = computed(() => {
    if (this.host.options()?.mode !== 'remote') return undefined;
    const query = this.query();
    return query?.assignments.length &&
      query.assignments.every(item => Number.isSafeInteger(item.quantity) && item.quantity > 0)
      ? query
      : undefined;
  });

  readonly result = computed(() => {
    const query = this.query();
    if (!query) return null;
    const previous = this.previous();
    if (previous && afCalendarHasAssignmentConflict(previous))
      return {
        status: 'invalid' as const,
        message: 'El recurso y las asignaciones del evento no coinciden',
      };
    if (this.host.unavailable())
      return { status: 'unknown' as const, message: 'Faltan datos para confirmar la reserva' };
    const data = this.host.availability();
    const hold = this.hold();
    if (hold && hold.request.selection === query && this.seconds()) {
      return { status: 'available' as const, message: 'Recursos retenidos' };
    }
    if (query.visibleOccurrences?.length === 0)
      return { status: 'invalid' as const, message: 'Revisa las fechas y la zona de la serie' };
    return checkVisibleSeries({
      query,
      resources: this.host.resources(),
      availability: data?.mode === this.host.options()?.mode ? data : undefined,
    });
  });

  open(draft: AfCalendarEventDraft, previous?: AfCalendarEvent) {
    this.reset();
    this.previous.set(previous);
    this.draft.set(draft);
  }

  change(draft: AfCalendarEventDraft) {
    if (this.busy()) return;
    this.draft.set(draft);
    this.error.set(undefined);
    const hold = this.hold();
    if (hold && hold.request.selection !== this.query()) this.release();
  }

  refresh() {
    if (this.busy() || this.hold()) return;
    this.revision.update((n) => n + 1);
    this.error.set(undefined);
  }

  reset() {
    this.release();
    this.error.set(undefined);
    this.scope.set('this');
    this.previous.set(undefined);
    this.draft.set(null);
    this.revision.update((n) => n + 1);
  }

  private release() {
    const hold = this.hold();
    if (!hold) return;
    this.hold.set(null);
    this.host.send({
      ...hold.request,
      action: 'release',
      requestId: this.nextId(),
      holdId: hold.id,
    });
  }

  private expire() {
    this.hold.set(null);
    this.refresh();
    this.error.set('La retención venció. Revisa la disponibilidad antes de continuar.');
  }

  submit(
    intent: AfCalendarEventSaveIntent,
    action: AfCalendarBookingRequest['action'],
    origin: AfCalendarBookingRequest['origin'] = 'editor',
  ) {
    if (this.busy()) return;
    if (action === 'cancel' && intent.recurrenceScope) this.scope.set(intent.recurrenceScope);
    const selection = this.query();
    if (!selection) return;
    const hold = this.hold();
    if (hold && hold.expiresAt <= Date.now()) {
      this.expire();
      return;
    }
    if (
      action === 'hold' &&
      (selection.visibleOccurrences ||
        hold ||
        !this.host.options()?.holds ||
        !selection.assignments.length)
    )
      return;
    if (action !== 'cancel' && (this.result()?.status !== 'available' || this.host.unavailable())) {
      this.error.set(this.result()?.message ?? 'Disponibilidad pendiente');
      return;
    }
    const request: AfCalendarBookingRequest = {
      ...intent,
      ...(selection.visibleOccurrences ||
      (intent.recurrenceScope && intent.recurrenceScope !== 'this')
        ? { requiresSeriesValidation: true as const }
        : {}),
      requestId: this.nextId(),
      action,
      selection,
      previous: this.previous(),
      origin,
      holdId: hold?.id,
    };
    this.error.set(undefined);
    this.pending.set(request);
    this.host.send(request);
  }

  private resolve(state: AfCalendarBookingState) {
    const request = this.pending();
    if (
      state.status === 'expired' &&
      this.hold()?.request.requestId === state.requestId &&
      !request
    ) {
      this.expire();
      return;
    }
    if (
      !request ||
      request.requestId !== state.requestId ||
      state.status === 'pending' ||
      state.status === 'released'
    )
      return;
    if (state.status === 'held') {
      if (request.action !== 'hold') return;
      this.pending.set(null);
      this.now.set(Date.now());
      if (!state.holdId || !Number.isFinite(state.expiresAt) || state.expiresAt <= this.now()) {
        this.expire();
        return;
      }
      this.hold.set({ id: state.holdId, expiresAt: state.expiresAt, request });
    } else if (state.status === 'confirmed') {
      if (request.action === 'hold') return;
      this.pending.set(null);
      this.hold.set(null);
      this.host.complete();
    } else if ('message' in state) {
      this.pending.set(null);
      if (state.status === 'expired') this.expire();
      else if (state.status === 'rejected') {
        this.release();
        this.refresh();
      }
      this.error.set(state.message);
    }
  }
}
