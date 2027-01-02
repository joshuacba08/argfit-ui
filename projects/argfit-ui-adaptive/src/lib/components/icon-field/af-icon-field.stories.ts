import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, userEvent } from 'storybook/test';
import { AfButtonComponent } from '../button/af-button.component';
import { moduleMetadata } from '@storybook/angular-vite';
import { AfIconFieldControlDirective, AfIconFieldPrefixDirective, AfIconFieldSuffixDirective } from './af-icon-field-slots.directive';

import { AfIconFieldComponent } from './af-icon-field.component';

const meta: Meta<AfIconFieldComponent> = {
  title: 'Components/Forms/IconField',
  component: AfIconFieldComponent,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [AfButtonComponent, AfIconFieldControlDirective, AfIconFieldPrefixDirective, AfIconFieldSuffixDirective] })],
  parameters: {
    argfit: {
      category: 'Forms',
      importName: 'AfIconField',
      useWhen: ['Para controles que necesitan iconografía contextual dentro de su borde.'],
      avoidWhen: ['Para texto auxiliar fuera del control; usa helperText en AfField.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-input-border","--af-border-focus"],
      related: ["AfInput","AfInputGroup"],
    },
    docs: { description: { component: 'Campo compuesto con slots explícitos para prefijo, control y sufijo. Usa prefixIcon para una lupa decorativa. Si proyectas afIconFieldPrefix, ese contenido tiene prioridad.' } },
  },
  argTypes: {
    state: { control: 'select', options: ['default', 'error', 'success'] },
    density: { control: 'select', options: ['compact', 'comfortable'] },
    disabled: { control: 'boolean' },
  },
  args: { label: 'Buscar jugador', inputId: 'player-search', density: 'comfortable', disabled: false, state: 'default' },
  render: (args) => ({
    props: { ...args, query: 'Lucía' },
    template: `<af-icon-field prefixIcon="search" [label]="label" [helperText]="helperText" [errorText]="errorText"
      [state]="state" [density]="density" [disabled]="disabled" [inputId]="inputId">
      <input afIconFieldControl #search [id]="inputId" [disabled]="disabled" [value]="query"
        [attr.aria-invalid]="errorText ? 'true' : null"
        [attr.aria-describedby]="inputId + (errorText ? '-error' : '-hint')"
        (input)="query = search.value" placeholder="Ej. Lucía García" />
      <af-button afIconFieldSuffix icon="x" variant="ghost" ariaLabel="Limpiar búsqueda"
        [disabled]="disabled || !query" (pressed)="query = ''; search.focus()" />
    </af-icon-field>`,
  }),
};

export default meta;
type Story = StoryObj<AfIconFieldComponent>;

export const Default: Story = {
  args: {
    label: 'Buscar jugador',
    helperText: 'Busca por nombre o dorsal.',
    inputId: 'player-search',
  },
};

export const WithError: Story = {
  args: { inputId: 'player-search-error', errorText: 'No se pudo completar la búsqueda.', state: 'error' },
};

export const Clear: Story = {
  args: { ...Default.args, inputId: 'player-search-clear' },
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByRole('textbox');
    const button = canvasElement.querySelector<HTMLElement>('button, ion-button')!;
    const native = button.shadowRoot?.querySelector<HTMLElement>('[part="native"]') ?? button;
    await expect(native).toHaveAccessibleName('Limpiar búsqueda');
    await userEvent.click(native);
    await expect(input).toHaveValue('');
    await expect(input).toHaveFocus();
    await userEvent.type(input, 'Lucía');
  },
};
