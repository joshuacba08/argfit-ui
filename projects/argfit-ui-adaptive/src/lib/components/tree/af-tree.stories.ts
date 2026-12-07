import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import type {
  AfTreeExpandedIds,
  AfTreeNode,
  AfTreeSelectedIds,
  AfTreeSelectionMode,
} from '@argfit-ui/core';

import { AfTreeComponent } from './af-tree.component';

/**
 * Host con estado, porque el árbol no lo tiene.
 *
 * `expandedChange` y `selectionChange` son intenciones: el árbol propone y
 * espera que la aplicación lo acepte. Con un spy por respuesta nada se abre ni
 * se elige nunca, que era lo que documentaban estas historias — y lo que
 * escondía que el árbol no armaba una jerarquía legible y que cada nodo era una
 * parada de Tab.
 */
@Component({
  selector: 'af-tree-story-host',
  imports: [AfTreeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-tree
    [nodes]="nodes()"
    [expandedIds]="expanded()"
    [selectedIds]="selection()"
    [selectionMode]="selectionMode()"
    [density]="density()"
    [disabled]="disabled()"
    [loading]="loading()"
    [error]="error()"
    (expandedChange)="onExpanded($event)"
    (selectionChange)="onSelection($event)"
  />`,
})
class AfTreeStoryHost {
  readonly nodes = input<readonly AfTreeNode[]>([]);
  readonly expandedIds = input<AfTreeExpandedIds>([]);
  readonly selectedIds = input<AfTreeSelectedIds>([]);
  readonly selectionMode = input<AfTreeSelectionMode>('single');
  readonly density = input('comfortable');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly error = input<string | undefined>(undefined);
  readonly expandedChange = input<(ids: AfTreeExpandedIds) => void>(() => undefined);
  readonly selectionChange = input<(ids: AfTreeSelectedIds) => void>(() => undefined);

  private readonly opened = signal<AfTreeExpandedIds | null>(null);
  private readonly picked = signal<AfTreeSelectedIds | null>(null);

  protected readonly expanded = () => this.opened() ?? this.expandedIds();
  protected readonly selection = () => this.picked() ?? this.selectedIds();

  protected onExpanded(ids: AfTreeExpandedIds): void {
    this.opened.set(ids);
    this.expandedChange()(ids);
  }

  protected onSelection(ids: AfTreeSelectedIds): void {
    this.picked.set(ids);
    this.selectionChange()(ids);
  }
}

const meta: Meta<AfTreeComponent> = {
  title: 'Data/Tree',
  component: AfTreeComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfTree',
      useWhen: ['Para explorar categorías, carpetas o relaciones padre-hijo.'],
      avoidWhen: ['Para jerarquías con varias columnas comparables; usa AfTreeTable.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-bg-surface","--af-border"],
      related: ["AfTreeTable","AfOrganizationChart"],
    },
    docs: {
      description: {
        component:
          'Árbol jerárquico expandible y seleccionable con estados adaptativos. El árbol entero es una sola parada de Tab y se recorre con flechas: cada nodo es un `treeitem` que declara su nivel y su posición, y el subárbol que abre cuelga de él. `expandedIds` recuerda los subárboles colapsados, pero no arrastra ids que ya no están en `nodes`.',
      },
    },
  },
  argTypes: {
    selectionMode: { control: 'select', options: ['none', 'single', 'multiple'] },
    density: { control: 'select', options: ['compact', 'comfortable'] },
    disabled: { control: 'boolean' },
    loading: { control: 'boolean' },
    expandedChange: { action: 'expandedChange', description: 'Intención de abrir o cerrar, con los ids ya limpios.' },
    selectionChange: { action: 'selectionChange' },
  },
  decorators: [moduleMetadata({ imports: [AfTreeStoryHost] })],
  render: (args) => ({
    props: args,
    template: `<af-tree-story-host
      [nodes]="nodes"
      [expandedIds]="expandedIds"
      [selectedIds]="selectedIds"
      [selectionMode]="selectionMode"
      [density]="density"
      [disabled]="disabled"
      [loading]="loading"
      [error]="error"
      [expandedChange]="expandedChange"
      [selectionChange]="selectionChange"
    />`,
  }),
};

export default meta;
type Story = StoryObj<AfTreeComponent>;

const NODES: readonly AfTreeNode[] = [
  {
    id: 'first-team',
    label: 'Primer equipo',
    icon: 'users',
    children: [
      {
        id: 'goalkeepers',
        label: 'Porteras',
        children: [{ id: 'player-1', label: 'Sofía Martínez', meta: 'Dorsal 1' }],
      },
      {
        id: 'defenders',
        label: 'Defensas',
        children: [{ id: 'player-4', label: 'Lucía Gómez', meta: 'Dorsal 4' }],
      },
    ],
  },
  { id: 'academy', label: 'Cantera' },
];

const DEFAULT_ARGS = {
  nodes: NODES,
  expandedIds: ['first-team', 'goalkeepers'],
  selectedIds: ['player-1'],
  selectionMode: 'single' as const,
  density: 'comfortable' as const,
  disabled: false,
  loading: false,
  error: undefined,
  expandedChange: fn(),
  selectionChange: fn(),
};

export const Default: Story = {
  args: DEFAULT_ARGS,
  play: async ({ canvas }) => {
    // Abrir de verdad con el teclado, y comprobar que el nodo quedó abierto: la
    // historia anterior tenía un spy por respuesta y nada se abría nunca.
    const defenders = canvas.getByRole('treeitem', { name: /Defensas/ });
    await expect(defenders).toHaveAttribute('aria-expanded', 'false');

    defenders.focus();
    await userEvent.keyboard('{ArrowRight}');

    await expect(canvas.getByRole('treeitem', { name: /Defensas/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(canvas.getByRole('treeitem', { name: /Lucía Gómez/ })).toBeVisible();
  },
};

export const OneTabStop: Story = {
  name: 'Una sola parada de Tab',
  /**
   * El árbol entero es una parada de Tab y se recorre con flechas: arriba y
   * abajo entre lo que se ve, derecha para abrir o bajar al primer hijo,
   * izquierda para cerrar o subir al padre.
   *
   * Antes cada nodo era tabulable, así que un árbol de treinta nodos eran
   * treinta Tabs para pasar de largo.
   */
  args: { ...DEFAULT_ARGS, expandedIds: ['first-team', 'goalkeepers', 'defenders'] },
};

export const LockedNode: Story = {
  name: 'Con una rama bloqueada',
  /**
   * Una rama con `disabled` no se abre ni se elige, pero sigue siendo navegable
   * y se anuncia como `aria-disabled`. Antes usaba el `disabled` nativo: el
   * navegador la sacaba del foco, las flechas la saltaban y quien usa el
   * teclado no se enteraba de que estaba ahí ni de que tenía hijos.
   */
  args: {
    ...DEFAULT_ARGS,
    nodes: [
      {
        ...NODES[0]!,
        children: [
          { ...(NODES[0]!.children![0]!), disabled: true, meta: 'Cerrada por el cuerpo técnico' },
          NODES[0]!.children![1]!,
        ],
      },
      NODES[1]!,
    ],
    expandedIds: ['first-team'],
    selectedIds: [],
  },
};

export const MultipleSelection: Story = {
  name: 'Selección múltiple',
  args: { ...DEFAULT_ARGS, selectionMode: 'multiple', selectedIds: ['player-1', 'academy'] },
};

export const Empty: Story = {
  name: 'Sin nodos',
  args: { ...DEFAULT_ARGS, nodes: [], emptyTitle: 'Sin categorías', emptyDescription: 'Crea la primera categoría.' },
};
