import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  AfPlatformService,
  afCalendarExpandRecurrence,
  type AfCalendarAvailabilityRequest,
  type AfCalendarBookingRequest,
  type AfCalendarEvent,
  type AfCalendarVisibleRange,
  type AfCalendarMutationRequest, type AfCalendarEventDraft,
} from '@argfit-ui/core';

import { provideAfCalendarTimeline } from './af-calendar-timeline.component';
import { AfCalendarComponent } from './af-calendar.component';
import { AF_CALENDAR_SLOT_DIRECTIVES } from './af-calendar-slots.directive';
import { AF_CALENDAR_TEMPLATE_DIRECTIVES } from './af-calendar-event.directive';

const TIME_ZONE = 'America/Argentina/Buenos_Aires';

const event = (over: Partial<AfCalendarEvent> = {}): AfCalendarEvent => ({
  id: 'e1',
  date: '2026-08-12',
  start: '09:00',
  end: '10:30',
  kind: 'timed',
  title: 'Entrenamiento de campo',
  colorToken: 'training',
  ...over,
});

async function render(inputs: Record<string, unknown> = {}, reuseModule = false) {
  if (!reuseModule) {
    await TestBed.configureTestingModule({
      imports: [AfCalendarComponent],
      providers: [provideAfCalendarTimeline()],
    }).compileComponents();
  }

  const fixture = TestBed.createComponent(AfCalendarComponent);
  fixture.componentRef.setInput('timeZone', TIME_ZONE);
  fixture.componentRef.setInput('anchorDate', '2026-08-12');
  fixture.componentRef.setInput('events', [event()]);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  return { fixture, host: fixture.nativeElement as HTMLElement };
}

