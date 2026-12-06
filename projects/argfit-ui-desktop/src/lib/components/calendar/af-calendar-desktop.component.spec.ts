import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  provideAfCalendarRequestId,
  type AfCalendarEvent,
  type AfCalendarMutationRequest,
} from '@argfit-ui/core';

import { AfCalendarDesktopComponent } from './af-calendar-desktop.component';

const TIME_ZONE = 'America/Argentina/Buenos_Aires';

const event = (over: Partial<AfCalendarEvent> = {}): AfCalendarEvent => ({
  id: 'e1',
  date: '2026-08-12',
  start: '09:00',
  end: '10:30',
  kind: 'timed',
  title: 'Entrenamiento de campo',
  subtitle: 'Cancha 1',
  colorToken: 'training',
  ...over,
});

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({
    imports: [AfCalendarDesktopComponent],
    // Un id determinista hace comparable el payload completo de la intención.
    providers: [provideAfCalendarRequestId(() => 'req_test')],
  }).compileComponents();

  const fixture = TestBed.createComponent(AfCalendarDesktopComponent);
  fixture.componentRef.setInput('timeZone', TIME_ZONE);
  fixture.componentRef.setInput('anchorDate', '2026-08-12');
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  return { fixture, host: fixture.nativeElement as HTMLElement };
}

