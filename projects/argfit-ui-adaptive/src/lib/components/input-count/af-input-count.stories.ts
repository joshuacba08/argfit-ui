import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn } from 'storybook/test';

import { AfInputCountComponent } from './af-input-count.component';

const meta: Meta<AfInputCountComponent> = {
  title: 'Components/Forms/InputCount',
  component: AfInputCountComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Forms',
      importName: 'AfInputCount',
      useWhen: ['Para cantidades que se ajustan frecuentemente en pasos conocidos.'],
      avoidWhen: ['Para métricas continuas o rangos; usa AfSlider.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-input-border","--af-border-focus"],
      related: ["AfInput","AfSlider"],
    },
    docs: {
      description: {
        component: 'Entrada numérica con acciones incrementales y límites explícitos. En contenedores angostos reserva espacio para el número y reduce el ancho de los botones.',
      },
    },
  },
  argTypes: {
    value: { control: 'number' },
    step: { control: 'number' },
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
  },
  render: (args) => ({
    props: args,
    template: `<af-input-count [label]="label" [helperText]="helperText" [value]="value" [min]="min" [max]="max" [step]="step" [precision]="precision ?? 0" [errorText]="errorText" [unit]="unit" [disabled]="disabled" (valueChange)="valueChange($event)" />`,
  }),
};

export default meta;
type Story = StoryObj<AfInputCountComponent>;

export const Default: Story = {
  args: {
    label: 'Jugadores convocados',
    helperText: 'Entre 11 y 23 jugadores.',
    value: 18,
    min: 11,
    max: 23,
    unit: 'jugadores',
    valueChange: fn(),
  },
};

export const WithError: Story = {
  args: { ...Default.args, errorText: 'La convocatoria no puede superar 23 jugadores.', value: 24 },
};

export const DosColumnas: Story = {
  render: () => ({
    template: `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--af-space-2);width:min(100%,338px)">
        <af-input-count label="Series" [value]="120" />
        <af-input-count label="Carga" [value]="0" [precision]="1" [step]="0.1" />
      </div>
    `,
  }),
  play: async ({ canvasElement }) => {
    const values = Array.from(canvasElement.querySelectorAll<HTMLInputElement>('input'));
    await expect(values.map((value) => value.value)).toEqual(['120', '0.0']);
    for (const value of values.filter((input) => input.closest('af-input-count-mobile'))) {
      await expect(value.clientWidth).toBeGreaterThanOrEqual(48);
      const increment = value.closest('.af-input-count-mobile__control')?.querySelector('[data-action="increment"]');
      if (!increment) throw new Error('Falta el botón de incremento.');
      await expect(value.getBoundingClientRect().right).toBeLessThanOrEqual(increment.getBoundingClientRect().left);
    }
  },
};

export const CuatroDigitos: Story = {
  render: () => ({
    template: `<div style="width:180px"><af-input-count label="Duración (min)" [value]="1440" [max]="1440" /></div>`,
  }),
  play: async ({ canvasElement }) => {
    const field = canvasElement.querySelector('input');
    if (!field) throw new Error('No se encontró la entrada numérica.');
    const style = getComputedStyle(field);
    const measure = field.ownerDocument.createElement('canvas').getContext('2d');
    if (!measure) throw new Error('No se pudo medir el texto de la entrada.');
    measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    await expect(field).toHaveValue(1440);
    await expect(field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
      .toBeGreaterThanOrEqual(measure.measureText(field.value).width);
  },
};