describe('AfCalendarComponent', () => {
  it('opens a date in the annual grid and keeps a single roving tab stop', async () => {
    const { host, fixture } = await render({
      view: 'year',
      views: ['year', 'day'],
      hiddenDays: [0],
    });
    const dates: string[] = [];
    fixture.componentInstance.dateSelect.subscribe((date) => dates.push(date));
    expect(host.querySelectorAll('af-calendar-mini-month')).toHaveLength(12);
    const day = host.querySelector<HTMLButtonElement>('[data-slot="year"] [tabindex="0"]')!;
    expect(day.dataset['date']).toBe('2026-08-12');
    day.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const stops = host.querySelectorAll<HTMLButtonElement>('[data-slot="year"] [tabindex="0"]');
    expect(stops).toHaveLength(1);
    stops[0].click();
    fixture.detectChanges();
    expect(dates).toEqual(['2026-08-13']);
    expect(fixture.componentInstance.currentRange().view).toBe('day');
  });

  it('selects by occurrence, keeps the selection across views and honors parent resets', async () => {
    const items = [
      event({ occurrenceId: 'one' }),
      event({ occurrenceId: 'two', start: '11:00', end: '12:00' }),
    ];
    const { host, fixture } = await render({ multiSelect: true, events: items });
    const changes: string[][] = [];
    fixture.componentInstance.selectedEventsChange.subscribe((value) =>
      changes.push(value.map((item) => item.occurrenceId!)),
    );
    host
      .querySelector('[data-slot="event"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    fixture.componentRef.setInput('view', 'agenda');
    fixture.detectChanges();
    expect(changes).toEqual([['one']]);
    expect(host.querySelectorAll('[data-selected="true"]')).toHaveLength(1);
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    fixture.componentRef.setInput('selectedEvents', []);
    fixture.detectChanges();
    expect(host.querySelectorAll('[data-selected="true"]')).toHaveLength(0);
  });

  it('offers no edit action on a readonly event even in an editable calendar', async () => {
    const { host, fixture } = await render({
      events: [event({ state: 'readonly' })],
      editable: true,
    });
    const card = host.querySelector<HTMLButtonElement>('[data-slot="event"]')!;
    card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    fixture.detectChanges();
    const menu = host.querySelector('[data-slot="actions"]')!;
    expect(menu.textContent).toContain('Ver detalles');
    expect(menu.textContent).not.toContain('Editar');
    menu.querySelector('button')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[role="dialog"]')!.textContent).not.toContain('Editar');
  });

  it('groups three simultaneous mobile events but leaves the adjacent session separate', async () => {
    await TestBed.configureTestingModule({ imports: [AfCalendarComponent] }).compileComponents();
    TestBed.inject(AfPlatformService).setPreference('mobile');
    const events = [
      event(),
      event({ id: 'b', title: 'Rutina' }),
      event({ id: 'c' }),
      event({ id: 'd', start: '10:30', end: '11:00' }),
    ];
    const { host, fixture } = await render({ view: 'day', events }, true);
    const activated: AfCalendarEvent[] = [];
    fixture.componentInstance.eventActivate.subscribe((item) => activated.push(item));
    expect(host.querySelectorAll('[data-slot="event"]')).toHaveLength(1);
    host.querySelector<HTMLButtonElement>('[data-slot="overlap"]')!.click();
    fixture.detectChanges();
    const list = host.querySelectorAll<HTMLButtonElement>('.af-calendar__list button');
    expect(list).toHaveLength(3);
    Array.from(list)
      .find((item) => item.textContent.includes('Rutina'))!
      .click();
    expect(activated).toEqual([events[1]]);
  });

  it('restores focus when Escape collapses the additional events for a date', async () => {
    const events = Array.from({ length: 8 }, (_, index) => event({ id: String(index) }));
    const { fixture, host } = await render({ view: 'month', events });
    const more = host.querySelector<HTMLButtonElement>('.af-calendar-desktop__more')!;
    more.click();
    fixture.detectChanges();
    const cards = host.querySelectorAll<HTMLButtonElement>('[data-slot="event"]');
    expect(cards).toHaveLength(8);
    cards[7].focus();
    cards[7].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(more);
  });

  it('renders the desktop renderer by default', async () => {
    const { host } = await render();

    expect(host.querySelector('af-calendar-desktop')).not.toBeNull();
    expect(host.querySelector('af-calendar-mobile')).toBeNull();
  });

  it('switches to the mobile renderer with the platform preference', async () => {
    await TestBed.configureTestingModule({ imports: [AfCalendarComponent] }).compileComponents();
    TestBed.inject(AfPlatformService).setPreference('mobile');

    const fixture = TestBed.createComponent(AfCalendarComponent);
    fixture.componentRef.setInput('timeZone', TIME_ZONE);
    fixture.componentRef.setInput('events', [event()]);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('af-calendar-mobile')).not.toBeNull();
    expect(host.querySelector('af-calendar-desktop')).toBeNull();
  });

  it('announces the visible range on first render so the app knows what to load', async () => {
    await TestBed.configureTestingModule({ imports: [AfCalendarComponent] }).compileComponents();

    const fixture = TestBed.createComponent(AfCalendarComponent);
    const ranges: AfCalendarVisibleRange[] = [];
    fixture.componentRef.setInput('timeZone', TIME_ZONE);
    fixture.componentRef.setInput('anchorDate', '2026-08-12');
    fixture.componentInstance.visibleRangeChange.subscribe((range) => ranges.push(range));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(ranges).toHaveLength(1);
    expect(ranges[0].start).toBe('2026-08-10');
    expect(ranges[0].end).toBe('2026-08-17');
    expect(ranges[0].timeZone).toBe(TIME_ZONE);
  });

  it('moves the anchor and re-announces the range when navigating', async () => {
    const { fixture, host } = await render();
    const anchors: string[] = [];
    const ranges: AfCalendarVisibleRange[] = [];
    fixture.componentInstance.anchorDateChange.subscribe((value) => anchors.push(value));
    fixture.componentInstance.visibleRangeChange.subscribe((range) => ranges.push(range));

    const [, next] = Array.from(
      host.querySelectorAll<HTMLButtonElement>('.af-calendar-desktop__nav button'),
    );
    next.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(anchors).toEqual(['2026-08-19']);
    expect(ranges.at(-1)?.start).toBe('2026-08-17');
  });

  it('keeps the anchor still when the range does not change', async () => {
    const { fixture } = await render();
    const ranges: AfCalendarVisibleRange[] = [];
    fixture.componentInstance.visibleRangeChange.subscribe((range) => ranges.push(range));

    fixture.detectChanges();
    await fixture.whenStable();

    expect(ranges).toHaveLength(0);
  });

  it('changes view and re-announces the range', async () => {
    const { fixture, host } = await render({ views: ['week', 'month'] });
    const views: string[] = [];
    fixture.componentInstance.viewChange.subscribe((value) => views.push(value));

    const buttons = Array.from(
      host.querySelectorAll<HTMLButtonElement>('.af-calendar-desktop__views button'),
    );
    buttons[1].click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(views).toEqual(['month']);
    expect(fixture.componentInstance.currentRange().days).toHaveLength(42);
  });

  it('re-emits the activated event from the renderer', async () => {
    const { fixture, host } = await render();
    const activated: AfCalendarEvent[] = [];
    fixture.componentInstance.eventActivate.subscribe((value) => activated.push(value));

    (host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement).click();

    expect(activated.map((item) => item.id)).toEqual(['e1']);
  });

  it('does not host overlays when the app opts out', async () => {
    const { fixture, host } = await render({ overlays: false });
    const activated: AfCalendarEvent[] = [];
    fixture.componentInstance.eventActivate.subscribe((value) => activated.push(value));

    (host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(activated).toHaveLength(1);
    expect(host.querySelector('.af-calendar__scrim')).toBeNull();
  });

  it('exposes the API without leaking PrimeNG or Ionic types', async () => {
    const { fixture } = await render();

    // El contrato es de strings y tokens semánticos: nada de tipos de proveedor.
    expect(typeof fixture.componentInstance.currentRange().title).toBe('string');
    expect(fixture.componentInstance.currentRange().view).toBe('week');
  });
});

/**
 * El recorrido que el diseño llama «flujo completo»: abrir un evento, ver su
 * detalle, editarlo y guardar. Se prueba acá y no en cada renderer porque los
 * modales son de la fachada.
 */
describe('AfCalendarComponent overlays', () => {
  const TYPES = [
    {
      id: 'training' as const,
      label: 'Entrenamiento',
      icon: 'activity' as const,
      colorToken: 'training' as const,
      defaultDurationMinutes: 90,
      fields: [{ key: 'location', label: 'Lugar', kind: 'text' as const }],
    },
  ];

  const open = async (inputs: Record<string, unknown> = {}) => {
    const { fixture, host } = await render({ editable: true, eventTypes: TYPES, ...inputs });
    const flush = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const byText = (text: string) =>
      Array.from(host.querySelectorAll('button')).find((node) =>
        node.textContent?.includes(text),
      ) as HTMLButtonElement;

    (host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement).click();
    await flush();

    return { fixture, host, flush, byText };
  };

  it('opens the detail modal when an event is activated', async () => {
    const { host } = await open();

    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('aria-label')).toBe('Entrenamiento de campo');
    expect(host.querySelector('af-calendar-event-detail')).not.toBeNull();
  });

  const series = event({ type: 'training', recurrence: { rrule: 'FREQ=DAILY;COUNT=3' } });

  it.each(['this', 'this-and-following', 'all'])(
    'carries the %s scope into series deletion',
    async (scope) => {
      const { fixture, host, byText } = await open({
        recurrence: afCalendarExpandRecurrence,
        events: [series],
      });
      const deletes: unknown[] = [];
      fixture.componentInstance.eventDelete.subscribe((value) => deletes.push(value));
      const select = host.querySelector<HTMLSelectElement>(
        '.af-calendar-event-detail__scope select',
      )!;
      select.value = scope;
      select.dispatchEvent(new Event('change'));
      byText('Eliminar').click();
      expect(deletes).toEqual([
        { eventId: 'e1', occurrenceId: '2026-08-12', seriesId: 'e1', recurrenceScope: scope },
      ]);
    },
  );

  it('edits an exception in display time without losing the original date or source zone', async () => {
    const { fixture, host, byText, flush } = await open({
      recurrence: afCalendarExpandRecurrence,
      display: { timeZone: 'UTC', hour12: true, locale: 'en-US' },
      events: [
        {
          ...series,
          recurrence: {
            rrule: 'FREQ=WEEKLY',
            exceptions: { '2026-08-12': { date: '2026-08-13' } },
          },
        },
      ],
    });
    expect(host.querySelector('[role=dialog]')!.textContent).toMatch(/12:00\sPM/);
    const saves: unknown[] = [];
    fixture.componentInstance.eventSave.subscribe((value) => saves.push(value));
    byText('Editar').click();
    await flush();
    byText('Guardar').click();
    expect(saves[0]).toMatchObject({
      eventId: 'e1',
      seriesId: 'e1',
      occurrenceId: '2026-08-12',
      recurrenceScope: 'this',
      draft: { date: '2026-08-13', start: '12:00', timeZone: 'UTC', sourceTimeZone: TIME_ZONE },
    });
  });

  it('previews only the active occurrence and requests scope before a keyboard move', async () => {
    const { fixture, host } = await render({
      events: [series],
      recurrence: afCalendarExpandRecurrence,
      editable: true,
      eventTypes: TYPES,
    });
    const cards = () =>
      Array.from(host.querySelectorAll<HTMLButtonElement>('.af-calendar-desktop__event'));
    const press = (key: string) => {
      cards()[0].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fixture.detectChanges();
    };
    const changes: unknown[] = [];
    fixture.componentInstance.eventMoveRequest.subscribe((change) => changes.push(change));
    const top = cards()[1].style.top;
    press('Enter');
    press('ArrowDown');
    expect(cards()[0].style.top).not.toBe(top);
    expect(cards()[1].style.top).toBe(top);
    press('Enter');
    expect(changes).toEqual([]);
    const scope = host.querySelector<HTMLSelectElement>('select option[value=all]')!
      .parentElement as HTMLSelectElement;
    scope.value = 'this-and-following';
    scope.dispatchEvent(new Event('change'));
    host.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    expect(changes[0]).toMatchObject({
      seriesId: 'e1',
      occurrenceId: '2026-08-12',
      recurrenceScope: 'this-and-following',
      previousInterval: { start: '2026-08-12T09:00' },
      proposedInterval: { start: '2026-08-12T09:15' },
    });
  });

  it('requires a fresh remote result for every visible occurrence and leaves final confirmation to the host', async () => {
    const { fixture, host, byText, flush } = await open({
      events: [{ ...series, resourceId: 'room' }],
      recurrence: afCalendarExpandRecurrence,
      booking: { mode: 'remote' },
      resources: [{ id: 'room', title: 'Sala' }],
    });
    const queries: AfCalendarAvailabilityRequest[] = [];
    const bookings: AfCalendarBookingRequest[] = [];
    fixture.componentInstance.availabilityRequest.subscribe((value) => queries.push(value));
    fixture.componentInstance.bookingRequest.subscribe((value) => bookings.push(value));
    byText('Editar').click();
    await flush();
    const scope = host.querySelector<HTMLOptionElement>('select option[value=all]')!
      .parentElement as HTMLSelectElement;
    scope.value = 'all';
    scope.dispatchEvent(new Event('change'));
    await flush();
    const query = queries.at(-1)!;
    const occurrences = query.visibleOccurrences!.map((s) => ({
      mode: 'remote',
      requestId: s.requestId,
      slots: [{ resourceId: 'room', start: s.start, end: s.end, free: 1 }],
    }));
    expect(occurrences).toHaveLength(3);
    const respond = async (n: number) => {
      fixture.componentRef.setInput('availability', {
        mode: 'remote',
        requestId: query.requestId,
        slots: [],
        occurrences: occurrences.slice(0, n),
      });
      await flush();
    };
    await respond(2);
    expect(byText('Guardar').disabled).toBe(true);
    await respond(3);
    byText('Guardar').click();
    expect(bookings).toHaveLength(1);
    expect(bookings[0]).toMatchObject({
      requiresSeriesValidation: true,
      recurrenceScope: 'all',
      action: 'reschedule',
    });
  });

  it('closes the detail on Escape', async () => {
    const { host, flush } = await open();

    host
      .querySelector('.af-calendar__scrim')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flush();

    expect(host.querySelector('af-calendar-event-detail')).toBeNull();
  });

  it('swaps the detail for the editor, preloaded with the event', async () => {
    const { host, flush, byText } = await open();

    byText('Editar').click();
    await flush();

    expect(host.querySelector('af-calendar-event-detail')).toBeNull();
    const editor = host.querySelector('af-calendar-event-editor');
    expect(editor).not.toBeNull();
    expect(
      (editor?.querySelector('.af-calendar-event-editor__title-input') as HTMLInputElement).value,
    ).toBe('Entrenamiento de campo');
    expect(editor?.textContent).toContain('09:00 – 10:30');
  });

  it('emits the save intent and closes', async () => {
    const { fixture, host, flush, byText } = await open();
    const saved: unknown[] = [];
    fixture.componentInstance.eventSave.subscribe((value) => saved.push(value));

    byText('Editar').click();
    await flush();
    byText('Guardar').click();
    await flush();

    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ eventId: 'e1', draft: { typeId: 'training' } });
    expect(host.querySelector('.af-calendar__scrim')).toBeNull();
  });

  it('keeps the draft open when a move is disabled, even from the detail editor', async () => {
    const { fixture, host, flush, byText } = await open();
    fixture.componentRef.setInput('moveEnabled', false);
    const saved: unknown[] = [];
    fixture.componentInstance.eventSave.subscribe((value) => saved.push(value));
    byText('Editar').click();
    await flush();
    const date = host.querySelector<HTMLInputElement>('input[type=date]')!;
    date.value = '2026-08-13';
    date.dispatchEvent(new Event('input', { bubbles: true }));
    date.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    byText('Guardar').click();
    await flush();
    expect(saved).toEqual([]);
    expect(host.textContent).toContain('El cambio no está permitido.');
  });

  it('emits the delete intent from the detail', async () => {
    const { fixture, flush, byText } = await open();
    const deletes: unknown[] = [];
    fixture.componentInstance.eventDelete.subscribe((value) => deletes.push(value));

    byText('Eliminar').click();
    await flush();

    expect(deletes).toEqual([{ eventId: 'e1', occurrenceId: undefined, seriesId: undefined }]);
  });

  it('offers the recurrence scope when editing a series occurrence', async () => {
    const { host, flush, byText } = await render({
      editable: true,
      eventTypes: TYPES,
      events: [{ ...event(), seriesId: 's1', occurrenceId: 'o1' }],
    }).then(async (result) => {
      (result.host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement).click();
      result.fixture.detectChanges();
      await result.fixture.whenStable();
      return {
        ...result,
        flush: async () => {
          result.fixture.detectChanges();
          await result.fixture.whenStable();
        },
        byText: (text: string) =>
          Array.from(result.host.querySelectorAll('button')).find((node) =>
            node.textContent?.includes(text),
          ) as HTMLButtonElement,
      };
    });

    byText('Editar').click();
    await flush();

    expect(host.textContent).toContain('Alcance del cambio');
  });

  it('opens an empty editor from the create button', async () => {
    const { fixture, host } = await render({
      editable: true,
      createButton: true,
      eventTypes: TYPES,
    });

    const create = Array.from(host.querySelectorAll('button')).find((node) =>
      node.textContent?.includes('Crear'),
    ) as HTMLButtonElement;
    create.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const editor = host.querySelector('af-calendar-event-editor');
    expect(editor).not.toBeNull();
    expect(editor?.textContent).toContain('Nueva actividad');
  });

  it('opens the accessible move/resize dialog with F2', async () => {
    const { fixture, host } = await render({ editable: true, eventTypes: TYPES });
    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;

    block.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe(
      'Mover o redimensionar actividad',
    );
    expect(host.querySelector('af-calendar-event-editor')).not.toBeNull();
  });

  it('offers a visible mobile alternative to dragging and emits a controlled move', async () => {
    const { fixture, host } = await render({ view: 'day', editable: true, eventTypes: TYPES });
    TestBed.inject(AfPlatformService).setPreference('mobile');
    fixture.detectChanges();
    const moves: AfCalendarMutationRequest[] = [];
    fixture.componentInstance.eventMoveRequest.subscribe(request => moves.push(request));
    host.querySelector<HTMLButtonElement>('.af-calendar-mobile__event')!.click();
    fixture.detectChanges();
    const action = () => Array.from(host.querySelectorAll('button')).find(b => b.textContent.includes('Reprogramar'));
    fixture.componentRef.setInput('moveEnabled', false);
    fixture.componentRef.setInput('resizeStartEnabled', false);
    fixture.componentRef.setInput('resizeEndEnabled', false);
    fixture.detectChanges();
    expect(action()).toBeUndefined();
    fixture.componentRef.setInput('moveEnabled', true);
    fixture.detectChanges();
    action()!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    fixture.detectChanges();
    expect(host.querySelector('af-calendar-event-detail')).toBeNull();
    expect(host.querySelector('input[readonly]')).toBeTruthy();
    const start = host.querySelector<HTMLSelectElement>('.af-calendar-event-editor__grid--schedule select')!;
    start.value = '10:00';
    start.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    expect(moves).toMatchObject([{
      origin: 'touch', proposedInterval: { start: '2026-08-12T10:00', end: '2026-08-12T11:30' },
    }]);
    expect(fixture.componentInstance.events()[0].start).toBe('09:00');
  });

  async function bookingEditor(mode: 'local' | 'remote' = 'local', reuseModule = false) {
    const { fixture, host } = await render(
      {
        events: [],
        createButton: true,
        eventTypes: TYPES,
        booking: { mode, holds: true },
        resources: [
          { id: 'r1', title: 'Cancha 1' },
          { id: 'r2', title: 'Pulsómetros', capacity: 10 },
        ],
        availability:
          mode === 'local'
            ? {
                mode,
                events: [],
                timeZone: TIME_ZONE,
                start: '2026-08-12T00:00',
                end: '2026-08-13T00:00',
              }
            : undefined,
      },
      reuseModule,
    );
    const bookings: AfCalendarBookingRequest[] = [];
    const queries: AfCalendarAvailabilityRequest[] = [];
    const saves: unknown[] = [];
    fixture.componentInstance.bookingRequest.subscribe((value) => bookings.push(value));
    fixture.componentInstance.availabilityRequest.subscribe((value) => queries.push(value));
    fixture.componentInstance.eventSave.subscribe((value) => saves.push(value));
    const click = (text: string) => {
      const root = host.querySelector('af-calendar-event-editor') ?? host;
      const button = Array.from(root.querySelectorAll('button')).find(
        (item) => item.textContent.trim() === text,
      );
      expect(button, text).toBeDefined();
      button!.click();
      fixture.detectChanges();
    };
    const select = (index: number) => {
      host.querySelectorAll<HTMLInputElement>('af-checkbox input')[index].click();
      fixture.detectChanges();
    };
    const reply = (state: object) => {
      fixture.componentRef.setInput('bookingState', state);
      fixture.detectChanges();
    };
    click('Crear');
    return { fixture, host, bookings, queries, saves, click, select, reply };
  }

  it('exposes only the current remote selection and clears it on deselection or dismissal', async () => {
    const { fixture, select, click, queries, bookings } = await bookingEditor('remote');
    const selection = fixture.componentInstance.availabilityQuery;
    expect(selection()).toBeUndefined();
    select(0);
    expect(selection()).toBe(queries[0]);
    select(1);
    expect(selection()).toBe(queries[1]);
    expect(selection()?.assignments).toHaveLength(2);
    select(0);
    select(1);
    expect(selection()).toBeUndefined();
    select(1);
    click('Reintentar');
    expect(selection()).toBe(queries.at(-1));
    expect(selection()?.requestId).not.toBe(queries.at(-2)?.requestId);
    click('Cancelar');
    expect(selection()).toBeUndefined();
    expect(bookings).toHaveLength(0);
  });

  it('waits for the current remote balance before enabling retry or confirmation', async () => {
    const { fixture, select, host, bookings } = await bookingEditor('remote');
    select(0);
    const requestId = fixture.componentInstance.availabilityQuery()!.requestId;
    const balance = { mode: 'remote', requestId, slots: [] };
    fixture.componentRef.setInput('availability', { ...balance, pending: true });
    fixture.detectChanges();
    const editor = host.querySelector('af-calendar-event-editor')!;
    expect(editor.textContent).toContain('Consultando disponibilidad…');
    expect(editor.textContent).not.toContain('Reintentar');
    expect(editor.textContent).not.toContain('Retener');
    const submit = editor.querySelector<HTMLButtonElement>('button[type=submit]');
    expect(submit?.disabled).toBe(true);
    fixture.componentRef.setInput('availability', { ...balance, error: 'Sin conexión' });
    fixture.detectChanges();
    expect(editor.textContent).toContain('Sin conexión');
    expect(editor.textContent).toContain('Reintentar');
    expect(bookings).toHaveLength(0);
  });

  it('keeps local reservations independent of the remote reader', async () => {
    const { fixture, select, queries } = await bookingEditor('local');
    select(0);
    expect(fixture.componentInstance.availabilityQuery()).toBeUndefined();
    expect(queries).toHaveLength(0);
  });

  it('saves ordinary activities without requesting availability', async () => {
    const { click, queries, saves, bookings } = await bookingEditor('remote');
    click('Crear');
    expect(saves).toHaveLength(1);
    expect(queries).toHaveLength(0);
    expect(bookings).toHaveLength(0);
  });

  it('preserves the multi-resource draft after conflict and ignores a late response', async () => {
    const { host, select, click, bookings, reply, saves } = await bookingEditor();
    select(0);
    select(1);
    click('Crear');
    expect(bookings[0].selection.assignments).toEqual([
      { resourceId: 'r1', quantity: 1 },
      { resourceId: 'r2', quantity: 1 },
    ]);
    click('Crear');
    expect(bookings).toHaveLength(1);
    reply({ status: 'rejected', requestId: bookings[0].requestId, message: 'Horario ocupado' });
    expect(host.textContent).toContain('Horario ocupado');
    expect(host.querySelectorAll('af-checkbox input:checked')).toHaveLength(2);
    click('Crear');
    reply({ status: 'confirmed', requestId: bookings[0].requestId });
    expect(host.querySelector('af-calendar-event-editor')).not.toBeNull();
    reply({ status: 'confirmed', requestId: bookings[1].requestId });
    expect(host.querySelector('af-calendar-event-editor')).toBeNull();
    expect(saves).toHaveLength(0);
  });

  it('keeps the losing draft when two sessions request the last place', async () => {
    const requestPlace = async (reuseModule: boolean) => {
      const client = await bookingEditor('remote', reuseModule);
      client.select(0);
      const q = client.queries[0];
      client.fixture.componentRef.setInput('availability', {
        mode: 'remote',
        requestId: q.requestId,
        slots: [{ resourceId: 'r1', start: q.start, end: q.end, free: 1 }],
      });
      client.fixture.detectChanges();
      client.click('Crear');
      return client;
    };
    const first = await requestPlace(false);
    const second = await requestPlace(true);
    const winner = first.bookings[0].requestId;
    const other = second.bookings[0].requestId;
    expect(winner).not.toBe(other);
    first.reply({ status: 'confirmed', requestId: winner });
    second.reply({ status: 'rejected', requestId: other, message: 'Última plaza ocupada' });
    expect(first.host.querySelector('af-calendar-event-editor')).toBeNull();
    expect(second.host.textContent).toContain('Última plaza ocupada');
    expect(second.host.querySelector('af-checkbox input:checked')).not.toBeNull();
    expect(second.queries).toHaveLength(2);
  });

  it('waits for the application if connectivity drops while saving', async () => {
    const { fixture, host, click, select, bookings, reply } = await bookingEditor();
    select(0);
    click('Crear');
    fixture.componentRef.setInput('offline', true);
    fixture.detectChanges();
    click('Crear');
    expect(bookings).toHaveLength(1);
    expect(host.querySelector('af-calendar-event-editor')).not.toBeNull();
    reply({ status: 'confirmed', requestId: bookings[0].requestId });
    expect(host.querySelector('af-calendar-event-editor')).toBeNull();
  });

  it('only accepts the current remote balance and releases a hold on selection change', async () => {
    const { fixture, select, click, queries, bookings, reply } = await bookingEditor('remote');
    select(0);
    select(1);
    const q = queries.at(-1)!;
    const slots = q.assignments.map((a) => ({ ...a, start: q.start, end: q.end, free: 1 }));
    fixture.componentRef.setInput('availability', {
      mode: 'remote',
      requestId: queries[0].requestId,
      slots,
    });
    fixture.detectChanges();
    click('Crear');
    expect(bookings).toHaveLength(0);
    fixture.componentRef.setInput('availability', {
      mode: 'remote',
      requestId: q.requestId,
      slots,
    });
    fixture.detectChanges();
    click('Retener');
    reply({
      status: 'held',
      requestId: bookings[0].requestId,
      holdId: 'h',
      expiresAt: Date.now() + 60000,
    });
    select(1);
    expect(bookings[1]).toMatchObject({ action: 'release', holdId: 'h' });
    click('Cancelar');
    expect(bookings).toHaveLength(2);
  });

  it('keeps the editor on expiration and consumes the next hold exactly once', async () => {
    const { host, click, select, bookings, reply } = await bookingEditor();
    select(0);
    click('Retener');
    reply({
      status: 'held',
      requestId: bookings[0].requestId,
      holdId: 'old',
      expiresAt: Date.now() - 1,
    });
    expect(host.textContent).toContain('venció');
    click('Retener');
    reply({
      status: 'held',
      requestId: bookings[1].requestId,
      holdId: 'fresh',
      expiresAt: Date.now() + 60000,
    });
    click('Crear');
    expect(bookings[2]).toMatchObject({ action: 'confirm', holdId: 'fresh' });
    reply({ status: 'confirmed', requestId: bookings[2].requestId });
    expect(bookings).toHaveLength(3);
  });

  it('requests all visible mobile days and preselects the active resource', async () => {
    const { fixture, host } = await render({
      view: 'resources',
      resources: [{ id: 'c1', title: 'Pista' }],
      booking: { mode: 'remote' },
      createButton: true,
      eventTypes: TYPES,
    });
    TestBed.inject(AfPlatformService).setPreference('mobile');
    fixture.detectChanges();
    expect(fixture.componentInstance.currentRange().days).toHaveLength(3);
    host.querySelector<HTMLButtonElement>('.af-calendar-mobile__fab')!.click();
    fixture.detectChanges();
    expect(host.querySelector('af-checkbox input:checked')).not.toBeNull();
  });

  it('preserves category fields and assignments while rescheduling at the same time', async () => {
    const source = event({
      type: 'training',
      sourceVersion: 'v1',
      meta: { location: 'Norte' },
      assignments: [
        { resourceId: 'c1', quantity: 1 },
        { resourceId: 'bands', quantity: 3 },
      ],
    });
    const { fixture, host } = await render({
      events: [source],
      eventTypes: TYPES,
      editable: true,
      view: 'resources',
      resources: [
        { id: 'c1', title: 'A' },
        { id: 'c2', title: 'B' },
        { id: 'bands', title: 'Bandas', capacity: 3 },
      ],
      booking: { mode: 'local' },
      availability: {
        mode: 'local',
        events: [source],
        timeZone: TIME_ZONE,
        start: '2026-08-12T00:00',
        end: '2026-08-13T00:00',
      },
    });
    const requests: AfCalendarBookingRequest[] = [];
    fixture.componentInstance.bookingRequest.subscribe((value) => requests.push(value));
    const blocks = host.querySelectorAll<HTMLButtonElement>('.af-calendar-desktop__event');
    expect(blocks.length).toBe(2);
    blocks[0].click();
    fixture.detectChanges();
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Editar'))!
      .click();
    fixture.detectChanges();
    const inputs = host.querySelectorAll<HTMLInputElement>('af-checkbox input');
    inputs[0].click();
    fixture.detectChanges();
    inputs[1].click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      action: 'reschedule',
      previous: source,
      sourceVersion: 'v1',
      draft: { values: { location: 'Norte' } },
      selection: {
        assignments: [
          { resourceId: 'bands', quantity: 3 },
          { resourceId: 'c2', quantity: 1 },
        ],
      },
    });
  });

  it('releases a retained draft on cancel without refreshing availability when the hold arrives', async () => {
    const { fixture, queries, select, reply, bookings, click } = await bookingEditor('remote');
    select(0);
    const q = queries[0];
    fixture.componentRef.setInput('availability', {
      mode: 'remote',
      requestId: q.requestId,
      slots: [{ resourceId: 'r1', start: q.start, end: q.end, free: 1 }],
    });
    fixture.detectChanges();
    click('Retener');
    reply({
      status: 'held',
      requestId: bookings[0].requestId,
      holdId: 'h',
      expiresAt: Date.now() + 60000,
    });
    expect(queries).toHaveLength(1);
    click('Cancelar');
    expect(bookings[1]).toMatchObject({ action: 'release', holdId: 'h' });
  });

  it('emits undo requests with the opaque application token', async () => {
    const { fixture } = await render();
    const undos: unknown[] = [];
    fixture.componentInstance.mutationUndoRequest.subscribe((value) => undos.push(value));

    fixture.componentInstance.requestMutationUndo('undo_123');

    expect(undos).toEqual([{ undoToken: 'undo_123', request: undefined }]);
  });
});

