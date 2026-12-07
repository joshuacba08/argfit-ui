import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import type { AfPickListChange, AfPickListItem, AfPickListSelectedIds } from '@argfit-ui/core';

import { AfPickListComponent } from './af-pick-list.component';

/**
 * Host con estado, porque el pick list no lo tiene.
 *
 * `transferChange` es una intención: el componente propone las dos listas
 * nuevas y espera que la aplicación las acepte. Con un spy por respuesta nada
 * cambia nunca de columna, que era lo que documentaban estas historias — y lo
 * que escondía que la transferencia borraba la selección de la columna que no
 * se tocó y que el foco se perdía al vaciar una columna.
 */
@Component({
  selector: 'af-pick-list-story-host',
  imports: [AfPickListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-pick-list
    [sourceItems]="source()"
    [targetItems]="target()"
    [sourceSelectedIds]="sourcePicked()"
    [targetSelectedIds]="targetPicked()"
    [sourceTitle]="sourceTitle()"
    [targetTitle]="targetTitle()"
    [density]="density()"
    [disabled]="disabled()"
    [loading]="loading()"
    (sourceSelectionChange)="onSourceSelection($event)"
    (targetSelectionChange)="onTargetSelection($event)"
    (transferChange)="onTransfer($event)"
  />`,
})
class AfPickListStoryHost {
  readonly sourceItems = input<readonly AfPickListItem[]>([]);
  readonly targetItems = input<readonly AfPickListItem[]>([]);
  readonly sourceSelectedIds = input<AfPickListSelectedIds>([]);
  readonly targetSelectedIds = input<AfPickListSelectedIds>([]);
  readonly sourceTitle = input('Disponibles');
  readonly targetTitle = input('Asignados');
  readonly density = input('comfortable');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly transferChange = input<(change: AfPickListChange) => void>(() => undefined);

  private readonly movedSource = signal<readonly AfPickListItem[] | null>(null);
  private readonly movedTarget = signal<readonly AfPickListItem[] | null>(null);
  private readonly sourceSelection = signal<AfPickListSelectedIds | null>(null);
  private readonly targetSelection = signal<AfPickListSelectedIds | null>(null);

  protected readonly source = () => this.movedSource() ?? this.sourceItems();
  protected readonly target = () => this.movedTarget() ?? this.targetItems();
  protected readonly sourcePicked = () => this.sourceSelection() ?? this.sourceSelectedIds();
  protected readonly targetPicked = () => this.targetSelection() ?? this.targetSelectedIds();

  protected onSourceSelection(ids: AfPickListSelectedIds): void {
    this.sourceSelection.set(ids);
  }

  protected onTargetSelection(ids: AfPickListSelectedIds): void {
    this.targetSelection.set(ids);
  }

  protected onTransfer(change: AfPickListChange): void {
    this.movedSource.set(change.sourceItems);
    this.movedTarget.set(change.targetItems);
    this.sourceSelection.set(change.sourceSelectedIds);
    this.targetSelection.set(change.targetSelectedIds);
    this.transferChange()(change);
  }
}

const meta: Meta<AfPickListComponent> = {
  title: 'Data/PickList',
  component: AfPickListComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfPickList',
      useWhen: ['Para asignar múltiples elementos entre dos conjuntos explícitos.'],
      avoidWhen: ['Para elegir valores sin representar ambos conjuntos; usa AfMultiSelect.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-bg-surface","--af-border"],
      related: ["AfMultiSelect","AfOrderList"],
    },
    docs: {
      description: {
        component:
          'Transferencia accesible entre una colección disponible y otra asignada. Los controles mueven lo seleccionado que se puede mover: un item deshabilitado no viaja, y un id que ya está en la columna destino tampoco. `transferChange` devuelve las dos listas y las dos selecciones ya limpias, y conserva la selección de la columna que no se tocó.',
      },
    },
  },
  argTypes: {
    density: { control: 'select', options: ['compact', 'comfortable'] },
    disabled: { control: 'boolean' },
    loading: { control: 'boolean' },
    transferChange: {
      action: 'transferChange',
      description: 'Intención de transferir, con las dos listas ya resueltas.',
    },
  },
  decorators: [moduleMetadata({ imports: [AfPickListStoryHost] })],
  render: (args) => ({
    props: args,
    template: `<af-pick-list-story-host
      [sourceItems]="sourceItems"
      [targetItems]="targetItems"
      [sourceSelectedIds]="sourceSelectedIds"
      [targetSelectedIds]="targetSelectedIds"
      [sourceTitle]="sourceTitle"
      [targetTitle]="targetTitle"
      [density]="density"
      [disabled]="disabled"
      [loading]="loading"
      [transferChange]="transferChange"
    />`,
  }),
};

export default meta;
type Story = StoryObj<AfPickListComponent>;

const SOURCE: readonly AfPickListItem[] = [
  { id: '1', label: 'Sofía Martínez', description: 'Portera' },
  { id: '2', label: 'Lucía Gómez', description: 'Defensa' },
  { id: '3', label: 'Valentina Ruiz', description: 'Delantera' },
];

const TARGET: readonly AfPickListItem[] = [
  { id: '4', label: 'Marta Campos', description: 'Centrocampista' },
];

const DEFAULT_ARGS = {
  sourceItems: SOURCE,
  targetItems: TARGET,
  sourceSelectedIds: ['2'],
  targetSelectedIds: [],
  sourceTitle: 'Disponibles',
  targetTitle: 'Convocadas',
  density: 'comfortable' as const,
  disabled: false,
  loading: false,
  transferChange: fn(),
};

export const Default: Story = {
  args: DEFAULT_ARGS,
  play: async ({ canvas }) => {
    // Asignar de verdad, y comprobar que la jugadora cambió de columna: la
    // historia anterior tenía un spy por respuesta y nada se movía nunca.
    await userEvent.click(canvas.getByRole('button', { name: 'Asignar' }));

    const assigned = canvas.getByRole('listbox', { name: /asignados/ });
    await expect(assigned).toHaveTextContent('Lucía Gómez');
    await expect(canvas.getByRole('status')).toHaveTextContent('pasó a Convocadas');
  },
};

export const SelectionOnBothSides: Story = {
  name: 'Selección en las dos columnas',
  /**
   * Asignar mueve lo elegido en «Disponibles» y deja intacta la selección de
   * «Convocadas»: antes el cambio devolvía las dos vacías, así que el consumidor
   * que lo aplicaba perdía una selección que seguía siendo válida.
   */
  args: { ...DEFAULT_ARGS, sourceSelectedIds: ['1', '3'], targetSelectedIds: ['4'] },
};

export const LockedItem: Story = {
  name: 'Con una jugadora bloqueada',
  /**
   * Un item con `disabled` no se puede seleccionar con el dedo ni con el mouse,
   * pero `sourceSelectedIds` entra por input: antes los controles lo movían
   * igual, y «Asignar todo» lo dejaba en su columna sin decir por qué.
   *
   * Sigue siendo navegable con las flechas y se anuncia como `aria-disabled`:
   * con el `disabled` nativo el navegador lo sacaba del foco y quien usa el
   * teclado no se enteraba de que estaba ahí.
   */
  args: {
    ...DEFAULT_ARGS,
    sourceItems: [
      SOURCE[0]!,
      { ...SOURCE[1]!, disabled: true, meta: 'Lesionada' },
      SOURCE[2]!,
    ],
    sourceSelectedIds: ['1', '2'],
  },
};

export const EmptyingAColumn: Story = {
  name: 'Al vaciar una columna',
  /**
   * «Asignar todo» vacía «Disponibles» y se deshabilita a sí mismo. El foco pasa
   * a la jugadora que acaba de llegar en vez de perderse: el navegador saca el
   * foco de un botón deshabilitado y el teclado volvía al principio del
   * documento en medio de la convocatoria.
   */
  args: { ...DEFAULT_ARGS, sourceSelectedIds: [] },
};

export const Loading: Story = {
  name: 'Cargando',
  args: { ...DEFAULT_ARGS, sourceItems: [], targetItems: [], loading: true },
};