describe('AfCalendarDesktopComponent', () => {
  it('renders the week grid with a column per visible day', async () => {
    const { host } = await render({ events: [event()] });

    expect(host.querySelectorAll('.af-calendar-desktop__col')).toHaveLength(7);
    expect(host.querySelector('.af-calendar-desktop__title')?.textContent).toContain(
      '10–16 Agosto 2026',
    );
  });

  it('hides weekends in work-week without changing the layout engine', async () => {
    const { host } = await render({ view: 'work-week', events: [event()] });

    expect(host.querySelectorAll('.af-calendar-desktop__col')).toHaveLength(5);
  });

  it('names each event with its time, date and state for screen readers', async () => {
    const { host } = await render({ events: [event({ state: 'conflict' })] });

    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;
    expect(block.getAttribute('aria-label')).toBe(
      'Entrenamiento de campo, 09:00 – 10:30, Mié 12 de agosto, Cancha 1, En conflicto',
    );
  });

  it('communicates block state with a shape, since the text does not fit', async () => {
    const { host } = await render({ events: [event({ state: 'pending' })] });

    expect(host.querySelector('.af-calendar-desktop__state-icon')).not.toBeNull();
    expect(host.querySelector('[data-state="pending"]')).not.toBeNull();
    // El texto completo sigue disponible para el lector de pantalla.
    expect(host.querySelector('.af-calendar-desktop__event')?.getAttribute('aria-label')).toContain(
      'Pendiente',
    );
  });

  it('spells the state out in the agenda, where there is room', async () => {
    const { host } = await render({ view: 'agenda', events: [event({ state: 'pending' })] });

    expect(host.querySelector('.af-calendar-desktop__flag')?.textContent?.trim()).toBe('Pendiente');
  });

  it('positions a block from the density token, not from measuring the DOM', async () => {
    const { host } = await render({ density: 'comfortable', minTime: '08:00', events: [event()] });

    const block = host.querySelector('.af-calendar-desktop__event') as HTMLElement;
    // 09:00 is 60 min past the 08:00 bound -> 2 slots of 32px.
    expect(block.style.top).toBe('64px');
    // 90 min -> 3 slots.
    expect(block.style.height).toBe('96px');
  });

  it('emits the activated event', async () => {
    const { fixture, host } = await render({ events: [event()] });
    const activated: AfCalendarEvent[] = [];
    fixture.componentInstance.eventActivate.subscribe((value) => activated.push(value));

    (host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement).click();

    expect(activated).toHaveLength(1);
    expect(activated[0].id).toBe('e1');
  });

  it('collapses a crowded month cell into an explicit overflow label', async () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
      event({ id, start: `0${index + 8}:00`, end: `0${index + 9}:00` }),
    );
    const { host } = await render({ view: 'month', events });

    // Capacity 3 keeps 2 chips and spends the third line on the overflow label.
    expect(
      host.querySelectorAll('.af-calendar-desktop__month-cell .af-calendar-desktop__chip'),
    ).toHaveLength(2);
    expect(host.querySelector('.af-calendar-desktop__more')?.textContent?.trim()).toBe('+3 más');
  });

  it('expands a crowded month cell from the overflow button and collapses it again', async () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
      event({ id, start: `0${index + 8}:00`, end: `0${index + 9}:00` }),
    );
    const { fixture, host } = await render({ view: 'month', events });
    const chips = () =>
      host.querySelectorAll('.af-calendar-desktop__month-cell .af-calendar-desktop__chip');
    const more = () => host.querySelector('.af-calendar-desktop__more') as HTMLButtonElement;

    // El «+N más» era un `<span>`: contaba actividades que no se podían abrir.
    expect(more().tagName).toBe('BUTTON');
    expect(more().getAttribute('aria-expanded')).toBe('false');

    more().click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(chips()).toHaveLength(5);
    expect(more().getAttribute('aria-expanded')).toBe('true');
    expect(more().textContent?.trim()).toBe('Ver menos');

    more().click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(chips()).toHaveLength(2);
    expect(more().textContent?.trim()).toBe('+3 más');
  });

  it('collapses the expanded cell when the range changes', async () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
      event({ id, start: `0${index + 8}:00`, end: `0${index + 9}:00` }),
    );
    const { fixture, host } = await render({ view: 'month', events });
    (host.querySelector('.af-calendar-desktop__more') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    // Cambiar de mes dejaba expandido el mismo día del mes nuevo, que no es el
    // que se había pedido ver.
    fixture.componentRef.setInput('anchorDate', '2026-09-12');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(host.querySelector('.af-calendar-desktop__more')).toBeNull();
  });

  it('fits one more chip per month cell in compact density', async () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
      event({ id, start: `0${index + 8}:00`, end: `0${index + 9}:00` }),
    );
    const { host } = await render({ view: 'month', density: 'compact', events });

    // La capacidad sale de la densidad y del alto, no de un 3 fijo: con chips
    // de 18 px entra una fila más antes de colapsar.
    expect(
      host.querySelectorAll('.af-calendar-desktop__month-cell .af-calendar-desktop__chip'),
    ).toHaveLength(3);
    expect(host.querySelector('.af-calendar-desktop__more')?.textContent?.trim()).toBe('+2 más');
  });

  it('honours a taller month cell with more visible chips', async () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((id, index) =>
      event({ id, start: `0${index + 8}:00`, end: `0${index + 9}:00` }),
    );
    const { host } = await render({ view: 'month', monthCellHeightPx: 220, events });

    expect(
      host.querySelectorAll('.af-calendar-desktop__month-cell .af-calendar-desktop__chip'),
    ).toHaveLength(5);
    expect(host.querySelector('.af-calendar-desktop__more')).toBeNull();
  });

  it('draws a multi-day all-day occurrence as one bar across its columns', async () => {
    const { host } = await render({
      events: [
        event({
          id: 'trip',
          kind: 'all-day',
          date: '2026-08-11',
          endDate: '2026-08-14',
          start: '00:00',
          end: '24:00',
          title: 'Gira por Mendoza',
        }),
      ],
    });
    const bars = host.querySelectorAll<HTMLElement>('.af-calendar-desktop__allday-bar');

    // Se dibujaba un chip por columna: tres días se leían como tres giras.
    expect(bars).toHaveLength(1);
    expect(bars[0].style.gridColumn).toBe('3 / span 3');
    expect(bars[0].getAttribute('aria-label')).toContain('11 de agosto');
    expect(bars[0].getAttribute('aria-label')).toContain('13 de agosto');
  });

  it('marks an all-day bar that outlives the visible range on both ends', async () => {
    const { host } = await render({
      events: [
        event({
          id: 'season',
          kind: 'all-day',
          date: '2026-07-01',
          endDate: '2026-09-01',
          start: '00:00',
          end: '24:00',
          title: 'Pretemporada',
        }),
      ],
    });
    const bar = host.querySelector<HTMLElement>('.af-calendar-desktop__allday-bar');

    expect(bar?.style.gridColumn).toBe('2 / span 7');
    expect(bar?.classList.contains('af-calendar-desktop__allday-bar--before')).toBe(true);
    expect(bar?.classList.contains('af-calendar-desktop__allday-bar--after')).toBe(true);
  });

  it('splits an all-day bar around a hidden day', async () => {
    const { host } = await render({
      // Miércoles oculto: el fin de semana cae en los extremos de la semana,
      // así que un día del medio es el único que una barra puede cruzar.
      hiddenDays: [3],
      events: [
        event({
          id: 'trip',
          kind: 'all-day',
          date: '2026-08-11',
          endDate: '2026-08-15',
          start: '00:00',
          end: '24:00',
          title: 'Gira por Mendoza',
        }),
      ],
    });
    const bars = host.querySelectorAll<HTMLElement>('.af-calendar-desktop__allday-bar');

    // Una barra continua sobre el día oculto afirmaría que ocupa una columna
    // que no está en pantalla.
    expect(bars).toHaveLength(2);
    expect(bars[0].style.gridColumn).toBe('3 / span 1');
    expect(bars[1].style.gridColumn).toBe('4 / span 2');
    expect(bars[0].classList.contains('af-calendar-desktop__allday-bar--after')).toBe(true);
    expect(bars[1].classList.contains('af-calendar-desktop__allday-bar--before')).toBe(true);
  });

  it('stacks overlapping all-day bars in separate lanes', async () => {
    const allDay = (id: string, date: string, endDate: string) =>
      event({ id, kind: 'all-day', date, endDate, start: '00:00', end: '24:00', title: id });
    const { host } = await render({
      events: [
        allDay('a', '2026-08-10', '2026-08-14'),
        allDay('b', '2026-08-11', '2026-08-13'),
      ],
    });
    const bars = host.querySelectorAll<HTMLElement>('.af-calendar-desktop__allday-bar');
    const lane = host.querySelector<HTMLElement>('.af-calendar-desktop__allday');

    expect(bars[0].style.gridRow).toBe('1');
    expect(bars[1].style.gridRow).toBe('2');
    expect(lane?.style.getPropertyValue('--af-calendar-lanes')).toBe('2');
  });

  it('lists agenda days that have events', async () => {
    const { host } = await render({
      view: 'agenda',
      events: [event(), event({ id: 'e2', date: '2026-08-14', start: '11:00', end: '12:00' })],
    });

    expect(host.querySelectorAll('.af-calendar-desktop__agenda-day')).toHaveLength(2);
    expect(host.querySelectorAll('.af-calendar-desktop__row')).toHaveLength(2);
  });

  it('shows the empty state when a list view has no events', async () => {
    const { host } = await render({ view: 'agenda', events: [] });

    expect(host.getAttribute('data-state')).toBe('empty');
    expect(host.querySelector('.af-calendar-desktop__state')).not.toBeNull();
  });

  it('keeps the time grid on screen when the range has no events', async () => {
    // Una semana sin actividades sigue siendo una semana: sin grilla no hay eje
    // horario, ni indicador de ahora, ni franja donde dibujar un rango nuevo.
    const { host } = await render({ events: [], selectable: true });

    expect(host.getAttribute('data-state')).toBe('ready');
    expect(host.querySelectorAll('.af-calendar-desktop__col')).toHaveLength(7);
    expect(host.querySelector('.af-calendar-desktop__state')).toBeNull();
  });

  it('keeps the month grid on screen when the range has no events', async () => {
    const { host } = await render({ view: 'month', events: [] });

    expect(host.getAttribute('data-state')).toBe('ready');
    expect(host.querySelectorAll('.af-calendar-desktop__month-cell')).toHaveLength(42);
  });

  it('still honours the explicit empty input on a grid view', async () => {
    const { host } = await render({ events: [event()], empty: true });

    expect(host.getAttribute('data-state')).toBe('empty');
  });

  it('keeps the calendar navigable while showing a recoverable error', async () => {
    const { host } = await render({ events: [event()], error: 'No se pudo cargar el rango.' });

    expect(host.getAttribute('data-state')).toBe('error');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
    expect(host.querySelector('.af-calendar-desktop__toolbar')).not.toBeNull();
  });

  it('stacks the offline and partial banners above the grid', async () => {
    const { host } = await render({ events: [event()], offline: true, partial: true });

    expect(host.querySelector('.af-calendar-desktop__banner--offline')).not.toBeNull();
    expect(host.querySelector('.af-calendar-desktop__banner--partial')).not.toBeNull();
    expect(host.querySelector('.af-calendar-desktop__col')).not.toBeNull();
  });

  it('does not offer handles when the calendar is read-only', async () => {
    const { host } = await render({ events: [event()] });

    expect(host.querySelector('.af-calendar-desktop__handle')).toBeNull();
    expect(host.querySelector('.af-calendar-desktop__event--movable')).toBeNull();
  });

  it('locks read-only and cancelled events even when the calendar is editable', async () => {
    const { host } = await render({
      editable: true,
      events: [
        event({ id: 'ro', state: 'readonly' }),
        event({ id: 'ok', start: '14:00', end: '15:00' }),
      ],
    });

    const movable = host.querySelectorAll('.af-calendar-desktop__event--movable');
    expect(movable).toHaveLength(1);
    expect(movable[0].getAttribute('aria-label')).toContain('14:00');
  });

  it('renders one column per resource over a single day', async () => {
    const { host } = await render({
      view: 'resources',
      resources: [
        { id: 'r1', title: 'Cancha 1', subtitle: 'Césped natural', colorToken: 'training' },
        { id: 'r2', title: 'Gimnasio', colorToken: 'gym' },
      ],
      events: [
        event({ id: 'a', resourceId: 'r1' }),
        event({ id: 'b', resourceId: 'r2', start: '11:00', end: '12:00' }),
        event({ id: 'c', resourceId: 'r1', date: '2026-08-13' }),
      ],
    });

    expect(host.querySelectorAll('.af-calendar-desktop__col')).toHaveLength(2);
    expect(host.querySelector('.af-calendar-desktop__resource-title')?.textContent).toContain(
      'Cancha 1',
    );
    // Solo los eventos del día ancla, repartidos por recurso.
    expect(host.querySelectorAll('.af-calendar-desktop__event')).toHaveLength(2);
  });

  it('drops the all-day band in the resources view', async () => {
    const { host } = await render({
      view: 'resources',
      resources: [{ id: 'r1', title: 'Cancha 1' }],
      events: [
        event({ id: 'a', resourceId: 'r1' }),
        event({ id: 'allday', resourceId: 'r1', kind: 'all-day' }),
      ],
    });

    expect(host.querySelector('.af-calendar-desktop__allday')).toBeNull();
  });

  it('falls back to a plain day when no resource is declared', async () => {
    const { host } = await render({ view: 'resources', resources: [], events: [event()] });

    expect(host.querySelectorAll('.af-calendar-desktop__col')).toHaveLength(1);
    expect(host.querySelector('.af-calendar-desktop__allday')).not.toBeNull();
  });

  it('names each resource column for screen readers', async () => {
    const { host } = await render({
      view: 'resources',
      resources: [{ id: 'r1', title: 'Cancha 1' }],
      events: [event({ resourceId: 'r1' })],
    });

    expect(host.querySelector('.af-calendar-desktop__col')?.getAttribute('aria-label')).toBe(
      'Cancha 1',
    );
  });

  it('emits navigation intents instead of moving on its own', async () => {
    const { fixture, host } = await render({ events: [event()] });
    const steps: number[] = [];
    fixture.componentInstance.navigate.subscribe((value) => steps.push(value));

    const [previous, next] = Array.from(
      host.querySelectorAll<HTMLButtonElement>('.af-calendar-desktop__nav button'),
    );
    previous.click();
    next.click();

    expect(steps).toEqual([-1, 1]);
    // The anchor is owned by the caller: the renderer did not move.
    expect(host.querySelector('.af-calendar-desktop__title')?.textContent).toContain('10–16');
  });
});