@Component({
  imports: [
    AfCalendarComponent,
    ...AF_CALENDAR_SLOT_DIRECTIVES,
    ...AF_CALENDAR_TEMPLATE_DIRECTIVES,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-calendar
      [events]="events()"
      [timeZone]="timeZone"
      anchorDate="2026-08-12"
      [empty]="empty()"
      [view]="view()"
      [editable]="true"
      (eventSave)="saved.set($event.draft.values['routine'])"
    >
      <ng-template afCalendarEditorFields="gym" let-draft let-setField="setField">
        <button type="button" class="custom-field" (click)="setField('routine', 'Movilidad')">
          {{ draft.title }}
        </button>
      </ng-template>
      <ng-template afCalendarEvent afCalendarFor="month" let-item>
        <span class="month-card">{{ item.title }}</span>
      </ng-template>
      <ng-template afCalendarCell afCalendarFor="month" let-date>
        <span class="month-date">{{ date }}</span>
      </ng-template>
      <div afCalendarToolbar>Toolbar propia</div>
      <div afCalendarEmpty>Nada planificado</div>
      <ng-template afCalendarEvent let-event>
        <span class="custom-event">{{ event.title }} propio</span>
      </ng-template>
    </af-calendar>
  `,
})
class AfCalendarSlotHostComponent {
  readonly timeZone = TIME_ZONE;
  readonly events = signal<readonly AfCalendarEvent[]>([event()]);
  readonly saved = signal<unknown>(null);
  readonly empty = signal(false);
  readonly view = signal<'week' | 'month'>('week');
}

describe('AfCalendarComponent slots', () => {
  const renderHost = async () => {
    await TestBed.configureTestingModule({
      imports: [AfCalendarSlotHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfCalendarSlotHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('prefers a scoped template over a global one only in the matching view', async () => {
    const { host, fixture } = await renderHost();
    fixture.componentInstance.view.set('month');
    fixture.detectChanges();
    expect(host.querySelector('.month-card')!.textContent).toContain('Entrenamiento');
    expect(host.querySelector('.month-date')).not.toBeNull();
    expect(host.querySelector('.custom-event')).toBeNull();
    fixture.componentInstance.view.set('week');
    fixture.detectChanges();
    expect(host.querySelector('.custom-event')).not.toBeNull();
  });

  it('projects routine fields without replacing time controls or duplicating the save', async () => {
    const { fixture, host } = await renderHost();
    fixture.componentInstance.events.set([event({ type: 'gym' })]);
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('.af-calendar-desktop__event')!.click();
    fixture.detectChanges();
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Editar'))!
      .click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('.custom-field')!.click();
    fixture.detectChanges();
    expect(host.querySelector('input[type=date]')).not.toBeNull();
    host.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    expect(fixture.componentInstance.saved()).toBe('Movilidad');
  });

  it('replaces the toolbar with the projected one', async () => {
    const { host } = await renderHost();

    expect(host.textContent).toContain('Toolbar propia');
    expect(host.querySelector('.af-calendar-desktop__views')).toBeNull();
  });

  it('renders the typed event template with the event in context', async () => {
    const { host } = await renderHost();

    expect(host.querySelector('.custom-event')?.textContent).toContain(
      'Entrenamiento de campo propio',
    );
  });

  it('uses the projected empty slot when the range is empty', async () => {
    const { fixture, host } = await renderHost();

    fixture.componentInstance.empty.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(host.textContent).toContain('Nada planificado');
  });
});

describe('Calendar PRO · Timeline', () => {
  const resources = [
    { id: 'club', title: 'Club' },
    { id: 'a', title: 'Sala A', parentId: 'club' },
    { id: 'b', title: 'Sala B', parentId: 'club' },
    { id: 'c', title: 'Material', capacity: 10 },
  ];
  const events = [
    event({
      assignments: [
        { resourceId: 'a', quantity: 1 },
        { resourceId: 'c', quantity: 6 },
      ],
    }),
  ];
  const args = {
    view: 'resource-timeline',
    views: ['resource-timeline'],
    timelineScale: 'week',
    resources,
    events,
    editable: true,
  };
  const press = (el: Element, key: string) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  it('preserves the anchor and source when switching scale, filtering and collapsing', async () => {
    const { fixture, host } = await render(args);
    const instance = fixture.componentInstance;
    const folds: string[][] = [];
    instance.collapsedResourceIdsChange.subscribe((ids) => folds.push([...ids]));
    expect(host.querySelectorAll('[data-slot=event]')).toHaveLength(2);
    host.querySelector<HTMLButtonElement>('.branch')!.click();
    fixture.detectChanges();
    expect(folds).toEqual([['club']]);
    expect(host.querySelectorAll('[data-slot=event]')).toHaveLength(1);
    fixture.componentRef.setInput('selectedResourceId', 'b');
    host.querySelector<HTMLButtonElement>('button[data-scale=month]')!.click();
    fixture.detectChanges();
    expect(instance.currentRange()).toMatchObject({
      anchorDate: '2026-08-12',
      start: '2026-08-01',
      end: '2026-09-01',
    });
    expect(host.querySelectorAll('[data-slot=timeline-row]')).toHaveLength(1);
    expect(host.querySelector('[data-resource=b]')).toBeTruthy();
  });
  it('emits a controlled reassignment for only the dragged leaf and supports cancellation', async () => {
    const { fixture, host } = await render(args);
    const changes: AfCalendarMutationRequest[] = [];
    fixture.componentInstance.resourceAssignRequest.subscribe((r) => changes.push(r));
    const card = host.querySelector<HTMLElement>('[data-slot=event][data-resource=a]')!;
    press(card, 'Enter');
    press(card, 'ArrowDown');
    press(card, 'Escape');
    expect(changes).toHaveLength(0);
    press(card, 'Enter');
    press(card, 'ArrowDown');
    press(card, 'Enter');
    expect(changes[0]).toMatchObject({
      kind: 'reassign',
      previousResourceIds: ['a', 'c'],
      proposedResourceIds: ['b', 'c'],
      origin: 'keyboard',
    });
    expect(events[0].assignments![1].quantity).toBe(6);
    press(card, 'Enter');
    press(card, 'ArrowDown');
    press(card, 'ArrowDown');
    press(card, 'Enter');
    expect(changes).toHaveLength(1);
  });
  it('opens the booking draft with preserved quantities when reassigning', async () => {
    const { fixture, host } = await render({ ...args, booking: {}, overlays: false });
    const drafts: AfCalendarEventDraft[] = [];
    fixture.componentInstance.editorRequest.subscribe((v) => drafts.push(v.draft));
    const card = host.querySelector<HTMLElement>('[data-slot=event][data-resource=a]')!;
    press(card, 'Enter');
    press(card, 'ArrowDown');
    press(card, 'Enter');
    expect(drafts[0].assignments).toEqual([
      { resourceId: 'b', quantity: 1 },
      { resourceId: 'c', quantity: 6 },
    ]);
  });
  it('honors read-only and vetoed moves and requests series scope before editing', async () => {
    const { fixture, host } = await render({ ...args, allowMutation: () => false });
    const changes: unknown[] = [];
    fixture.componentInstance.eventMoveRequest.subscribe((request) => changes.push(request));
    fixture.componentInstance.recurrenceScopeRequest.subscribe((request) => changes.push(request));
    function move() {
      const card = host.querySelector<HTMLElement>('[data-slot=event]')!;
      press(card, 'Enter');
      press(card, 'ArrowRight');
      press(card, 'Enter');
    }
    move();
    fixture.componentRef.setInput('allowMutation', undefined);
    fixture.componentRef.setInput('events', [event({ resourceId: 'a', state: 'readonly' })]);
    fixture.detectChanges();
    move();
    expect(changes).toHaveLength(0);
    fixture.componentRef.setInput('events', [
      event({ resourceId: 'a', seriesId: 's', occurrenceId: 'o' }),
    ]);
    fixture.detectChanges();
    move();
    expect(changes).toEqual([
      expect.objectContaining({
        request: expect.objectContaining({ seriesId: 's', occurrenceId: 'o' }),
      }),
    ]);
  });
  it('adapts horizontal columns without mounting the full date × resource product', async () => {
    const { fixture, host } = await render({
      ...args,
      resourceLayout: 'date-first',
      timelineScale: 'year',
    });
    expect(host.querySelectorAll('[data-slot=timeline-tick]').length).toBeLessThan(10);
    const ticks = () =>
      Array.from(host.querySelectorAll('[data-slot=timeline-tick]')).map((el) =>
        el.getAttribute('data-date'),
      );
    expect(ticks()[0]).toBe(ticks()[1]);
    fixture.componentRef.setInput('resourceLayout', 'resource-first');
    fixture.detectChanges();
    expect(ticks()[0]).not.toBe(ticks()[1]);
  });
  it('renders malformed resource data as a retryable error', async () => {
    const { host, fixture } = await render({
      ...args,
      resources: [{ id: 'x', title: 'Grupo', parentId: 'x' }],
    });
    expect(host.querySelector('[role=alert]')?.textContent).toContain('ciclos');
    fixture.componentRef.setInput('resources', resources);
    fixture.detectChanges();
    expect(host.querySelector('[data-slot=timeline-scroll]')).toBeTruthy();
  });
});

describe('Calendar PRO · navegación adaptativa', () => {
  async function mobile(inputs: Record<string,unknown>) {
    TestBed.configureTestingModule({imports:[AfCalendarComponent]});
    TestBed.inject(AfPlatformService).setPreference('mobile');
    return render(inputs,true);
  }

  it('muestra el mes vacío, cambia de día sin abandonar el mes y abre su agenda', async () => {
    const {fixture,host} = await mobile({view:'month',events:[]});
    const calendar = fixture.componentInstance;
    const dates: string[] = [];
    calendar.dateSelect.subscribe(date => dates.push(date));
    expect(host.querySelectorAll('[data-slot="month"] [data-date]:enabled')).toHaveLength(31);
    fixture.componentRef.setInput('events',[event({date:'2026-08-13'})]);
    fixture.detectChanges();
    const day = host.querySelector<HTMLButtonElement>('[data-slot="month"] [data-date="2026-08-12"]')!;
    day.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-08-13');
    (document.activeElement as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(dates).toEqual(['2026-08-13']);
    expect(calendar.currentRange().view).toBe('month');
    expect(host.querySelector('.af-calendar-mobile__row')?.textContent).toContain('Entrenamiento');
  });

  it('mantiene la semana laboral y el rango al pulsar siguiente y volver', async () => {
    const {fixture,host} = await mobile({view:'work-week',anchorDate:'2026-08-14',views:['day','work-week','week']});
    const calendar = fixture.componentInstance;
    const nav = host.querySelectorAll<HTMLButtonElement>('.af-calendar-mobile__nav button');
    expect(host.querySelectorAll('.af-calendar-mobile__day:disabled')).toHaveLength(2);
    expect(host.querySelectorAll('.af-calendar-mobile__dayhead')[1].textContent).toContain('17');
    nav[1].click();
    fixture.detectChanges();
    expect(calendar.currentRange().days[0]).toBe('2026-08-19');
    nav[0].click();
    fixture.detectChanges();
    expect(calendar.currentRange().days[0]).toBe('2026-08-14');
    expect(host.querySelector('.af-calendar-mobile__views [aria-pressed="true"]')?.textContent).toContain('Semana laboral');
  });

  it('filtra recursos sin activar reservas y conserva asignaciones compartidas', async () => {
    const {fixture,host} = await mobile({
      view:'resources',selectedResourceId:'b',resources:[{id:'a',title:'Pista'},{id:'b',title:'Sala'}],
      events:[event({resourceId:'a'}),event({id:'r',title:'Rutina',assignments:[{resourceId:'b',quantity:1}]})],
    });
    expect(host.querySelector('af-select.af-calendar__resource')).not.toBeNull();
    expect(host.querySelector('[data-slot=event]')?.textContent).toContain('Rutina');
    fixture.componentRef.setInput('selectedResourceId','a');
    fixture.detectChanges();
    expect(host.querySelector('[data-slot=event]')?.textContent).toContain('Entrenamiento');
  });
});
