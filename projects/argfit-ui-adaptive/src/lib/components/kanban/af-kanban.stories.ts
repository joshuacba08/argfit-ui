import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { AF_KANBAN_DEFAULT_EMPTY_STATE } from '@argfit-ui/core';

import type {
  AfKanbanCard,
  AfKanbanEmptyState,
  AfKanbanLabels,
  AfKanbanMoveEvent,
} from '@argfit-ui/core';

import { AfKanbanComponent } from './af-kanban.component';

/**
 * Host con estado, porque el tablero no lo tiene.
 *
 * `cardMove` es una intención: el tablero propone la lista nueva y espera que
 * la aplicación la acepte. Con un spy por respuesta nada se mueve nunca, que
 * era lo que documentaban estas historias — y lo que escondía que la tarjeta
 * cambiaba de lugar de un salto.
 */
@Component({
  selector: 'af-kanban-story-host',
  imports: [AfKanbanComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-kanban
    [title]="title()"
    [columns]="columns()"
    [cards]="board()"
    [filters]="filters()"
    [activeFilter]="activeFilter()"
    [density]="density()"
    [labels]="labels()"
    [emptyState]="emptyState()"
    [animateMoves]="animateMoves()"
    [allowReorder]="allowReorder()"
    [allowCrossColumnMove]="allowCrossColumnMove()"
    [readonly]="readonly()"
    [disabled]="disabled()"
    (cardMove)="onMove($event)"
    (cardClick)="cardClick()($event)"
    (addCard)="addCard()($event)"
    (filterChange)="activeFilter.set($event.filterId); filterChange()($event)"
  />`,
})
class AfKanbanStoryHost {
  readonly title = input<string>();
  readonly columns = input<readonly unknown[]>([]);
  readonly cards = input<readonly AfKanbanCard[]>([]);
  readonly filters = input<readonly unknown[]>([]);
  readonly density = input('comfortable');
  readonly labels = input<AfKanbanLabels | undefined>(undefined);
  readonly emptyState = input<AfKanbanEmptyState>(AF_KANBAN_DEFAULT_EMPTY_STATE);
  readonly animateMoves = input(true);
  readonly allowReorder = input(true);
  readonly allowCrossColumnMove = input(true);
  readonly readonly = input(false);
  readonly disabled = input(false);
  readonly initialFilter = input<string | undefined>(undefined);
  readonly cardMove = input<(event: AfKanbanMoveEvent) => void>(() => undefined);
  readonly cardClick = input<(event: unknown) => void>(() => undefined);
  readonly addCard = input<(event: unknown) => void>(() => undefined);
  readonly filterChange = input<(event: unknown) => void>(() => undefined);

  protected readonly activeFilter = signal<string | undefined>(undefined);
  private readonly moved = signal<readonly AfKanbanCard[] | null>(null);
  protected readonly board = () => this.moved() ?? this.cards();

  protected onMove(event: AfKanbanMoveEvent): void {
    this.moved.set(event.cards);
    this.cardMove()(event);
  }
}

const meta: Meta<AfKanbanComponent> = {
  title: 'Data/Kanban',
  component: AfKanbanComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfKanban',
      useWhen: ['Para visualizar trabajo que avanza entre estados discretos.'],
      avoidWhen: ['Para ordenar una sola colección lineal; usa AfOrderList.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-bg-surface","--af-border"],
      related: ["AfOrderList","AfDataView"],
    },
    docs: { description: { component: 'Tablero adaptativo de columnas y tarjetas con reordenamiento y eventos semánticos. Usá labels para personalizar acciones y contador, y emptyState para la columna vacía. El pie usa los datos de la tarjeta o el slot afKanbanCardFooter.' } },
  },
  argTypes: {
    labels: { control: 'object' },
    emptyState: { control: 'object' },
    density: { control: 'select', options: ['compact', 'comfortable'] },
    allowReorder: { control: 'boolean', description: 'Permite reordenar dentro de la columna.' },
    allowCrossColumnMove: { control: 'boolean', description: 'Permite mover entre columnas.' },
    readonly: { control: 'boolean' },
    disabled: { control: 'boolean' },
    activeFilter: {
      control: 'text',
      description: 'Categoría visible. Los movimientos se resuelven contra lo que queda en pantalla.',
    },
    cardMove: { action: 'cardMove', description: 'Intención de mover, con el tablero ya reordenado.' },
    animateMoves: {
      control: 'boolean',
      description: 'Anima el recorrido de la tarjeta al cambiar de lugar o de columna.',
    },
    cardClick: { action: 'cardClick' },
    filterChange: { action: 'filterChange' },
  },
  decorators: [moduleMetadata({ imports: [AfKanbanStoryHost] })],
  render: (args) => ({
    props: { ...args, defaultEmptyState: AF_KANBAN_DEFAULT_EMPTY_STATE },
    template: `<af-kanban-story-host
      [title]="title"
      [columns]="columns"
      [cards]="cards"
      [filters]="filters"
      [initialFilter]="activeFilter"
      [density]="density"
      [labels]="labels"
      [emptyState]="emptyState ?? defaultEmptyState"
      [animateMoves]="animateMoves"
      [allowReorder]="allowReorder"
      [allowCrossColumnMove]="allowCrossColumnMove"
      [readonly]="readonly"
      [disabled]="disabled"
      [cardClick]="cardClick"
      [cardMove]="cardMove"
      [addCard]="addCard"
      [filterChange]="filterChange"
    />`,
  }),
};

export default meta;
type Story = StoryObj<AfKanbanComponent>;

const COLUMNS = [
  { id: 'planned', label: 'Planificado', meta: '3 tareas' },
  { id: 'active', label: 'En curso', meta: '2 tareas' },
  { id: 'done', label: 'Completado', meta: '1 tarea' },
];

/** Las categorías se entrelazan para que un filtro deje huecos en el orden. */
const CARDS = [
  { id: '1', columnId: 'planned', title: 'Vídeo rival', category: 'Análisis', priority: 'medium' as const, assigneeInitials: 'AM' },
  { id: '2', columnId: 'planned', title: 'Sesión táctica', category: 'Entrenamiento', priority: 'high' as const, assigneeInitials: 'LC' },
  { id: '3', columnId: 'planned', title: 'Revisión de cargas', category: 'Análisis', priority: 'low' as const, assigneeInitials: 'SP' },
  { id: '4', columnId: 'active', title: 'Informe médico', category: 'Salud', priority: 'high' as const, assigneeInitials: 'DR' },
  { id: '5', columnId: 'active', title: 'Circuito de fuerza', category: 'Entrenamiento', priority: 'medium' as const, assigneeInitials: 'JO' },
  { id: '6', columnId: 'done', title: 'Convocatoria', category: 'Equipo', priority: 'low' as const, assigneeInitials: 'MR' },
];

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'Análisis', label: 'Análisis', count: 2 },
  { id: 'Entrenamiento', label: 'Entrenamiento', count: 2 },
];

const DEFAULT_ARGS = {
  title: 'Plan semanal',
  columns: COLUMNS,
  cards: CARDS,
  filters: FILTERS,
  activeFilter: undefined,
  density: 'comfortable' as const,
  allowReorder: true,
  allowCrossColumnMove: true,
  animateMoves: true,
  readonly: false,
  disabled: false,
  cardClick: fn(),
  cardMove: fn(),
  filterChange: fn(),
};

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('6 tarjetas')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Nueva tarjeta' })).toBeVisible();
  },
  args: DEFAULT_ARGS,
};

export const Filtered: Story = {
  name: 'Con un filtro activo',
  /**
   * Los movimientos se resuelven contra lo que está en pantalla.
   *
   * Con «Análisis» activo, subir «Revisión de cargas» la deja sobre «Vídeo
   * rival», que es la tarjeta que se ve encima. Contra el orden completo se
   * intercambiaba con una tarjeta oculta y el tablero no cambiaba: el botón
   * parecía no hacer nada. Las ocultas se quedan en su lugar del tablero.
   */
  args: { ...DEFAULT_ARGS, activeFilter: 'Análisis' },
};

export const ReorderDisabled: Story = {
  name: 'Sin reordenar',
  /**
   * Con `allowReorder` apagado la lista deja de ordenarse al arrastrar.
   *
   * Antes la tarjeta se animaba hasta su posición nueva y volvía de un salto
   * al soltar, porque el movimiento se descartaba recién al final.
   */
  args: { ...DEFAULT_ARGS, allowReorder: false },
};

export const CrossColumnDisabled: Story = {
  name: 'Sin mover entre columnas',
  /**
   * Con `allowCrossColumnMove` apagado las columnas dejan de estar conectadas,
   * así que la tarjeta ni siquiera se puede soltar fuera de la suya. Antes el
   * tablero ofrecía el hueco en la otra columna y después lo rechazaba.
   */
  args: { ...DEFAULT_ARGS, allowCrossColumnMove: false },
};

export const WithoutAnimation: Story = {
  name: 'Sin animación',
  /**
   * El mismo tablero con `animateMoves` apagado, para comparar.
   *
   * La tarjeta cambia de lugar de un fotograma al siguiente: el resultado es
   * correcto, pero no hay forma de seguir con la vista cuál se movió ni desde
   * dónde. Es también lo que ve quien pidió `prefers-reduced-motion`.
   */
  args: { ...DEFAULT_ARGS, animateMoves: false },
};

export const Readonly: Story = {
  name: 'Solo lectura',
  /** El tablero se lee completo; ningún control de movimiento queda activo. */
  args: { ...DEFAULT_ARGS, readonly: true },

export const TextosPersonalizados: Story = {
  name: 'Textos personalizados',
  /**
   * `labels` y `emptyState` cambian las acciones, el contador y la columna
   * vacía sin tocar el componente: el tablero no sabe si lo que ordena son
   * tarjetas, rutinas o partidos.
   */
  args: {
    ...DEFAULT_ARGS,
    columns: [
      { id: 'planned', label: 'Planificado' },
      { id: 'active', label: 'En curso' },
    ],
    cards: [{ id: '1', columnId: 'planned', title: 'Fuerza de piernas', metricLabel: '3 series' }],
    filters: [],
    labels: { addBoard: 'Nueva rutina', addColumn: 'Agregar rutina', cardSingular: 'rutina', cardPlural: 'rutinas' },
    emptyState: { title: 'Sin rutinas' },
    addCard: fn(),
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('1 rutina')).toBeVisible();
    await expect(canvas.getByText('Sin rutinas')).toBeVisible();
    await expect(canvas.getByText('3 series')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Nueva rutina' }));
    await expect(args.addCard).toHaveBeenCalledWith(expect.objectContaining({ trigger: 'board' }));
  },
};
};
