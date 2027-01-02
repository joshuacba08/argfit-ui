import { signal, computed } from '@angular/core';
import {
  applicationConfig,
  moduleMetadata,
  type Meta,
  type StoryObj,
} from '@storybook/angular-vite';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import {
  provideAfCalendarEventTypes, AF_CALENDAR_DEFAULT_LABELS, afCalendarExpandRecurrence,
  afCalendarAddDays, type AfCalendarResource,
  type AfCalendarBookingRequest,
  type AfCalendarBookingState, type AfCalendarImportReview,
  type AfCalendarEventSaveIntent,
  type AfCalendarEvent,
  type AfCalendarEventTypeDefinition,
  type AfCalendarMutationRequest,
} from '@argfit-ui/core';

import { provideAfCalendarTimeline } from './af-calendar-timeline.component';
import { provideAfCalendarExchange } from './af-calendar-exchange.component';
import { CalendarAvailabilityExample } from './af-calendar-availability.example';
import { AfCalendarComponent } from './af-calendar.component';
import { AfInputComponent } from '../input/af-input.component';
import { AF_CALENDAR_TEMPLATE_DIRECTIVES } from './af-calendar-event.directive';
import { AF_CALENDAR_SLOT_DIRECTIVES } from './af-calendar-slots.directive';

/**
 * Las fechas son fijas a propósito.
 *
 * Un fixture anclado a «hoy» haría que la puerta visual comparase una captura
 * distinta cada día. Con una semana fija, cualquier diferencia en el screenshot
 * es una regresión real.
 */
const WEEK = [
  '2026-08-10',
  '2026-08-11',
  '2026-08-12',
  '2026-08-13',
  '2026-08-14',
  '2026-08-15',
  '2026-08-16',
];
const ANCHOR = WEEK[2];
const TIME_ZONE = 'America/Argentina/Buenos_Aires';

const event = (
  id: string,
  dayIndex: number,
  start: string,
  end: string,
  title: string,
  subtitle: string,
  colorToken: AfCalendarEvent['colorToken'],
  over: Partial<AfCalendarEvent> = {},
): AfCalendarEvent => ({
  id,
  date: WEEK[dayIndex],
  start,
  end,
  kind: 'timed',
  title,
  subtitle,
  colorToken,
  ...over,
});

const EVENTS: readonly AfCalendarEvent[] = [
  event('e1', 0, '08:00', '09:00', 'Activación + movilidad', 'Gimnasio · Plantel completo', 'gym'),
  event(
    'e2',
    0,
    '09:30',
    '11:00',
    'Entrenamiento de campo',
    'Cancha 1 · Bloque técnico',
    'training',
  ),
  event('e3', 0, '11:15', '12:00', 'Video análisis rival', 'Sala 2 · Cuerpo técnico', 'video'),
  event('e4', 0, '16:00', '17:00', 'Kinesiología', 'Consultorio · 4 jugadores', 'medical'),
  event('e5', 1, '09:00', '10:30', 'Fuerza máxima', 'Gimnasio · Grupo A', 'gym'),
  event('e6', 1, '10:00', '11:30', 'Rutina regenerativa', 'Cancha 2 · Grupo B', 'training'),
  event('e7', 1, '15:30', '17:00', 'Trabajo táctico', 'Cancha 1 · Plantel completo', 'training'),
  event('e8', 2, '08:30', '09:15', 'Test de salto', 'Laboratorio · 12 atletas', 'gym', {
    state: 'pending',
  }),
  event('e9', 2, '10:00', '12:00', 'Entrenamiento integrado', 'Cancha 1', 'training'),
  event('e10', 2, '13:00', '14:00', 'Reunión de rendimiento', 'Sala 1', 'video'),
  event('e11', 3, '09:00', '10:30', 'Velocidad y aceleración', 'Pista', 'training'),
  event(
    'e12',
    3,
    '09:30',
    '11:00',
    'Readaptación lesionados',
    'Gimnasio · 3 jugadores',
    'medical',
    {
      state: 'conflict',
    },
  ),
  event('e13', 3, '17:00', '18:30', 'Rutina de core', 'Gimnasio · Grupo B', 'gym'),
  event('e14', 4, '10:00', '11:00', 'Fútbol reducido', 'Cancha 2', 'training'),
  event('e15', 4, '11:30', '12:15', 'Charla pre-partido', 'Sala 1 · Plantel', 'video', {
    seriesId: 'serie-charlas',
    occurrenceId: 'serie-charlas-14',
  }),
  event('e16', 5, '16:00', '18:00', 'Partido vs. Racing', 'Estadio · Fecha 14', 'match'),
  event('e17', 6, '10:00', '11:00', 'Recuperación post-partido', 'Piscina · Plantel', 'medical'),
  {
    id: 'a1',
    date: WEEK[5],
    start: '00:00',
    end: '24:00',
    kind: 'all-day',
    title: 'Día de partido',
    subtitle: 'Fecha 14',
    colorToken: 'match',
  },
  {
    id: 'a2',
    date: WEEK[2],
    start: '00:00',
    end: '24:00',
    kind: 'all-day',
    title: 'Carga alta',
    subtitle: 'Microciclo 7',
    colorToken: 'video',
  },
];

/**
 * Ocurrencias de todo el día que abarcan varios días.
 *
 * Una se extiende más allá del rango visible por los dos lados, para que la
 * barra tenga que declarar que continúa en vez de fingir que empieza el lunes.
 */
const SPANNING: readonly AfCalendarEvent[] = [
  ...EVENTS,
  {
    id: 's1',
    date: WEEK[1],
    endDate: WEEK[5],
    start: '00:00',
    end: '24:00',
    kind: 'all-day',
    title: 'Gira por Mendoza',
    subtitle: 'Concentración',
    colorToken: 'match',
  },
  {
    id: 's2',
    date: '2026-08-07',
    endDate: '2026-08-20',
    start: '00:00',
    end: '24:00',
    kind: 'all-day',
    title: 'Pretemporada',
    subtitle: 'Bloque de carga',
    colorToken: 'training',
  },
  {
    id: 's3',
    date: WEEK[3],
    endDate: WEEK[6],
    start: '00:00',
    end: '24:00',
    kind: 'all-day',
    title: 'Torneo juvenil',
    subtitle: 'Sub-17',
    colorToken: 'video',
  },
];

/** Un día cargado para que el mes muestre el overflow explícito. */
const CROWDED_DAY: readonly AfCalendarEvent[] = [
  ...EVENTS,
  event('x1', 2, '15:00', '16:00', 'Prensa', 'Sala 3', 'video'),
  event('x2', 2, '16:30', '17:30', 'Fisioterapia', 'Consultorio', 'medical'),
  event('x3', 2, '18:00', '19:00', 'Análisis individual', 'Sala 2', 'video'),
];

const STATE_EVENTS: readonly AfCalendarEvent[] = [
  event('s1', 2, '07:00', '08:00', 'Normal', 'Cancha 1 · Plantel', 'training'),
  event('s2', 2, '08:15', '09:15', 'Tentativo', 'Cancha 1 · Plantel', 'training', {
    state: 'tentative',
  }),
  event('s3', 2, '09:30', '10:30', 'Pendiente de confirmar', 'Gimnasio', 'gym', {
    state: 'pending',
  }),
  event('s4', 2, '10:45', '11:45', 'Sincronizando', 'Gimnasio', 'gym', { state: 'syncing' }),
  event('s5', 2, '12:00', '13:00', 'Conflicto de recurso', 'Estadio', 'match', {
    state: 'conflict',
  }),
  event('s6', 2, '13:15', '14:15', 'Cancelado', 'Sala 1', 'neutral', { state: 'cancelled' }),
  event('s7', 2, '14:30', '15:30', 'Solo lectura', 'Sala 1', 'neutral', { state: 'readonly' }),
  event('s8', 2, '15:45', '16:45', 'Error de datos', 'Consultorio', 'medical', { state: 'error' }),
];

