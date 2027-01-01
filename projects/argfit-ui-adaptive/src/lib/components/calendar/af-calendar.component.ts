import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  type TemplateRef,
} from '@angular/core';

import {
  AF_CALENDAR_DEFAULT_LABELS,
  AF_CALENDAR_EVENT_TYPES,
  afCalendarAssignments,
  type AfCalendarBookingOptions,
  type AfCalendarBookingState,
  type AfCalendarBookingRequest,
  type AfCalendarAvailability,
  type AfCalendarAvailabilityRequest,
  AF_CALENDAR_MONTH_CELL_PX,
  AF_CALENDAR_REQUEST_ID,
  afCalendarAddDays,
  afCalendarMutationRequest,
  afCalendarNavigate,
  afCalendarToday,
  afCalendarVisibleRange,
  AfPlatformService,
  afCalendarToHhMm,
  afCalendarToMinutes,
  afCalendarValidateMutation,
  type AfCalendarAllowMutation,
  type AfCalendarDensity,
  type AfCalendarEvent,
  type AfCalendarEventDeleteIntent,
  type AfCalendarEventDraft,
  type AfCalendarEventSaveIntent,
  type AfCalendarEventTypeDefinition,
  type AfCalendarInteractionCancel,
  type AfCalendarLabels,
  type AfCalendarMutationRequest,
  type AfCalendarMutationDecision,
  type AfCalendarMutationUndoRequest,
  type AfCalendarRecurrenceScope,
  type AfCalendarRecurrenceScopeRequest,
  type AfCalendarResource,
  type AfCalendarView,
  type AfCalendarVisibleRange,
  type AfCalendarWeekday,
} from '@argfit-ui/core';
import { AfCalendarDesktopComponent } from '@argfit-ui/desktop';
import { AfCalendarMobileComponent } from '@argfit-ui/mobile';
import { AfEscapeKeyDirective, AfFocusTrapDirective } from '@argfit-ui/primitives';

import { AfSelectComponent } from '../select/af-select.component';
import { CalendarBookingSession } from './af-calendar-booking-session';
import { AfCalendarEventDetailComponent } from '../calendar-event-detail/af-calendar-event-detail.component';
import { AfCalendarEventEditorComponent } from '../calendar-event-editor/af-calendar-event-editor.component';

import {
  AfCalendarDayHeaderDirective,
  AfCalendarEventDirective,
  AfCalendarEditorFieldsDirective,
} from './af-calendar-event.directive';
import {
  AfCalendarEmptyDirective,
  AfCalendarErrorDirective,
  AfCalendarFooterDirective,
  AfCalendarToolbarDirective,
} from './af-calendar-slots.directive';

/**
 * Calendario adaptativo de ArgFit UI.
 *
 * Recibe las ocurrencias visibles y emite intenciones tipadas: no hace HTTP, no
 * persiste, no expande series y no convierte zonas horarias. La aplicación es
 * la fuente de verdad; el componente decide cómo se ve, no qué pasa.
 *
 * La vista y la fecha ancla son estado de trabajo: arrancan del input y se
 * mueven con la toolbar, pero cada movimiento se anuncia con `viewChange`,
 * `anchorDateChange` y `visibleRangeChange` para que el consumidor recargue su
 * ventana de datos.
 */
@Component({
  selector: 'af-calendar',
  imports: [
    AfCalendarDesktopComponent,
    AfSelectComponent,
    AfCalendarEventDetailComponent,
    AfCalendarEventEditorComponent,
    AfCalendarMobileComponent,
    AfEscapeKeyDirective,
    AfFocusTrapDirective,
  ],
  templateUrl: './af-calendar.component.html',
  styleUrl: './af-calendar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'af-calendar',
    '[attr.data-platform]': 'isMobile() ? "mobile" : "desktop"',
  },
})
export class AfCalendarComponent {
  private readonly platform = inject(AfPlatformService);
  private readonly nextRequestId = inject(AF_CALENDAR_REQUEST_ID);

