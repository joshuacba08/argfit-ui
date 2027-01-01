import { applicationConfig, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { provideArgfitUi } from '@argfit-ui/core';

import { AfDatePickerComponent } from './af-date-picker.component';

const meta: Meta<AfDatePickerComponent> = {
  title: 'Components/Forms/DatePicker',
  component: AfDatePickerComponent,
  parameters: {
    argfit: {
      category: 'Forms',
      importName: 'AfDatePicker',
      useWhen: ['selecting a civil date', 'date input with min and max constraints'],
      avoidWhen: ['date-time or timezone selection', 'date ranges'],
      platforms: ['desktop', 'mobile'],
      tokens: ['--af-bg-elevated', '--af-primary', '--af-border'],
      related: ['AfInput', 'AfSelect'],
    },
    docs: {
      description: { component: 'Selector de fecha civil. La opción locale de provideArgfitUi permite usar el calendario de escritorio en español.' },
    },
  },
  argTypes: {
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
    density: { control: 'select', options: ['compact', 'comfortable'] },
  },
};

export default meta;
type Story = StoryObj<AfDatePickerComponent>;
export const Default: Story = {
  args: {
    label: 'Fecha de la sesión',
    value: '2026-08-11',
    helperText: 'Usamos la zona horaria del equipo.',
    size: 'md',
    density: 'comfortable',
  },
};
export const Error: Story = {
  args: { ...Default.args, value: '', errorText: 'Seleccioná una fecha válida.', required: true },
};
export const Disabled: Story = { args: { ...Default.args, disabled: true } };

/** Sólo se pueden elegir los días entre `min` y `max`; los demás se ven apagados. */
export const ConLimites: Story = {
  args: { ...Default.args, min: '2026-08-05', max: '2026-08-20' },
};

/** Elegir una fecha con el teclado, en español. */
export const Teclado: Story = {
  decorators: [applicationConfig({ providers: [provideArgfitUi({ locale: 'es' })] })],
  args: { ...Default.args, valueChange: fn() },
  render: (args) => ({
    props: args,
    template: `<af-date-picker [label]="label" [value]="value" [helperText]="helperText" (valueChange)="valueChange($event)" />`,
  }),
  play: async ({ args, canvas, canvasElement }) => {
    if (canvasElement.ownerDocument.documentElement.dataset['afPlatform'] !== 'desktop') {
      return;
    }

    const field = canvas.getByRole('combobox', { name: 'Fecha de la sesión' });
    await userEvent.click(field);
    const panel = await canvas.findByRole('dialog', { name: 'Fecha de la sesión' });
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(within(panel).getByText('11')).toHaveFocus());

    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await waitFor(() => expect(within(panel).getByText('19')).toHaveFocus());
    await userEvent.keyboard('{PageDown}');
    await waitFor(() => expect(within(panel).getByText('septiembre')).toBeVisible());
    await userEvent.keyboard('{Enter}');

    await expect(args.valueChange).toHaveBeenCalledWith('2026-09-19');
    await expect(field).toHaveValue('19/09/2026');
    await expect(field).toHaveFocus();
  },
};