/**
 * El modo mover por teclado es la superficie donde el arrastre se puede probar
 * de verdad: `userEvent` no reproduce pointer capture de forma confiable, y la
 * semántica compartida vive en el motor de core, con sus propios tests.
 */
describe('AfCalendarDesktopComponent keyboard move', () => {
  const key = (element: Element, init: KeyboardEventInit): void => {
    element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
  };

  const setup = async () => {
    const { fixture, host } = await render({ editable: true, events: [event()] });
    const requests: AfCalendarMutationRequest[] = [];
    const cancels: unknown[] = [];
    fixture.componentInstance.eventMoveRequest.subscribe((value) => requests.push(value));
    fixture.componentInstance.interactionCancel.subscribe((value) => cancels.push(value));
    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;

    const flush = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };

    return { fixture, host, block, requests, cancels, flush };
  };

  it('enters move mode with Enter and says so out loud', async () => {
    const { host, block, flush } = await setup();

    key(block, { key: 'Enter' });
    await flush();

    expect(host.querySelector('.af-calendar-desktop__event--keyboard')).not.toBeNull();
    expect(host.querySelector('af-live-region')?.textContent).toContain('Modo mover activo');
  });

  it('moves 15 minutes per arrow and an hour with shift', async () => {
    const { host, block, flush } = await setup();

    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowDown' });
    await flush();
    expect(host.querySelector('af-live-region')?.textContent).toContain('09:15');

    key(block, { key: 'ArrowDown', shiftKey: true });
    await flush();
    expect(host.querySelector('af-live-region')?.textContent).toContain('10:15');
  });

  it('changes day with the horizontal arrows', async () => {
    const { host, block, flush } = await setup();

    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowRight' });
    await flush();

    expect(host.querySelector('af-live-region')?.textContent).toContain('Jue 13 de agosto');
  });

  it('emits a keyboard-origin move request on confirm', async () => {
    const { block, requests, flush } = await setup();

    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowDown' });
    key(block, { key: 'ArrowRight' });
    key(block, { key: 'Enter' });
    await flush();

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      requestId: 'req_test',
      kind: 'move',
      eventId: 'e1',
      origin: 'keyboard',
      previousInterval: { start: '2026-08-12T09:00', end: '2026-08-12T10:30' },
      proposedInterval: { start: '2026-08-13T09:15', end: '2026-08-13T10:45' },
    });
  });

  it('preserves the wall-clock duration across the day change', async () => {
    const { block, requests, flush } = await setup();

    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowRight' });
    key(block, { key: 'Enter' });
    await flush();

    expect(requests[0].proposedInterval.kind).toBe('timed-zoned');
    if (requests[0].proposedInterval.kind !== 'timed-zoned') {
      throw new Error('Expected timed mutation');
    }
    expect(requests[0].proposedInterval.start).toBe('2026-08-13T09:00');
    expect(requests[0].proposedInterval.end).toBe('2026-08-13T10:30');
  });

  it('reverts and reports the cancel on Escape', async () => {
    const { host, block, requests, cancels, flush } = await setup();

    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowDown' });
    key(block, { key: 'Escape' });
    await flush();

    expect(requests).toHaveLength(0);
    expect(cancels).toEqual([{ reason: 'escape', eventId: 'e1' }]);
    expect(host.querySelector('.af-calendar-desktop__event--keyboard')).toBeNull();
    // El evento volvió a su horario original.
    expect(host.querySelector('.af-calendar-desktop__event')?.getAttribute('aria-label')).toContain(
      '09:00 – 10:30',
    );
  });

  it('keeps the focus on the event after committing', async () => {
    const { block, flush } = await setup();

    block.focus();
    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowDown' });
    key(block, { key: 'Enter' });
    await flush();

    expect(document.activeElement).toBe(block);
  });

  it('asks for the recurrence scope instead of moving a series occurrence', async () => {
    const { fixture, host } = await render({
      editable: true,
      events: [event({ seriesId: 'serie-1', occurrenceId: 'occ-1' })],
    });
    const scopes: unknown[] = [];
    const moves: unknown[] = [];
    fixture.componentInstance.recurrenceScopeRequest.subscribe((value) => scopes.push(value));
    fixture.componentInstance.eventMoveRequest.subscribe((value) => moves.push(value));

    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;
    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowDown' });
    key(block, { key: 'Enter' });
    fixture.detectChanges();

    expect(moves).toHaveLength(0);
    expect(scopes).toEqual([
      {
        request: expect.objectContaining({ seriesId: 'serie-1', occurrenceId: 'occ-1' }),
        scopes: ['this', 'this-and-following', 'all'],
      },
    ]);
  });

  it('moves between resource columns and reports a reassign', async () => {
    const { fixture, host } = await render({
      editable: true,
      view: 'resources',
      resources: [
        { id: 'r1', title: 'Cancha 1' },
        { id: 'r2', title: 'Cancha 2' },
      ],
      events: [event({ resourceId: 'r1' })],
    });
    const reassigns: AfCalendarMutationRequest[] = [];
    const moves: unknown[] = [];
    fixture.componentInstance.resourceAssignRequest.subscribe((value) => reassigns.push(value));
    fixture.componentInstance.eventMoveRequest.subscribe((value) => moves.push(value));

    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;
    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowRight' });
    key(block, { key: 'Enter' });
    fixture.detectChanges();

    expect(moves).toHaveLength(0);
    expect(reassigns).toHaveLength(1);
    expect(reassigns[0]).toMatchObject({
      kind: 'reassign',
      previousResourceIds: ['r1'],
      proposedResourceIds: ['r2'],
      // El horario no cambió: solo el recurso.
      proposedInterval: { start: '2026-08-12T09:00', end: '2026-08-12T10:30' },
    });
  });

  it('ignores the move keys on a locked event', async () => {
    const { fixture, host } = await render({
      editable: true,
      events: [event({ state: 'readonly' })],
    });
    const requests: unknown[] = [];
    fixture.componentInstance.eventMoveRequest.subscribe((value) => requests.push(value));

    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;
    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowDown' });
    key(block, { key: 'Enter' });
    fixture.detectChanges();

    expect(requests).toHaveLength(0);
    expect(host.querySelector('.af-calendar-desktop__event--keyboard')).toBeNull();
  });

  it('rejects a product-invalid destination before emitting or showing pending state', async () => {
    const { fixture, host } = await render({
      editable: true,
      events: [event()],
      allowMutation: () => ({ allowed: false, message: 'La cancha está ocupada' }),
    });
    const moves: unknown[] = [];
    const cancels: unknown[] = [];
    fixture.componentInstance.eventMoveRequest.subscribe((value) => moves.push(value));
    fixture.componentInstance.interactionCancel.subscribe((value) => cancels.push(value));
    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;

    key(block, { key: 'Enter' });
    key(block, { key: 'ArrowDown' });
    key(block, { key: 'Enter' });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(moves).toHaveLength(0);
    expect(cancels).toEqual([
      { reason: 'invalid-target', requestId: 'req_test', eventId: 'e1' },
    ]);
    expect(host.querySelector('af-live-region')?.textContent).toContain('La cancha está ocupada');
    expect(host.querySelector('[data-state="pending"]')).toBeNull();
  });

  it('requests the non-drag dialog with F2', async () => {
    const { fixture, host } = await render({ editable: true, events: [event()] });
    const requests: AfCalendarEvent[] = [];
    fixture.componentInstance.interactionEditRequest.subscribe((value) => requests.push(value));

    key(host.querySelector('.af-calendar-desktop__event')!, { key: 'F2' });

    expect(requests).toEqual([expect.objectContaining({ id: 'e1' })]);
  });
});

