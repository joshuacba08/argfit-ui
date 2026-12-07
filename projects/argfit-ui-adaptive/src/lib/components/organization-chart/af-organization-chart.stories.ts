import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import type {
  AfOrganizationChartExpandedIds,
  AfOrganizationChartNode,
  AfOrganizationChartSelectedIds,
} from '@argfit-ui/core';

import { AfOrganizationChartComponent } from './af-organization-chart.component';

/**
 * Host con estado, porque el organigrama no lo tiene.
 *
 * `expandedIds` y `selectedIds` entran por input y el componente sólo propone
 * el siguiente. Con un spy por respuesta nada se abre y nada se elige nunca,
 * que era lo que documentaban estas historias — y lo que escondía que la
 * jerarquía no se anunciaba, que había dos paradas de Tab por persona y que un
 * nodo bloqueado desaparecía del recorrido del teclado.
 */
@Component({
  selector: 'af-organization-chart-story-host',
  imports: [AfOrganizationChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-organization-chart
    [nodes]="nodes()"
    [expandedIds]="expansion()"
    [selectedIds]="selection()"
    [selectionMode]="selectionMode()"
    [density]="density()"
    [disabled]="disabled()"
    [loading]="loading()"
    [emptyTitle]="emptyTitle()"
    [emptyDescription]="emptyDescription()"
    [ariaLabel]="ariaLabel()"
    (expandedChange)="onExpanded($event)"
    (selectionChange)="onSelection($event)"
    (nodePressed)="nodePressed()($event)"
  />`,
})
class AfOrganizationChartStoryHost {
  readonly nodes = input<readonly AfOrganizationChartNode[]>([]);
  readonly expandedIds = input<AfOrganizationChartExpandedIds>([]);
  readonly selectedIds = input<AfOrganizationChartSelectedIds>([]);
  readonly selectionMode = input('single');
  readonly density = input('comfortable');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly emptyTitle = input('Sin estructura');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Estructura deportiva');
  readonly expandedChange = input<(ids: AfOrganizationChartExpandedIds) => void>(() => undefined);
  readonly selectionChange = input<(ids: AfOrganizationChartSelectedIds) => void>(() => undefined);
  readonly nodePressed = input<(node: AfOrganizationChartNode) => void>(() => undefined);

  private readonly opened = signal<AfOrganizationChartExpandedIds | null>(null);
  private readonly picked = signal<AfOrganizationChartSelectedIds | null>(null);

  protected readonly expansion = () => this.opened() ?? this.expandedIds();
  protected readonly selection = () => this.picked() ?? this.selectedIds();

  protected onExpanded(ids: AfOrganizationChartExpandedIds): void {
    this.opened.set(ids);
    this.expandedChange()(ids);
  }

  protected onSelection(ids: AfOrganizationChartSelectedIds): void {
    this.picked.set(ids);
    this.selectionChange()(ids);
  }
}

const meta: Meta<AfOrganizationChartComponent> = {
  title: 'Data/OrganizationChart',
  component: AfOrganizationChartComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfOrganizationChart',
      useWhen: ['Para visualizar relaciones de dependencia entre personas o unidades.'],
      avoidWhen: ['Para una jerarquía genérica de archivos o categorías; usa AfTree.'],
      platforms: ['desktop', 'mobile'],
      tokens: ['--af-bg-surface', '--af-border'],
      related: ['AfTree', 'AfAvatar'],
    },
    docs: {
      description: {
        component:
          'Jerarquía organizativa expandible y seleccionable con representación adaptativa. Es un `tree`: cada nodo lleva su nivel en `aria-level`, su estado en `aria-expanded` y `aria-selected`, y se llama con el nombre y el cargo de la persona, no con el de todo su equipo. El organigrama entero es una sola parada de Tab y se recorre con las flechas. `expandedChange` y `selectionChange` son intenciones: el componente propone el siguiente estado y espera que la aplicación lo acepte.',
      },
    },
  },
  argTypes: {
    selectionMode: { control: 'select', options: ['none', 'single', 'multiple'] },
    density: { control: 'select', options: ['compact', 'comfortable'] },
    disabled: { control: 'boolean' },
    loading: { control: 'boolean' },
    expandedChange: { action: 'expandedChange', description: 'Intención de abrir o cerrar un equipo.' },
    selectionChange: { action: 'selectionChange' },
    nodePressed: { action: 'nodePressed' },
  },
  decorators: [moduleMetadata({ imports: [AfOrganizationChartStoryHost] })],
  render: (args) => ({
    props: args,
    template: `<af-organization-chart-story-host
      [nodes]="nodes"
      [expandedIds]="expandedIds"
      [selectedIds]="selectedIds"
      [selectionMode]="selectionMode"
      [density]="density"
      [disabled]="disabled"
      [loading]="loading"
      [emptyTitle]="emptyTitle"
      [emptyDescription]="emptyDescription"
      [expandedChange]="expandedChange"
      [selectionChange]="selectionChange"
      [nodePressed]="nodePressed"
    />`,
  }),
};

export default meta;
type Story = StoryObj<AfOrganizationChartComponent>;

const NODES: readonly AfOrganizationChartNode[] = [
  {
    id: 'director',
    label: 'Andrea Morales',
    title: 'Directora deportiva',
    description: 'Coordina microciclos, evaluación y staff médico.',
    meta: '3 unidades',
    avatarLabel: 'AM',
    badge: { label: 'Activa', tone: 'success' },
    children: [
      {
        id: 'coach',
        label: 'Laura Castillo',
        title: 'Entrenadora',
        avatarLabel: 'LC',
        children: [
          { id: 'assistant', label: 'Marta Ruiz', title: 'Asistente', avatarLabel: 'MR' },
          { id: 'analyst', label: 'Nadia Pérez', title: 'Analista', avatarLabel: 'NP' },
        ],
      },
      { id: 'medical', label: 'Elena Torres', title: 'Responsable médica', avatarLabel: 'ET' },
    ],
  },
];

const DEFAULT_ARGS = {
  nodes: NODES,
  expandedIds: ['director', 'coach'],
  selectedIds: ['coach'],
  selectionMode: 'single' as const,
  density: 'comfortable' as const,
  disabled: false,
  loading: false,
  emptyTitle: 'Sin estructura',
  emptyDescription: undefined,
  expandedChange: fn(),
  selectionChange: fn(),
  nodePressed: fn(),
};

export const Default: Story = {
  args: DEFAULT_ARGS,
  play: async ({ canvas }) => {
    // Cerrar de verdad un equipo y comprobar que su gente deja de verse: la
    // historia anterior tenía un spy por respuesta y nada se cerraba nunca.
    const coach = canvas.getByRole('treeitem', { name: 'Laura Castillo, Entrenadora' });
    await expect(coach).toHaveAttribute('aria-level', '2');
    await expect(canvas.getAllByRole('treeitem')).toHaveLength(5);

    coach.focus();
    await userEvent.keyboard('{ArrowLeft}');

    // Cerrado el equipo de Laura, su asistente y su analista dejan de verse.
    await expect(canvas.getAllByRole('treeitem')).toHaveLength(3);
    await expect(coach).toHaveAttribute('aria-expanded', 'false');
  },
};

export const OneTabStop: Story = {
  name: 'Una sola parada de Tab',
  args: DEFAULT_ARGS,
  /**
   * El organigrama se recorre con flechas y entero es una parada de Tab. Antes
   * había un botón tabulable por persona y otro de toggle por cada una con
   * equipo: treinta personas eran sesenta Tabs para pasar de largo.
   */
  play: async ({ canvas }) => {
    const tabbable = canvas.getAllByRole('treeitem').filter((item) => item.tabIndex >= 0);
    await expect(tabbable).toHaveLength(1);

    tabbable[0]!.focus();
    await userEvent.keyboard('{ArrowDown}');

    await expect(document.activeElement).toHaveAttribute('role', 'treeitem');
    await expect(document.activeElement).not.toBe(tabbable[0]);
  },
};

export const LockedNode: Story = {
  name: 'Con una persona bloqueada',
  /**
   * Un nodo con `disabled` no se elige ni se abre, pero sigue en el recorrido:
   * se anuncia con `aria-disabled` y las flechas no lo saltan. Antes llevaba el
   * `disabled` nativo, el navegador lo sacaba del foco y quien usa el teclado
   * no se enteraba de que la persona estaba en el organigrama.
   *
   * Que un nodo bloqueado no se abra deja a su equipo fuera del alcance del
   * teclado, así que la aplicación que necesite mostrarlo tiene que dejarlo
   * expandido desde `expandedIds`, como está acá.
   */
  args: {
    ...DEFAULT_ARGS,
    selectionMode: 'multiple',
    nodes: [
      {
        ...NODES[0]!,
        children: [
          { ...NODES[0]!.children![0]!, disabled: true, badge: { label: 'De licencia', tone: 'warning' } },
          NODES[0]!.children![1]!,
        ],
      },
    ],
  },
};

export const MultipleSelection: Story = {
  name: 'Selección múltiple',
  args: { ...DEFAULT_ARGS, selectionMode: 'multiple', selectedIds: ['assistant', 'medical'] },
};

export const NoSelection: Story = {
  name: 'Sólo lectura',
  /**
   * Sin selección el nodo no anuncia `aria-selected`: declarar el estado en
   * algo que no se puede elegir dice que hay una elección que no existe.
   */
  args: { ...DEFAULT_ARGS, selectionMode: 'none', selectedIds: [] },
};

export const Collapsed: Story = {
  name: 'Todo cerrado',
  /**
   * Con todo cerrado sólo se ve la raíz, y la flecha derecha abre su equipo.
   */
  args: { ...DEFAULT_ARGS, expandedIds: [], selectedIds: [] },
};

export const Loading: Story = {
  name: 'Cargando',
  args: { ...DEFAULT_ARGS, nodes: [], loading: true },
};

export const Empty: Story = {
  args: {
    ...DEFAULT_ARGS,
    nodes: [],
    emptyTitle: 'Sin estructura definida',
    emptyDescription: 'Añade la primera unidad organizativa.',
  },
};
