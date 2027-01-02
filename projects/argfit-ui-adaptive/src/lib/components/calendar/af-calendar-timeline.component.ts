import { AF_TIMELINE_RENDERER } from './af-calendar-extensions';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  untracked,
  viewChild,
  type TemplateRef,
} from '@angular/core';
import {
  AF_CALENDAR_REQUEST_ID,
  afCalendarClock,
  afCalendarDateLabel,
  afCalendarDayOfWeek,
  afCalendarDiffDays,
  afCalendarEventDuration,
  afCalendarLongDate,
  afCalendarMutationRequest,
  afCalendarResourceSlice,
  afCalendarTimelineLanes,
  afCalendarToHhMm,
  afCalendarToMinutes,
  afCalendarValidateMutation,
  afCalendarVirtualIndices,
  type AfCalendarAllowMutation,
  type AfCalendarEvent,
  type AfCalendarEventTemplate,
  type AfCalendarInteractionCancel,
  type AfCalendarLabels,
  type AfCalendarMutationDecision,
  type AfCalendarMutationRequest,
  type AfCalendarResourceContext,
  type AfCalendarResourceLayout,
  type AfCalendarResourceNode,
  type AfCalendarTimelineScale,
  type AfCalendarView,
  type AfCalendarVisibleRange,
} from '@argfit-ui/core';
import {
  AfPointerDragDirective,
  AfIconComponent,
  type AfPointerDragEvent,
} from '@argfit-ui/primitives';
import { AfButtonComponent } from '../button/af-button.component';
import { AfSelectComponent } from '../select/af-select.component';
import {
  columnBlocks,
  eventDescription,
  shiftedSlot,
  timelineAnchorIndex,
  timelineRows,
  timelineTick,
  type TimelineBlock,
} from './af-calendar-timeline-geometry';

interface Preview {
  block: TimelineBlock;
  keyboard: boolean;
  dx: number;
  dy: number;
}

const HEAD = 56;
const HOUR = 80;
const SCALES = ['day', 'week', 'month', 'year'] as const;
const LAYOUTS = ['rows', 'date-first', 'resource-first'] as const;

/**
 * Renderer interno de AfCalendar. Su contrato público y sus historias viven en la fachada.
 * @ignore
 */
@Component({
  selector: 'af-calendar-timeline',
  imports: [
    NgTemplateOutlet,
    AfPointerDragDirective,
    AfIconComponent,
    AfButtonComponent,
    AfSelectComponent,
  ],
  templateUrl: './af-calendar-timeline.component.html',
  styleUrl: './af-calendar-timeline.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.height]': 'height()',
    '[class.touch]': 'mobile()',
    '[attr.data-layout]': 'mode()',
    '[attr.data-scale]': 'scale()',
    'data-slot': 'timeline',
    '(keydown.escape)': 'abort($event)',
  },
})
export class CalendarTimelineComponent {
  readonly tools = input<TemplateRef<unknown>>();
  readonly errorTemplate = input<TemplateRef<unknown>>();
  readonly emptyTemplate = input<TemplateRef<unknown>>();
  readonly footer = input<TemplateRef<unknown>>();
  readonly range = input.required<AfCalendarVisibleRange>();
  readonly events = input.required<readonly AfCalendarEvent[]>();
  readonly nodes = input.required<readonly AfCalendarResourceNode[]>();
  readonly labels = input.required<AfCalendarLabels>();
  readonly scale = input.required<AfCalendarTimelineScale>();
  readonly layout = input.required<AfCalendarResourceLayout>();
  readonly views = input.required<readonly AfCalendarView[]>();
  readonly selected = input('');
  readonly collapsed = input<readonly string[]>([]);
  readonly selection = input.required<ReadonlySet<string>>();
  readonly multiSelect = input(false);
  readonly eventTemplate = input<AfCalendarEventTemplate>();
  readonly resourceTemplate = input<TemplateRef<AfCalendarResourceContext>>();
  readonly mobile = input(false);
  readonly height = input('640px');
  readonly minTime = input('07:00');
  readonly ariaLabel = input('');
  readonly showToolbar = input(true);
  readonly createButton = input(false);
  readonly loading = input(false);
  readonly partial = input(false);
  readonly offline = input(false);
  readonly empty = input(false);
  readonly error = input<string>();
  readonly editable = input(false);
  readonly moveEnabled = input(true);
  readonly selectable = input(false);
  readonly createDurationMinutes = input(60);
  readonly allowMutation = input<AfCalendarAllowMutation>();
  readonly scaleChange = output<AfCalendarTimelineScale>();
  readonly layoutChange = output<AfCalendarResourceLayout>();
  readonly selectedChange = output<string>();
  readonly collapsedChange = output<readonly string[]>();
  readonly navigate = output<-1 | 1>();
  readonly today = output<void>();
  readonly retry = output<void>();
  readonly create = output<void>();
  readonly viewChange = output<AfCalendarView>();
  readonly dateSelect = output<string>();
  readonly activate = output<AfCalendarEvent>();
  readonly edit = output<AfCalendarEvent>();
  readonly toggle = output<AfCalendarEvent>();
  readonly group = output<{ date: string; events: AfCalendarEvent[]; trigger: HTMLElement }>();
  readonly cancelled = output<AfCalendarInteractionCancel>();
  readonly mutation = output<AfCalendarMutationRequest>();
  readonly scrolling = output<void>();