/** Registro deportivo mínimo para las historias de edición. */
const EVENT_TYPES: readonly AfCalendarEventTypeDefinition[] = [
  {
    id: 'training',
    label: 'Entrenamiento',
    icon: 'activity',
    colorToken: 'training',
    defaultDurationMinutes: 90,
    fields: [
      { key: 'location', label: 'Lugar', kind: 'text', placeholder: 'Cancha 1' },
      {
        key: 'load',
        label: 'Carga prevista',
        kind: 'select',
        options: [
          { value: 'low', label: 'Baja' },
          { value: 'high', label: 'Alta' },
        ],
      },
    ],
  },
  {
    id: 'gym',
    label: 'Rutina',
    icon: 'dumbbell',
    colorToken: 'gym',
    defaultDurationMinutes: 60,
    fields: [{ key: 'routine', label: 'Rutina', kind: 'text' }],
  },
  {
    id: 'match',
    label: 'Partido',
    icon: 'trophy',
    colorToken: 'match',
    defaultDurationMinutes: 120,
    fields: [{ key: 'opponent', label: 'Rival', kind: 'text', placeholder: 'Racing' }],
  },
];

const meta: Meta<AfCalendarComponent> = {
  title: 'Data/Calendar',
  component: AfCalendarComponent,
  decorators: [
    moduleMetadata({
      imports: [
        AfInputComponent,
        CalendarAvailabilityExample,
        ...AF_CALENDAR_SLOT_DIRECTIVES,
        ...AF_CALENDAR_TEMPLATE_DIRECTIVES,
      ],
    }),
    applicationConfig({
      providers: [provideAfCalendarEventTypes(EVENT_TYPES), provideAfCalendarTimeline(), provideAfCalendarExchange()],
    }),
  ],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfCalendar',
      useWhen: [
        'consultar disponibilidad remota cancelable con availabilityQuery y Angular resource',
        'revisar archivos JSON, CSV e iCalendar o imprimir un intervalo con filtros',
        'organizar grupos de recursos y comparar disponibilidad en una línea temporal virtualizada',
        'mostrar sesiones planificadas sobre una grilla temporal',
        'crear rutinas y entrenamientos con o sin reserva de recursos, capacidad y retención temporal',
        'alternar entre día, semana, mes y agenda sobre el mismo conjunto de datos',
      ],
      avoidWhen: [
        'elegir una única fecha civil: usar AfDatePicker',
        'persistir series o confirmar reservas fuera del rango cargado',
      ],
      platforms: ['desktop', 'mobile'],
      tokens: [
        '--af-calendar-surface',
        '--af-calendar-grid-line',
        '--af-calendar-today-bg',
        '--af-calendar-now',
        '--af-calendar-slot-height-comfortable',
        '--af-calendar-time-axis-width',
        '--af-event-training-accent',
        '--af-event-match-accent',
      ],
      related: ['AfDatePicker', 'AfTimePicker', 'AfTimeline', 'AfDataTable'],
    },
    docs: {
      description: {
        component:
          'Calendario adaptativo: grilla temporal, mes y agenda sobre un mismo modelo de ' +
          'ocurrencias. Recibe eventos resueltos o un motor de series opcional. La aplicación ' +
          'gestiona la persistencia y las confirmaciones de reserva e importación.',
      },
    },
  },
  argTypes: {
    exchange: {control:'boolean', description:'Activa archivos e impresión con provideAfCalendarExchange().'},
    exchangeMetaKeys: {control:'object',description:'Campos de meta permitidos en JSON.'},
    importRequest: {action:'importRequest',description:'Propuesta revisada, pendiente de confirmación de la aplicación.'},
    timelineScale: {control:'select',options:['day','week','month','year']},
    resourceLayout: {control:'select',options:['rows','date-first','resource-first']},
    view: {
      control: 'select',
      options: ['day', 'three-day', 'week', 'work-week', 'month', 'year', 'agenda', 'resources','timeline','resource-timeline'],
      description: 'Vista activa. En móvil, semana y recursos muestran tres días visibles. Mes incluye la agenda del día.',
    },
    density: {
      control: 'select',
      options: ['compact', 'comfortable', 'touch'],
      description: 'Altura de slot: 24, 32 o 44 px. El móvil siempre usa touch.',
    },
    firstDay: {
      control: 'select',
      options: [0, 1, 6],
      description: 'Primer día de la semana. 0 es domingo.',
    },
    minTime: { control: 'text', description: 'Primer minuto visible de la grilla.' },
    allDayMaxRows: {
      control: { type: 'number', min: 0, step: 1 },
      description: 'Eventos de día completo visibles antes de expandir el excedente.',
    },
    maxTime: { control: 'text', description: 'Último minuto visible, exclusivo.' },
    height: { control: 'text' },
    nowIndicator: { control: 'boolean' },
    showToolbar: { control: 'boolean' },
    loading: { control: 'boolean' },
    partial: { control: 'boolean' },
    offline: { control: 'boolean' },
    empty: { control: 'boolean' },
    error: { control: 'text' },
    editable: { control: 'boolean', description: 'Habilita mover y redimensionar.' },
    timedAllDayConversion: {
      control: 'boolean',
      description: 'Permite arrastrar entre la franja horaria y la franja de día completo.',
    },
    selectable: { control: 'boolean', description: 'Habilita dibujar un rango para crear.' },
    createDurationMinutes: {
      control: 'number',
      description: 'Duración de la franja que propone un click sobre un hueco.',
    },
    monthCellHeightPx: {
      control: 'number',
      description: 'Alto de la celda de mes; con la densidad define cuántos chips entran.',
    },
    edgeNavigation: {
      control: 'boolean',
      description: 'Avanza de rango al sostener un arrastre contra el borde lateral.',
    },
    createButton: { control: 'boolean' },
    overlays: {
      control: 'boolean',
      description: 'Hospeda el detalle y el editor en un modal propio del calendario.',
    },
    visibleRangeChange: {
      action: 'visibleRangeChange',
      description: 'Ventana visible tras navegar o cambiar de vista: dispara la carga de datos.',
    },
    eventMoveRequest: {
      action: 'eventMoveRequest',
      description: 'Intención de mover. Se emite en pointerup, nunca en pointerdown.',
    },
    eventResizeRequest: {
      action: 'eventResizeRequest',
      description: 'Intención de redimensionar.',
    },
    rangeCreateRequest: {
      action: 'rangeCreateRequest',
      description: 'Selección de rango confirmada.',
    },
    recurrenceScopeRequest: {
      action: 'recurrenceScopeRequest',
      description: 'Alcance pedido antes de mutar una ocurrencia de serie.',
    },
    interactionCancel: { action: 'interactionCancel', description: 'Escape o pointercancel.' },
    mutationUndoRequest: {
      action: 'mutationUndoRequest',
      description: 'Pedido de deshacer con el token opaco entregado por la aplicación.',
    },
    eventSave: { action: 'eventSave', description: 'Guardado propuesto desde el editor.' },
    eventDelete: {
      action: 'eventDelete',
      description: 'Borrado propuesto desde detalle o editor.',
    },
    viewChange: { action: 'viewChange', description: 'Nueva vista elegida en la toolbar.' },
    anchorDateChange: { action: 'anchorDateChange', description: 'Nueva fecha de navegación.' },
    eventActivate: { action: 'eventActivate', description: 'Ocurrencia activada por el usuario.' },
    retry: { action: 'retry', description: 'Reintento pedido desde un banner de error o parcial.' },
  },
  render: (args) => ({
    props: args,
    template: `<div class="af-story-surface">
      <af-calendar
        [events]="events"
        [exchange]="exchange" [exchangeMetaKeys]="exchangeMetaKeys"
        [view]="view"
        [views]="views"
        [anchorDate]="anchorDate"
        [timeZone]="timeZone"
        [timelineScale]="timelineScale" [resourceLayout]="resourceLayout" [resources]="resources" [display]="display"
        [density]="density"
        [firstDay]="firstDay"
        [hiddenDays]="hiddenDays"
        [minTime]="minTime"
        [allDayMaxRows]="allDayMaxRows"
        [maxTime]="maxTime"
        [nowIndicator]="nowIndicator"
        [showToolbar]="showToolbar"
        [editable]="editable"
        [timedAllDayConversion]="timedAllDayConversion"
        [selectable]="selectable"
        [multiSelect]="multiSelect"
        (selectedEventsChange)="selectedEventsChange($event)"
        (dateSelect)="dateSelect($event)"
        [createDurationMinutes]="createDurationMinutes"
        [monthCellHeightPx]="monthCellHeightPx"
        [edgeNavigation]="edgeNavigation"
        [createButton]="createButton"
        [overlays]="overlays"
        [height]="height"
        [loading]="loading"
        [partial]="partial"
        [offline]="offline"
        [empty]="empty"
        [error]="error"
        [ariaLabel]="ariaLabel"
        (visibleRangeChange)="visibleRangeChange($event)"
        (viewChange)="viewChange($event)"
        (anchorDateChange)="anchorDateChange($event)"
        (eventActivate)="eventActivate($event)"
        (eventMoveRequest)="eventMoveRequest($event)"
        (eventResizeRequest)="eventResizeRequest($event)"
        (rangeCreateRequest)="rangeCreateRequest($event)"
        (recurrenceScopeRequest)="recurrenceScopeRequest($event)"
        (interactionCancel)="interactionCancel($event)"
        (mutationUndoRequest)="mutationUndoRequest($event)"
        (eventSave)="eventSave($event)"
        (eventDelete)="eventDelete($event)"
        (retry)="retry()"
      />
    </div>`,
  }),
};

