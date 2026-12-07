import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import type {
  AfDataTableColumn,
  AfTreeTableExpandedIds,
  AfTreeTableNode,
  AfTreeTableSelectedIds,
} from '@argfit-ui/core';

import { AfTreeTableComponent } from './af-tree-table.component';

/**
 * Host con estado, porque la tabla no lo tiene.
 *
 * `expandedIds` y `selectedIds` entran por input y la tabla sólo propone el
 * siguiente. Con un spy por respuesta nada se abre y nada se elige nunca, que
 * era lo que documentaban estas historias — y lo que escondía que la jerarquía
 * no se anunciaba, que había una parada de Tab por fila y que con el teclado no
 * se podía apretar una fila en móvil.
 */
@Component({
  selector: 'af-tree-table-story-host',
  imports: [AfTreeTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-tree-table
    [columns]="columns()"
    [nodes]="nodes()"
    [treeColumnKey]="treeColumnKey()"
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
class AfTreeTableStoryHost {
  readonly columns = input<readonly AfDataTableColumn[]>([]);
  readonly nodes = input<readonly AfTreeTableNode[]>([]);
  readonly treeColumnKey = input<string | undefined>(undefined);
  readonly expandedIds = input<AfTreeTableExpandedIds>([]);
  readonly selectedIds = input<AfTreeTableSelectedIds>([]);
  readonly selectionMode = input('single');
  readonly density = input('normal');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly emptyTitle = input('Sin nodos');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Estructura del club');
  readonly expandedChange = input<(ids: AfTreeTableExpandedIds) => void>(() => undefined);
  readonly selectionChange = input<(ids: AfTreeTableSelectedIds) => void>(() => undefined);
  readonly nodePressed = input<(node: AfTreeTableNode) => void>(() => undefined);

  private readonly opened = signal<AfTreeTableExpandedIds | null>(null);
  private readonly picked = signal<AfTreeTableSelectedIds | null>(null);

  protected readonly expansion = () => this.opened() ?? this.expandedIds();
  protected readonly selection = () => this.picked() ?? this.selectedIds();

  protected onExpanded(ids: AfTreeTableExpandedIds): void {
    this.opened.set(ids);
    this.expandedChange()(ids);
  }

  protected onSelection(ids: AfTreeTableSelectedIds): void {
    this.picked.set(ids);
    this.selectionChange()(ids);
  }
}

const meta: Meta<AfTreeTableComponent> = {
  title: 'Data/TreeTable',
  component: AfTreeTableComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfTreeTable',
      useWhen: ['Para comparar atributos tabulares dentro de una jerarquía.'],
      avoidWhen: ['Para una jerarquía de etiquetas sin columnas; usa AfTree.'],
      platforms: ['desktop', 'mobile'],
      tokens: ['--af-bg-surface', '--af-border'],
      related: ['AfTree', 'AfDataTable'],
    },
    docs: {
      description: {
        component:
          'Tabla jerárquica adaptativa con expansión, selección y columnas vendor-neutral. En escritorio es un `treegrid` y en móvil un `tree` de tarjetas: la fila es la unidad que recibe el foco, lleva su nivel en `aria-level` y su estado en `aria-expanded` y `aria-selected`. Toda la tabla es una sola parada de Tab y se recorre con las flechas. `expandedChange` y `selectionChange` son intenciones: la tabla propone el siguiente estado y espera que la aplicación lo acepte.',
      },
    },
  },
  argTypes: {
    selectionMode: { control: 'select', options: ['none', 'single', 'multiple'] },
    density: { control: 'select', options: ['compact', 'normal', 'comfortable'] },
    disabled: { control: 'boolean' },
    loading: { control: 'boolean' },
    expandedChange: { action: 'expandedChange', description: 'Intención de abrir o cerrar un nodo.' },
    selectionChange: { action: 'selectionChange' },
    nodePressed: { action: 'nodePressed' },
  },
  decorators: [moduleMetadata({ imports: [AfTreeTableStoryHost] })],
  render: (args) => ({
    props: args,
    template: `<af-tree-table-story-host
      [columns]="columns"
      [nodes]="nodes"
      [treeColumnKey]="treeColumnKey"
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
type Story = StoryObj<AfTreeTableComponent>;

const COLUMNS: readonly AfDataTableColumn[] = [
  { key: 'name', header: 'Equipo', mobilePriority: 'primary' },
  { key: 'players', header: 'Jugadores', align: 'end', mobilePriority: 'secondary' },
  { key: 'status', header: 'Estado', mobilePriority: 'primary' },
];

const NODES: readonly AfTreeTableNode[] = [
  {
    id: 'club',
    label: 'ArgFit FC',
    icon: 'users',
    data: { name: 'ArgFit FC', players: 48, status: 'Activo' },
    children: [
      {
        id: 'first',
        label: 'Primer equipo',
        data: { name: 'Primer equipo', players: 24, status: 'Competición' },
        children: [
          { id: 'keepers', label: 'Arqueras', data: { name: 'Arqueras', players: 3, status: 'Competición' } },
          { id: 'defence', label: 'Defensas', data: { name: 'Defensas', players: 8, status: 'Competición' } },
        ],
      },
      { id: 'academy', label: 'Cantera', data: { name: 'Cantera', players: 24, status: 'Formación' } },
    ],
  },
  { id: 'staff', label: 'Cuerpo técnico', data: { name: 'Cuerpo técnico', players: 9, status: 'Activo' } },
];

const DEFAULT_ARGS = {
  columns: COLUMNS,
  nodes: NODES,
  treeColumnKey: 'name',
  expandedIds: ['club'],
  selectedIds: ['first'],
  selectionMode: 'single' as const,
  density: 'normal' as const,
  disabled: false,
  loading: false,
  expandedChange: fn(),
  selectionChange: fn(),
  nodePressed: fn(),
};

export const Default: Story = {
  args: DEFAULT_ARGS,
  play: async ({ canvas }) => {
    // Abrir de verdad, y comprobar que la fila nueva aparece con su nivel: la
    // historia anterior tenía un spy por respuesta y nada se abría nunca.
    const first = canvas.getAllByRole('row').find((row) => row.dataset['nodeId'] === 'first')!;
    await expect(first).toHaveAttribute('aria-level', '2');
    await expect(first).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(first);
    await userEvent.keyboard('{ArrowRight}');

    const keepers = canvas.getAllByRole('row').find((row) => row.dataset['nodeId'] === 'keepers')!;
    await expect(keepers).toHaveAttribute('aria-level', '3');
  },
};

export const OneTabStop: Story = {
  name: 'Una sola parada de Tab',
  args: DEFAULT_ARGS,
  /**
   * La tabla se recorre con flechas y entera es una parada de Tab. Con una
   * parada por fila, una jerarquía de treinta nodos son treinta Tabs para pasar
   * de largo.
   */
  play: async ({ canvas }) => {
    const tabbable = canvas
      .getAllByRole('row')
      .filter((row) => row.tabIndex >= 0);

    await expect(tabbable).toHaveLength(1);

    // Entrar por esa única parada y bajar con la flecha: el foco queda en la
    // fila, no en un control de adentro.
    tabbable[0]!.focus();
    await userEvent.keyboard('{ArrowDown}');

    await expect(document.activeElement).toHaveAttribute('role', 'row');
    await expect(document.activeElement).not.toBe(tabbable[0]);
  },
};

export const LockedNode: Story = {
  name: 'Con un nodo bloqueado',
  /**
   * Un nodo con `disabled` no se elige ni se abre, pero sigue en el recorrido:
   * se anuncia con `aria-disabled` y las flechas no lo saltan. Antes el botón
   * llevaba el `disabled` nativo, el navegador lo sacaba del foco y quien usa
   * el teclado no se enteraba de que la fila existía ni de que tenía hijos.
   *
   * Que un nodo bloqueado no se abra deja su subárbol fuera del alcance del
   * teclado, así que la aplicación que necesite mostrarlo tiene que dejarlo
   * expandido desde `expandedIds`, como está acá.
   */
  args: {
    ...DEFAULT_ARGS,
    selectionMode: 'multiple',
    expandedIds: ['club', 'first'],
    nodes: [
      {
        ...NODES[0]!,
        children: [
          { ...NODES[0]!.children![0]!, disabled: true, badge: { label: 'Cerrado', tone: 'warning' } },
          NODES[0]!.children![1]!,
        ],
      },
      NODES[1]!,
    ],
  },
};

export const MultipleSelection: Story = {
  name: 'Selección múltiple',
  args: {
    ...DEFAULT_ARGS,
    selectionMode: 'multiple',
    expandedIds: ['club', 'first'],
    selectedIds: ['keepers', 'academy'],
  },
};

export const NoSelection: Story = {
  name: 'Sólo lectura',
  /**
   * Sin selección la fila no anuncia `aria-selected`: declarar el estado en
   * algo que no se puede elegir dice que hay una elección que no existe.
   */
  args: { ...DEFAULT_ARGS, selectionMode: 'none', selectedIds: [] },
};

export const Loading: Story = {
  name: 'Cargando',
  /**
   * El esqueleto necesita las columnas para saber cuántas celdas dibujar:
   * `columns` es obligatorio también mientras no hay datos.
   */
  args: { ...DEFAULT_ARGS, nodes: [], loading: true },
};

export const Empty: Story = {
  name: 'Sin nodos',
  args: {
    ...DEFAULT_ARGS,
    nodes: [],
    emptyTitle: 'Sin estructura cargada',
    emptyDescription: 'Importá el plantel para ver la jerarquía del club.',
  },
};
