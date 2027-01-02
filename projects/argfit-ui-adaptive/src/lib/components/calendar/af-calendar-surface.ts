import {
  afterNextRender,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  type Signal,
  type TemplateRef,
} from '@angular/core';
import {
  afCalendarAddDays,
  afCalendarEventKey,
  type AfCalendarEvent,
  type AfCalendarView,
} from '@argfit-ui/core';

export function calendarSlot<T>(
  slots: Signal<
    readonly { afCalendarFor: Signal<AfCalendarView | undefined>; templateRef: TemplateRef<T> }[]
  >,
  view: Signal<AfCalendarView>,
) {
  return computed(
    () =>
      (
        slots().find((slot) => slot.afCalendarFor() === view()) ??
        slots().find((slot) => !slot.afCalendarFor())
      )?.templateRef,
  );
}

interface Anchor {
  event: AfCalendarEvent;
  x: number;
  y: number;
  above: boolean;
}

/** Interacción común a las superficies de escritorio y móvil. */
export class CalendarSurface {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private trigger?: HTMLElement;
  readonly popup = signal<Anchor | null>(null);
  readonly hint = signal<Anchor | null>(null);
  readonly group = signal<{ date: string; events: readonly AfCalendarEvent[] } | null>(null);
  readonly choosing = signal(false);
  private readonly byKey = computed(
    () => new Map(this.events().map((e) => [afCalendarEventKey(e), e])),
  );
  readonly selected = linkedSignal(() => [...this.value()]);
  readonly keys = computed(
    () => new Set(this.enabled() ? this.selected().map(afCalendarEventKey) : []),
  );

  constructor(
    private events: Signal<readonly AfCalendarEvent[]>,
    private value: Signal<readonly AfCalendarEvent[]>,
    private enabled: Signal<boolean>,
    private emit: (events: readonly AfCalendarEvent[]) => void,
  ) {}

  toggle(event: AfCalendarEvent) {
    if (!this.enabled()) return;
    const key = afCalendarEventKey(event);
    const updated = this.keys().has(key)
      ? this.selected().filter((item) => afCalendarEventKey(item) !== key)
      : [...this.selected(), event];
    this.selected.set(updated);
    this.emit(updated);
  }

  clear() {
    this.selected.set([]);
    this.choosing.set(false);
    this.emit([]);
  }

  private locate(target: EventTarget | null): HTMLElement | null {
    return (target as HTMLElement | null)?.closest<HTMLElement>('[data-event-key]') ?? null;
  }

  anchor(target: EventTarget | null, menu: boolean) {
    const button = this.locate(target);
    if (!button || !this.host.contains(button)) return false;
    const event = this.byKey().get(button.dataset['eventKey'] ?? '');
    if (!event || button.dataset['dragging'] === 'true') return false;
    const parent = this.host.getBoundingClientRect();
    const rect = button.getBoundingClientRect();
    const above = rect.bottom > parent.top + parent.height / 2;
    const anchor = {
      event,
      above,
      x: rect.left - parent.left + rect.width / 2,
      y: (above ? rect.top : rect.bottom) - parent.top,
    };
    if (menu) {
      this.hint.set(null);
      this.trigger = button;
      this.popup.set(anchor);
    } else if (!this.popup() && !this.group()) {
      this.hint.set(anchor);
    }
    return true;
  }

  openGroup(group: { date: string; events: readonly AfCalendarEvent[] }, trigger?: HTMLElement) {
    this.hint.set(null);
    this.trigger = trigger ?? this.host.querySelector<HTMLElement>(':focus') ?? undefined;
    this.group.set(group);
  }

  dismiss(restore = true) {
    const trigger = this.trigger;
    this.trigger = undefined;
    this.hint.set(null);
    this.popup.set(null);
    this.group.set(null);
    if (restore && trigger)
      afterNextRender(
        () => {
          if (trigger.isConnected) trigger.focus();
        },
        { injector: this.injector },
      );
  }

  escape(key: KeyboardEvent) {
    if (key.defaultPrevented) return;
    if (this.popup() || this.group()) this.dismiss();
    else {
      const details = (key.target as HTMLElement)?.closest('details[open]');
      if (details) {
        details.removeAttribute('open');
        details.querySelector('summary')?.focus();
      } else if (this.hint()) this.hint.set(null);
      else if (this.choosing()) this.choosing.set(false);
      else return;
    }
    key.preventDefault();
    key.stopPropagation();
  }

  restoreVisibleFocus() {
    const button = this.locate(this.host.ownerDocument.activeElement);
    if (!button || !this.host.contains(button)) return;
    const key = button.dataset['eventKey'];
    afterNextRender(
      () => {
        if (button.isConnected) return;
        const next = Array.from(this.host.querySelectorAll<HTMLElement>('[data-event-key]')).find(
          (el) => el.dataset['eventKey'] === key && el.getClientRects().length,
        );
        next?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  yearKey(key: KeyboardEvent) {
    const button = (key.target as HTMLElement).closest<HTMLButtonElement>('button[data-date]');
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowDown: 7,
      ArrowUp: -7,
    };
    const delta = steps[key.key];
    const step = this.host.dir === 'rtl' && Math.abs(delta) === 1 ? -delta : delta;
    if (!button || !step) return;
    key.preventDefault();
    let date = button.dataset['date']!;
    for (let i = 0; i < 7; i++) {
      date = afCalendarAddDays(date, step);
      const next = this.host.querySelector<HTMLButtonElement>(
        ':is(.af-calendar__year,.af-calendar__month) button[data-date="' + date + '"]:enabled',
      );
      if (next) {
        button.tabIndex = -1;
        next.tabIndex = 0;
        next.focus();
        return;
      }
    }
  }
}