  readonly events = input<readonly AfCalendarEvent[]>([]);
  readonly view = input<AfCalendarView>('week');
  readonly views = input<readonly AfCalendarView[]>(['day', 'week', 'month', 'agenda']);
  /** `YYYY-MM-DD`. Sin valor, hoy en la zona del dispositivo. */
  readonly anchorDate = input<string | undefined>(undefined);
  /**
   * Zona IANA de la organización. Obligatoria: inferirla del navegador es la
   * forma más rápida de mostrarle a un cuerpo técnico un entrenamiento a la
   * hora equivocada.
   */
  readonly timeZone = input.required<string>();
  readonly density = input<AfCalendarDensity>('comfortable');
  readonly firstDay = input<AfCalendarWeekday>(1);
  readonly hiddenDays = input<readonly AfCalendarWeekday[]>([]);
  /** Maximum number of all-day events initially visible per column. */
  readonly allDayMaxRows = input(3);
  readonly minTime = input('07:00');
  readonly maxTime = input('22:00');
  readonly nowIndicator = input(true, { transform: booleanAttribute });
  readonly showToolbar = input(true, { transform: booleanAttribute });
  /** Habilita mover y redimensionar. La creación se habilita con `selectable`. */
  readonly editable = input(false, { transform: booleanAttribute });
  /** Permisos independientes; `editable` continúa siendo el interruptor maestro. */
  readonly moveEnabled = input(true, { transform: booleanAttribute });
  readonly resizeStartEnabled = input(true, { transform: booleanAttribute });
  readonly resizeEndEnabled = input(true, { transform: booleanAttribute });
  readonly minDurationMinutes = input(15);
  readonly maxDurationMinutes = input<number | undefined>(undefined);
  readonly autoScroll = input(true, { transform: booleanAttribute });
  /**
   * Avanza de rango al sostener un arrastre contra el borde lateral, en
   * escritorio. Emite `anchorDateChange` como cualquier otra navegación.
   */
  readonly edgeNavigation = input(true, { transform: booleanAttribute });
  readonly timedAllDayConversion = input(false, { transform: booleanAttribute });
  /** Regla síncrona del producto aplicada antes de cualquier preview o output. */
  readonly allowMutation = input<AfCalendarAllowMutation | undefined>(undefined);
  readonly mutationTimeoutMs = input(8_000);
  /** Habilita dibujar un rango sobre una franja vacía para crear. */
  readonly selectable = input(false, { transform: booleanAttribute });
  /**
   * Duración de la franja que crea un click sobre un hueco, en escritorio.
   *
   * Con `selectable`, un click limpio sobre la grilla propone esta franja sin
   * obligar a arrastrar.
   */
  readonly createDurationMinutes = input(60);
  /**
   * Alto de la celda de mes, en píxeles.
   *
   * Define el `min-height` y, junto con `density`, cuántas actividades entran
   * antes del «+N más». Solo aplica en escritorio: móvil no tiene vista de mes.
   */
  readonly monthCellHeightPx = input(AF_CALENDAR_MONTH_CELL_PX);
  readonly createButton = input(false, { transform: booleanAttribute });
  /**
   * Hospeda el detalle y el editor en un modal propio.
   *
   * Con `false` el calendario solo emite `eventActivate` y `createPressed`, y
   * la aplicación decide dónde y cómo presentarlos — en un drawer, en una ruta
   * completa o en su propio diálogo.
   */
  readonly overlays = input(true, { transform: booleanAttribute });
  readonly eventTypes = input<readonly AfCalendarEventTypeDefinition[] | undefined>(undefined);
  readonly resources = input<readonly AfCalendarResource[]>([]);
  readonly booking = input<AfCalendarBookingOptions>();
  readonly availability = input<AfCalendarAvailability>();
  readonly bookingState = input<AfCalendarBookingState>();
  readonly availabilityRequest = output<AfCalendarAvailabilityRequest>();
  readonly bookingRequest = output<AfCalendarBookingRequest>();
  readonly editorRequest = output<{
    mode: 'create' | 'edit' | 'interaction';
    draft: AfCalendarEventDraft;
    event?: AfCalendarEvent;
  }>();
  private readonly registeredTypes = inject(AF_CALENDAR_EVENT_TYPES);
  readonly labels = input<AfCalendarLabels>(AF_CALENDAR_DEFAULT_LABELS);
  readonly height = input('640px');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly partial = input(false, { transform: booleanAttribute });
  readonly offline = input(false, { transform: booleanAttribute });
  readonly empty = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly ariaLabel = input('Calendario');