export default meta;
type Story = StoryObj<AfCalendarComponent>;

const DEFAULT_ARGS = {
  exchange: false, exchangeMetaKeys: [], resources: [], display:undefined, timelineScale:'week' as const, resourceLayout:'rows' as const,
  events: EVENTS,
  view: 'week' as const,
  views: ['day', 'three-day', 'week', 'work-week', 'month', 'agenda'] as const,
  anchorDate: ANCHOR,
  timeZone: TIME_ZONE,
  density: 'comfortable' as const,
  firstDay: 1 as const,
  hiddenDays: [] as const,
  minTime: '07:00',
  allDayMaxRows: 3,
  maxTime: '20:00',
  nowIndicator: true,
  showToolbar: true,
  editable: false,
  timedAllDayConversion: false,
  selectable: false,
  multiSelect: false,
  selectedEventsChange: fn(),
  dateSelect: fn(),
  createDurationMinutes: 60,
  monthCellHeightPx: 104,
  edgeNavigation: true,
  createButton: false,
  overlays: true,
  height: '620px',
  loading: false,
  partial: false,
  offline: false,
  empty: false,
  error: undefined,
  ariaLabel: 'Calendario del plantel',
  visibleRangeChange: fn(),
  viewChange: fn(),
  anchorDateChange: fn(),
  eventActivate: fn(),
  eventMoveRequest: fn(),
  eventResizeRequest: fn(),
  rangeCreateRequest: fn(),
  recurrenceScopeRequest: fn(),
  interactionCancel: fn(),
  mutationUndoRequest: fn(),
  eventSave: fn(),
  eventDelete: fn(),
  retry: fn(),
};

const acceptCalendarMutation = (
  events: readonly AfCalendarEvent[],
  request: AfCalendarMutationRequest,
): readonly AfCalendarEvent[] =>
  events.map((calendarEvent) => {
    if (calendarEvent.id !== request.eventId) return calendarEvent;
    const interval = request.proposedInterval;
    if (interval.kind === 'all-day') {
      return {
        ...calendarEvent,
        kind: 'all-day',
        date: interval.startDate,
        endDate: interval.endDate,
        start: '00:00',
        end: '24:00',
      };
    }
    return {
      ...calendarEvent,
      kind: 'timed',
      date: interval.start.slice(0, 10),
      start: interval.start.slice(11, 16),
      end: interval.end.slice(11, 16),
      endDate: interval.end.slice(0, 10),
    };
  });

/**
 * Historia canónica: es el id que corre en la puerta visual y en axe sobre las
 * cuatro matrices, así que deliberadamente no lleva `play`.
 */
export const Default: Story = {
  args: DEFAULT_ARGS,
};

const facilities: readonly AfCalendarResource[] = [
  { id: 'campus', title: 'Predio norte' },
  {
    id: 'campo',
    title: 'Cancha 1',
    subtitle: 'Césped natural',
    parentId: 'campus',
    colorToken: 'training',
  },
  {
    id: 'sintetico',
    title: 'Cancha 2',
    subtitle: 'Sintético',
    parentId: 'campus',
    colorToken: 'match',
  },
  {
    id: 'sala',
    title: 'Gimnasio',
    subtitle: '24 plazas',
    capacity: 24,
    parentId: 'campus',
    colorToken: 'gym',
  },
  { id: 'staff', title: 'Equipo técnico' },
  {
    id: 'entrenadora',
    title: 'Sofía Ruiz',
    subtitle: 'Preparación física',
    parentId: 'staff',
    colorToken: 'video',
  },
  {
    id: 'medico',
    title: 'Diego Paz',
    subtitle: 'Kinesiología',
    parentId: 'staff',
    colorToken: 'medical',
  },
  { id: 'video', title: 'Sala de video', subtitle: 'Planta alta', colorToken: 'video' },
];

const schedule = [
  event('field', 2, '07:30', '09:00', 'Trabajo táctico', 'Plantel superior', 'training', {
    resourceId: 'campo',
    type: 'training',
  }),
  event('speed', 2, '10:00', '11:30', 'Velocidad', 'Sub 17', 'gym', { resourceId: 'campo' }),
  event('game', 2, '08:30', '10:00', 'Amistoso', 'Juveniles', 'match', { resourceId: 'sintetico' }),
  event('strength', 2, '09:00', '10:30', 'Fuerza', '12 atletas', 'gym', {
    type: 'gym',
    assignments: [
      { resourceId: 'sala', quantity: 12 },
      { resourceId: 'entrenadora', quantity: 1 },
    ],
  }),
  event('return', 2, '07:15', '08:15', 'Movilidad', 'Grupo B', 'video', {
    resourceId: 'entrenadora',
  }),
  event('health', 2, '08:00', '09:30', 'Recuperación', 'Grupo A', 'medical', {
    resourceId: 'medico',
  }),
  event('lab', 2, '10:00', '11:15', 'Análisis del rival', 'Cuerpo técnico', 'video', {
    resourceId: 'video',
  }),
  ...[0, 1, 3, 4, 5, 6].flatMap((day) => [
    event('team-' + day, day, '08:00', '09:30', 'Entrenamiento', 'Grupo A', 'training', {
      resourceId: 'campo',
    }),
    event('group-' + day, day, '10:00', '11:30', 'Técnica', 'Grupo B', 'video', {
      resourceId: 'sintetico',
    }),
    event('gym-' + day, day, '09:00', '10:30', 'Circuito', 'Sub 17', 'gym', { resourceId: 'sala' }),
  ]),
  event('camp', 3, '00:00', '24:00', 'Concentración', 'Fin de semana', 'match', {
    kind: 'all-day',
    endDate: WEEK[6],
    resourceId: 'entrenadora',
  }),
];

export const Playground: Story = {
  args: {
    ...DEFAULT_ARGS,
    views: ['day', 'week', 'agenda', 'timeline', 'resource-timeline'],
    events: schedule,
    resources: facilities,
  },
};