  private readonly nextId = inject(AF_CALENDAR_REQUEST_ID);
  private readonly injector = inject(Injector);
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  protected readonly scales = SCALES;
  protected readonly layouts = LAYOUTS;
  protected readonly head = HEAD;
  protected readonly hour = HOUR;
  protected readonly duration = afCalendarEventDuration;
  protected readonly describe = eventDescription;
  protected readonly longDate = afCalendarLongDate;
  protected readonly heading = computed(() => {
    const { title, anchorDate: d } = this.range();
    if (!this.mobile()) return title;
    const labels = this.labels();
    if (this.scale() !== 'day')
      return labels.display?.calendar
        ? title
        : title.replace(labels.months[+d.slice(5, 7) - 1], labels.monthsShort[+d.slice(5, 7) - 1]);
    return [
      labels.weekdaysShort[afCalendarDayOfWeek(d)],
      afCalendarDateLabel(d, labels, 'day', String(+d.slice(8))),
      afCalendarDateLabel(d, labels, 'shortMonth', labels.monthsShort[+d.slice(5, 7) - 1]),
    ].join(' ');
  });
  protected readonly city = computed(() =>
    this.range().timeZone.split('/').at(-1)!.replaceAll('_', ' '),
  );
  protected readonly rtl = computed(() => this.labels().display?.direction === 'rtl');
  protected readonly grouped = computed(() => this.range().view === 'resource-timeline');
  protected readonly mode = computed(() => (this.grouped() ? this.layout() : 'rows'));
  protected readonly columns = computed(() => this.mode() !== 'rows');
  protected readonly hourly = computed(() => !this.columns() && this.scale() === 'day');
  protected readonly rail = computed(() =>
    this.columns() ? 66 : !this.grouped() ? 0 : this.mobile() ? 106 : 178,
  );
  protected readonly unit = computed(() =>
    this.columns() ? 180 : { day: 128, week: 212, month: 148, year: 88 }[this.scale()],
  );
  protected readonly pitch = computed(() => (this.columns() ? HOUR : this.mobile() ? 76 : 68));
  protected readonly copy = computed(() => ({
    rows: 'Filas',
    'date-first': 'Fecha primero',
    'resource-first': 'Recurso primero',
    scale: 'Escala',
    layout: 'Organización',
    all: 'Todos los recursos',
    filter: 'Buscar recurso o grupo',
    unassigned: 'Sin asignar',
    activities: 'actividades',
    ...this.labels().timeline,
  }));
  protected readonly resources = computed(() => [
    { value: '', label: this.copy().all },
    ...this.nodes().map((n) => ({
      value: n.resource.id,
      label: (n.depth ? '· '.repeat(n.depth) : '') + n.resource.title,
    })),
  ]);
  protected readonly viewOptions = computed(() =>
    Array.from(new Set([this.range().view, ...this.views()])).map((view) => ({
      value: view,
      label: this.labels().viewLabels[view] ?? view,
    })),
  );
  protected chooseView(value: string) {
    const view = this.viewOptions().find((option) => option.value === value);
    if (view) this.viewChange.emit(view.value);
  }
  protected fold(id: string) {
    const set = new Set(this.collapsed());
    if (set.has(id)) set.delete(id);
    else set.add(id);
    this.collapsedChange.emit([...set]);
  }
  protected chooseResource(id: string) {
    if (this.collapsed().includes(id)) this.fold(id);
    this.selectedChange.emit(id);
  }
  private readonly index = computed(() =>
    afCalendarTimelineLanes(this.range(), this.events(), this.nodes()),
  );
  protected readonly lanes = computed(() => {
    const index = this.index();
    const selected = this.nodes().some((n) => n.resource.id === this.selected())
      ? this.selected()
      : '';
    const nodes = this.grouped()
      ? afCalendarResourceSlice(this.nodes(), selected, this.columns() ? [] : this.collapsed())
      : [];
    const result = nodes
      .filter((n) => !this.columns() || !n.group)
      .map((n) => index.get(n.resource.id)!);
    if ((!selected || !this.grouped()) && index.has('')) result.push(index.get('')!);
    return result;
  });
  private readonly rows = computed(() =>
    this.columns() ? [] : timelineRows(this.lanes(), this.hourly(), this.unit()),
  );
  protected readonly countX = computed(() =>
    this.columns()
      ? this.range().days.length * this.lanes().length
      : this.hourly() && this.range().days.length
        ? 24
        : this.range().days.length,
  );
  private readonly countY = computed(() => (this.columns() ? 25 : this.rows().length));
  protected readonly width = computed(() => this.rail() + this.countX() * this.unit());
  protected readonly depth = computed(
    () => HEAD + this.countY() * this.pitch() + (this.columns() ? 48 : 0),
  );
  private readonly scroll = signal({ left: 0, top: 0, width: 800, height: 520 });
  protected readonly focus = signal<{ key: string; row: number; col: number } | null>(null);
  protected readonly preview = signal<Preview | null>(null);
  private readonly pinned = computed(() => this.preview()?.block.key ?? this.focus()?.key);
  protected readonly visibleRows = computed(() => {
    const { top, height } = this.scroll();
    return afCalendarVirtualIndices(
      this.countY(),
      this.pitch(),
      top,
      height - HEAD,
      2,
      this.focus()?.row,
    ).map((index) => ({
      index,
      row: this.rows()[index],
      label:
        index === 0
          ? this.labels().allDay
          : afCalendarClock(afCalendarToHhMm((index - 1) * 60), this.labels()),
    }));
  });
  protected pinRow(row: number) {
    this.focus.set({ row, col: -1, key: '' });
  }
  protected pinTick(col: number) {
    this.focus.set({ row: -1, col, key: '' });
  }
  protected readonly ticks = computed(() => {
    const { left, width } = this.scroll();
    return afCalendarVirtualIndices(
      this.countX(),
      this.unit(),
      left,
      width - this.rail(),
      1,
      this.focus()?.col,
    ).map((i) =>
      timelineTick(i, this.range(), this.lanes(), this.mode(), this.hourly(), this.labels()),
    );
  });
  protected readonly blocks = computed(() => {
    const { top, left, width, height } = this.scroll();
    const unit = this.unit(),
      pitch = this.pitch(),
      pinned = this.pinned();
    if (this.columns())
      return this.ticks()
        .flatMap((t) => columnBlocks(t, this.range(), unit, HOUR))
        .filter(
          (b) =>
            b.key === pinned || (b.y + b.h >= top - pitch * 2 && b.y <= top + height + pitch * 2),
        );
    const result: TimelineBlock[] = [];
    for (const { index, row } of this.visibleRows()) {
      if (!row) continue;
      const source = row.lane.node?.resource.id;
      for (const item of row.items) {
        const x = item.from * unit,
          w = (item.to - item.from) * unit;
        const key = JSON.stringify([source, item.key]);
        if (key !== pinned && (x + w < left - unit || x > left + width + unit)) continue;
        result.push({ item, source, key, x, y: index * pitch, w, h: pitch, date: item.event.date });
      }
    }
    return result;
  });
  /** Mantiene título y asa al alcance cuando una barra atraviesa varias pantallas. */
  protected clippedStart(block: TimelineBlock) {
    if (this.columns() || block.w <= this.unit()) return 0;
    return Math.max(0, Math.min(block.w - this.unit(), this.scroll().left - block.x));
  }
  protected time(event: AfCalendarEvent) {
    return event.kind === 'all-day'
      ? this.labels().allDay
      : afCalendarClock(event.start, this.labels()) +
          ' – ' +
          afCalendarClock(event.end, this.labels());
  }

