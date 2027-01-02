import { isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute, afterNextRender, Injector,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  PLATFORM_ID,
  signal,
  untracked,
  viewChild,
  type TemplateRef,
  ViewEncapsulation,
} from '@angular/core';

import {
  AF_CALENDAR_DEFAULT_LABELS,
  afCalendarEventKey,
  type AfCalendarResourceContext,
  type AfCalendarCellContext,
  AF_CALENDAR_MONTH_CELL_PX,
  AF_CALENDAR_REQUEST_ID,
  afCalendarActivateInteraction,
  afCalendarAddDays,
  afCalendarAllDayLanes,
  afCalendarApplyDelta,
  afCalendarBeginInteraction,
  afCalendarClamp,
  afCalendarConvertInteraction,
  afCalendarDayOfWeek,
  afCalendarDurationLabel,
  afCalendarEventsOn,
  afCalendarInteractionAnnouncement,
  afCalendarIsResourceChange,
  afCalendarIsSameMonth,
  afCalendarIsWeekend,
  afCalendarKeyboardDelta,
  afCalendarBoundaryGroups,
  afCalendarKeyboardMinutes,
  afCalendarLayoutDay,
  afCalendarLongDate,
  afCalendarMinutesToPixels,
  afCalendarMonthCapacity,
  afCalendarMonthOverflow,
  afCalendarMutationRequest,
  afCalendarNormalizeBounds,
  afCalendarClock,
  afCalendarDateLabel,
  afCalendarWallTime,
  afCalendarPixelsToMinutes,
  afCalendarProposedInterval,
  afCalendarResolveEndMinutes,
  afCalendarSlotHeight,
  afCalendarSnap,
  afCalendarToday,
  afCalendarToHhMm,
  afCalendarToMinutes,
  afCalendarValidateMutation,
  afCalendarVisibleRange,
  type AfCalendarAllDaySegment,
  type AfCalendarDayHeaderTemplate,
  type AfCalendarDensity,
  type AfCalendarEvent,
  type AfCalendarEventTemplate,
  type AfCalendarInteractionCancel,
  type AfCalendarInteractionMode,
  type AfCalendarInteractionState,
  type AfCalendarLabels,
  type AfCalendarAllowMutation,
  type AfCalendarMutationDecision,
  type AfCalendarMutationRequest,
  type AfCalendarRecurrenceScopeRequest,
  type AfCalendarResource,
  type AfCalendarView,
  type AfCalendarVisibleRange,
  type AfCalendarWeekday,
  type AfIconName,
} from '@argfit-ui/core';
import {
  AfIconComponent,
  AfLiveRegionComponent,
  AfPointerDragDirective,
  type AfPointerDragEvent,
} from '@argfit-ui/primitives';

/** Icono por token de color: la información nunca depende solo del color. */
const EVENT_ICON: Readonly<Record<string, AfIconName>> = {
  training: 'activity',
  match: 'trophy',
  gym: 'dumbbell',
  video: 'video',
  medical: 'stethoscope',
  neutral: 'calendar',
};

/**
 * Icono por estado del evento.
 *
 * Dentro de un bloque de dos columnas no entra «En conflicto» sin recortarse a
 * «En C…», así que el bloque comunica el estado con forma y el texto completo
 * viaja en el nombre accesible; la agenda, que tiene ancho, sí lo muestra.
 */
const STATE_ICON: Readonly<Record<string, AfIconName>> = {
  tentative: 'circle-alert',
  pending: 'clock',
  syncing: 'refresh-cw',
  conflict: 'alert-triangle',
  cancelled: 'x',
  readonly: 'eye',
  error: 'alert-triangle',
};

const VIEW_ICON: Readonly<Record<AfCalendarView, AfIconName>> = {
  day: 'clock',
  'three-day': 'columns-3',
  week: 'grid-2x2',
  'work-week': 'grid-2x2',
  month: 'calendar',
  year: 'calendar-days',
  agenda: 'list',
  resources: 'layout-dashboard',
  timeline: 'list',
  'resource-timeline': 'columns-3',
};

/** Estados en los que el evento no se puede mover ni redimensionar. */
const LOCKED_STATES: ReadonlySet<string> = new Set(['readonly', 'cancelled']);

/**
 * Alto mínimo del bloque para el layout de tres líneas.
 *
 * Meta, título y subtítulo suman ~48 px con el padding: por debajo de eso el
 * texto se corta a la mitad, así que el bloque pasa a una sola línea.
 */
const COMPACT_BLOCK_PX = 56;

/** Franja del borde horizontal que pide avanzar de rango durante un arrastre. */
const EDGE_NAVIGATION_PX = 36;

/**
 * Permanencia en el borde antes de pedir el rango siguiente.
 *
 * Sin espera, rozar la última columna saltaba de semana y el evento se perdía
 * de vista. Se mide por movimiento del puntero, igual que el auto-scroll.
 */
const EDGE_NAVIGATION_DWELL_MS = 450;

type AfCalendarDesktopState = 'ready' | 'loading' | 'empty' | 'error';

interface AfCalendarSlotLike {
  readonly date: string;
  readonly kind?: 'timed' | 'all-day';
  readonly start?: string;
  readonly end?: string;
  readonly endDate?: string;
}

/** `true` cuando dos descripciones apuntan al mismo lugar del calendario. */
function sameSlot(a: AfCalendarSlotLike, b: AfCalendarSlotLike): boolean {
  const kindA = a.kind ?? 'timed';
  const kindB = b.kind ?? 'timed';
  if (a.date !== b.date || kindA !== kindB) return false;
  return kindA === 'all-day'
    ? (a.endDate ?? '') === (b.endDate ?? '')
    : a.start === b.start && a.end === b.end;
}

export interface AfCalendarDesktopBlock {
  readonly columnResourceId?: string;
  readonly startsBeforeGrid?: boolean;
  readonly endsAfterGrid?: boolean;
  readonly rangeHint?: string;
  readonly event: AfCalendarEvent;
  readonly topPx: number;
  readonly heightPx: number;
  readonly leftPercent: number;
  readonly widthPercent: number;
  readonly compact: boolean;
  readonly timeLabel: string;
  readonly stateLabel: string | null;
  readonly ariaLabel: string;
  readonly icon: AfIconName;
  readonly stateIcon: AfIconName | null;
  readonly durationMinutes: number;
  /** `false` en solo lectura y cancelado: no se arrastra ni se redimensiona. */
  readonly movable: boolean;
  readonly dragging: boolean;
  readonly keyboardActive: boolean;
}

export interface AfCalendarDesktopSelection {
  readonly topPx: number;
  readonly heightPx: number;
  readonly label: string;
}

export interface AfCalendarDesktopColumn {
  /** Día que representa la columna. En vista de recursos, el día ancla. */
  readonly date: string;
  /** Clave de la columna: la fecha, o el id del recurso en vista de recursos. */
  readonly key: string;
  readonly weekdayLabel: string;
  readonly dayNumber: string;
  readonly ariaLabel: string;
  readonly isToday: boolean;
  readonly isWeekend: boolean;
  readonly resource: AfCalendarResource | null;
  readonly allDay: readonly AfCalendarEvent[];
  readonly boundaryGroups?: ReturnType<typeof afCalendarBoundaryGroups>;
  readonly blocks: readonly AfCalendarDesktopBlock[];
  readonly nowOffsetPx: number | null;
  readonly eventCount: number;
  readonly selection: AfCalendarDesktopSelection | null;
}