export const Exchange: Story = {
  name: 'Archivos e impresión',
  args: {
    ...DEFAULT_ARGS,
    view: 'resource-timeline',
    views: ['resource-timeline', 'agenda', 'week'],
    timelineScale: 'day',
    exchange: true, exchangeMetaKeys: ['load', 'location'],
    height: '660px',
  },
  render: (args) => {
    const items = signal<readonly AfCalendarEvent[]>(schedule);
    const rooms = signal<readonly AfCalendarResource[]>(facilities);
    function accept(review: AfCalendarImportReview) {
      if (review.conflicts.length || review.errors.length) return;
      rooms.update(old => [...old,...review.resources]);
      items.update(old => [...old,...review.events]);
    }
    return {
      props: { ...args, items, rooms, accept },
      template: `<div class="af-story-surface">
        <af-calendar [exchange]="exchange" [exchangeMetaKeys]="exchangeMetaKeys" (importRequest)="accept($event)"
          [events]="items()" [resources]="rooms()" [anchorDate]="anchorDate" [timeZone]="timeZone"
          [view]="view" [views]="views" [timelineScale]="timelineScale" [height]="height"
          [partial]="partial" [offline]="offline" [loading]="loading" [error]="error" />
      </div>`,
    };
  },
};

export const ExchangeReview: Story = {
  ...Exchange,
  name: 'Archivos · Revisar antes de descargar',
  play: async ({canvas,canvasElement}) => {
    const trigger = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>('[data-action="export"] :is(button, ion-button)');
      if (!el) throw new Error('Falta la acción Exportar');
      return el;
    });
    await userEvent.click(trigger);
    const csv = await canvas.findByRole('radio',{name:'CSV'});
    await userEvent.click(csv);
    await expect(csv).toHaveAttribute('aria-checked','true');
    await waitFor(() => expect(canvas.getByText(/Sin recursos, asignaciones/)).toBeVisible());
  },
};

export const ResourceTimeline: Story = {
  name: 'Timeline · Recursos y grupos',
  args: {
    ...DEFAULT_ARGS,
    view: 'resource-timeline',
    views: ['resource-timeline', 'timeline', 'day'],
    timelineScale: 'day',
    resourceLayout: 'rows',
    height: '760px',
    editable: true,
    selectable: true,
    createButton: true,
  },
  render: (args) => {
    const sessions = signal<readonly AfCalendarEvent[]>(schedule);
    function apply(request: AfCalendarMutationRequest) {
      sessions.update((items) =>
        acceptCalendarMutation(items, request).map((e) =>
          e.id !== request.eventId
            ? e
            : {
                ...e,
                resourceId: e.assignments
                  ? undefined
                  : (request.proposedResourceIds?.[0] ?? e.resourceId),
                assignments: e.assignments?.map((a, i) => ({
                  ...a,
                  resourceId: request.proposedResourceIds?.[i] ?? a.resourceId,
                })),
              },
        ),
      );
    }
    return {
      props: { ...args, facilities, sessions, apply },
      template: `<div class="af-story-surface"><af-calendar [view]="view" [views]="views" [height]="height"
        [timelineScale]="timelineScale" [resourceLayout]="resourceLayout" [anchorDate]="anchorDate" [timeZone]="timeZone"
        [events]="sessions()" [resources]="facilities" [editable]="editable" [selectable]="selectable"
        [createButton]="createButton" [multiSelect]="multiSelect" [loading]="loading" [empty]="empty"
        [error]="error" [partial]="partial" [offline]="offline" (retry)="retry()"
        (eventMoveRequest)="apply($event)" (resourceAssignRequest)="apply($event)"
        (eventSave)="eventSave($event)" (eventDelete)="eventDelete($event)" /></div>`,
    };
  },
};

export const TimelineInteraction: Story = {
  ...ResourceTimeline,
  name: 'Timeline · Teclado y reasignación',
  play: async ({ canvas }) => {
    const group = await canvas.findByRole('button', { name: /Predio norte/ });
    await userEvent.click(group);
    await expect(group).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(group);
    const card = await canvas.findByRole('button', { name: /Trabajo táctico/ });
    card.focus();
    await userEvent.keyboard('{Enter}{ArrowDown}{Enter}');
    await expect(await canvas.findByRole('button', { name: /Trabajo táctico/ })).toHaveAttribute(
      'data-resource',
      'sintetico',
    );
  },
};

export const Timeline: Story = {
  name: 'Timeline · Plan semanal',
  args: {
    ...DEFAULT_ARGS,
    view: 'timeline',
    views: ['timeline', 'agenda'],
    timelineScale: 'week',
    editable: true,
    events: schedule,
  },
};

export const ResourceColumns: Story = {
  ...ResourceTimeline,
  name: 'Columnas · Fecha y recurso',
  args: { ...ResourceTimeline.args, timelineScale: 'week', resourceLayout: 'date-first' },
};

function largeSchedule(count: number, rtl = false): Story {
  // 50 sesiones por recurso. Las primeras 200 filas no cambian al aumentar el volumen.
  return {
    args: {
      ...DEFAULT_ARGS,
      resourceAssignRequest: fn(),
      view: 'resource-timeline',
      views: ['resource-timeline'],
      timelineScale: 'year',
      editable: true,
      height: '680px',
      display: { direction: rtl ? 'rtl' : 'ltr' },
    },
    render: (args) => {
      const resources = Array.from({ length: count }, (_, i) => ({
        id: 'r' + i,
        title: 'Cancha ' + (i + 1),
      }));
      const days = Array.from({ length: 365 }, (_, i) => afCalendarAddDays('2026-01-01', i));
      const events = resources.flatMap((r, i) =>
        Array.from({ length: 50 }, (_, j) =>
          event(
            r.id + '-' + j,
            2,
            '09:00',
            '10:30',
            'Sesión ' + (i + 1),
            'Grupo ' + j,
            j % 2 ? 'training' : 'video',
            { resourceId: r.id, date: days[(223 + j * 7) % 365] },
          ),
        ),
      );
      return {
        props: { ...args, testFields: resources, testEvents: events },
        template: `<div class="af-story-surface">
    <af-calendar [view]="view" [views]="views" [anchorDate]="anchorDate" [timeZone]="timeZone" [display]="display"
      [timelineScale]="timelineScale" [resourceLayout]="resourceLayout" [height]="height" [editable]="editable"
      [events]="testEvents" [resources]="testFields" (eventMoveRequest)="eventMoveRequest($event)"
      (resourceAssignRequest)="resourceAssignRequest($event)" /></div>`,
      };
    },
  };
}

export const TimelineScale200 = largeSchedule(200);
export const TimelineScale400 = largeSchedule(400);
export const TimelineRtl = largeSchedule(200, true);

export const Day: Story = {
  name: 'Día',
  args: { ...DEFAULT_ARGS, view: 'day' },
};

export const HorariosConExcedente: Story = {
  args: {
    ...DEFAULT_ARGS,
    minTime: '06:00',
    maxTime: '22:00',
    eventActivate: fn(),
    events: [
      {
        id: 'overnight',
        date: ANCHOR,
        title: 'Sesión nocturna',
        kind: 'timed',
        start: '23:45',
        end: '01:45',
        colorToken: 'training',
      },
      {
        id: 'extended',
        date: ANCHOR,
        title: 'Jornada extendida',
        kind: 'timed',
        start: '00:00',
        end: '23:59',
        colorToken: 'video',
      },
      ...Array.from(
        { length: 15 },
        (_, index): AfCalendarEvent => ({
          id: `all-day-${index + 1}`,
          date: ANCHOR,
          title: `Actividad ${index + 1}`,
          kind: 'all-day',
          start: '00:00',
          end: '24:00',
          colorToken: 'neutral',
          ...(index === 0 ? { date: WEEK[1], endDate: WEEK[3] } : {}),
        }),
      ),
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', {
        name: /Jornada extendida.*00:00.*23:59.*Empieza antes.*Termina después/,
      }),
    ).toBeVisible();
    const excess = canvas.getByText('+12 más', { exact: true });
    await expect(excess).toBeVisible();
    await expect(canvas.getByRole('button', { name: /^Actividad 1\b/ })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Actividad 15/ })).not.toBeInTheDocument();
    await expect(canvas.getByText('Después de las 22:00 (1)', { exact: true })).toBeVisible();
  },
};