  readonly visibleRangeChange = output<AfCalendarVisibleRange>();
  readonly viewChange = output<AfCalendarView>();
  readonly anchorDateChange = output<string>();
  readonly eventActivate = output<AfCalendarEvent>();
  readonly retry = output<void>();

  /** Emitida en `pointerup`, nunca en `pointerdown`. */
  readonly eventMoveRequest = output<AfCalendarMutationRequest>();
  readonly eventResizeRequest = output<AfCalendarMutationRequest>();
  readonly rangeCreateRequest = output<AfCalendarMutationRequest>();
  readonly resourceAssignRequest = output<AfCalendarMutationRequest>();
  /** El alcance de una serie lo decide la aplicación, no el componente. */
  readonly recurrenceScopeRequest = output<AfCalendarRecurrenceScopeRequest>();
  readonly interactionCancel = output<AfCalendarInteractionCancel>();
  readonly mutationUndoRequest = output<AfCalendarMutationUndoRequest>();
  readonly createPressed = output<void>();
  readonly eventSave = output<AfCalendarEventSaveIntent>();
  readonly eventDelete = output<AfCalendarEventDeleteIntent>();

  protected readonly isMobile = this.platform.isMobile;

  protected readonly activeView = linkedSignal(() => this.view());
  protected readonly activeAnchor = linkedSignal(() => this.anchorDate() ?? afCalendarToday());
  protected readonly mobileResourceOptions = computed(() =>
    this.resources().map((resource) => ({ value: resource.id, label: resource.title })),
  );
  protected readonly mobileResource = linkedSignal({
    source: this.mobileResourceOptions,
    computation: (options, previous?: { value: string }) =>
      options.find((option) => option.value === previous?.value)?.value ?? options[0]?.value ?? '',
  });
  protected readonly mobileByResource = computed(
    () =>
      !!this.booking() &&
      this.isMobile() &&
      this.activeView() === 'resources' &&
      !!this.mobileResource(),
  );
  protected readonly mobileEvents = computed(() =>
    this.mobileByResource()
      ? this.events().filter((event) =>
          afCalendarAssignments(event).some((item) => item.resourceId === this.mobileResource()),
        )
      : this.events(),
  );
  protected readonly session = new CalendarBookingSession({
    options: this.booking,
    availability: this.availability,
    resources: this.resources,
    timeZone: this.timeZone,
    state: this.bookingState,
    unavailable: computed(
      () => this.loading() || this.offline() || this.partial() || !!this.error(),
    ),
    query: (q) => this.availabilityRequest.emit(q),
    send: (r) => this.bookingRequest.emit(r),
    complete: () => this.closeOverlays(),
  });

  protected readonly editorFields = contentChildren(AfCalendarEditorFieldsDirective);
  private readonly eventSlot = contentChild(AfCalendarEventDirective);
  private readonly dayHeaderSlot = contentChild(AfCalendarDayHeaderDirective);
  private readonly toolbarSlot = contentChild(AfCalendarToolbarDirective);
  private readonly emptySlot = contentChild(AfCalendarEmptyDirective);
  private readonly errorSlot = contentChild(AfCalendarErrorDirective);
  private readonly footerSlot = contentChild(AfCalendarFooterDirective);

  private readonly calendarToolbar = viewChild<TemplateRef<unknown>>('calendarToolbar');
  private readonly calendarEmpty = viewChild<TemplateRef<unknown>>('calendarEmpty');
  private readonly calendarError = viewChild<TemplateRef<unknown>>('calendarError');
  private readonly calendarFooter = viewChild<TemplateRef<unknown>>('calendarFooter');
  private readonly desktopRenderer = viewChild<AfCalendarDesktopComponent>('desktopRenderer');
  private readonly mobileRenderer = viewChild<AfCalendarMobileComponent>('mobileRenderer');