/**
 * Barra de todo el día: una sola para la ocurrencia completa.
 *
 * Se posiciona por columna de grilla, no por carril dentro de cada día, para
 * que una ocurrencia de varios días se lea como un tramo continuo.
 */
export interface AfCalendarDesktopAllDayBar {
  readonly event: AfCalendarEvent;
  /** Columna de CSS grid donde empieza; la 1 es el eje horario. */
  readonly gridColumn: number;
  readonly gridSpan: number;
  readonly lane: number;
  readonly continuesBefore: boolean;
  readonly continuesAfter: boolean;
  readonly ariaLabel: string;
  readonly icon: AfIconName;
  readonly movable: boolean;
  readonly dragging: boolean;
}

export interface AfCalendarDesktopMonthCell {
  readonly date: string;
  readonly dayNumber: string;
  readonly ariaLabel: string;
  readonly isToday: boolean;
  readonly isOutside: boolean;
  readonly context: AfCalendarCellContext;
  readonly visible: readonly AfCalendarEvent[];
  readonly overflowCount: number;
  readonly overflowLabel: string;
  /** `true` cuando la celda está mostrando todo su contenido. */
  readonly expanded: boolean;
}

export interface AfCalendarDesktopAgendaRow {
  readonly date: string;
  readonly dayNumber: string;
  readonly monthLabel: string;
  readonly weekdayLabel: string;
  readonly isToday: boolean;
  readonly events: readonly AfCalendarEvent[];
}

export interface AfCalendarDesktopHour {
  readonly minutes: number;
  readonly label: string;
}

/** Lo que se registró en `pointerdown`, antes de saber si habrá arrastre. */
interface PendingInteraction {
  readonly mode: AfCalendarInteractionMode;
  readonly event: AfCalendarEvent | null;
  readonly date: string;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly resourceId?: string;
}

interface OptimisticInteraction {
  readonly state: AfCalendarInteractionState;
  readonly event: AfCalendarEvent;
  readonly requestId: string;
  readonly sourceEvents: readonly AfCalendarEvent[];
}

/**
 * Renderer de escritorio de `AfCalendar`.
 *
 * Grilla propia sobre CSS grid: ni PrimeNG ni ningún otro proveedor tiene un
 * scheduler, y un DOM de terceros sería imposible de corregir cuando axe falla
 * sobre una superficie tan densa.
 *
 * La geometría sale del token de densidad, no de medir el DOM: así el layout es
 * determinista, no necesita `ResizeObserver` y no salta al hidratar. El ancho
 * de columna es la única medición, y se toma una sola vez al empezar a
 * arrastrar.
 */
