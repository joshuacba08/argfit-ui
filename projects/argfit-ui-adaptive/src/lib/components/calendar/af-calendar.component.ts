import type { CalendarTimelineComponent } from './af-calendar-timeline.component';
import { AF_TIMELINE_RENDERER, AF_EXCHANGE_RENDERER } from './af-calendar-extensions';
import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import { AfCalendarMiniMonthComponent } from '../calendar-mini-month/af-calendar-mini-month.component';
import { CalendarSurface, calendarSlot } from './af-calendar-surface';
import {
  afterRenderEffect,
  booleanAttribute,
  type ElementRef,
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
  afCalendarEventKey,
  afCalendarResourceTree,
  type AfCalendarTimelineScale, type AfCalendarImportReview,
  type AfCalendarResourceLayout,
  afCalendarDiffDays,
  afCalendarEventDuration,
  afCalendarEventsOn,
  afCalendarLongDate,
  type AfCalendarBarContext,
  type AfCalendarPanelContext,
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
  afCalendarPrepareEvents, afCalendarClock, afCalendarDisplayLabels, afCalendarWallTime,
  type AfCalendarDisplay, type AfCalendarRecurrenceEngine,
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

import { AfButtonComponent } from '../button/af-button.component';
import { AfSelectComponent } from '../select/af-select.component';
import { CalendarBookingSession } from './af-calendar-booking-session';
import { AfCalendarEventDetailComponent } from '../calendar-event-detail/af-calendar-event-detail.component';
import { AfCalendarEventEditorComponent } from '../calendar-event-editor/af-calendar-event-editor.component';

import {
  AfCalendarDayHeaderDirective,
  AfCalendarCellDirective,
  AfCalendarPanelDirective,
  AfCalendarBarDirective,
  AfCalendarResourceDirective,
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
 * Proyecta eventos y series en la zona visible. La aplicación conserva las fuentes
 * y persiste las intenciones de edición o reserva.
 *
 * La vista y la fecha ancla son estado de trabajo: arrancan del input y se
 * mueven con la toolbar, pero cada movimiento se anuncia con `viewChange`,
 * `anchorDateChange` y `visibleRangeChange` para que el consumidor recargue su
 * ventana de datos.
 */
@Component({
  selector: 'af-calendar',
  imports: [
    NgTemplateOutlet, NgComponentOutlet,
    AfCalendarMiniMonthComponent,
    AfCalendarDesktopComponent,
    AfSelectComponent,
    AfButtonComponent,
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
    '[attr.dir]': "display()?.direction ?? null",
    '[style.--af-calendar-axis-width]': "display()?.hour12 ? '5rem' : null",
    '[attr.data-view]': 'activeView()',
    '(contextmenu)': 'openMenu($event)',
    '(keydown)': 'surfaceKey($event)',
    '(focusin)': 'showHint($event)',
    '(mouseover)': 'showHint($event)',
    '(mouseout)': 'surface.hint.set(null)',
    '(focusout)': 'surface.hint.set(null)',
    '(pointerdown)': 'surface.hint.set(null)',
    '[attr.data-platform]': 'isMobile() ? "mobile" : "desktop"',
  },
})
export class AfCalendarComponent {
  private readonly platform = inject(AfPlatformService);
  private readonly nextRequestId = inject(AF_CALENDAR_REQUEST_ID);

  readonly events = input<readonly AfCalendarEvent[]>([]);
  readonly view = input<AfCalendarView>('week');
  readonly views = input<readonly AfCalendarView[]>(['day', 'week', 'month', 'agenda']);
  /** `YYYY-MM-DD`. Sin valor, hoy en la zona visible. */
  readonly anchorDate = input<string | undefined>(undefined);
  /**
   * Zona IANA de la organización. Obligatoria: inferirla del navegador es la
   * forma más rápida de mostrarle a un cuerpo técnico un entrenamiento a la
   * hora equivocada.
   */
  readonly timeZone = input.required<string>();
  /** Motor opcional. Las ocurrencias que proporciona la aplicación se respetan. */
  readonly recurrence = input<AfCalendarRecurrenceEngine>();
  readonly display = input<AfCalendarDisplay>();
  private readonly presentation = computed(() => {
    const display = this.display();
    const zone = display?.timeZone ?? this.timeZone();
    try {
      afCalendarWallTime(Date.now(),zone);
      const labels = afCalendarDisplayLabels(this.labels(),display);
      afCalendarClock('00:00',labels);
      return {zone, labels};
    } catch {
      return {zone:'UTC', labels:this.labels(), error:'Revisa la zona horaria y el formato regional.'};
    }
  });
  protected readonly zone = computed(() => this.presentation().zone);
  protected readonly uiLabels = computed(() => this.presentation().labels);
  protected clock(time: string) { return afCalendarClock(time,this.uiLabels()); }
  private readonly prepared = computed(() => {
    try {
      if (this.presentation().error) return {items:[],error:this.presentation().error};
      return {items: afCalendarPrepareEvents(this.events(),this.currentRange(),this.timeZone(),this.recurrence())};
    } catch (error) {
      return {items: [], error: error instanceof Error ? error.message : 'Revisa los eventos del calendario.'};
    }
  });
  readonly occurrences = computed(() => this.prepared().items);
  protected readonly loadError = computed(() => this.error() ?? this.hierarchy().error ?? this.presentation().error ?? this.prepared().error);
  private readonly supply = computed(() => {
    const data = this.availability();
    if (data?.mode !== 'local') return data;
    try {
      const range = {start: data.start.slice(0,10), end: afCalendarAddDays(data.end.slice(0,10),1), timeZone: data.timeZone};
      return {...data,events: afCalendarPrepareEvents(data.events,range,this.timeZone(),this.recurrence())};
    } catch { return undefined; }
  });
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
  /** Herramientas opcionales de archivo e impresión. */
  readonly exchange = input(false, { transform: booleanAttribute });
  protected readonly exchangeRenderer = inject(AF_EXCHANGE_RENDERER, {optional:true});
  readonly exchangeMetaKeys = input<readonly string[]>([]);
  readonly importRequest = output<AfCalendarImportReview>();
  readonly printResource = computed(() => this.mobileByResource() ? this.mobileResource() :
    this.activeView() === 'resource-timeline' ? this.activeResourceId() : '');
  readonly timelineScale = input<AfCalendarTimelineScale>('week');
  readonly timelineScaleChange = output<AfCalendarTimelineScale>();
  readonly resourceLayout = input<AfCalendarResourceLayout>('rows');
  readonly resourceLayoutChange = output<AfCalendarResourceLayout>();
  readonly selectedResourceId = input('');
  readonly selectedResourceIdChange = output<string>();
  readonly collapsedResourceIds = input<readonly string[]>([]);
  readonly collapsedResourceIdsChange = output<readonly string[]>();
  protected readonly activeScale = linkedSignal(() => this.timelineScale());
  protected readonly activeLayout = linkedSignal(() => this.resourceLayout());
  protected readonly activeResourceId = linkedSignal(() => this.selectedResourceId());
  protected readonly foldedGroups = linkedSignal(() => this.collapsedResourceIds());
  protected readonly hierarchy = computed(() => {
    try { return {nodes: afCalendarResourceTree(this.resources())}; }
    catch (error) { return {nodes: [], error: (error as Error).message}; }
  });
  protected readonly leaves = computed(() => this.hierarchy().nodes.filter(n => !n.group).map(n => n.resource));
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
  readonly multiSelect = input(false, { transform: booleanAttribute });
  readonly selectedEvents = input<readonly AfCalendarEvent[]>([]);
  readonly selectedEventsChange = output<readonly AfCalendarEvent[]>();
  readonly dateSelect = output<string>();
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
  protected readonly activeAnchor = linkedSignal(() => this.anchorDate() ?? afCalendarWallTime(Date.now(),this.zone()).slice(0,10));
  protected readonly mobileResourceOptions = computed(() =>
    this.leaves().map((resource) => ({ value: resource.id, label: resource.title })),
  );
  protected readonly mobileResource = computed(() => {
    const options = this.mobileResourceOptions();
    return options.find(option => option.value === this.activeResourceId())?.value ?? options[0]?.value ?? '';
  });
  protected chooseMobileResource(id: string | null) {
    if (id && id !== this.mobileResource()) {
      this.activeResourceId.set(id);
      this.selectedResourceIdChange.emit(id);
    }
  }
  protected readonly mobileViewOptions = computed(() =>
    this.views().map(value => ({value, label: this.uiLabels().viewLabels[value] ?? 'Año'})),
  );
  protected chooseMobileView(id: string | null) {
    const view = this.views().find(value => value === id);
    if (view) this.onViewChange(view);
  }
  protected readonly mobileByResource = computed(
    () =>
      this.isMobile() &&
      this.activeView() === 'resources' &&
      !!this.mobileResource(),
  );
  protected readonly mobileEvents = computed(() =>
    this.mobileByResource()
      ? this.occurrences().filter((event) =>
          afCalendarAssignments(event).some((item) => item.resourceId === this.mobileResource()),
        )
      : this.occurrences(),
  );
  protected readonly session = new CalendarBookingSession({
    options: this.booking,
    availability: this.supply,
    events: this.occurrences,
    range: computed(() => this.currentRange()),
    recurrence: this.recurrence,
    resources: this.leaves,
    timeZone: this.zone,
    state: this.bookingState,
    unavailable: computed(
      () => this.loading() || this.offline() || this.partial() || !!this.loadError(),
    ),
    query: (q) => this.availabilityRequest.emit(q),
    send: (r) => this.bookingRequest.emit(r),
    complete: () => this.closeOverlays(),
  });

  /** Remote selection for a consumer resource. Undefined closes the read, including on editor dismissal. */
  readonly availabilityQuery = this.session.remoteQuery;

  protected readonly editorFields = contentChildren(AfCalendarEditorFieldsDirective);
  protected readonly surface = new CalendarSurface(this.occurrences, this.selectedEvents,
    this.multiSelect, value => this.selectedEventsChange.emit(value));
  protected readonly eventKey = afCalendarEventKey;
  protected readonly longDate = afCalendarLongDate;
  private readonly projectedEventTemplateSlots = contentChildren(AfCalendarEventDirective);
  protected readonly projectedEventTemplate = calendarSlot(this.projectedEventTemplateSlots, this.activeView);
  private readonly projectedDayHeaderTemplateSlots = contentChildren(AfCalendarDayHeaderDirective);
  protected readonly projectedDayHeaderTemplate = calendarSlot(this.projectedDayHeaderTemplateSlots, this.activeView);
  private readonly cellSlots = contentChildren(AfCalendarCellDirective);
  protected readonly cell = calendarSlot(this.cellSlots, this.activeView);
  private readonly resourceSlots = contentChildren(AfCalendarResourceDirective);
  protected readonly resource = calendarSlot(this.resourceSlots, this.activeView);
  private readonly panelSlots = contentChildren(AfCalendarPanelDirective);
  protected readonly panel = calendarSlot(this.panelSlots, this.activeView);
  private readonly barSlots = contentChildren(AfCalendarBarDirective);
  protected readonly bar = calendarSlot(this.barSlots, this.activeView);
  protected readonly currentResource = computed(() => this.resources().find(r => r.id === this.mobileResource()));
  protected readonly visibleAnchor = computed(() => {
    const {days, view, anchorDate} = this.currentRange();
    if (days.includes(anchorDate)) return anchorDate;
    if (view === 'month') return days.find(day => day.startsWith(anchorDate.slice(0, 7))) ?? anchorDate;
    return days[0] ?? anchorDate;
  });
  protected readonly yearMonths = computed(() => {
    const year = this.activeAnchor().slice(0, 4);
    const events = this.occurrences();
    return Array.from({length:12}, (_, index) => {
      const prefix = year + '-' + String(index + 1).padStart(2,'0');
      const date = prefix + '-01';
      return { date, events: events.filter(event => event.date.startsWith(prefix) ||
        (event.kind === 'all-day' && event.date < date && (event.endDate ?? '') > date)) };
    });
  });
  protected readonly barContext = computed<AfCalendarBarContext>(() => ({
    $implicit: this.currentRange(),
    navigate: step => this.onNavigate(step),
    today: () => this.onToday(),
    changeView: view => this.onViewChange(view),
  }));
  protected panelContext(event: AfCalendarEvent): AfCalendarPanelContext {
    return {
      $implicit: event,
      close: () => this.closeOverlays(),
      edit: this.canEdit(event) ? () => this.onDetailEdit(event) : undefined,
    };
  }
  private readonly toolbarSlot = contentChild(AfCalendarToolbarDirective);
  private readonly emptySlot = contentChild(AfCalendarEmptyDirective);
  private readonly errorSlot = contentChild(AfCalendarErrorDirective);
  private readonly footerSlot = contentChild(AfCalendarFooterDirective);

  private readonly scrim = viewChild<ElementRef<HTMLElement>>('scrim');
  private readonly calendarToolbar = viewChild<TemplateRef<unknown>>('calendarToolbar');
  private readonly calendarEmpty = viewChild<TemplateRef<unknown>>('calendarEmpty');
  private readonly calendarError = viewChild<TemplateRef<unknown>>('calendarError');
  private readonly calendarFooter = viewChild<TemplateRef<unknown>>('calendarFooter');
  protected readonly timeline = inject(AF_TIMELINE_RENDERER, {optional:true});
  private readonly timelineOutlet = viewChild<NgComponentOutlet<CalendarTimelineComponent>>('timelineRenderer');
  protected readonly timelineInputs = computed(() => ({
    range:this.currentRange(), events:this.occurrences(), nodes:this.hierarchy().nodes,
    scale:this.activeScale(), layout:this.activeLayout(), views:this.views(),
    selected:this.activeResourceId(), collapsed:this.foldedGroups(), labels:this.uiLabels(),
    mobile:this.isMobile(), height:this.height(), minTime:this.minTime(), ariaLabel:this.ariaLabel(),
    showToolbar:this.showToolbar(), createButton:this.createButton(), selection:this.surface.keys(),
    multiSelect:this.multiSelect(), eventTemplate:this.projectedEventTemplate(), resourceTemplate:this.resource(),
    loading:this.loading(), partial:this.partial(), offline:this.offline(), empty:this.empty(), error:this.loadError(),
    editable:this.editable(), moveEnabled:this.moveEnabled(), allowMutation:this.allowMutation(),
    selectable:this.selectable(), createDurationMinutes:this.createDurationMinutes(),
    tools:this.calendarToolbar(), errorTemplate:this.projectedErrorTemplate(),
    emptyTemplate:this.projectedEmptyTemplate(), footer:this.projectedFooterTemplate(),
  }));
  private readonly desktopRenderer = viewChild<AfCalendarDesktopComponent>('desktopRenderer');
  private readonly mobileRenderer = viewChild<AfCalendarMobileComponent>('mobileRenderer');

  protected readonly projectedToolbarTemplate = computed(() =>
    this.bar() || this.toolbarSlot() ? this.calendarToolbar() : undefined,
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
    return afCalendarVisibleRange(view, this.activeAnchor(), {
      mobile: this.isMobile(),
      timelineScale: this.activeScale(),
      firstDay: this.firstDay(),
      hiddenDays: this.hiddenDays(),
      labels: this.uiLabels(),
      timeZone: this.zone(),
    });
  });

  private lastEmittedRange = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => this.session.reset());

    // Apoya la hoja en la parte visible del calendario, incluso con teclado virtual.
    afterRenderEffect(cleanup => {
      const overlay = this.scrim()?.nativeElement;
      const win = overlay?.ownerDocument.defaultView;
      if (!overlay || !win || !this.isMobile()) return;
      const viewport = win.visualViewport;
      const fit = () => {
        const bounds = overlay.getBoundingClientRect();
        const top = viewport?.offsetTop ?? 0;
        const bottom = top + (viewport?.height ?? win.innerHeight);
        overlay.style.paddingTop = Math.max(0, top - bounds.top) + 'px';
        overlay.style.paddingBottom = Math.max(0, bounds.bottom - bottom) + 'px';
      };
      fit();
      const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
      observer?.observe(overlay.parentElement!);
      win.addEventListener('scroll', fit, true);
      win.addEventListener('resize', fit);
      viewport?.addEventListener('resize', fit);
      viewport?.addEventListener('scroll', fit);
      cleanup(() => {
        observer?.disconnect();
        win.removeEventListener('scroll', fit, true);
        win.removeEventListener('resize', fit);
        viewport?.removeEventListener('resize', fit);
        viewport?.removeEventListener('scroll', fit);
        overlay.style.removeProperty('padding-top');
        overlay.style.removeProperty('padding-bottom');
      });
    });
    effect((cleanup) => {
      const renderer = this.timelineOutlet()?.componentInstance;
      if (!renderer) return;
      const subscriptions = [
        renderer.scaleChange.subscribe(v => { this.activeScale.set(v); this.timelineScaleChange.emit(v); }),
        renderer.layoutChange.subscribe(v => { this.activeLayout.set(v); this.resourceLayoutChange.emit(v); }),
        renderer.selectedChange.subscribe(v => { this.activeResourceId.set(v); this.selectedResourceIdChange.emit(v); }),
        renderer.collapsedChange.subscribe(v => { this.foldedGroups.set(v); this.collapsedResourceIdsChange.emit(v); }),
        renderer.navigate.subscribe(v => this.onNavigate(v)),
        renderer.today.subscribe(() => this.onToday()),
        renderer.viewChange.subscribe(v => this.onViewChange(v)),
        renderer.retry.subscribe(() => this.retry.emit()),
        renderer.create.subscribe(() => this.onCreatePressed()),
        renderer.dateSelect.subscribe(v => this.onDateSelect(v)),
        renderer.activate.subscribe(v => this.onEventActivate(v)),
        renderer.toggle.subscribe(v => this.surface.toggle(v)),
        renderer.group.subscribe(v => this.surface.openGroup(v,v.trigger)),
        renderer.edit.subscribe(v => this.onInteractionEditRequest(v)),
        renderer.cancelled.subscribe(v => this.interactionCancel.emit(v)),
        renderer.mutation.subscribe(v => this.onTimelineMutation(v)),
        renderer.scrolling.subscribe(() => this.surface.dismiss(false)),
      ];
      cleanup(() => subscriptions.forEach(s => s.unsubscribe()));
    });
    // El rango se anuncia también en el primer render: sin eso el consumidor no
    // sabe qué ventana pedir hasta que el usuario navegue.
    effect(() => {
      const range = this.currentRange();
      const key = `${range.view}|${range.start}|${range.end}|${range.timeZone}|${range.days.join()}`;
      if (untracked(() => this.lastEmittedRange) === key) return;
      untracked(() => {
        this.surface.restoreVisibleFocus();
        this.surface.dismiss(false);
      });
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

  protected canEdit(event: AfCalendarEvent) {
    return this.editable() && event.state !== 'readonly' && event.state !== 'cancelled';
  }

  protected showHint(event: MouseEvent | FocusEvent) {
    if (!this.isMobile() && this.overlays() && !this.detailEvent() && !this.editorDraft()
        && !('buttons' in event && event.buttons)) this.surface.anchor(event.target, false);
  }

  protected openMenu(event: MouseEvent | KeyboardEvent) {
    if (this.overlays() && this.surface.anchor(event.target, true)) event.preventDefault();
  }

  protected surfaceKey(key: KeyboardEvent) {
    if (key.key === 'Escape') this.surface.escape(key);
    if ((key.shiftKey && key.key === 'F10') || key.key === 'ContextMenu') this.openMenu(key);
  }

  protected onEventActivate(event: AfCalendarEvent): void {
    if (this.multiSelect() && this.surface.choosing()) {
      this.surface.toggle(event);
      return;
    }
    this.showDetail(event);
  }

  protected showDetail(event: AfCalendarEvent) {
    this.surface.dismiss(false);
    this.eventActivate.emit(event);
    if (this.overlays()) this.detailEvent.set(event);
  }

  protected onCreatePressed(): void {
    this.createPressed.emit();
    const type = (this.eventTypes() ?? this.registeredTypes)[0];
    this.openEditor(null, {
      resourceId: this.mobileByResource() ? this.mobileResource() :
        this.activeView() === 'resource-timeline' ? this.leaves().find(r => r.id === this.activeResourceId())?.id : undefined,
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
    if (!this.canEdit(event)) return;
    this.surface.dismiss(false);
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
    const event = this.editorEvent();
    const draft = intent.draft;
    const interaction = this.editorPurpose() === 'interaction';
    const booking = !!this.session.query();
    const changed = event && (event.kind !== draft.kind || event.date !== draft.date ||
      (draft.kind === 'timed' ? event.start !== draft.start || event.end !== draft.end
        : (event.endDate ?? afCalendarAddDays(event.date, 1)) !==
          (draft.endDate ?? afCalendarAddDays(draft.date, 1))));
    if ((event && !this.canEdit(event)) ||
        ((interaction || changed) && !this.emitEditorMutation(intent, booking || !interaction))) {
      this.session.error.set('El cambio no está permitido.');
      return;
    }
    if (booking) {
      this.session.submit(intent, intent.eventId ? 'reschedule' : 'confirm', this.origin);
      return;
    }
    if (!interaction) this.eventSave.emit(intent);
    this.closeOverlays();
  }

  protected onEventDelete(intent: AfCalendarEventDeleteIntent): void {
    const event = this.editorEvent() ?? this.detailEvent();
    if (event && !this.canEdit(event)) return;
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
  protected onInteractionEditRequest(event: AfCalendarEvent, origin: 'touch' | 'keyboard' = 'keyboard'): void {
    if (!this.canEdit(event)) return;
    if (!this.overlays()) this.eventActivate.emit(event);
    this.surface.dismiss(false);
    this.origin = origin;
    this.editorPurpose.set('interaction');
    this.openEditor(event, { date: event.date, start: event.start, end: event.end });
  }

  /** Respuesta controlada de la aplicación a una intención pendiente. */
  resolveMutation(decision: AfCalendarMutationDecision): void {
    this.timelineOutlet()?.componentInstance?.resolveMutation(decision);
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

  protected onTimelineMutation(request: AfCalendarMutationRequest) {
    if (request.kind === 'create') this.onRangeCreateRequest(request);
    else if (request.seriesId) this.onSeriesGesture({request, scopes: ['this','this-and-following','all']});
    else this.onMutation(request, request.kind === 'reassign' ? 'reassign' : 'move');
  }

  protected onSeriesGesture(scope: AfCalendarRecurrenceScopeRequest) {
    if (!this.overlays() || !this.recurrence()) {
      this.recurrenceScopeRequest.emit(scope);
      return;
    }
    const request = scope.request;
    const event = this.occurrences().find(e => e.id === request.eventId && e.seriesId === request.seriesId &&
      e.occurrenceId === request.occurrenceId);
    if (!event || !this.canEdit(event)) return;
    const interval = request.proposedInterval;
    this.origin = request.origin;
    this.editorPurpose.set('interaction');
    const assignments = event.assignments?.map((a,i) => ({...a,resourceId:request.proposedResourceIds?.[i] ?? a.resourceId}));
    const resourceId = request.proposedResourceIds?.[0] ?? event.resourceId;
    this.openEditor(event,interval.kind === 'all-day'
      ? {kind:'all-day',date:interval.startDate,endDate:interval.endDate,start:'00:00',end:'24:00',assignments,resourceId}
      : {kind:'timed',date:interval.start.slice(0,10),start:interval.start.slice(11),end:interval.end.slice(11),assignments,resourceId});
  }

  protected onMutation(
    request: AfCalendarMutationRequest,
    fallback: 'move' | 'resize' | 'reassign',
  ) {
    const event = this.occurrences().find(
      (e) => e.id === request.eventId && e.seriesId === request.seriesId && e.occurrenceId === request.occurrenceId,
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
    const allDay = draft.kind === 'all-day';
    const endDate = draft.endDate ?? afCalendarAddDays(draft.date, 1);
    const previousEnd = event.endDate ?? afCalendarAddDays(event.date, 1);
    const duration = allDay ? afCalendarDiffDays(draft.date, endDate)
      : afCalendarEventDuration({ ...event, ...draft });
    const previousDuration = allDay ? afCalendarDiffDays(event.date, previousEnd)
      : afCalendarEventDuration(event);
    const resized = duration !== previousDuration;
    const startChanged = event.date !== draft.date || (!allDay && event.start !== draft.start);
    const endChanged = allDay ? endDate !== previousEnd : event.date !== draft.date || event.end !== draft.end;
    const permitted = converted ? this.timedAllDayConversion()
      : resized ? (!startChanged || this.resizeStartEnabled()) && (!endChanged || this.resizeEndEnabled())
      : this.moveEnabled();
    const validDuration = allDay ? duration >= 1 :
      duration >= this.minDurationMinutes() && duration <= (this.maxDurationMinutes() ?? Infinity);
    const proposedIds = draft.assignments?.map(item => item.resourceId);
    const previousIds = afCalendarAssignments(event).map(item => item.resourceId);
    const reassign = proposedIds
      ? proposedIds.length !== previousIds.length || proposedIds.some((id,i) => previousIds[i] !== id)
      : draft.resourceId !== event.resourceId;
    const kind = reassign ? 'reassign' : converted
      ? draft.kind === 'all-day'
        ? 'timed-to-all-day'
        : 'all-day-to-timed'
      : resized
        ? 'resize'
        : 'move';
    const proposal = afCalendarMutationRequest({
      kind,
      requestId: this.nextRequestId(),
      timeZone: this.zone(),
      origin: this.origin === 'editor' ? 'keyboard' : this.origin,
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
    const request = proposedIds ? {...proposal, proposedResourceIds: proposedIds} : proposal;
    if (!permitted || !validDuration || !afCalendarValidateMutation(request, this.allowMutation()).allowed) {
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
    if (kind === 'reassign') this.resourceAssignRequest.emit(request);
    else if (kind === 'resize') this.eventResizeRequest.emit(request);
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
      ...(event?.timeZone || this.display()?.timeZone ? {timeZone:this.zone(),sourceTimeZone:event?.sourceTimeZone ?? this.timeZone()} : {}),
      ...(event?.recurrence ? {recurrence:event.recurrence} : {}),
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
    if (view === this.activeView()) return;
    this.activeView.set(view);
    this.viewChange.emit(view);
  }

  protected onNavigate(direction: -1 | 1): void {
    const next = afCalendarNavigate(this.activeView(), this.activeAnchor(), direction, {
      mobile: this.isMobile(),
      timelineScale: this.activeScale(),
      firstDay: this.firstDay(),
      hiddenDays: this.hiddenDays(),
      labels: this.uiLabels(),
      timeZone: this.zone(),
    });
    this.setAnchor(next);
  }

  protected onToday(): void {
    this.setAnchor(afCalendarWallTime(Date.now(),this.zone()).slice(0,10));
  }

  protected onDateSelect(date: string): void {
    this.dateSelect.emit(date);
    this.setAnchor(date);
    if (this.activeView() === 'year' || this.activeView() === 'month' && !this.isMobile()) {
      if (this.views().includes('day')) this.onViewChange('day');
      else if (this.activeView() === 'year' && this.views().includes('month')) this.onViewChange('month');
      else if (this.views().includes('agenda')) this.onViewChange('agenda');
      else this.surface.openGroup({date, events: afCalendarEventsOn(this.occurrences(), date)});
    }
  }

  private setAnchor(date: string): void {
    if (date === this.activeAnchor()) return;
    this.activeAnchor.set(date);
    this.anchorDateChange.emit(date);
  }
}