export const ThreeDay: Story = {
  name: '3 días',
  args: { ...DEFAULT_ARGS, view: 'three-day' },
};

export const WorkWeek: Story = {
  name: 'Semana laboral',
  args: { ...DEFAULT_ARGS, view: 'work-week' },
};

export const Month: Story = {
  name: 'Mes',
  args: { ...DEFAULT_ARGS, view: 'month', events: CROWDED_DAY, height: '680px' },
};

export const Agenda: Story = {
  args: { ...DEFAULT_ARGS, view: 'agenda' },
};

export const Densities: Story = {
  name: 'Densidades',
  args: { ...DEFAULT_ARGS, view: 'three-day' },
  render: (args) => ({
    props: args,
    template: `<div class="af-story-surface" style="display:grid;gap:24px">
      @for (density of ['compact', 'comfortable', 'touch']; track density) {
        <af-calendar
          [events]="events"
          view="three-day"
          [views]="['day', 'three-day', 'agenda']"
          [anchorDate]="anchorDate"
          [timeZone]="timeZone"
          [density]="density"
          minTime="08:00"
          maxTime="13:00"
          height="360px"
          [ariaLabel]="'Calendario en densidad ' + density"
        />
      }
    </div>`,
  }),
};

export const EventStates: Story = {
  name: 'Estados de evento',
  args: {
    ...DEFAULT_ARGS,
    view: 'day',
    events: STATE_EVENTS,
    minTime: '06:00',
    maxTime: '18:00',
  },
};

export const Loading: Story = {
  name: 'Carga',
  args: { ...DEFAULT_ARGS, events: [], loading: true, height: '420px' },
};

export const Empty: Story = {
  name: 'Vacío',
  // La agenda es una lista: sin ocurrencias colapsa en el estado vacío.
  args: { ...DEFAULT_ARGS, view: 'agenda' as const, events: [], height: '420px' },
};

export const QuickCreate: Story = {
  name: 'Crear con un click',
  /**
   * Un click sobre un hueco propone una franja de `createDurationMinutes`.
   *
   * Es el camino equivalente al arrastre para quien no puede sostener el botón
   * mientras mueve el puntero; emite la misma intención `rangeCreateRequest`.
   */
  args: {
    ...DEFAULT_ARGS,
    selectable: true,
    createDurationMinutes: 45,
    createButton: true,
    height: '560px',
  },
};

export const CrossesMidnight: Story = {
  name: 'Cruza la medianoche',
  /**
   * Una ocurrencia cuyo fin es anterior a su inicio describe el tramo que
   * cruza la medianoche y se recorta contra el final del día civil. Antes
   * desaparecía de la grilla sin aviso.
   */
  args: {
    ...DEFAULT_ARGS,
    view: 'day' as const,
    anchorDate: ANCHOR,
    minTime: '18:00',
    maxTime: '24:00',
    events: [
      {
        id: 'night-1',
        date: ANCHOR,
        start: '22:00',
        end: '01:30',
        kind: 'timed' as const,
        title: 'Vuelo a Mendoza',
        subtitle: 'Delegación completa',
        colorToken: 'neutral' as const,
      },
      {
        id: 'night-2',
        date: ANCHOR,
        start: '19:00',
        end: '20:30',
        kind: 'timed' as const,
        title: 'Cena de plantel',
        subtitle: 'Hotel',
        colorToken: 'medical' as const,
      },
    ],
    height: '560px',
  },
};

export const ShortMonth: Story = {
  name: 'Mes de cuatro semanas',
  /**
   * La grilla de mes crece sólo cuando el mes la necesita: febrero de 2027
   * empieza lunes y termina domingo, así que ocupa cuatro filas y no seis.
   */
  args: { ...DEFAULT_ARGS, view: 'month' as const, anchorDate: '2027-02-10', height: '560px' },
};

export const MultiDayAllDay: Story = {
  name: 'Todo el día de varios días',
  /**
   * Una ocurrencia de varios días es **una** barra, no un chip por columna.
   *
   * Antes se dibujaba una vez por día, así que una gira de cuatro días se leía
   * como cuatro giras distintas y no había forma de ver dónde empieza ni dónde
   * termina. Las que siguen más allá del rango lo declaran con una flecha en el
   * extremo abierto: «Pretemporada» continúa por los dos lados.
   */
  args: { ...DEFAULT_ARGS, events: SPANNING, height: '620px' },
};

export const MultiDayHiddenWeekend: Story = {
  name: 'Todo el día con fin de semana oculto',
  /**
   * Con `hiddenDays` el rango visible tiene huecos, y una barra continua sobre
   * el hueco afirmaría que ocupa una columna que no está en pantalla. La
   * ocurrencia se parte en tramos y cada extremo marca que sigue.
   */
  args: {
    ...DEFAULT_ARGS,
    events: SPANNING,
    view: 'week' as const,
    hiddenDays: [0, 6] as const,
    height: '620px',
  },
};

export const MonthCapacity: Story = {
  name: 'Capacidad de la celda de mes',
  /**
   * Cuántas actividades entran en una celda sale de la densidad y del alto, no
   * de un número fijo: con chips de 18 px en `compact` entra una fila más que
   * en `comfortable`. El «+N más» es un botón: expande la celda y vuelve a
   * colapsarla, porque antes contaba actividades que no se podían abrir.
   */
  args: {
    ...DEFAULT_ARGS,
    view: 'month' as const,
    density: 'compact' as const,
    events: CROWDED_DAY,
    height: '680px',
  },
};

export const EmptyGrid: Story = {
  name: 'Grilla sin actividades',
  /**
   * Una semana sin actividades sigue siendo una semana.
   *
   * La grilla no colapsa en el estado vacío: sin eje horario, sin indicador de
   * ahora y sin franja donde dibujar un rango, el calendario queda inservible
   * justo cuando hay que cargar la primera actividad.
   */
  args: { ...DEFAULT_ARGS, events: [], selectable: true, createButton: true, height: '520px' },
};

export const ErrorState: Story = {
  name: 'Error',
  args: { ...DEFAULT_ARGS, error: 'No se pudo cargar el rango 10–16 de agosto.', height: '520px' },
};

export const Offline: Story = {
  name: 'Offline y parcial',
  args: { ...DEFAULT_ARGS, offline: true, partial: true, height: '520px' },
};

const SERIES: readonly AfCalendarEvent[] = [
  event('strength',0,'08:00','09:15','Fuerza','Sala norte','gym',{
    type:'gym', assignments:[{resourceId:'room',quantity:1}],
    recurrence:{rrule:'FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=18',
      rDates:['2026-08-13'], exDates:['2026-08-14'],
      exceptions:{'2026-08-12':{title:'Movilidad',start:'09:00',end:'10:15'}}},
  }),
  event('squad',0,'11:00','12:30','Técnica','Cancha 2','training',{
    type:'training',recurrence:{rrule:'FREQ=DAILY;INTERVAL=2;COUNT=9'},
  }),
  event('match',4,'08:30','10:00','Amistoso','Visitante','match'),
  event('video',3,'10:30','11:30','Análisis','Sala de video','video'),
  event('medical',1,'09:00','10:00','Evaluación','Consultorio','medical'),
];