  protected readonly projectedEventTemplate = computed(() => this.eventSlot()?.templateRef);
  protected readonly projectedDayHeaderTemplate = computed(() => this.dayHeaderSlot()?.templateRef);
  protected readonly projectedToolbarTemplate = computed(() =>
    this.toolbarSlot() ? this.calendarToolbar() : undefined,
  );
  protected readonly projectedEmptyTemplate = computed(() =>
    this.emptySlot() ? this.calendarEmpty() : undefined,
  );
  protected readonly projectedErrorTemplate = computed(() =>
    this.errorSlot() ? this.calendarError() : undefined,
  );
  protected readonly projectedFooterTemplate = computed(() =>
    this.footerSlot() ? this.calendarFooter() : undefined,
  );

  /** Ventana visible actual. Pública para que el consumidor la lea sin esperar el output. */
  readonly currentRange = computed<AfCalendarVisibleRange>(() => {
    const view = this.activeView();
    const mobileColumns = this.isMobile() && view === 'resources';
    const range = afCalendarVisibleRange(mobileColumns ? 'three-day' : view, this.activeAnchor(), {
      firstDay: this.firstDay(),
      hiddenDays: mobileColumns ? [] : this.hiddenDays(),
      labels: this.labels(),
      timeZone: this.timeZone(),
    });
    return { ...range, view };
  });

