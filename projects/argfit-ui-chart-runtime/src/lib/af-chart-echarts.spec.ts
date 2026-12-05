import { describe, expect, it } from 'vitest';

import { buildEchartsOption, ensureEchartsRegistered } from './af-chart-echarts';

describe('ArgFit chart runtime', () => {
  it('builds vendor options without requiring an Angular renderer', () => {
    const option = buildEchartsOption(
      {
        type: 'line',
        tone: 'default',
        density: 'comfortable',
        categories: ['L', 'M', 'X'],
        series: [{ name: 'Carga', data: [520, 610, 570] }],
        indicators: [],
        legend: true,
        showGrid: true,
        interactive: true,
        mobile: false,
      },
      document,
    ) as { series: readonly { type: string }[] };

    expect(option.series[0]?.type).toBe('line');
  });

  it('uses whole ticks on a declared count axis without changing the secondary scale', () => {
    const option = buildEchartsOption(
      {
        type: 'combo',
        tone: 'default',
        density: 'comfortable',
        categories: ['L', 'M'],
        series: [
          { name: 'Episodios', data: [0, 2], kind: 'bar' },
          { name: 'Proporción', data: [0.2, 0.7], axis: 'secondary' },
        ],
        yAxis: { name: 'episodios', integerTicks: true, min: 0, max: 2.5 },
        secondaryAxis: { name: '%', min: 0, max: 0.75 },
        indicators: [],
        legend: true,
        showGrid: true,
        interactive: true,
        mobile: false,
      },
      document,
    );

    const axes = option['yAxis'] as readonly unknown[];
    expect(axes[0]).toMatchObject({ name: 'episodios', minInterval: 1, min: 0, max: 3 });
    expect(axes[1]).toMatchObject({ name: '%', min: 0, max: 0.75 });
    expect(axes[1]).not.toHaveProperty('minInterval');
  });

  it('keeps histogram frequencies continuous unless the axis is declared as a count', () => {
    const option = buildEchartsOption(
      {
        type: 'histogram',
        tone: 'default',
        density: 'comfortable',
        categories: [],
        series: [{ name: 'Frecuencia relativa', data: [{ value: [22, 0.15] }, { value: [25, 0.3] }] }],
        yAxis: { name: 'frecuencia relativa', max: 0.5 },
        indicators: [],
        legend: true,
        showGrid: true,
        interactive: true,
        mobile: false,
      },
      document,
    );

    expect(option['yAxis']).toMatchObject({ type: 'value', max: 0.5 });
    expect(option['yAxis']).not.toHaveProperty('minInterval');
  });

  it('registers the modular ECharts surface idempotently', () => {
    expect(() => {
      ensureEchartsRegistered();
      ensureEchartsRegistered();
    }).not.toThrow();
  });
});