export const Series: Story = {
  name:'Repetición y reservas por sesión',
  args:{ ...DEFAULT_ARGS, events:SERIES, editable:true, createButton:true,
    views:['day','week','month','agenda'],height:'720px' },
  render:args=>{
    const state = signal<AfCalendarBookingState|undefined>(undefined);
    return {
      props:{...args,expand:afCalendarExpandRecurrence, state,
        rooms:[{id:'room',title:'Sala norte'}],
        supply:{mode:'local',timeZone:TIME_ZONE,events:SERIES,start:'2026-08-01T00:00',end:'2026-10-01T00:00',
          blocks:[{resourceId:'room',start:'2026-08-13T09:00',end:'2026-08-13T10:00'}]},
        review:(request:AfCalendarBookingRequest) => state.set({
          requestId:request.requestId,status:'rejected',
          message:'Simulación · La sala aún no está confirmada. Elige otra hora.',
        }),
      },
      template:`<div class="af-story-surface">
        <af-calendar [events]="events" [anchorDate]="anchorDate" [timeZone]="timeZone"
          [view]="view" [views]="views" [height]="height" [minTime]="minTime" [maxTime]="maxTime"
          [recurrence]="expand" [editable]="editable" [createButton]="createButton"
          [resources]="rooms" [availability]="supply" [booking]="{mode:'local'}"
          [bookingState]="state()" (bookingRequest)="review($event)"
          (eventSave)="eventSave($event)" (eventDelete)="eventDelete($event)" />
      </div>`,
    };
  },
};

export const International: Story = {
  name:'Calendario islámico · RTL y 12 horas',
  args:{...DEFAULT_ARGS,view:'three-day', views:['day','three-day','agenda','year'],
    editable:true, height:'700px', anchorDate:'2026-03-08', timeZone:'America/New_York',
    events:[
      event('weekly',0,'03:00','04:30','تدريب','الملعب','training',{
        date:'2026-03-08', recurrence:{rrule:'FREQ=DAILY;COUNT=8'}}),
      event('video',1,'03:00','04:00','تحليل','الفريق','video',{date:'2026-03-09',timeZone:'America/Chicago'}),
      event('gym',0,'05:30','06:30','اللياقة','الصالة','gym',{date:'2026-03-08'}),
      event('health',0,'05:00','06:00','متابعة','العيادة','medical',{date:'2026-03-10'}),
    ]},
  render:args=>({
    props:{...args,expand:afCalendarExpandRecurrence,
      displayOptions:{locale:'ar-EG',calendar:'islamic-civil',numberingSystem:'arab',direction:'rtl',hour12:true,timeZone:'Europe/Madrid'},
      translations:{...AF_CALENDAR_DEFAULT_LABELS,today:'اليوم',previous:'السابق',next:'التالي',allDay:'طوال اليوم',
        simultaneous:'أنشطة متزامنة',viewLabels:{...AF_CALENDAR_DEFAULT_LABELS.viewLabels,day:'يوم','three-day':'٣ أيام',agenda:'جدول',year:'سنة'}},
    },
    template:`<div class="af-story-surface">
      <af-calendar [events]="events" [anchorDate]="anchorDate" [timeZone]="timeZone"
        [view]="view" [views]="views" [height]="height" [minTime]="minTime" [maxTime]="maxTime"
        [recurrence]="expand" [display]="displayOptions" [labels]="translations" [firstDay]="6"
        [editable]="editable" (eventMoveRequest)="eventMoveRequest($event)" />
    </div>`,
  }),
};

export const Year: Story = {
  name: 'Año y detalle por fecha',
  args: {
    ...DEFAULT_ARGS, view: 'year', views: ['day', 'week', 'month', 'year', 'agenda'],
    height: '760px',
    events: [
      ...SPANNING,
      ...Array.from({ length: 12 }, (_, index) =>
        event('check-' + index, 0, '09:00', '10:00', 'Control mensual', 'Plantel', 'medical', {
          date: '2026-' + String(index + 1).padStart(2, '0') + '-12',
        })),
    ],
  },
};

export const Simultaneous: Story = {
  name: 'Eventos simultáneos y selección',
  args: {
    ...DEFAULT_ARGS, view: 'three-day', views: ['day', 'three-day', 'agenda'],
    editable: true, selectable: true, multiSelect: true, height: '690px',
    events: [
      event('a', 2, '08:00', '10:30', 'Entrenamiento de fuerza', 'Gimnasio', 'gym'),
      event('b', 2, '08:00', '09:00', 'Rutina de movilidad', 'Sala 2', 'training'),
      event('c', 2, '09:00', '10:00', 'Control médico', 'Consultorio', 'medical', { state: 'readonly' }),
      event('d', 3, '09:00', '10:30', 'Técnica', 'Cancha 1', 'training'),
      event('e', 4, '08:00', '09:00', 'Video', 'Sala 3', 'video'),
      event('f', 2, '11:00', '12:00', 'Recuperación', 'Piscina', 'medical'),
      event('g', 4, '11:00', '12:30', 'Amistoso', 'Visitante', 'match'),
    ],
  },
};

export const ScopedTemplates: Story = {
  name: 'Tarjetas por vista',
  args: { ...DEFAULT_ARGS, events: SPANNING },
  render: (args) => ({
    props: args,
    template: `<af-calendar [events]="events" [anchorDate]="anchorDate" [timeZone]="timeZone"
      [view]="view" [views]="views" [height]="height" [minTime]="minTime" [maxTime]="maxTime">
      <ng-template afCalendarEvent let-item>{{ item.title }}</ng-template>
      <ng-template afCalendarEvent afCalendarFor="month" let-item>
        <strong>{{ item.title }}</strong>
      </ng-template>
      <ng-template afCalendarEvent afCalendarFor="week" let-item let-compact="compact">
        <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
          <strong>{{ item.title }}</strong>
          @if (!compact) { <small style="display:block">{{ item.subtitle }}</small> }
        </span>
      </ng-template>
    </af-calendar>`,
  }),
};

export const CustomTemplates: Story = {
  name: 'Toolbar y evento propios',
  args: { ...DEFAULT_ARGS, view: 'three-day' },
  render: (args) => ({
    props: args,
    template: `<div class="af-story-surface">
      <af-calendar
        [events]="events"
        [exchange]="exchange" [exchangeMetaKeys]="exchangeMetaKeys"
        [view]="view"
          [views]="views"
        [anchorDate]="anchorDate"
        [timeZone]="timeZone"
        [height]="height"
        [minTime]="minTime"
        [maxTime]="maxTime"
        [ariaLabel]="ariaLabel"
        (eventActivate)="eventActivate($event)"
      >
        <div afCalendarToolbar style="display:flex;align-items:center;gap:12px;padding:12px 16px">
          <strong>Microciclo 7</strong>
          <span style="color:var(--af-text-muted);font-size:var(--af-text-xs)">
            Toolbar provista por la aplicación
          </span>
        </div>

        <ng-template afCalendarEvent let-event let-compact="compact">
          <span style="font-size:var(--af-text-xs);font-weight:600">{{ event.title }}</span>
          @if (!compact) {
            <span style="font-size:var(--af-text-xs);color:var(--af-text-muted)">
              {{ event.subtitle }}
            </span>
          }
        </ng-template>
      </af-calendar>
    </div>`,
  }),
};

export const Editable: Story = {
  name: 'Arrastre y resize',
  args: {
    ...DEFAULT_ARGS,
    editable: true,
    selectable: true,
    createButton: true,
    timedAllDayConversion: true,
  },
  render: (args) => ({
    props: {
      ...args,
      acceptMutation(
        this: { events: readonly AfCalendarEvent[] },
        request: AfCalendarMutationRequest,
      ) {
        // Esta historia se comporta como una aplicación controlada: acepta la
        // intención emitida y devuelve el nuevo input al calendario.
        this.events = acceptCalendarMutation(this.events, request);
      },
    },
    template: `<div class="af-story-surface">
      <af-calendar
        [events]="events"
        [exchange]="exchange" [exchangeMetaKeys]="exchangeMetaKeys"
        [view]="view"
        [views]="views"
        [anchorDate]="anchorDate"
        [timeZone]="timeZone"
        [density]="density"
        [firstDay]="firstDay"
        [hiddenDays]="hiddenDays"
        [minTime]="minTime"
        [maxTime]="maxTime"
        [nowIndicator]="nowIndicator"
        [showToolbar]="showToolbar"
        [editable]="editable"
        [timedAllDayConversion]="timedAllDayConversion"
        [selectable]="selectable"
        [createDurationMinutes]="createDurationMinutes"
        [monthCellHeightPx]="monthCellHeightPx"
        [edgeNavigation]="edgeNavigation"
        [createButton]="createButton"
        [overlays]="overlays"
        [height]="height"
        [ariaLabel]="ariaLabel"
        (eventMoveRequest)="acceptMutation($event); eventMoveRequest($event)"
        (eventResizeRequest)="acceptMutation($event); eventResizeRequest($event)"
        (rangeCreateRequest)="rangeCreateRequest($event)"
        (interactionCancel)="interactionCancel($event)"
        (eventActivate)="eventActivate($event)"
      />
    </div>`,
  }),
};