  private lastEmittedRange = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => this.session.reset());
    // El rango se anuncia también en el primer render: sin eso el consumidor no
    // sabe qué ventana pedir hasta que el usuario navegue.
    effect(() => {
      const range = this.currentRange();
      const key = `${range.view}|${range.start}|${range.end}|${range.timeZone}`;
      if (untracked(() => this.lastEmittedRange) === key) return;
      this.lastEmittedRange = key;
      this.visibleRangeChange.emit(range);
    });
  }

  // ── Detalle y editor ───────────────────────────────────────────────

  /** Ocurrencia abierta en el modal de detalle. */
  protected readonly detailEvent = signal<AfCalendarEvent | null>(null);

  /** Borrador abierto en el modal de editor. */
  protected readonly editorDraft = signal<AfCalendarEventDraft | null>(null);
  protected readonly editorMode = signal<'create' | 'edit'>('create');
  protected readonly editorPurpose = signal<'event' | 'interaction'>('event');
  protected readonly editorEvent = signal<AfCalendarEvent | null>(null);
  private origin: AfCalendarBookingRequest['origin'] = 'editor';

  protected readonly selectedEventId = computed(
    () => this.detailEvent()?.id ?? this.editorEvent()?.id,
  );

  protected readonly editorScopes = computed<readonly AfCalendarRecurrenceScope[]>(() =>
    this.editorEvent()?.seriesId ? (['this', 'this-and-following', 'all'] as const) : [],
  );

  protected onEventActivate(event: AfCalendarEvent): void {
    this.eventActivate.emit(event);
    if (this.overlays()) this.detailEvent.set(event);
  }

  protected onCreatePressed(): void {
    this.createPressed.emit();
    const type = (this.eventTypes() ?? this.registeredTypes)[0];
    this.openEditor(null, {
      resourceId: this.mobileByResource() ? this.mobileResource() : undefined,
      date: this.activeAnchor(),
      start: '09:00',
      end: afCalendarToHhMm(540 + (type?.defaultDurationMinutes ?? 60)),
    });
  }

  /**
   * Una selección de rango confirmada abre el editor con la franja ya cargada.
   *
   * La intención se emite igual: la aplicación puede crear el evento sin pasar
   * por el editor si su producto no lo necesita.
   */
  protected onRangeCreateRequest(request: AfCalendarMutationRequest): void {
    this.rangeCreateRequest.emit(request);
    const resourceId = request.proposedResourceIds?.[0];
    if (request.proposedInterval.kind === 'all-day') {
      this.openEditor(null, {
        date: request.proposedInterval.startDate,
        kind: 'all-day',
        endDate: request.proposedInterval.endDate,
        resourceId,
        start: '09:00',
        end: '10:00',
      });
      return;
    }
    const [date, start] = request.proposedInterval.start.split('T');
    const end = request.proposedInterval.end.split('T')[1];
    this.openEditor(null, { date, start, end, resourceId });
  }

  protected onDetailEdit(event: AfCalendarEvent): void {
    this.editorPurpose.set('event');
    this.openEditor(event, {
      date: event.date,
      start: event.start,
      end: event.end,
    });
  }

  protected onEditorSave(intent: AfCalendarEventSaveIntent): void {
    if (this.session.busy()) return;
    this.session.change(intent.draft);
    if (this.session.query()) {
      if (this.editorPurpose() === 'interaction' && !this.emitEditorMutation(intent, true)) {
        this.session.error.set('El cambio no está permitido.');
        return;
      }
      this.session.submit(intent, intent.eventId ? 'reschedule' : 'confirm', this.origin);
      return;
    }
    if (this.editorPurpose() === 'interaction') {
      this.emitEditorMutation(intent);
      this.closeOverlays();
      return;
    }
    this.eventSave.emit(intent);
    this.closeOverlays();
  }

  protected onEventDelete(intent: AfCalendarEventDeleteIntent): void {
    const event = this.editorEvent() ?? this.detailEvent();
    if (event && this.isReservation(event)) {
      if (!this.editorDraft()) this.onDetailEdit(event);
      const draft = this.editorDraft();
      if (draft) {
        this.session.change(draft);
        this.session.submit({ ...intent, draft, sourceVersion: event.sourceVersion }, 'cancel');
      }
      return;
    }
    this.eventDelete.emit(intent);
    this.closeOverlays();
  }

  protected closeOverlays(): void {
    if (this.session.busy()) return;
    this.session.reset();
    this.origin = 'editor';
    this.detailEvent.set(null);
    this.editorDraft.set(null);
    this.editorEvent.set(null);
    this.editorPurpose.set('event');
  }

  /** Abre la alternativa accesible de mover/resize; F2 la invoca desde cada evento. */
  protected onInteractionEditRequest(event: AfCalendarEvent): void {
    if (!this.overlays()) this.eventActivate.emit(event);
    this.origin = 'keyboard';
    this.editorPurpose.set('interaction');
    this.openEditor(event, { date: event.date, start: event.start, end: event.end });
  }

  /** Respuesta controlada de la aplicación a una intención pendiente. */
  resolveMutation(decision: AfCalendarMutationDecision): void {
    this.desktopRenderer()?.resolveMutation(decision);
    this.mobileRenderer()?.resolveMutation(decision);
  }

  /** Emite una solicitud de undo usando un token opaco entregado por la aplicación. */
  requestMutationUndo(undoToken: string, request?: AfCalendarMutationRequest): void {
    this.mutationUndoRequest.emit({ undoToken, request });
  }

  private isReservation(event: AfCalendarEvent) {
    const options = this.booking();
    return (
      !!options &&
      (!options.types || options.types.includes(event.type ?? '')) &&
      (!!event.resourceId || !!afCalendarAssignments(event).length)
    );
  }

  protected onMutation(
    request: AfCalendarMutationRequest,
    fallback: 'move' | 'resize' | 'reassign',
  ) {
    const event = this.events().find(
      (e) => e.id === request.eventId && e.occurrenceId === request.occurrenceId,
    );
    if (!event || !this.isReservation(event)) {
      const output =
        fallback === 'move'
          ? this.eventMoveRequest
          : fallback === 'resize'
            ? this.eventResizeRequest
            : this.resourceAssignRequest;
      output.emit(request);
      return;
    }
    // El gesto prepara una edición. Solo Guardar puede confirmar el conjunto.
    this.resolveMutation({
      requestId: request.requestId,
      status: 'accepted',
      message: 'Revisa los recursos y confirma el cambio',
    });
    const interval = request.proposedInterval;
    const assignments = afCalendarAssignments(event).map((item, index) => ({
      ...item,
      resourceId: request.proposedResourceIds?.[index] ?? item.resourceId,
    }));
    this.origin = request.origin;
    this.openEditor(
      event,
      interval.kind === 'all-day'
        ? {
            date: interval.startDate,
            start: '00:00',
            end: '24:00',
            endDate: interval.endDate,
            kind: 'all-day',
            assignments,
          }
        : {
            date: interval.start.slice(0, 10),
            start: interval.start.slice(11),
            end: interval.end.slice(11),
            kind: 'timed',
            assignments,
          },
    );
  }

  private emitEditorMutation(intent: AfCalendarEventSaveIntent, validateOnly = false) {
    const event = this.editorEvent();
    if (!event) return false;
    const draft = intent.draft;
    const converted = event.kind !== draft.kind;
    const resized = event.start !== draft.start || event.end !== draft.end;
    const kind = converted
      ? draft.kind === 'all-day'
        ? 'timed-to-all-day'
        : 'all-day-to-timed'
      : resized
        ? 'resize'
        : 'move';
    const request = afCalendarMutationRequest({
      kind,
      requestId: this.nextRequestId(),
      timeZone: this.timeZone(),
      origin: 'keyboard',
      event,
      proposed: {
        kind: draft.kind,
        date: draft.date,
        start: draft.start,
        end: draft.end,
        endDate: draft.kind === 'all-day' ? (draft.endDate ?? afCalendarAddDays(draft.date, 1)) : undefined,
        resourceId: draft.resourceId,
      },
      recurrenceScope: intent.recurrenceScope,
    });
    const validation = afCalendarValidateMutation(request, this.allowMutation());
    if (!validation.allowed) {
      this.interactionCancel.emit({
        reason: 'invalid-target',
        requestId: request.requestId,
        eventId: request.eventId,
      });
      return false;
    }
    if (event.seriesId && !intent.recurrenceScope) {
      this.recurrenceScopeRequest.emit({
        request,
        scopes: ['this', 'this-and-following', 'all'],
      });
      return false;
    }
    if (validateOnly) return true;
    if (kind === 'resize') this.eventResizeRequest.emit(request);
    else this.eventMoveRequest.emit(request);
    return true;
  }

  private openEditor(
    event: AfCalendarEvent | null,
    slot: Pick<
      AfCalendarEventDraft,
      'date' | 'start' | 'end' | 'resourceId' | 'assignments' | 'endDate'
    > & { kind?: AfCalendarEvent['kind'] },
  ): void {
    const types = this.eventTypes() ?? this.registeredTypes;
    const draft: AfCalendarEventDraft = {
      typeId: event?.type ?? types?.[0]?.id ?? '',
      title: event?.title ?? '',
      date: slot.date,
      start: slot.start,
      end: this.normalisedEnd(slot.start, slot.end),
      kind: slot.kind ?? event?.kind ?? 'timed',
      endDate: slot.endDate ?? event?.endDate,
      resourceId: slot.assignments ? undefined : (slot.resourceId ?? event?.resourceId),
      assignments: slot.assignments ?? event?.assignments,
      values: (event?.meta ?? {}) as AfCalendarEventDraft['values'],
    };
    this.editorRequest.emit({
      mode: this.editorPurpose() === 'interaction' ? 'interaction' : event ? 'edit' : 'create',
      draft,
      event: event ?? undefined,
    });
    if (!this.overlays()) return;
    this.detailEvent.set(null);
    this.editorEvent.set(event);
    this.editorMode.set(event ? 'edit' : 'create');
    this.editorDraft.set(draft);
    this.session.open(draft, event ?? undefined);
  }

  /** Protege al editor de un rango invertido llegado desde la selección. */
  private normalisedEnd(start: string, end: string): string {
    const from = afCalendarToMinutes(start);
    const to = afCalendarToMinutes(end);
    return to !== from ? end : afCalendarToHhMm(from + 30);
  }

  protected onViewChange(view: AfCalendarView): void {
    if (
      this.isMobile() &&
      this.booking() &&
      view === 'three-day' &&
      this.views().includes('resources') &&
      !this.views().includes('three-day')
    ) {
      view = 'resources';
    }
    if (view === this.activeView()) return;
    this.activeView.set(view);
    this.viewChange.emit(view);
  }

  protected onNavigate(direction: -1 | 1): void {
    const next = afCalendarNavigate(this.activeView(), this.activeAnchor(), direction, {
      firstDay: this.firstDay(),
      hiddenDays: this.hiddenDays(),
      labels: this.labels(),
      timeZone: this.timeZone(),
    });
    this.setAnchor(next);
  }

  protected onToday(): void {
    this.setAnchor(afCalendarToday());
  }

  protected onDateSelect(date: string): void {
    this.setAnchor(date);
  }

  private setAnchor(date: string): void {
    if (date === this.activeAnchor()) return;
    this.activeAnchor.set(date);
    this.anchorDateChange.emit(date);
  }
}
