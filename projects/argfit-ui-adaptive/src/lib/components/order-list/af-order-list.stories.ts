import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import type {
  AfOrderListItem,
  AfOrderListReorderChange,
  AfOrderListSelectedIds,
} from '@argfit-ui/core';

import { AfOrderListComponent } from './af-order-list.component';

/**
 * Host con estado, porque la lista no lo tiene.
 *
 * `reorderChange` es una intención: la lista propone el orden nuevo y espera que
 * la aplicación lo acepte. Con un spy por respuesta nada se mueve nunca, que era
 * lo que documentaban estas historias — y lo que escondía que los controles
 * movían items bloqueados y que el foco se perdía al llegar al borde.
 */
@Component({
  selector: 'af-order-list-story-host',
  imports: [AfOrderListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-order-list
    [items]="list()"
    [selectedIds]="selection()"
    [selectionMode]="selectionMode()"
    [density]="density()"
    [disabled]="disabled()"
    [loading]="loading()"
    (selectionChange)="onSelection($event)"
    (reorderChange)="onReorder($event)"
  />`,
})
class AfOrderListStoryHost {
  readonly items = input<readonly AfOrderListItem[]>([]);
  readonly selectedIds = input<AfOrderListSelectedIds>([]);
  readonly selectionMode = input('single');
  readonly density = input('comfortable');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly selectionChange = input<(ids: AfOrderListSelectedIds) => void>(() => undefined);
  readonly reorderChange = input<(change: AfOrderListReorderChange) => void>(() => undefined);

  private readonly moved = signal<readonly AfOrderListItem[] | null>(null);
  private readonly picked = signal<AfOrderListSelectedIds | null>(null);

  protected readonly list = () => this.moved() ?? this.items();
  protected readonly selection = () => this.picked() ?? this.selectedIds();

  protected onSelection(ids: AfOrderListSelectedIds): void {
    this.picked.set(ids);
    this.selectionChange()(ids);
  }

  protected onReorder(change: AfOrderListReorderChange): void {
    this.moved.set(change.items);
    this.picked.set(change.selectedIds);
    this.reorderChange()(change);
  }
}

const meta: Meta<AfOrderListComponent> = {
  title: 'Data/OrderList',
  component: AfOrderListComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfOrderList',
      useWhen: ['Para establecer una prioridad o secuencia manual en una colección.'],
      avoidWhen: ['Para flujo entre varios estados; usa AfKanban.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-bg-surface","--af-border"],
      related: ["AfPickList","AfKanban"],
    },
    docs: { description: { component: 'Lista seleccionable con acciones de reordenamiento accesibles. Los controles mueven lo seleccionado que se puede mover: la selección no arrastra un item deshabilitado. `reorderChange` informa en `movedIds` sólo lo que cambió de posición.' } },
  },
  argTypes: {
    selectionMode: { control: 'select', options: ['single', 'multiple'] },
    density: { control: 'select', options: ['compact', 'comfortable'] },
    disabled: { control: 'boolean' },
    reorderChange: { action: 'reorderChange', description: 'Intención de reordenar, con la lista ya ordenada.' },
    selectionChange: { action: 'selectionChange' },
  },
  decorators: [moduleMetadata({ imports: [AfOrderListStoryHost] })],
  render: (args) => ({
    props: args,
    template: `<af-order-list-story-host
      [items]="items"
      [selectedIds]="selectedIds"
      [selectionMode]="selectionMode"
      [density]="density"
      [disabled]="disabled"
      [loading]="loading"
      [selectionChange]="selectionChange"
      [reorderChange]="reorderChange"
    />`,
  }),
};

export default meta;
type Story = StoryObj<AfOrderListComponent>;

const ITEMS: readonly AfOrderListItem[] = [
  { id: '1', label: 'Penaltis', description: 'Ana Martínez', meta: 'Prioridad 1' },
  { id: '2', label: 'Faltas directas', description: 'Lucía Campos', meta: 'Prioridad 2' },
  { id: '3', label: 'Córners', description: 'Marta Ruiz', meta: 'Prioridad 3' },
  { id: '4', label: 'Saques largos', description: 'Nadia Pérez', meta: 'Prioridad 4' },
];

const DEFAULT_ARGS = {
  items: ITEMS,
  selectedIds: ['2'],
  selectionMode: 'single' as const,
  density: 'comfortable' as const,
  disabled: false,
  loading: false,
  selectionChange: fn(),
  reorderChange: fn(),
};

export const Default: Story = {
  args: DEFAULT_ARGS,
  play: async ({ canvas }) => {
    // Subir de verdad, y comprobar que la lista quedó movida: la historia
    // anterior tenía un spy por respuesta y el orden no cambiaba nunca.
    await userEvent.click(canvas.getByRole('button', { name: 'Subir' }));

    const options = canvas.getAllByRole('option');
    await expect(options[0]).toHaveTextContent('Faltas directas');
    await expect(canvas.getByRole('status')).toHaveTextContent('posición 1 de 4');
  },
};

export const MultipleSelection: Story = {
  name: 'Selección múltiple',
  /**
   * Un bloque contiguo sube entero y conserva su orden relativo.
   *
   * Una selección con huecos no se junta: cada item sube un lugar, que es lo
   * que se ve al apretar el control.
   */
  args: { ...DEFAULT_ARGS, selectionMode: 'multiple', selectedIds: ['3', '4'] },
};

export const LockedItem: Story = {
  name: 'Con un item bloqueado',
  /**
   * Un item con `disabled` no se puede seleccionar con el dedo ni con el mouse,
   * pero `selectedIds` entra por input: antes los controles lo movían igual.
   * Ahora la selección no lo arrastra y `movedIds` no lo incluye.
   *
   * `disabled` dice que no se puede actuar sobre el item, no que su posición
   * quede clavada: otro item puede pasarlo y correrlo un lugar. Si hiciera
   * falta anclarlo de verdad, eso es una capacidad aparte y hoy no existe.
   */
  args: {
    ...DEFAULT_ARGS,
    selectionMode: 'multiple',
    items: [ITEMS[0]!, { ...ITEMS[1]!, disabled: true, meta: 'Fijada por el cuerpo técnico' }, ITEMS[2]!, ITEMS[3]!],
    selectedIds: ['2', '3'],
  },
};

export const EdgeOfTheList: Story = {
  name: 'En el borde de la lista',
  /**
   * Con la selección arriba, «Inicio» y «Subir» quedan deshabilitados.
   *
   * Al llegar al borde apretando «Subir», el foco pasa al item movido en vez de
   * perderse: el navegador saca el foco de un botón deshabilitado y el teclado
   * volvía al principio del documento.
   */
  args: { ...DEFAULT_ARGS, selectedIds: ['1'] },
};

export const Loading: Story = {
  name: 'Cargando',
  args: { ...DEFAULT_ARGS, items: [], loading: true },
};