/**
 * El eje horizontal del arrastre.
 *
 * `userEvent` no reproduce pointer capture de forma confiable y jsdom no mide
 * ancho, asi que el gesto se conduce por los mismos handlers que usa la
 * plantilla y se le fija el ancho de columna que el navegador habria medido.
 * Es la unica forma de fijar una regresion que fallaba en silencio.
 */
describe('AfCalendarDesktopComponent pointer drag axis', () => {
  const COLUMN_WIDTH_PX = 120;

  type DragInternals = {
    columnWidthPx: number;
    onBlockPointerDown(event: PointerEvent, block: unknown, mode: string): void;
    onDragStart(drag: unknown): void;
    onDragMove(drag: unknown): void;
    onDragEnd(): void;
  };

  const dragOneColumnRight = async (over: Partial<AfCalendarEvent>) => {
    const { fixture, host } = await render({
      editable: true,
      events: [event(over)],
    });
    const requests: AfCalendarMutationRequest[] = [];
    fixture.componentInstance.eventMoveRequest.subscribe((value) => requests.push(value));
    fixture.componentInstance.resourceAssignRequest.subscribe((value) => requests.push(value));

    const internals = fixture.componentInstance as unknown as DragInternals;
    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;
    const pointerDown = new MouseEvent('pointerdown', { bubbles: true }) as unknown as PointerEvent;

    internals.onBlockPointerDown(pointerDown, { event: event(over), movable: true }, 'move');
    internals.onDragStart({ phase: 'start', deltaX: 0, deltaY: 0, clientX: 0, clientY: 0, pointerType: 'mouse' });
    internals.columnWidthPx = COLUMN_WIDTH_PX;
    internals.onDragMove({
      phase: 'move',
      deltaX: COLUMN_WIDTH_PX,
      deltaY: 0,
      clientX: COLUMN_WIDTH_PX,
      clientY: 0,
      pointerType: 'mouse',
    });
    internals.onDragEnd();
    fixture.detectChanges();
    await fixture.whenStable();

    return requests;
  };

  it('moves to the next day when dragging one column to the right', async () => {
    const requests = await dragOneColumnRight({});

    expect(requests).toHaveLength(1);
    expect(requests[0].proposedInterval).toMatchObject({ start: '2026-08-13T09:00' });
  });

  it('still changes day when the occurrence carries a resourceId', async () => {
    // La clave de columna la decide el eje, no el evento: buscar un `resourceId`
    // entre fechas no encontraba nada y el arrastre horizontal se perdia.
    const requests = await dragOneColumnRight({ resourceId: 'court-1' });

    expect(requests).toHaveLength(1);
    expect(requests[0].proposedInterval).toMatchObject({ start: '2026-08-13T09:00' });
  });
});

