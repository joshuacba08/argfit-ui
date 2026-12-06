import { applicationConfig, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { provideArgfitUi } from '@argfit-ui/core';

import { AfTimePickerComponent } from './af-time-picker.component';

const meta: Meta<AfTimePickerComponent> = {
  title: 'Components/Forms/TimePicker',
  component: AfTimePickerComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Forms',
      importName: 'AfTimePicker',
      useWhen: ['Para horarios civiles sin lógica de zona horaria dentro del componente.'],
      avoidWhen: ['Para fechas completas; usa AfDatePicker.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-input-border","--af-border-focus"],
      related: ["AfDatePicker","AfInput"],
    },
    docs: {
      description: {
        component: 'Selector adaptativo de hora que mantiene un valor público HH:mm. La opción locale de provideArgfitUi permite usar textos de escritorio en español.',
      },
    },
  },
  argTypes: {
    minuteStep: { control: 'select', options: [1, 5, 10, 15, 30] },
    disabled: { control: 'boolean' },
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
  },
  render: (args) => ({
    props: args,
    template: `<af-time-picker [label]="label" [helperText]="helperText" [errorText]="errorText" [value]="value" [min]="min" [max]="max" [minuteStep]="minuteStep" [disabled]="disabled" [required]="required" (valueChange)="valueChange($event)" />`,
  }),
};

export default meta;
type Story = StoryObj<AfTimePickerComponent>;

export const Default: Story = {
  args: {
    label: 'Hora de inicio',
    helperText: 'Horario local del equipo.',
    value: '18:30',
    min: '08:00',
    max: '22:00',
    minuteStep: 5,
    valueChange: fn(),
  },
};

export const WithError: Story = {
  args: { ...Default.args, errorText: 'Seleccioná una hora dentro del horario permitido.', value: '' },
};

export const PanelDeHora: Story = {
  decorators: [applicationConfig({ providers: [provideArgfitUi({ locale: 'es' })] })],
  args: { ...Default.args, value: '09:00', valueChange: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const document = canvasElement.ownerDocument;
    if (document.documentElement.dataset['afPlatform'] !== 'desktop') {
      return;
    }

    await userEvent.click(canvas.getByRole('combobox', { name: 'Hora de inicio' }));
    const panel = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('.af-time-picker-desktop__overlay');
      if (!element) throw new Error('El panel de hora no se abrió.');
      return element;
    });
    const time = panel.querySelector<HTMLElement>('[data-pc-section="timepicker"]');
    await waitFor(async () => expect(panel).toHaveAccessibleName('Hora de inicio'));
    const hour = panel.querySelector<HTMLButtonElement>('[data-pc-section="hourpicker"] button');
    if (!time || !hour) throw new Error('Faltan los controles de hora.');
    await expect(getComputedStyle(time).display).toBe('flex');
    await expect(panel.querySelector('[data-pc-section="buttonbar"]')).toBeNull();
    await waitFor(async () => {
      await expect(hour).toHaveAccessibleName('Hora siguiente');
      await expect(hour.getBoundingClientRect().width).toBeGreaterThanOrEqual(32);
      await expect(hour.getBoundingClientRect().height).toBeGreaterThanOrEqual(40);
    });

    hour.focus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(args.valueChange).toHaveBeenCalledWith('10:00');
  },
};