  constructor() {
    let lastRange: AfCalendarVisibleRange | undefined;
    let lastLayout: AfCalendarResourceLayout | undefined;
    effect((cleanup) => {
      const el = this.viewport()?.nativeElement;
      if (!el) return;
      const resize =
        typeof ResizeObserver === 'undefined'
          ? undefined
          : new ResizeObserver(() => this.measure(el));
      resize?.observe(el);
      cleanup(() => resize?.disconnect());
    });
    effect((cleanup) => {
      const el = this.viewport()?.nativeElement;
      const range = this.range(),
        layout = this.mode(),
        start = this.minTime(),
        rtl = this.rtl();
      const selected = this.selected(),
        hourly = this.hourly();
      if (!el) {
        lastRange = undefined;
        return;
      }
      untracked(() => {
        this.focus.set(null);
        this.preview.set(null);
        const ref = afterNextRender(
          () => {
            if (this.selected() !== selected) return;
            const index = timelineAnchorIndex(range, layout, this.lanes().length, hourly, start);
            const offset =
              this.mobile() || this.columns() || this.hourly()
                ? 0
                : Math.max(0, (el.clientWidth - this.rail() - this.unit()) / 2);
            if (lastRange !== range || lastLayout !== layout || this.columns())
              el.scrollLeft = (rtl ? -1 : 1) * Math.max(0, index * this.unit() - offset);
            lastRange = range;
            lastLayout = layout;
            el.scrollTop = this.columns() ? (afCalendarToMinutes(this.minTime()) / 60) * HOUR : 0;
            this.measure(el);
          },
          { injector: this.injector },
        );
        cleanup(() => ref.destroy());
      });
    });
  }