const RESOURCES = [
  {
    id: 'r1',
    title: 'Cancha 1',
    subtitle: 'Césped natural',
    colorToken: 'training' as const,
    icon: 'map-pin' as const,
  },
  {
    id: 'r2',
    title: 'Cancha 2',
    subtitle: 'Sintético',
    colorToken: 'training' as const,
    icon: 'map-pin' as const,
  },
  {
    id: 'r3',
    title: 'Gimnasio',
    subtitle: 'Sala de fuerza',
    colorToken: 'gym' as const,
    icon: 'dumbbell' as const,
  },
  {
    id: 'r4',
    title: 'Sala de video',
    subtitle: 'Capacidad 30',
    colorToken: 'video' as const,
    icon: 'video' as const,
  },
  {
    id: 'r5',
    title: 'Consultorio',
    subtitle: 'Kinesiología',
    colorToken: 'medical' as const,
    icon: 'stethoscope' as const,
  },
];

const RESOURCE_EVENTS: readonly AfCalendarEvent[] = [
  event('rr1', 2, '08:00', '09:30', 'Grupo A · técnico', 'Plantel profesional', 'training', {
    resourceId: 'r1',
  }),
  event('rr2', 2, '10:00', '11:30', 'Grupo B · táctico', 'Plantel profesional', 'training', {
    resourceId: 'r1',
  }),
  event('rr3', 2, '09:00', '10:30', 'Reserva · juveniles', 'Sub-20', 'training', {
    resourceId: 'r2',
  }),
  event('rr4', 2, '14:00', '15:30', 'Fútbol reducido', 'Sub-17', 'training', { resourceId: 'r2' }),
  event('rr5', 2, '08:30', '10:00', 'Fuerza máxima', 'Grupo A', 'gym', { resourceId: 'r3' }),
  event('rr6', 2, '10:15', '11:15', 'Core y estabilidad', 'Grupo B', 'gym', { resourceId: 'r3' }),
  event('rr7', 2, '16:00', '17:00', 'Readaptación', '3 jugadores', 'gym', {
    resourceId: 'r3',
    state: 'pending',
  }),
  event('rr8', 2, '11:30', '12:30', 'Análisis de rival', 'Cuerpo técnico', 'video', {
    resourceId: 'r4',
  }),
  event('rr9', 2, '15:00', '16:00', 'Charla de plantel', 'Fecha 14', 'video', { resourceId: 'r4' }),
  event('rr10', 2, '09:00', '12:00', 'Turnos de kinesiología', '6 jugadores', 'medical', {
    resourceId: 'r5',
  }),
];

export const Resources: Story = {
  name: 'Recursos',
  args: {
    ...DEFAULT_ARGS,
    view: 'resources',
    views: ['resources', 'day', 'week'],
    events: RESOURCE_EVENTS,
    resources: RESOURCES,
    editable: true,
    overlays: false,
    height: '640px',
  },
  render: (args) => ({
    props: args,
    template: `<div class="af-story-surface">
      <af-calendar
        [events]="events"
        [exchange]="exchange" [exchangeMetaKeys]="exchangeMetaKeys"
        [view]="view"
        [views]="views"
        [anchorDate]="anchorDate"
        [timeZone]="timeZone"
        [resources]="resources"
        [editable]="editable"
        [overlays]="overlays"
        [minTime]="minTime"
        [maxTime]="maxTime"
        [height]="height"
        ariaLabel="Ocupación de instalaciones"
        (eventMoveRequest)="eventMoveRequest($event)"
        (resourceAssignRequest)="eventMoveRequest($event)"
        (eventActivate)="eventActivate($event)"
      />
    </div>`,
  }),
};

/** Aplicación de ejemplo. Cada historia controla sus datos y confirma una única operación. */
function bookingExample(mode: 'ordinary' | 'local' | 'remote' | 'office'): Story {
  const office = mode === 'office';
  const ordinary = mode === 'ordinary';
  const remote = mode === 'remote';
  return {
    args: { ...DEFAULT_ARGS, editable: true, selectable: true, createButton: true },
    render: () => {
      let next = 0;
      const types: readonly AfCalendarEventTypeDefinition[] = office
        ? [
            {
              id: 'meeting',
              label: 'Reunión',
              icon: 'calendar',
              colorToken: 'neutral',
              defaultDurationMinutes: 30,
              fields: [{ key: 'topic', label: 'Orden del día', kind: 'textarea' }],
            },
          ]
        : EVENT_TYPES;
      const resources = ordinary
        ? []
        : office
          ? [{ id: 'room', title: 'Sala de reuniones' }]
          : [
              RESOURCES[1],
              { id: 'coach', title: 'Entrenadora', subtitle: 'Lucía Torres' },
              { id: 'bands', title: 'Pulsómetros', subtitle: '10 unidades', capacity: 10 },
            ];
      const events = signal<readonly AfCalendarEvent[]>(
        ordinary
          ? [
              event('routine', 2, '08:00', '09:00', 'Rutina de fuerza', 'Grupo A', 'gym', {
                type: 'gym',
                meta: { routine: 'Piernas y core' },
              }),
              event(
                'field',
                2,
                '10:00',
                '11:30',
                'Entrenamiento táctico',
                'Plantel completo',
                'training',
                { type: 'training' },
              ),
            ]
          : office
            ? [
                event(
                  'meeting',
                  2,
                  '11:00',
                  '11:30',
                  'Revisión de entregas',
                  'Equipo de diseño',
                  'neutral',
                  { type: 'meeting', resourceId: 'room' },
                ),
              ]
            : [
                event('field', 2, '08:00', '09:00', 'Técnica individual', 'Cancha 2', 'training', {
                  type: 'training',
                  assignments: [
                    { resourceId: 'r2', quantity: 1 },
                    { resourceId: 'coach', quantity: 1 },
                  ],
                }),
                event(
                  'gym',
                  2,
                  '10:30',
                  '11:00',
                  'Entrenamiento de fuerza',
                  '6 pulsómetros',
                  'gym',
                  { type: 'training', assignments: [{ resourceId: 'bands', quantity: 6 }] },
                ),
              ],
      );
      const state = signal<AfCalendarBookingState | undefined>(undefined);
      const options = ordinary
        ? undefined
        : {
            mode: remote ? 'remote' : 'local',
            holds: remote,
            types: [office ? 'meeting' : 'training'],
          };
      const supply = computed(() =>
        remote
          ? undefined
          : {
              mode: 'local',
              timeZone: TIME_ZONE,
              events: events(),
              start: WEEK[0] + 'T00:00',
              end: '2026-08-17T00:00',
              blocks: office
                ? []
                : [{ resourceId: 'coach', start: ANCHOR + 'T12:00', end: ANCHOR + 'T13:00' }],
            },
      );
      function save({ draft, eventId }: AfCalendarEventSaveIntent) {
        const existing = events().find((item) => item.id === eventId);
        const updated: AfCalendarEvent = {
          ...existing,
          id: eventId ?? 'new-' + ++next,
          date: draft.date,
          kind: draft.kind,
          start: draft.start,
          end: draft.end,
          endDate: draft.endDate,
          title: draft.title,
          resourceId: draft.resourceId,
          assignments: draft.assignments,
          meta: draft.values,
          type: draft.typeId,
          colorToken: types.find((t) => t.id === draft.typeId)?.colorToken ?? 'neutral',
        };
        events.update((list) => [...list.filter((item) => item.id !== eventId), updated]);
      }
      function remove(id: string) {
        events.update((list) => list.filter((item) => item.id !== id));
      }
      let rejectOnce = remote;
      function book(request: AfCalendarBookingRequest) {
        const { requestId, action } = request;
        if (action === 'release') state.set({ requestId, status: 'released' });
        else if (action === 'hold')
          state.set({
            requestId,
            status: 'held',
            holdId: 'demo-' + requestId,
            expiresAt: Date.now() + 60000,
          });
        else if (rejectOnce && !request.holdId && action !== 'cancel') {
          rejectOnce = false;
          state.set({
            requestId,
            status: 'rejected',
            message: 'Otro equipo acaba de reservar. Revisa la selección y vuelve a intentarlo.',
          });
        } else {
          if (action === 'cancel') remove(request.eventId!);
          else save(request);
          state.set({ requestId, status: 'confirmed' });
        }
      }
      return {
        props: {
          events,
          resources,
          types,
          options,
          state,
          supply,
          save,
          book,
          remote,
          remove,
          anchor: ANCHOR,
          bookingTimeZone: TIME_ZONE,
          initial: ordinary || office ? 'day' : 'resources',
          views: ordinary ? ['day', 'week', 'agenda'] : ['resources', 'day', 'week', 'agenda'],
        },
        template: `<div class="af-story-surface">
          <af-calendar [timeZone]="bookingTimeZone" [anchorDate]="anchor" [view]="initial" [views]="views"
            [events]="events()" [eventTypes]="types" [resources]="resources" [booking]="options"
            [editable]="true" [createButton]="true" [selectable]="true" [nowIndicator]="false"
            demoAvailability #reads="demoAvailability" [availability]="remote ? reads.availability() : supply()"
            [bookingState]="state()"
            (bookingRequest)="book($event)" (eventSave)="save($event)" (eventDelete)="remove($event.eventId)"
            height="680px">
            <ng-template afCalendarEditorFields="gym" let-draft let-setField="setField">
              <af-input label="Rutina" [value]="'' + (draft.values['routine'] ?? '')"
                (valueChange)="setField('routine',$event)" />
              <af-input label="Atletas" type="number" [value]="'' + (draft.values['athletes'] ?? '')"
                (valueChange)="setField('athletes',+$event)" />
            </ng-template>
          </af-calendar>
        </div>`,
      };
    },
  };
}