/** Geometría de grilla que jsdom no calcula, fijada a mano para el gesto. */
const GRID_RECT = {
  left: 100,
  right: 800,
  top: 0,
  bottom: 600,
  width: 700,
  height: 600,
  x: 100,
  y: 0,
  toJSON: () => ({}),
} as DOMRect;

type DragInternals = {
  columnWidthPx: number;
  onBlockPointerDown(event: PointerEvent, block: unknown, mode: string): void;
  onColumnClick(event: MouseEvent, column: unknown): void;
  onDragStart(drag: unknown): void;
  onDragMove(drag: unknown): void;
  onDragEnd(): void;
};

const drag = (over: Record<string, unknown>) => ({
  phase: 'move',
  deltaX: 0,
  deltaY: 0,
  clientX: 400,
  clientY: 300,
  pointerType: 'mouse',
  ...over,
});

describe('AfCalendarDesktopComponent edge navigation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const setup = async (inputs: Record<string, unknown> = {}) => {
    const { fixture, host } = await render({ editable: true, events: [event()], ...inputs });
    const navigations: number[] = [];
    const cancels: unknown[] = [];
    fixture.componentInstance.navigate.subscribe((value) => navigations.push(value));
    fixture.componentInstance.interactionCancel.subscribe((value) => cancels.push(value));

    const body = host.querySelector('.af-calendar-desktop__body') as HTMLElement;
    body.getBoundingClientRect = () => GRID_RECT;

    const internals = fixture.componentInstance as unknown as DragInternals;
    const block = host.querySelector('.af-calendar-desktop__event') as HTMLButtonElement;
    internals.onBlockPointerDown(
      new MouseEvent('pointerdown', { bubbles: true }) as unknown as PointerEvent,
      { event: event(), movable: true },
      'move',
    );
    internals.onDragStart(drag({ phase: 'start' }));
    internals.columnWidthPx = 100;

    return { fixture, host, block, internals, navigations, cancels };
  };

  it('does not ask for another range from the middle of the grid', async () => {
    const { internals, navigations } = await setup();

    internals.onDragMove(drag({ clientX: 450, deltaX: 50 }));
    vi.advanceTimersByTime(1_000);
    internals.onDragMove(drag({ clientX: 450, deltaX: 50 }));

    expect(navigations).toEqual([]);
  });

  it('waits at the edge before asking for the next range', async () => {
    // Rozar la última columna no debe saltar de semana por sí solo.
    const { internals, navigations } = await setup();

    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));
    expect(navigations).toEqual([]);

    vi.advanceTimersByTime(500);
    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));
    expect(navigations).toEqual([1]);
  });

  it('asks for the previous range on the opposite edge', async () => {
    const { internals, navigations } = await setup();

    internals.onDragMove(drag({ clientX: 110, deltaX: -290 }));
    vi.advanceTimersByTime(500);
    internals.onDragMove(drag({ clientX: 110, deltaX: -290 }));

    expect(navigations).toEqual([-1]);
  });

  it('forgets the dwell when the pointer leaves the edge', async () => {
    const { internals, navigations } = await setup();

    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));
    vi.advanceTimersByTime(500);
    internals.onDragMove(drag({ clientX: 450, deltaX: 50 }));
    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));

    expect(navigations).toEqual([]);
  });

  it('stays out of the way when the consumer turns it off', async () => {
    const { internals, navigations } = await setup({ edgeNavigation: false });

    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));
    vi.advanceTimersByTime(500);
    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));

    expect(navigations).toEqual([]);
  });

  it('keeps the gesture alive across the range it asked for', async () => {
    // El guardia de contexto cancelaba cualquier cambio de ancla, incluido el
    // que pedía el propio arrastre: mover a la semana siguiente era imposible.
    const { fixture, internals, navigations, cancels } = await setup();

    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));
    vi.advanceTimersByTime(500);
    internals.onDragMove(drag({ clientX: 790, deltaX: 390 }));
    expect(navigations).toEqual([1]);

    fixture.componentRef.setInput('anchorDate', '2026-08-19');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(cancels).toEqual([]);
  });

  it('cancels when the range changes for a reason of its own', async () => {
    const { fixture, cancels } = await setup();

    fixture.componentRef.setInput('anchorDate', '2026-09-02');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(cancels).toMatchObject([{ reason: 'context-change' }]);
  });
});

