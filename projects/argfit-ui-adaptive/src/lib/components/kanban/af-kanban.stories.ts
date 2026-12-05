import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { AF_KANBAN_DEFAULT_EMPTY_STATE } from '@argfit-ui/core';

import { AfKanbanComponent } from './af-kanban.component';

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
    allowReorder: { control: 'boolean' },
    allowCrossColumnMove: { control: 'boolean' },
  },
  render: (args) => ({
    props: { ...args, defaultEmptyState: AF_KANBAN_DEFAULT_EMPTY_STATE },
    template: `<af-kanban [title]="title" [columns]="columns" [cards]="cards" [density]="density" [labels]="labels" [emptyState]="emptyState ?? defaultEmptyState" [allowReorder]="allowReorder" [allowCrossColumnMove]="allowCrossColumnMove" [readonly]="readonly" (cardClick)="cardClick($event)" (cardMove)="cardMove($event)" (addCard)="addCard($event)" />`,
  }),
};

export default meta;
type Story = StoryObj<AfKanbanComponent>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('4 tarjetas')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Nueva tarjeta' })).toBeVisible();
    await expect(canvas.queryByText('Workflow')).not.toBeInTheDocument();
  },
  args: {
    title: 'Plan semanal',
    columns: [{ id: 'planned', label: 'Planificado', meta: '2 tareas' }, { id: 'active', label: 'En curso', meta: '1 tarea' }, { id: 'done', label: 'Completado', meta: '1 tarea' }],
    cards: [{ id: '1', columnId: 'planned', title: 'Vídeo rival', category: 'Análisis', priority: 'medium', assigneeInitials: 'AM' }, { id: '2', columnId: 'planned', title: 'Sesión táctica', category: 'Entrenamiento', priority: 'high', assigneeInitials: 'LC' }, { id: '3', columnId: 'active', title: 'Informe médico', category: 'Salud', priority: 'high', assigneeInitials: 'DR' }, { id: '4', columnId: 'done', title: 'Convocatoria', category: 'Equipo', priority: 'low', assigneeInitials: 'MR' }],
    allowReorder: true,
    allowCrossColumnMove: true,
    addCard: fn(),
    cardClick: fn(),
    cardMove: fn(),
  },
};

export const Readonly: Story = {
  args: { ...Default.args, readonly: true },
};

export const TextosPersonalizados: Story = {
  args: {
    ...Default.args,
    columns: [
      { id: 'planned', label: 'Planificado' },
      { id: 'active', label: 'En curso' },
    ],
    cards: [{ id: '1', columnId: 'planned', title: 'Fuerza de piernas', metricLabel: '3 series' }],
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