  private measure(el: HTMLElement) {
    if (!el.clientWidth || !el.clientHeight) return;
    this.scroll.set({
      top: el.scrollTop,
      left: Math.abs(el.scrollLeft),
      width: el.clientWidth,
      height: el.clientHeight,
    });
  }
  protected onScroll(el: HTMLElement) {
    this.measure(el);
    this.scrolling.emit();
  }
  protected pin(block: TimelineBlock) {
    this.focus.set({
      key: block.key,
      row: Math.floor(block.y / this.pitch()),
      col: Math.floor(block.x / this.unit()),
    });
  }
  protected release(block: TimelineBlock) {
    if (this.focus()?.key === block.key) this.focus.set(null);
    if (this.preview()?.keyboard && this.preview()?.block.key === block.key) this.cancel('blur');
  }
  protected movable(block: TimelineBlock) {
    return (
      !block.group &&
      this.editable() &&
      this.moveEnabled() &&
      !['readonly', 'cancelled'].includes(block.item.event.state ?? '')
    );
  }
  protected readonly message = signal('');
  private pending = '';
  resolveMutation(decision: AfCalendarMutationDecision) {
    if (this.pending !== decision.requestId) return;
    this.message.set(decision.message ?? '');
    if (decision.status === 'rejected' || decision.status === 'conflict')
      this.cancelled.emit({ reason: decision.status, requestId: decision.requestId });
    this.pending = '';
  }
  private submit(request: AfCalendarMutationRequest) {
    const ids = request.proposedResourceIds ?? [];
    const validation = afCalendarValidateMutation(request, this.allowMutation());
    if (!validation.allowed || new Set(ids).size !== ids.length) {
      this.message.set(validation.message ?? 'Destino no permitido');
      this.cancelled.emit({
        reason: 'invalid-target',
        eventId: request.eventId,
        requestId: request.requestId,
      });
      return;
    }
    this.pending = request.requestId;
    this.message.set('');
    this.mutation.emit(request);
  }
  private tick(index: number) {
    return timelineTick(
      index,
      this.range(),
      this.lanes(),
      this.mode(),
      this.hourly(),
      this.labels(),
    );
  }
  protected slot(ev: MouseEvent) {
    if (!this.selectable() || ev.target !== ev.currentTarget) return;
    const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (this.rtl() ? rect.right - ev.clientX : ev.clientX - rect.left) - this.rail();
    const y = ev.clientY - rect.top - HEAD;
    const i = Math.floor(x / this.unit());
    const row = this.rows()[Math.floor(y / this.pitch())];
    if (i < 0 || i >= this.countX() || y < 0 || (!this.columns() && (!row || row.lane.node?.group)))
      return;
    const tick = this.tick(i);
    const resourceId = (tick.lane ?? row?.lane)?.node?.resource.id;
    const all = this.columns() && y < HOUR;
    const mins = this.columns()
      ? (y / HOUR - 1) * 60
      : this.hourly()
        ? (x / this.unit()) * 60
        : 540;
    const start = all ? 0 : Math.max(0, Math.floor(mins / 15) * 15);
    if (start >= 1440) return;
    this.submit(
      afCalendarMutationRequest({
        requestId: this.nextId(),
        kind: 'create',
        timeZone: this.range().timeZone,
        origin: (ev as PointerEvent).pointerType === 'touch' ? 'touch' : 'mouse',
        proposed: {
          date: tick.date,
          resourceId,
          kind: all ? 'all-day' : 'timed',
          start: afCalendarToHhMm(start),
          end: afCalendarToHhMm(Math.min(1440, start + this.createDurationMinutes())),
        },
      }),
    );
  }
  protected suppress = false;
  protected click(block: TimelineBlock, ev: MouseEvent) {
    if (this.suppress && ev.detail) {
      this.suppress = false;
      return;
    }
    if (block.group)
      this.group.emit({
        date: block.date,
        events: block.group,
        trigger: ev.currentTarget as HTMLElement,
      });
    else if (this.multiSelect() && (ev.ctrlKey || ev.metaKey)) this.toggle.emit(block.item.event);
    else this.activate.emit(block.item.event);
  }
  protected start(block: TimelineBlock, keyboard = false) {
    if (this.movable(block)) {
      this.pin(block);
      this.preview.set({ block, keyboard, dx: 0, dy: 0 });
    }
  }
  protected move(ev: AfPointerDragEvent) {
    const state = this.preview();
    if (!state || state.keyboard) return;
    const step = this.hourly() ? this.unit() / 4 : this.unit();
    const snap =
      this.columns() && state.block.item.event.kind !== 'all-day' ? HOUR / 4 : this.pitch();
    const dx = Math.round(((this.rtl() ? -1 : 1) * ev.deltaX) / step) * step;
    const dy =
      this.columns() && state.block.item.event.kind === 'all-day'
        ? 0
        : Math.round(ev.deltaY / snap) * snap;
    this.preview.set({ ...state, dx, dy });
  }
  protected finish(ev?: AfPointerDragEvent) {
    const state = this.preview();
    if (!state) return;
    this.preview.set(null);
    if (ev) this.suppress = true;
    const { block, dx, dy } = state;
    const e = block.item.event;
    const target = Math.floor((block.x + dx + 0.01) / this.unit());
    const row = this.rows()[Math.round((block.y + dy) / this.pitch())];
    if (
      target < 0 ||
      target >= this.countX() ||
      (!this.columns() && (!row || row.lane.node?.group)) ||
      (this.columns() &&
        (block.y + dy < 0 ||
          block.y + dy >= 25 * HOUR ||
          (e.kind === 'timed' && block.y + dy < HOUR)))
    )
      return this.cancel('invalid-target', e);
    const tick = this.tick(target);
    const id = (tick.lane ?? row.lane).node?.resource.id;
    if (!this.movable(block)) return this.cancel('context-change', e);
    if (block.source && !id) return this.cancel('invalid-target', e);
    const days = this.hourly()
      ? 0
      : afCalendarDiffDays(this.tick(Math.floor(block.x / this.unit())).date, tick.date);
    const minutes = this.hourly() ? (dx * 60) / this.unit() : this.columns() ? (dy * 60) / HOUR : 0;
    if (!days && (!minutes || e.kind === 'all-day') && id === block.source) return;
    const proposed = shiftedSlot(e, days, minutes, id);
    if (this.hourly() && proposed.date !== e.date) return this.cancel('invalid-target', e);
    this.submit(
      afCalendarMutationRequest({
        requestId: this.nextId(),
        timeZone: this.range().timeZone,
        kind: id !== block.source ? 'reassign' : 'move',
        event: e,
        sourceResourceId: block.source,
        proposed,
        origin: !ev
          ? 'keyboard'
          : ev.pointerType === 'touch'
            ? 'touch'
            : ev.pointerType === 'pen'
              ? 'pen'
              : 'mouse',
      }),
    );
  }
  protected cancel(
    reason: AfCalendarInteractionCancel['reason'],
    event = this.preview()?.block.item.event,
  ) {
    this.preview.set(null);
    if (!event) return;
    if (reason === 'invalid-target') this.message.set('Destino no permitido');
    this.cancelled.emit({ reason, eventId: event.id });
  }
  protected abort(ev: Event) {
    if (this.preview()) {
      ev.preventDefault();
      this.cancel('escape');
    }
  }
  protected key(block: TimelineBlock, ev: KeyboardEvent) {
    const item = block.item.event;
    if (block.group) return;
    if (ev.key === 'F2' && this.editable()) {
      ev.preventDefault();
      this.edit.emit(item);
      return;
    }
    if (ev.key === ' ' && (ev.ctrlKey || ev.metaKey) && this.multiSelect()) {
      ev.preventDefault();
      this.toggle.emit(item);
      return;
    }
    if (!this.movable(block)) return;
    const state = this.preview();
    if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'm') {
      ev.preventDefault();
      if (!ev.repeat) state?.keyboard ? this.finish() : this.start(block, true);
    } else if (state?.keyboard && ev.key.startsWith('Arrow')) {
      ev.preventDefault();
      const x = ev.key === 'ArrowLeft' ? -1 : ev.key === 'ArrowRight' ? 1 : 0;
      const y = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0;
      const dx = state.dx + (x * (this.rtl() ? -1 : 1) * this.unit()) / (this.hourly() ? 4 : 1);
      const dy =
        state.dy + y * (this.columns() ? (item.kind === 'all-day' ? 0 : HOUR / 4) : this.pitch());
      this.preview.set({ ...state, dx, dy });
      const el = this.viewport()?.nativeElement;
      if (!el) return;
      const left = Math.abs(el.scrollLeft);
      const nextX = block.x + dx,
        nextY = block.y + dy;
      el.scrollLeft =
        (this.rtl() ? -1 : 1) *
        Math.max(
          0,
          Math.min(
            nextX,
            Math.max(left, nextX + Math.min(block.w, this.unit()) - el.clientWidth + this.rail()),
          ),
        );
      el.scrollTop = Math.min(
        nextY,
        Math.max(el.scrollTop, nextY + Math.min(block.h, this.pitch()) - el.clientHeight + HEAD),
      );
    }
  }
}

/** Activa las vistas timeline y resource-timeline en el árbol del consumidor. */
export function provideAfCalendarTimeline(): import('@angular/core').Provider {
  return { provide: AF_TIMELINE_RENDERER, useValue: CalendarTimelineComponent };
}