describe('AfCalendarDesktopComponent click to create', () => {
  const column = { date: '2026-08-13', key: '2026-08-13', resource: null };

  const clickAt = async (inputs: Record<string, unknown> = {}) => {
    const { fixture, host } = await render({ selectable: true, events: [event()], ...inputs });
    const requests: AfCalendarMutationRequest[] = [];
    fixture.componentInstance.rangeCreateRequest.subscribe((value) => requests.push(value));

    const body = host.querySelector('.af-calendar-desktop__body') as HTMLElement;
    body.getBoundingClientRect = () => GRID_RECT;

    const internals = fixture.componentInstance as unknown as DragInternals;
    internals.onColumnClick(new MouseEvent('click', { bubbles: true, clientY: 128 }), column);
    fixture.detectChanges();
    await fixture.whenStable();

    return requests;
  };

  it('proposes a default slot from a single click', async () => {
    // Dibujar un rango exige sostener el botón mientras se mueve el puntero.
    const requests = await clickAt();

    expect(requests).toHaveLength(1);
    expect(requests[0].kind).toBe('create');
    expect(requests[0].proposedInterval).toMatchObject({ kind: 'timed-zoned' });
  });

  it('honours the configured duration', async () => {
    const requests = await clickAt({ createDurationMinutes: 30 });
    const interval = requests[0].proposedInterval as { start: string; end: string };
    const minutes = (value: string) => {
      const [hours, rest] = value.split('T')[1].split(':');
      return Number(hours) * 60 + Number(rest);
    };

    expect(minutes(interval.end) - minutes(interval.start)).toBe(30);
  });

  it('snaps the proposed start to the grid step', async () => {
    const requests = await clickAt();
    const start = (requests[0].proposedInterval as { start: string }).start;

    expect(Number(start.split(':')[1]) % 15).toBe(0);
  });

  it('stays silent when the surface is not selectable', async () => {
    expect(await clickAt({ selectable: false })).toEqual([]);
  });
});