@Component({
  selector: 'af-calendar-desktop',
  imports: [AfIconComponent, AfLiveRegionComponent, AfPointerDragDirective, NgTemplateOutlet],
  templateUrl: './af-calendar-desktop.component.html',
  styleUrl: './af-calendar-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-calendar-desktop',
    '[attr.data-view]': 'view()',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-editable]': 'editable() ? "" : null',
    '[style.--af-calendar-slot]': 'slotHeightPx() + "px"',
    '[style.height]': 'height()',
  },
})
export class AfCalendarDesktopComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly nextRequestId = inject(AF_CALENDAR_REQUEST_ID);

  readonly events = input<readonly AfCalendarEvent[]>([]);
  readonly view = input<AfCalendarView>('week');
  readonly views = input<readonly AfCalendarView[]>(['day', 'week', 'month', 'agenda']);
  readonly anchorDate = input<string>(afCalendarToday());
  readonly timeZone = input.required<string>();
  readonly density = input<AfCalendarDensity>('comfortable');
  readonly firstDay = input<AfCalendarWeekday>(1);
  readonly hiddenDays = input<readonly AfCalendarWeekday[]>([]);
  readonly allDayMaxRows = input(3);
  readonly minTime = input('07:00');
  readonly maxTime = input('22:00');
  readonly nowIndicator = input(true, { transform: booleanAttribute });
  readonly showToolbar = input(true, { transform: booleanAttribute });
  readonly editable = input(false, { transform: booleanAttribute });
  readonly moveEnabled = input(true, { transform: booleanAttribute });
  readonly resizeStartEnabled = input(true, { transform: booleanAttribute });
  readonly resizeEndEnabled = input(true, { transform: booleanAttribute });
  readonly minDurationMinutes = input(15);
  readonly maxDurationMinutes = input<number | undefined>(undefined);
  readonly autoScroll = input(true, { transform: booleanAttribute });
  /**
   * Avanza de rango al sostener un arrastre contra el borde lateral.
   *
   * Sin esto, mover una actividad a la semana siguiente obliga a soltarla,
   * navegar y volver a tomarla, y el destino nunca se ve junto al origen.
   */
  readonly edgeNavigation = input(true, { transform: booleanAttribute });
  readonly timedAllDayConversion = input(false, { transform: booleanAttribute });
  readonly allowMutation = input<AfCalendarAllowMutation | undefined>(undefined);
  readonly mutationTimeoutMs = input(8_000);
  readonly selectable = input(false, { transform: booleanAttribute });
  /**
   * Duración de la franja que crea un click sobre un hueco.
   *
   * Dibujar un rango exige arrastrar, y un click limpio sobre la grilla no
   * producía nada: el camino corto para cargar una actividad era el más
   * exigente en motricidad.
   */
  readonly createDurationMinutes = input(60);
  /**
   * Alto de la celda de mes, en píxeles.
   *
   * Define el `min-height` de la celda y, con la densidad, cuántas actividades
   * entran antes del «+N más»: un alto mayor sin más capacidad deja la celda
   * medio vacía con eventos escondidos detrás del enlace.
   */
  readonly monthCellHeightPx = input(AF_CALENDAR_MONTH_CELL_PX);
  readonly createButton = input(false, { transform: booleanAttribute });
  readonly labels = input<AfCalendarLabels>(AF_CALENDAR_DEFAULT_LABELS);
  readonly height = input('640px');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly partial = input(false, { transform: booleanAttribute });
  readonly offline = input(false, { transform: booleanAttribute });
  readonly empty = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly ariaLabel = input('Calendario');
  readonly yearTemplate = input<TemplateRef<unknown>>();
  readonly toolsTemplate = input<TemplateRef<unknown>>();
  readonly selection = input<ReadonlySet<string>>(new Set());
  readonly multiSelect = input(false);
  readonly selectionToggle = output<AfCalendarEvent>();
  protected readonly eventKey = afCalendarEventKey;
  protected isSelected(event: AfCalendarEvent) {
    return this.selection().has(afCalendarEventKey(event));
  }
  readonly selectedEventId = input<string | undefined>(undefined);
  /** Columnas de la vista `resources`. Sin recursos, la vista cae a `day`. */
  readonly resources = input<readonly AfCalendarResource[]>([]);

  readonly eventTemplate = input<AfCalendarEventTemplate | undefined>(undefined);
  readonly dateSelect = output<string>();
  readonly cellTemplate = input<TemplateRef<AfCalendarCellContext>>();
  readonly resourceTemplate = input<TemplateRef<AfCalendarResourceContext>>();
  readonly dayHeaderTemplate = input<AfCalendarDayHeaderTemplate | undefined>(undefined);
  readonly toolbarTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly emptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly errorTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly footerTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly overlayTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly viewChange = output<AfCalendarView>();
  readonly navigate = output<-1 | 1>();
  readonly todayPressed = output<void>();
  readonly eventActivate = output<AfCalendarEvent>();
  readonly createPressed = output<void>();
  readonly retry = output<void>();

  readonly eventMoveRequest = output<AfCalendarMutationRequest>();
  readonly eventResizeRequest = output<AfCalendarMutationRequest>();
  readonly rangeCreateRequest = output<AfCalendarMutationRequest>();
  readonly resourceAssignRequest = output<AfCalendarMutationRequest>();
  readonly recurrenceScopeRequest = output<AfCalendarRecurrenceScopeRequest>();
  readonly interactionCancel = output<AfCalendarInteractionCancel>();
  readonly interactionEditRequest = output<AfCalendarEvent>();

  private readonly gridBody = viewChild<ElementRef<HTMLElement>>('gridBody');
  private readonly allDayLane = viewChild<ElementRef<HTMLElement>>('allDayLane');

  /**
   * Minuto actual, refrescado cada 30 s solo en navegador.
   *
   * El intervalo no arranca en servidor ni en tests de render: un temporizador
   * colgado deja la suite abierta y ensucia la puerta visual.
   */
  private readonly tick = signal(Date.now());
  private readonly wall = computed(() => afCalendarWallTime(this.tick(), this.timeZone()));
  private readonly now = computed(() => afCalendarToMinutes(this.wall().slice(11)));
  protected readonly rtl = computed(() => this.labels().display?.direction === 'rtl');
  protected clock(time: string) { return afCalendarClock(time, this.labels()); }

  /** Vista previa optimista mientras dura el gesto. */
  private readonly interaction = signal<AfCalendarInteractionState | null>(null);
  private readonly optimistic = signal<OptimisticInteraction | null>(null);

  /** Evento en modo mover por teclado. */
  private readonly keyboardEventId = signal<string | null>(null);

  protected readonly announcement = signal('');

  /**
   * Celda de mes expandida, si hay alguna.
   *
   * El «+N más» era texto muerto: decía cuántas actividades había escondidas y
   * no daba forma de verlas. Una sola celda a la vez, porque expandir varias
   * descoloca la grilla entera.
   */
  private readonly expandedCell = signal<string | null>(null);

  private pending: PendingInteraction | null = null;
  private columnWidthPx = 0;
  private dragScrollStart = 0;
  /**
   * Columna desde la que se miden los pasos horizontales.
   *
   * Al cambiar de rango a mitad del gesto el desplazamiento acumulado deja de
   * servir: se reapoya acá, junto al `deltaX` del momento, y el arrastre sigue
   * contando pasos desde la columna que quedó bajo el puntero.
   */
  private dragColumnKey: string | null = null;
  private dragColumnOffsetPx = 0;
  private lastPointerClientX = 0;
  private lastPointerDeltaX = 0;
  private edgeEnteredAt = 0;
  /** Distingue un cambio de ancla propio de uno llegado desde la aplicación. */
  private selfNavigating = false;
  private optimisticTimer: ReturnType<typeof setTimeout> | null = null;
  /**
   * El navegador dispara `click` después de `pointerup`, también cuando hubo
   * arrastre: sin esto, soltar un evento abriría su detalle.
   */
  private suppressNextClick = false;

  /**
   * Un gesto nuevo cancela el guardia del anterior.
   *
   * El guardia se arma al soltar un arrastre para que el navegador no abra el
   * detalle del evento. Si no llega ningun `click` despues — se soltó fuera del
   * bloque, o el puntero se cancelo — el guardia quedaba armado y se comia el
   * siguiente click legitimo sobre cualquier evento.
   */
  private armGesture(): void {
    this.suppressNextClick = false;
  }

  constructor() {
    if (this.isBrowser) {
      const handle = setInterval(() => this.tick.set(Date.now()), 30_000);
      this.destroyRef.onDestroy(() => clearInterval(handle));
    }
    effect(() => {
      const optimistic = this.optimistic();
      const events = this.events();
      if (!optimistic || events === optimistic.sourceEvents) return;
      const current = events.find((event) => this.eventKey(event) === this.eventKey(optimistic.event));
      const proposed = afCalendarProposedInterval(optimistic.state);
      const target = optimistic.state.resourceId;
      const assigned = !target || current?.resourceId === target || current?.assignments?.some(a => a.resourceId === target);
      if (current && assigned && sameSlot(current, proposed)) {
        this.clearOptimistic();
        return;
      }
      if (current?.state === 'conflict') {
        this.rejectOptimistic('conflict');
        return;
      }
      // Mientras la ocurrencia siga donde estaba, la aplicacion todavia no
      // respondio: una nueva referencia del array no es un rechazo. Cualquier
      // re-emision ajena revertia el preview a mitad de un guardado en curso.
      // El rechazo real llega por `resolveMutation`, por un valor distinto al
      // propuesto y al original, o por el vencimiento del timeout.
      if (current && sameSlot(current, optimistic.event)) return;
      this.rejectOptimistic('rejected');
    });
    this.destroyRef.onDestroy(() => this.clearOptimistic());
    let context = `${this.view()}|${this.anchorDate()}`;
    let sourceEvents = this.events();
    effect(() => {
      const nextContext = `${this.view()}|${this.anchorDate()}`;
      const nextEvents = this.events();
      const active = untracked(this.interaction);
      const contextChanged = nextContext !== context;
      const eventsChanged = nextEvents !== sourceEvents;

      // Un cambio de ancla que pidió el propio arrastre no es una interrupción:
      // es el rango siguiente entrando bajo el puntero. Cancelarlo volvía
      // imposible mover una actividad a la semana que viene.
      if (active && contextChanged && !eventsChanged && this.selfNavigating) {
        this.selfNavigating = false;
        this.rebaseInteraction();
      } else if (active && (contextChanged || eventsChanged)) {
        this.selfNavigating = false;
        this.pending = null;
        this.interaction.set(null);
        this.interactionCancel.emit({
          reason: 'context-change',
          eventId: active.eventId ?? undefined,
        });
      }
      // Cambiar de mes con una celda abierta dejaba expandido el mismo día del
      // mes nuevo, que no es el que se había pedido ver.
      if (contextChanged) this.expandedCell.set(null);
      context = nextContext;
      sourceEvents = nextEvents;
    });
  }

  /**
   * Las vistas de lista colapsan en vacio; las grillas, nunca.
   *
   * Una semana sin actividades sigue siendo una semana: ocultar la grilla deja
   * al usuario sin ejes, sin indicador de ahora y sin franja donde dibujar un
   * rango nuevo, que es justo lo que hace falta cuando no hay nada cargado.
   */
  private readonly gridViews: ReadonlySet<AfCalendarView> = new Set<AfCalendarView>([
    'day',
    'three-day',
    'week',
    'work-week',
    'month',
    'year',
    'resources',
  ]);

  protected readonly state = computed<AfCalendarDesktopState>(() => {
    if (this.error()) return 'error';
    if (this.loading()) return 'loading';
    if (this.empty()) return 'empty';
    if (this.events().length > 0) return 'ready';
    return this.gridViews.has(this.view()) ? 'ready' : 'empty';
  });

  protected readonly slotHeightPx = computed(() => afCalendarSlotHeight(this.density()));

  readonly visibleRange = computed<AfCalendarVisibleRange>(() =>
    afCalendarVisibleRange(this.view(), this.anchorDate(), {
      firstDay: this.firstDay(),
      hiddenDays: this.hiddenDays(),
      labels: this.labels(),
      timeZone: this.timeZone(),
    }),
  );

  protected readonly bounds = computed(() =>
    afCalendarNormalizeBounds(this.minTime(), this.maxTime()),
  );

  protected readonly hours = computed<readonly AfCalendarDesktopHour[]>(() => {
    const { minMinutes, maxMinutes } = this.bounds();
    const count = Math.max(1, Math.ceil((maxMinutes - minMinutes) / 60));
    return Array.from({ length: count }, (_, index) => {
      const minutes = minMinutes + index * 60;
      return { minutes, label: this.clock(afCalendarToHhMm(minutes)) };
    });
  });

  protected readonly gridHeightPx = computed(() =>
    afCalendarMinutesToPixels(
      this.bounds().maxMinutes - this.bounds().minMinutes,
      this.slotHeightPx(),
    ),
  );

  protected readonly viewOptions = computed(() =>
    this.views().map((view) => ({
      view,
      label: this.labels().viewLabels[view] ?? 'Año',
      icon: VIEW_ICON[view],
    })),
  );

  /** Eventos con la vista previa aplicada sobre el que se está manipulando. */
  private readonly previewedEvents = computed<readonly AfCalendarEvent[]>(() => {
    const state = this.interaction() ?? this.optimistic()?.state ?? null;
    const optimistic = this.optimistic();
    if (!state?.eventId) return this.events();
    return this.events().map((event) =>
      this.eventKey(event) === state.eventKey
        ? {
            ...event,
            kind: state.kind,
            date: state.date,
            start: afCalendarToHhMm(state.startMinutes),
            end: afCalendarToHhMm(state.endMinutes),
            endDate: state.kind === 'all-day' ? state.endDate : undefined,
            ...(optimistic ? { state: 'pending' as const } : {}),
          }
        : event,
    );
  });

  protected readonly dragBubble = computed(() => {
    const state = this.interaction();
    if (!state?.active) return null;
    return {
      label:
        state.kind === 'all-day'
          ? `${afCalendarLongDate(state.date, this.labels())} – ${state.endDate}`
          : `${this.clock(afCalendarToHhMm(state.startMinutes))} – ${this.clock(afCalendarToHhMm(state.endMinutes))} · ` +
            afCalendarLongDate(state.date, this.labels()),
      keyboard: state.origin === 'keyboard',
    };
  });

  /**
   * `true` cuando el eje horizontal son recursos y no días.
   *
   * Sin recursos declarados la vista cae a un día común: una grilla de cero
   * columnas no es un estado vacío, es un error de configuración silencioso.
   */
  protected readonly byResource = computed(
    () => this.view() === 'resources' && this.resources().length > 0,
  );

  protected readonly visibleAllDayRows = computed(() => {
    const rows = this.allDayMaxRows();
    return Number.isFinite(rows) ? Math.max(0, Math.floor(rows)) : 3;
  });

  protected readonly columns = computed<readonly AfCalendarDesktopColumn[]>(() => {
    const labels = this.labels();
    const bounds = this.bounds();
    const slot = this.slotHeightPx();
    const today = this.wall().slice(0, 10);
    const nowMinutes = this.now();
    const state = this.interaction();
    const keyboardId = this.keyboardEventId();
    const events = this.previewedEvents();
    const byResource = this.byResource();

    // Un día con una columna por recurso, o un rango de días con una por día:
    // el mismo motor de layout resuelve los dos.
    const axis: readonly { date: string; key: string; resource: AfCalendarResource | null }[] =
      byResource
        ? this.resources().map((resource) => ({
            date: this.anchorDate(),
            key: resource.id,
            resource,
          }))
        : this.visibleRange().days.map((date) => ({ date, key: date, resource: null }));

    return axis.map(({ date, key, resource }) => {
      const dayEvents = afCalendarEventsOn(events, date, resource?.id);
      const isToday = date === today;
      const showNow =
        this.nowIndicator() &&
        isToday &&
        nowMinutes >= bounds.minMinutes &&
        nowMinutes <= bounds.maxMinutes;

      const creating =
        state?.mode === 'create' &&
        state.active &&
        (byResource ? state.resourceId === key : state.date === date);

      return {
        date,
        key,
        weekdayLabel: labels.weekdaysShort[afCalendarDayOfWeek(date)],
        dayNumber: afCalendarDateLabel(date, labels, 'day', String(Number(date.slice(8, 10)))),
        ariaLabel: resource ? resource.title : afCalendarLongDate(date, labels),
        isToday,
        isWeekend: !byResource && afCalendarIsWeekend(date),
        resource,
        // La franja de todo el día no aplica en vista de recursos.
        allDay: byResource ? [] : dayEvents.filter((event) => event.kind === 'all-day'),
        boundaryGroups: afCalendarBoundaryGroups(dayEvents, bounds, labels),
        blocks: afCalendarLayoutDay(dayEvents, bounds).map((laid) => {
          const rangeHint = [
            laid.startsBeforeGrid ? labels.startsBeforeGrid ?? 'Empieza antes del horario visible' : '',
            laid.endsAfterGrid ? labels.endsAfterGrid ?? 'Termina después del horario visible' : '',
          ].filter(Boolean).join(', ');
          const heightPx = afCalendarMinutesToPixels(laid.durationMinutes, slot);
          return {
            event: laid.event,
            columnResourceId: resource?.id,
            topPx: afCalendarMinutesToPixels(laid.topMinutes - bounds.minMinutes, slot),
            heightPx: Math.max(heightPx, 18),
            leftPercent: (laid.column / laid.columns) * 100,
            widthPercent: 100 / laid.columns,
            compact: heightPx < COMPACT_BLOCK_PX,
            timeLabel: `${this.clock(laid.event.start)} – ${this.clock(laid.event.end)}`,
            stateLabel: this.stateLabel(laid.event),
            startsBeforeGrid: laid.startsBeforeGrid,
            endsAfterGrid: laid.endsAfterGrid,
            rangeHint,
            ariaLabel: [this.eventAriaLabel(laid.event), rangeHint].filter(Boolean).join(', '),
            icon: this.eventIcon(laid.event),
            stateIcon: STATE_ICON[laid.event.state ?? 'normal'] ?? null,
            durationMinutes: laid.durationMinutes,
            movable: this.editable() && !LOCKED_STATES.has(laid.event.state ?? 'normal'),
            dragging: state?.eventKey === this.eventKey(laid.event) && state.active,
            keyboardActive: keyboardId === this.eventKey(laid.event),
          };
        }),
        nowOffsetPx: showNow
          ? afCalendarMinutesToPixels(nowMinutes - bounds.minMinutes, slot)
          : null,
        eventCount: dayEvents.length,
        selection: creating
          ? {
              topPx: afCalendarMinutesToPixels(state.startMinutes - bounds.minMinutes, slot),
              heightPx: Math.max(
                afCalendarMinutesToPixels(state.endMinutes - state.startMinutes, slot),
                16,
              ),
              label: `${this.clock(afCalendarToHhMm(state.startMinutes))} – ${this.clock(afCalendarToHhMm(state.endMinutes))}`,
            }
          : null,
      };
    });
  });

  protected readonly hasBoundaryGroups = computed(() =>
    this.columns().some((column) => Boolean(column.boundaryGroups?.length)),
  );
  /** Carriles de todo el día: barras continuas, no un chip por columna. */
  private readonly allDayLanes = computed(() => {
    if (this.byResource()) return { segments: [], laneCount: 0 };
    return afCalendarAllDayLanes(this.previewedEvents(), this.visibleRange().days);
  });

  protected readonly allDayBars = computed<readonly AfCalendarDesktopAllDayBar[]>(() => {
    const state = this.interaction();
    return this.allDayLanes().segments.map((segment) => ({
      event: segment.event,
      // La primera columna de la grilla es el eje horario: las barras arrancan
      // en la 2 y por eso el índice del día se corre uno.
      gridColumn: segment.startIndex + 2,
      gridSpan: segment.span,
      lane: segment.lane,
      continuesBefore: segment.continuesBefore,
      continuesAfter: segment.continuesAfter,
      ariaLabel: this.allDayAriaLabel(segment),
      icon: this.eventIcon(segment.event),
      movable: this.editable() && !LOCKED_STATES.has(segment.event.state ?? 'normal'),
      dragging: state?.eventKey === this.eventKey(segment.event) && state.active,
    }));
  });

  protected readonly visibleAllDayBars = computed(() =>
    this.allDayBars().filter((bar) => bar.lane < this.visibleAllDayRows()),
  );

  protected readonly allDayOverflow = computed(() => {
    const limit = this.visibleAllDayRows();
    const hidden = this.allDayBars().filter((bar) => bar.lane >= limit);
    return this.columns().map((_, index) => {
      const gridColumn = index + 2;
      return hidden.filter((bar) =>
        bar.gridColumn <= gridColumn && gridColumn < bar.gridColumn + bar.gridSpan,
      );
    });
  });

  protected readonly allDayLaneCount = computed(() =>
    Math.max(1, Math.min(this.allDayLanes().laneCount, this.visibleAllDayRows())),
  );

  protected readonly nowLabel = computed(() => this.clock(afCalendarToHhMm(this.now())));

  protected readonly monthWeekdays = computed(() => {
    const labels = this.labels();
    const first = this.firstDay();
    return Array.from({ length: 7 }, (_, index) => labels.weekdaysShort[(first + index) % 7]);
  });

  protected readonly monthCells = computed<readonly AfCalendarDesktopMonthCell[]>(() => {
    const labels = this.labels();
    const anchor = this.anchorDate();
    const today = this.wall().slice(0, 10);

    const capacity = afCalendarMonthCapacity(this.density(), this.monthCellHeightPx());
    const expandedDate = this.expandedCell();

    return this.visibleRange().days.map((date) => {
      const dayEvents = afCalendarEventsOn(this.previewedEvents(), date);
      const expanded = date === expandedDate;
      const { visible, overflowCount } = expanded
        ? { visible: dayEvents, overflowCount: 0 }
        : afCalendarMonthOverflow(dayEvents, capacity);
      return {
        date,
        dayNumber: afCalendarDateLabel(date, labels, 'day', String(Number(date.slice(8, 10)))),
        ariaLabel: afCalendarLongDate(date, labels),
        isToday: date === today,
        isOutside: !afCalendarIsSameMonth(date, anchor),
        context: {
          $implicit: date, date, events: dayEvents, eventCount: dayEvents.length,
          isToday: date === today, isWeekend: afCalendarIsWeekend(date),
          outside: !afCalendarIsSameMonth(date, anchor),
        },
        visible,
        overflowCount,
        overflowLabel: expanded
          ? (labels.showLess ?? 'Ver menos')
          : labels.moreTemplate.replace('{count}', String(overflowCount)),
        expanded,
      };
    });
  });

  protected readonly agendaRows = computed<readonly AfCalendarDesktopAgendaRow[]>(() => {
    const labels = this.labels();
    const today = this.wall().slice(0, 10);

    return this.visibleRange()
      .days.map((date) => ({
        date,
        dayNumber: afCalendarDateLabel(date, labels, 'day', String(Number(date.slice(8, 10)))),
        monthLabel: afCalendarDateLabel(date, labels, 'shortMonth', labels.monthsShort[Number(date.slice(5, 7)) - 1]),
        weekdayLabel: labels.weekdaysShort[afCalendarDayOfWeek(date)],
        isToday: date === today,
        // Todo el dia primero: su `start` es ignorado por contrato y ordenarlo
        // como hora lo intercala en cualquier punto de la lista.
        events: [...afCalendarEventsOn(this.previewedEvents(), date)].sort((a, b) => {
          if (a.kind !== b.kind) return a.kind === 'all-day' ? -1 : 1;
          if (a.kind === 'all-day') return a.title.localeCompare(b.title);
          return (
            afCalendarToMinutes(a.start) - afCalendarToMinutes(b.start) ||
            afCalendarToMinutes(a.end) - afCalendarToMinutes(b.end)
          );
        }),
      }))
      .filter((row) => row.events.length > 0);
  });

  protected readonly skeletonColumns = computed(() =>
    Array.from({ length: Math.max(1, this.visibleRange().days.length) }, (_, index) => index),
  );

  protected eventIcon(event: AfCalendarEvent): AfIconName {
    return EVENT_ICON[event.colorToken] ?? 'calendar';
  }

  protected eventTimeLabel(event: AfCalendarEvent): string {
    if (event.kind === 'all-day') return this.labels().allDay;
    return `${this.clock(event.start)} – ${this.clock(event.end)}`;
  }

  protected eventDurationLabel(event: AfCalendarEvent): string {
    if (event.kind === 'all-day') return this.labels().allDay;
    return afCalendarDurationLabel(
      afCalendarResolveEndMinutes(event.start, event.end) - afCalendarToMinutes(event.start),
    );
  }

  /** `null` para `normal`: un estado sin novedad no merece una etiqueta. */
  protected stateLabel(event: AfCalendarEvent): string | null {
    const state = event.state ?? 'normal';
    return state === 'normal' ? null : this.labels().stateLabels[state];
  }

  /**
   * Nombre accesible completo del bloque.
   *
   * Incluye hora y estado porque en la grilla ambos se comunican con posición y
   * trama, que un lector de pantalla no percibe.
   */
  protected eventAriaLabel(event: AfCalendarEvent): string {
    const labels = this.labels();
    const parts = [event.title, this.eventTimeLabel(event), afCalendarLongDate(event.date, labels)];
    if (event.subtitle) parts.push(event.subtitle);
    const state = this.stateLabel(event);
    if (state) parts.push(state);
    if (event.seriesId) parts.push('Serie recurrente');
    return parts.join(', ');
  }

  protected eventContext(event: AfCalendarEvent, compact = false) {
    return {
      $implicit: event,
      event,
      compact,
      selected: this.isSelected(event) || event.id === this.selectedEventId(),
      durationMinutes:
        event.kind === 'all-day'
          ? 0
          : afCalendarResolveEndMinutes(event.start, event.end) - afCalendarToMinutes(event.start),
    };
  }

  protected dayHeaderContext(column: AfCalendarDesktopColumn) {
    return {
      $implicit: column.date,
      date: column.date,
      isToday: column.isToday,
      isWeekend: column.isWeekend,
      eventCount: column.eventCount,
    };
  }

  /**
   * Nombre accesible de una barra de todo el día.
   *
   * El de un bloque normal nombra un solo día; acá hace falta el rango, porque
   * la continuidad se comunica con el largo de la barra y con las flechas.
   */
  private allDayAriaLabel(segment: AfCalendarAllDaySegment): string {
    const labels = this.labels();
    const event = segment.event;
    const lastDay = afCalendarAddDays(event.endDate ?? afCalendarAddDays(event.date, 1), -1);
    const span =
      lastDay > event.date
        ? (labels.spanTemplate ?? 'del {start} al {end}')
            .replace('{start}', afCalendarLongDate(event.date, labels))
            .replace('{end}', afCalendarLongDate(lastDay, labels))
        : afCalendarLongDate(event.date, labels);

    const parts = [event.title, labels.allDay, span];
    if (event.subtitle) parts.push(event.subtitle);
    const state = this.stateLabel(event);
    if (state) parts.push(state);
    if (event.seriesId) parts.push('Serie recurrente');
    return parts.join(', ');
  }

  protected closeMonthOverflow(key: Event, cell: AfCalendarDesktopMonthCell) {
    if (!cell.expanded) return;
    key.stopPropagation();
    this.expandedCell.set(null);
    (key.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('.af-calendar-desktop__more')?.focus();
  }

  protected onMonthOverflowToggle(cell: AfCalendarDesktopMonthCell): void {
    this.expandedCell.update((current) => (current === cell.date ? null : cell.date));
  }

  protected onEventActivate(event: AfCalendarEvent, pointer?: MouseEvent): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    if (this.multiSelect() && (pointer?.ctrlKey || pointer?.metaKey)) {
      this.selectionToggle.emit(event);
      return;
    }
    this.eventActivate.emit(event);
  }

  // ── Arrastre y resize ──────────────────────────────────────────────

  /**
   * Registra qué se presionó.
   *
   * Corre en fase de destino, antes de que el gesto llegue al contenedor: el
   * handle detiene la propagación para que el bloque no lo pise con `move`.
   */
  protected onBlockPointerDown(
    event: PointerEvent,
    block: AfCalendarDesktopBlock,
    mode: AfCalendarInteractionMode,
  ): void {
    // El contenedor de drag ya vio el evento en fase de captura. Evitamos que
    // la columna lo interprete después como una creación de rango y sobrescriba
    // la intención move/resize que corresponde al bloque.
    event.stopPropagation();
    this.armGesture();
    const modeEnabled =
      mode === 'move'
        ? this.moveEnabled()
        : mode === 'resize-start'
          ? this.resizeStartEnabled()
          : this.resizeEndEnabled();
    if (!block.movable || !modeEnabled) {
      this.pending = null;
      return;
    }
    event.preventDefault();
    this.pending = {
      mode,
      event: block.event,
      date: block.event.date,
      startMinutes: afCalendarToMinutes(block.event.start),
      endMinutes: afCalendarToMinutes(block.event.end),
      resourceId: block.columnResourceId ?? block.event.resourceId,
    };
  }

  protected onColumnPointerDown(event: PointerEvent, column: AfCalendarDesktopColumn): void {
    this.armGesture();
    if (!this.selectable()) {
      this.pending = null;
      return;
    }
    const minutes = this.minuteAtClientY(event.clientY);
    this.pending = {
      mode: 'create',
      event: null,
      date: column.date,
      startMinutes: minutes,
      endMinutes: minutes,
      resourceId: column.resource?.id,
    };
  }

  /**
   * Crea una franja de duración por defecto con un solo click.
   *
   * Es el camino equivalente al arrastre para quien no puede sostener el botón
   * mientras mueve el puntero. La intención que emite es la misma: el consumidor
   * no distingue un rango dibujado de uno nacido de un click.
   */
  protected onColumnClick(event: MouseEvent, column: AfCalendarDesktopColumn): void {
    if (!this.selectable()) return;
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    // El click de un bloque burbujea hasta la columna: crear una franja encima
    // de la actividad que el usuario acaba de abrir sería una sorpresa.
    if ((event.target as HTMLElement | null)?.closest('.af-calendar-desktop__event')) return;

    const bounds = this.bounds();
    const span = bounds.maxMinutes - bounds.minMinutes;
    const minDuration = Math.max(1, this.minDurationMinutes());
    const duration = afCalendarClamp(
      this.createDurationMinutes(),
      Math.min(minDuration, span),
      Math.min(this.maxDurationMinutes() ?? span, span),
    );
    const startMinutes = afCalendarClamp(
      afCalendarSnap(this.minuteAtClientY(event.clientY)),
      bounds.minMinutes,
      bounds.maxMinutes - duration,
    );

    this.commit(
      afCalendarActivateInteraction(
        afCalendarBeginInteraction({
          mode: 'create',
          origin: 'mouse',
          date: column.date,
          startMinutes,
          endMinutes: startMinutes + duration,
          resourceId: column.resource?.id,
        }),
      ),
    );
  }

  protected onAllDayPointerDown(event: PointerEvent, calendarEvent: AfCalendarEvent): void {
    this.armGesture();
    if (!this.editable() || LOCKED_STATES.has(calendarEvent.state ?? 'normal')) {
      this.pending = null;
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const edge = 14;
    const mode: AfCalendarInteractionMode =
      (this.rtl() ? rect.right - event.clientX : event.clientX - rect.left) <= edge && this.resizeStartEnabled()
        ? 'resize-start'
        : (this.rtl() ? event.clientX - rect.left : rect.right - event.clientX) <= edge && this.resizeEndEnabled()
          ? 'resize-end'
          : 'move';
    if (mode === 'move' && !this.moveEnabled()) {
      this.pending = null;
      return;
    }
    this.pending = {
      mode,
      event: calendarEvent,
      date: calendarEvent.date,
      startMinutes: 0,
      endMinutes: 24 * 60,
      resourceId: calendarEvent.resourceId,
    };
  }

  protected onAllDayKeydown(event: KeyboardEvent, calendarEvent: AfCalendarEvent): void {
    this.onBlockKeydown(event, {
      event: calendarEvent,
      movable: this.editable() && !LOCKED_STATES.has(calendarEvent.state ?? 'normal'),
    } as AfCalendarDesktopBlock);
  }

  protected onDragStart(drag: AfPointerDragEvent): void {
    if (!this.pending) return;
    const source = this.pending;
    this.columnWidthPx = this.measureColumnWidth();
    this.dragScrollStart = this.scrollSurface()?.scrollTop ?? 0;
    this.dragColumnKey = this.byResource() ? (source.resourceId ?? '') : source.date;
    this.dragColumnOffsetPx = 0;
    this.lastPointerClientX = drag.clientX;
    this.lastPointerDeltaX = drag.deltaX;
    this.edgeEnteredAt = 0;
    this.selfNavigating = false;
    this.interaction.set(
      afCalendarActivateInteraction(
        afCalendarBeginInteraction({
          mode: source.mode,
          origin: this.pointerOrigin(drag.pointerType),
          eventId: source.event?.id,
          eventKey: source.event ? this.eventKey(source.event) : undefined,
          date: source.date,
          startMinutes: source.startMinutes,
          endMinutes: source.endMinutes,
          resourceId: source.resourceId,
          kind: source.event?.kind,
          endDate: source.event?.endDate,
        }),
      ),
    );
  }

  protected onDragMove(drag: AfPointerDragEvent): void {
    const state = this.interaction();
    if (!state) return;

    this.lastPointerClientX = drag.clientX;
    this.lastPointerDeltaX = drag.deltaX;
    this.requestEdgeNavigation(drag);

    const sourceEvent = this.pending?.event;
    if (
      this.timedAllDayConversion() &&
      state.mode === 'move' &&
      sourceEvent &&
      this.applyLaneConversion(state, sourceEvent, drag)
    ) {
      return;
    }

    this.autoScrollAt(drag.clientY);
    const scrollDelta = (this.scrollSurface()?.scrollTop ?? 0) - this.dragScrollStart;
    const minutes = afCalendarPixelsToMinutes(drag.deltaY + scrollDelta, this.slotHeightPx());
    const steps =
      this.columnWidthPx > 0
        ? Math.round((this.rtl() ? -1 : 1) * (drag.deltaX - this.dragColumnOffsetPx) / this.columnWidthPx)
        : 0;
    // La clave de columna la decide el eje, no el evento: en vista de dias un
    // evento con `resourceId` buscaria ese id entre fechas, no lo encontraria y
    // el arrastre horizontal se perderia en silencio.
    const fromKey =
      this.dragColumnKey ??
      (this.byResource() ? (state.anchorResourceId ?? '') : state.anchorDate);
    const target = state.mode === 'move' ? this.columnStep(fromKey, steps) : undefined;

    this.interaction.set(
      afCalendarApplyDelta(state, { minutes, days: steps, ...target }, this.bounds(), {
        minDurationMinutes: this.minDurationMinutes(),
        maxDurationMinutes: this.maxDurationMinutes(),
      }),
    );
  }

  protected onDragEnd(): void {
    const state = this.interaction();
    const source = this.pending;
    this.pending = null;
    this.interaction.set(null);
    this.endGesture();
    if (!state?.active || !source) return;

    this.suppressNextClick = true;
    this.commit(state, source.event ?? undefined);
  }

  protected onDragCancel(drag: AfPointerDragEvent): void {
    const state = this.interaction();
    this.pending = null;
    this.interaction.set(null);
    this.endGesture();
    if (!state) return;
    this.suppressNextClick = true;
    this.interactionCancel.emit({
      reason: drag.cancelReason === 'pointercancel' ? 'pointer-cancel' : 'escape',
      eventId: state.eventId ?? undefined,
    });
  }

  // ── Modo mover por teclado ─────────────────────────────────────────

  /**
   * Alternativa accesible al arrastre.
   *
   * `Enter` entra en modo mover, las flechas desplazan, `Enter` confirma y
   * `Escape` cancela. Cada paso se anuncia y el foco nunca abandona el evento:
   * sin esto la release no se acepta.
   */
  protected onBlockKeydown(event: KeyboardEvent, block: AfCalendarDesktopBlock): void {
    if (this.multiSelect() && event.key === ' ' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.selectionToggle.emit(block.event);
      return;
    }
    if (!block.movable) return;

    if (event.key === 'F2') {
      event.preventDefault();
      this.interactionEditRequest.emit(block.event);
      return;
    }

    const active = this.keyboardEventId();

    if (active !== this.eventKey(block.event)) {
      if (!['Enter', ' ', 'm', 'M', 'r', 'R'].includes(event.key)) return;
      event.preventDefault();
      const mode: AfCalendarInteractionMode =
        event.key === 'r' || event.key === 'R'
          ? event.shiftKey
            ? 'resize-start'
            : 'resize-end'
          : 'move';
      if (
        (mode === 'move' && !this.moveEnabled()) ||
        (mode === 'resize-start' && !this.resizeStartEnabled()) ||
        (mode === 'resize-end' && !this.resizeEndEnabled())
      )
        return;
      this.keyboardEventId.set(this.eventKey(block.event));
      this.interaction.set(
        afCalendarActivateInteraction(
          afCalendarBeginInteraction({
            mode,
            origin: 'keyboard',
            eventId: block.event.id,
            eventKey: this.eventKey(block.event),
            date: block.event.date,
            startMinutes: afCalendarToMinutes(block.event.start),
            endMinutes: afCalendarToMinutes(block.event.end),
            resourceId: block.columnResourceId ?? block.event.resourceId,
            kind: block.event.kind,
            endDate: block.event.endDate,
          }),
        ),
      );
      this.announcement.set(`${this.labels().moveMode}. ${block.event.title}`);
      return;
    }

    const state = this.interaction();
    if (!state) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.endKeyboardMode();
      this.interactionCancel.emit({ reason: 'escape', eventId: block.event.id });
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      this.endKeyboardMode();
      const source = this.events().find(item => this.eventKey(item) === state.eventKey);
      if (source) this.commit(state, source);
      return;
    }

    const delta = afCalendarKeyboardDelta(event.key, event.shiftKey, this.rtl());
    if (!delta) return;
    event.preventDefault();

    const next = afCalendarApplyDelta(
      state,
      {
        // El teclado desplaza desde donde quedó, no desde el ancla original.
        minutes: afCalendarKeyboardMinutes(delta, state, this.bounds()),
        ...(delta.columns === 0
          ? {}
          : this.columnStep(
              this.byResource() ? (state.resourceId ?? '') : state.date,
              delta.columns,
            )),
        days: delta.columns,
      },
      this.bounds(),
      {
        minDurationMinutes: this.minDurationMinutes(),
        maxDurationMinutes: this.maxDurationMinutes(),
      },
    );
    this.interaction.set(next);
    if (delta.columns) afterNextRender(() => {
      this.root.nativeElement.querySelector<HTMLElement>('[aria-grabbed="true"]')?.focus();
    },{injector:this.injector});
    this.announcement.set(
      afCalendarInteractionAnnouncement(block.event.title, next, this.labels()),
    );
  }

  private endGesture(): void {
    this.dragColumnKey = null;
    this.dragColumnOffsetPx = 0;
    this.edgeEnteredAt = 0;
    this.selfNavigating = false;
  }

  private endKeyboardMode(): void {
    this.keyboardEventId.set(null);
    this.interaction.set(null);
  }

  // ── Emisión de intenciones ─────────────────────────────────────────

  private commit(state: AfCalendarInteractionState, event?: AfCalendarEvent): void {
    const proposed = afCalendarProposedInterval(state);
    const kind =
      state.mode === 'create'
        ? 'create'
        : event && event.kind !== state.kind
          ? state.kind === 'all-day'
            ? 'timed-to-all-day'
            : 'all-day-to-timed'
        : afCalendarIsResourceChange(event, proposed) || (state.anchorResourceId && proposed.resourceId !== state.anchorResourceId)
          ? 'reassign'
          : state.mode === 'move'
            ? 'move'
            : 'resize';

    const request = afCalendarMutationRequest({
      kind,
      requestId: this.nextRequestId(),
      timeZone: this.timeZone(),
      origin: state.origin,
      sourceResourceId: state.anchorResourceId,
      event,
      proposed,
    });

    const validation = afCalendarValidateMutation(request, this.allowMutation());
    if (!validation.allowed) {
      this.interactionCancel.emit({
        reason: 'invalid-target',
        requestId: request.requestId,
        eventId: request.eventId,
      });
      this.announcement.set(validation.message ?? 'Destino no permitido');
      return;
    }

    // Una ocurrencia de serie no se mueve sin saber el alcance: el componente
    // pregunta y espera, en vez de decidir por la aplicación.
    if (event?.seriesId && kind !== 'create') {
      this.recurrenceScopeRequest.emit({
        request,
        scopes: ['this', 'this-and-following', 'all'],
      });
      this.announcement.set('');
      return;
    }

    if (event) this.beginOptimistic(state, event, request.requestId);

    if (kind === 'create') this.rangeCreateRequest.emit(request);
    else if (kind === 'resize') this.eventResizeRequest.emit(request);
    else if (kind === 'reassign') this.resourceAssignRequest.emit(request);
    else this.eventMoveRequest.emit(request);

    if (event) {
      this.announcement.set(afCalendarInteractionAnnouncement(event.title, state, this.labels()));
    }
  }

  // ── Geometría del gesto ────────────────────────────────────────────

  /**
   * Ancho de una columna.
   *
   * Es la única medición del componente y se toma una vez al empezar el
   * arrastre: un `ResizeObserver` permanente costaría un bucle de layout en
   * cada scroll para un dato que no cambia durante el gesto.
   */
  private measureColumnWidth(): number {
    const body = this.gridBody()?.nativeElement;
    const count = this.columns().length;
    if (!body || count === 0) return 0;
    const axis = body.firstElementChild?.getBoundingClientRect().width ?? 0;
    return (body.clientWidth - axis) / count;
  }

  private applyLaneConversion(
    state: AfCalendarInteractionState,
    event: AfCalendarEvent,
    drag: AfPointerDragEvent,
  ): boolean {
    const allDay = this.allDayLane()?.nativeElement.getBoundingClientRect();
    const grid = this.gridBody()?.nativeElement.getBoundingClientRect();
    if (allDay && drag.clientY >= allDay.top && drag.clientY <= allDay.bottom) {
      const date = this.dateAtClientX(drag.clientX, allDay);
      this.interaction.set(
        afCalendarConvertInteraction(state, {
          kind: 'all-day',
          date,
          durationDays: event.kind === 'all-day' ? state.durationDays : 1,
        }),
      );
      return true;
    }
    if (
      grid &&
      drag.clientY >= grid.top &&
      drag.clientY <= grid.bottom &&
      (event.kind === 'all-day' || state.kind === 'all-day')
    ) {
      this.interaction.set(
        afCalendarConvertInteraction(state, {
          kind: 'timed',
          date: this.dateAtClientX(drag.clientX, grid),
          startMinutes: this.minuteAtClientY(drag.clientY),
          durationMinutes:
            event.kind === 'timed'
              ? afCalendarResolveEndMinutes(event.start, event.end) - afCalendarToMinutes(event.start)
              : 60,
        }),
      );
      return true;
    }
    return false;
  }

  private dateAtClientX(clientX: number, rect: DOMRect): string {
    const columns = this.columns();
    if (columns.length === 0) return this.anchorDate();
    const axisWidth = Math.max(0, rect.width - this.columnWidthPx * columns.length);
    const index = Math.min(
      columns.length - 1,
      Math.max(0, Math.floor(((this.rtl() ? rect.right - clientX : clientX - rect.left) - axisWidth) / Math.max(1, this.columnWidthPx))),
    );
    return columns[index].date;
  }

  private scrollSurface(): HTMLElement | null {
    return this.gridBody()?.nativeElement.parentElement ?? null;
  }

  private autoScrollAt(clientY: number): void {
    if (!this.autoScroll()) return;
    const surface = this.scrollSurface();
    if (!surface) return;
    const rect = surface.getBoundingClientRect();
    const edge = 48;
    const topRatio = Math.max(0, Math.min(1, (edge - (clientY - rect.top)) / edge));
    const bottomRatio = Math.max(0, Math.min(1, (edge - (rect.bottom - clientY)) / edge));
    const velocity = (bottomRatio * bottomRatio - topRatio * topRatio) * 18;
    if (velocity) surface.scrollTop += velocity;
  }

  /**
   * Pide el rango siguiente al sostener el arrastre contra un borde lateral.
   *
   * Se mide por movimiento del puntero, igual que el auto-scroll: un puntero
   * completamente quieto sobre el borde no dispara nada, porque no llega
   * ningún evento. La permanencia evita que rozar la última columna salte de
   * semana sin que nadie lo haya pedido.
   */
  private requestEdgeNavigation(drag: AfPointerDragEvent): void {
    const state = this.interaction();
    // Sólo mover y crear cruzan de rango: un resize vive dentro de su día.
    if (!this.edgeNavigation() || this.byResource()) return;
    if (!state?.active || (state.mode !== 'move' && state.mode !== 'create')) return;

    const rect = this.gridBody()?.nativeElement.getBoundingClientRect();
    if (!rect) return;

    const direction: -1 | 1 | 0 =
      drag.clientX < rect.left + EDGE_NAVIGATION_PX
        ? -1
        : drag.clientX > rect.right - EDGE_NAVIGATION_PX
          ? 1
          : 0;
    if (direction === 0) {
      this.edgeEnteredAt = 0;
      return;
    }

    const now = Date.now();
    if (this.edgeEnteredAt === 0) {
      this.edgeEnteredAt = now;
      return;
    }
    if (now - this.edgeEnteredAt < EDGE_NAVIGATION_DWELL_MS) return;

    this.edgeEnteredAt = now;
    this.selfNavigating = true;
    this.navigate.emit(this.rtl() ? (direction === 1 ? -1 : 1) : direction);
  }

  /**
   * Reapoya el gesto sobre el rango nuevo.
   *
   * El `deltaX` acumulado sigue creciendo desde donde empezó el arrastre, así
   * que tras navegar se toma como origen la columna que quedó bajo el puntero
   * y el desplazamiento de ese instante. Sin esto el evento saltaría tantas
   * columnas como pixeles llevara recorridos.
   */
  private rebaseInteraction(): void {
    const state = untracked(this.interaction);
    if (!state) return;

    const rect = this.gridBody()?.nativeElement.getBoundingClientRect();
    const date = rect ? this.dateAtClientX(this.lastPointerClientX, rect) : this.anchorDate();

    this.dragColumnKey = date;
    this.dragColumnOffsetPx = this.lastPointerDeltaX;
    this.interaction.set({ ...state, date, anchorDate: date });
  }

  private pointerOrigin(pointerType: string): 'mouse' | 'touch' | 'pen' {
    return pointerType === 'touch' || pointerType === 'pen' ? pointerType : 'mouse';
  }

  private beginOptimistic(
    state: AfCalendarInteractionState,
    event: AfCalendarEvent,
    requestId: string,
  ): void {
    this.clearOptimistic();
    this.optimistic.set({ state, event, requestId, sourceEvents: this.events() });
    this.optimisticTimer = setTimeout(
      () => this.rejectOptimistic('timeout'),
      Math.max(0, this.mutationTimeoutMs()),
    );
  }

  private rejectOptimistic(reason: 'rejected' | 'conflict' | 'timeout'): void {
    const optimistic = this.optimistic();
    if (!optimistic) return;
    this.clearOptimistic();
    this.interactionCancel.emit({
      reason,
      requestId: optimistic.requestId,
      eventId: optimistic.event.id,
    });
    this.announcement.set(
      reason === 'conflict' ? 'El evento tiene un conflicto' : 'Cambio revertido',
    );
  }

  private clearOptimistic(): void {
    if (this.optimisticTimer) clearTimeout(this.optimisticTimer);
    this.optimisticTimer = null;
    this.optimistic.set(null);
  }

  /** Resuelve explícitamente una intención sin obligar a reemplazar el array de eventos. */
  resolveMutation(decision: AfCalendarMutationDecision): void {
    const optimistic = this.optimistic();
    if (!optimistic || optimistic.requestId !== decision.requestId) return;
    if (decision.status === 'accepted' || decision.status === 'queued') {
      if (decision.status === 'accepted') this.clearOptimistic();
      this.announcement.set(decision.message ?? 'Cambio aceptado');
      return;
    }
    this.rejectOptimistic(decision.status);
    if (decision.message) this.announcement.set(decision.message);
  }

  private minuteAtClientY(clientY: number): number {
    const body = this.gridBody()?.nativeElement;
    if (!body) return this.bounds().minMinutes;
    const top = body.getBoundingClientRect().top;
    return this.bounds().minMinutes + afCalendarPixelsToMinutes(clientY - top, this.slotHeightPx());
  }

  /**
   * Columna destino tras desplazarse `steps` posiciones.
   *
   * Devuelve la clave en la forma que espera el motor: una fecha cuando el eje
   * son días, un recurso cuando son recursos. El motor no distingue.
   */
  private columnStep(fromKey: string, steps: number): { date?: string; resourceId?: string } {
    const keys = this.columns().map((column) => column.key);
    const index = keys.indexOf(fromKey);
    if (index === -1) return {};
    const target = keys[Math.min(keys.length - 1, Math.max(0, index + steps))];
    return this.byResource() ? { resourceId: target } : { date: target };
  }
}
