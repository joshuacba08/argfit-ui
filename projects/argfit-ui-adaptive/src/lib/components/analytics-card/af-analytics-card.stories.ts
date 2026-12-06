import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect } from 'storybook/test';

import { AfAnalyticsCardComponent } from './af-analytics-card.component';

const meta: Meta<AfAnalyticsCardComponent> = {
  title: 'Data/AnalyticsCard',
  component: AfAnalyticsCardComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Data',
      importName: 'AfAnalyticsCard',
      useWhen: ['Para agrupar una visualización o KPI con contexto y estados de datos.'],
      avoidWhen: ['Para una métrica aislada sin contenido complejo; usa AfMetricCard.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-card-border","--af-bg-surface"],
      related: ["AfChart","AfMetricCard"],
    },
    docs: { description: { component: 'Superficie de analítica con cabecera, estados de carga y contenido proyectado. Los atributos afAnalyticsCardActions, afAnalyticsCardMetrics, afAnalyticsCardLegend y afAnalyticsCardFooter funcionan importando solo AfAnalyticsCard. El grupo AF_ANALYTICS_CARD_SLOT_DIRECTIVES sigue disponible para código existente.' } },
  },
  argTypes: {
    state: { control: 'select', options: ['ready', 'loading', 'empty', 'error'] },
    variant: { control: 'select', options: ['surface', 'elevated', 'outline'] },
    density: { control: 'select', options: ['compact', 'comfortable'] },
  },
  render: (args) => ({
    props: args,
    template: `<af-analytics-card [title]="title" [subtitle]="subtitle" [state]="state" [tone]="tone" [variant]="variant"><p afAnalyticsCardMetrics>8% de aumento</p><p>La carga media aumentó un 8% respecto a la semana anterior.</p></af-analytics-card>`,
  }),
};

export default meta;
type Story = StoryObj<AfAnalyticsCardComponent>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('8% de aumento')).toBeVisible();
  },
  args: {
    title: 'Rendimiento semanal',
    subtitle: 'Últimos 7 días',
    state: 'ready',
    tone: 'primary',
  },
};

export const Loading: Story = {
  args: { state: 'loading' },
};