export const GeneralEvents: Story = {
  ...bookingExample('ordinary'),
  name: 'Actividades · Rutinas y entrenamientos',
};
export const LocalBooking: Story = {
  ...bookingExample('local'),
  name: 'Reservas · Capacidad local',
};
export const RemoteBooking: Story = {
  ...bookingExample('remote'),
  name: 'Reservas · Retención y conflicto remoto',
};
export const OfficeBooking: Story = {
  ...bookingExample('office'),
  name: 'Reservas · Sala de reuniones',
};

// Rango compartido en escritorio y móvil para editar y desplazar la misma actividad.
const interactionEvents = [event('e2', 2, '09:30', '11:00', 'Entrenamiento de campo', 'Cancha 1', 'training')];

export const TouchReschedule: Story = {
  name: 'Reprogramar sin arrastrar',
  args: { ...Editable.args, events: interactionEvents, view: 'day', anchorDate: '2026-08-12' },
  render: Editable.render,
  parameters: {
    docs: { description: { story: 'En móvil toca la actividad y elige Reprogramar. Cambia el inicio o la duración y guarda. Con teclado usa F2 sobre la actividad.' } },
  },
};

export const EventDetail: Story = {
  name: 'Detalle del evento',
  args: { ...DEFAULT_ARGS, events: interactionEvents, editable: true },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Entrenamiento de campo/ }));

    const dialog = await canvas.findByRole('dialog');
    await expect(dialog).toBeTruthy();
    await expect(dialog.textContent).toContain('Mié 12 de agosto');
  },
};

export const EventEditor: Story = {
  name: 'Detalle y editor',
  args: { ...DEFAULT_ARGS, events: interactionEvents, editable: true },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Entrenamiento de campo/ }));
    await userEvent.click(await canvas.findByRole('button', { name: /Editar/ }));
    await userEvent.click(canvas.getByRole('button', { name: /Guardar/ }));

    await expect(args.eventSave).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'e2',
        draft: expect.objectContaining({ title: 'Entrenamiento de campo' }),
      }),
    );
  },
};

export const CreateFromToolbar: Story = {
  name: 'Crear desde la toolbar',
  args: { ...DEFAULT_ARGS, events: interactionEvents, editable: true, selectable: true, createButton: true },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Crear$/ }));

    const dialog = await canvas.findByRole('dialog');
    await expect(dialog.textContent).toContain('Nueva actividad');
  },
};

export const KeyboardMove: Story = {
  name: 'Mover sin arrastrar',
  args: { ...DEFAULT_ARGS, events: interactionEvents, editable: true, overlays: false },
  play: async ({ args, canvas }) => {
    const block = canvas.getByRole('button', { name: /Entrenamiento de campo/ });
    block.focus();

    // Enter entra en modo mover; las flechas desplazan; Enter confirma.
    await userEvent.keyboard('{Enter}{ArrowDown}{ArrowRight}{Enter}');

    await expect(args.eventMoveRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        origin: 'keyboard',
        proposedInterval: expect.objectContaining({
          start: '2026-08-13T09:45',
          end: '2026-08-13T11:15',
        }),
      }),
    );
    // El foco no se pierde tras la mutación.
    await waitFor(() => expect(canvas.getByRole('button', { name: /Entrenamiento de campo/ })).toHaveFocus());
  },
};

export const KeyboardMoveCancelled: Story = {
  name: 'Escape revierte',
  args: { ...DEFAULT_ARGS, events: interactionEvents, editable: true, overlays: false },
  play: async ({ args, canvas }) => {
    canvas.getByRole('button', { name: /Entrenamiento de campo/ }).focus();
    await userEvent.keyboard('{Enter}{ArrowDown}{Escape}');

    await expect(args.eventMoveRequest).not.toHaveBeenCalled();
    await expect(args.interactionCancel).toHaveBeenCalledWith({
      reason: 'escape',
      eventId: 'e2',
    });
  },
};

export const RecurrenceScope: Story = {
  name: 'Serie recurrente',
  args: {
    ...DEFAULT_ARGS,
    editable: true,
    overlays: false,
    events: interactionEvents.map((item) =>
      item.id === 'e2'
        ? { ...item, seriesId: 'serie-microciclo', occurrenceId: 'serie-microciclo-12' }
        : item,
    ),
  },
  play: async ({ args, canvas }) => {
    canvas.getByRole('button', { name: /Entrenamiento de campo/ }).focus();
    await userEvent.keyboard('{Enter}{ArrowDown}{Enter}');

    // Una ocurrencia de serie no se mueve sin saber el alcance.
    await expect(args.eventMoveRequest).not.toHaveBeenCalled();
    await expect(args.recurrenceScopeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ scopes: ['this', 'this-and-following', 'all'] }),
    );
  },
};

export const KeyboardNavigation: Story = {
  name: 'Navegación por teclado',
  args: { ...DEFAULT_ARGS, views: ['week', 'day', 'month'] },
  play: async ({ args, canvas, canvasElement }) => {
    const mobile = !!canvasElement.querySelector('af-calendar-mobile');
    await userEvent.click(canvas.getByRole('button', { name: 'Siguiente' }));
    await expect(args.anchorDateChange).toHaveBeenCalledWith(mobile ? '2026-08-15' : '2026-08-19');
    await expect(args.visibleRangeChange).toHaveBeenCalledWith(
      expect.objectContaining(mobile
        ? { start: '2026-08-15', end: '2026-08-18' }
        : { start: '2026-08-17', end: '2026-08-24' }),
    );

    await userEvent.click(canvas.getByRole('button', { name: /Mes/ }));
    await expect(args.viewChange).toHaveBeenCalledWith('month');
  },
};
