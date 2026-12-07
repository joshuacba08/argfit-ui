import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { AfListboxComponent } from './af-listbox.component';

const meta: Meta<AfListboxComponent> = {
  title: 'Components/Forms/Listbox',
  component: AfListboxComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Forms',
      importName: 'AfListbox',
      useWhen: ['Cuando las opciones deben permanecer visibles mientras se selecciona.'],
      avoidWhen: ['Para un selector compacto que abre un overlay; usa AfSelect.'],
      platforms: ['desktop', 'mobile'],
      tokens: ['--af-input-border', '--af-border-focus'],
      related: ['AfSelect', 'AfMultiSelect'],
    },
    docs: {
      description: {
        component:
          'Lista de opciones siempre visible con selección simple o múltiple. Es una sola parada de Tab y se recorre con flechas, Home y End; Enter o Espacio eligen. Una opción con `disabled` se anuncia y se recorre, pero no se elige; en `readonly` se puede leer sin cambiar. Sin `label`, usa `ariaLabel` para darle nombre.',
      },
    },
  },
  argTypes: {
    selectionMode: { control: 'select', options: ['single', 'multiple'] },
    disabled: { control: 'boolean' },
    readonly: { control: 'boolean' },
    searchable: { control: 'boolean' },
    density: { control: 'select', options: ['compact', 'comfortable'] },
  },
  render: (args) => ({
    props: args,
    template: `<af-listbox [label]="label" [options]="options" optionLabel="label" optionValue="id" [value]="value" [selectionMode]="selectionMode" [disabled]="disabled" [readonly]="readonly" [searchable]="searchable" (valueChange)="valueChange($event)" />`,
  }),
};

export default meta;
type Story = StoryObj<AfListboxComponent>;

const OPTIONS = [
  { id: 'gk', label: 'Portero' },
  { id: 'df', label: 'Defensa', hint: 'Central o lateral' },
  { id: 'mf', label: 'Centrocampista' },
  { id: 'fw', label: 'Delantero' },
];

const DEFAULT_ARGS = {
  label: 'Posición principal',
  options: OPTIONS,
  value: 'mf',
  selectionMode: 'single' as const,
  disabled: false,
  readonly: false,
  searchable: false,
  valueChange: fn(),
};

export const Default: Story = {
  args: DEFAULT_ARGS,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('listbox', { name: 'Posición principal' })).toBeInTheDocument();
    const options = canvas.getAllByRole('option');
    const tabbable = options.filter((option) => option.tabIndex >= 0);
    await expect(tabbable).toHaveLength(1);

    tabbable[0]!.focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');

    await expect(options[3]).toHaveAttribute('aria-selected', 'true');
  },
};

export const Multiple: Story = {
  name: 'Selección múltiple',
  args: { ...DEFAULT_ARGS, selectionMode: 'multiple', value: ['df', 'mf'] },
};

export const Searchable: Story = {
  name: 'Con búsqueda',
  args: { ...DEFAULT_ARGS, searchable: true },
  play: async ({ canvas }) => {
    // «lateral» sólo está en la ayuda de Defensa.
    await userEvent.type(canvas.getByRole('searchbox'), 'lateral');
    await expect(canvas.getAllByRole('option')).toHaveLength(1);

    await userEvent.keyboard('{ArrowDown}');
    await expect(document.activeElement).toHaveAttribute('role', 'option');
  },
};

export const LockedOption: Story = {
  name: 'Con una opción bloqueada',
  args: { ...DEFAULT_ARGS, options: OPTIONS.map((option) => (option.id === 'df' ? { ...option, disabled: true } : option)) },
};

export const ReadOnly: Story = {
  name: 'Sólo lectura',
  args: { ...DEFAULT_ARGS, readonly: true },
};

export const Disabled: Story = {
  name: 'Deshabilitado',
  args: { ...DEFAULT_ARGS, disabled: true },
};
