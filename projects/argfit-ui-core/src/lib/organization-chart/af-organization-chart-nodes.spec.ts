import { describe, expect, it } from 'vitest';

import type { AfOrganizationChartNode } from '../types/organization-chart.types';

import {
  afOrganizationChartFindNode,
  afOrganizationChartNextSelection,
  afOrganizationChartNodeIds,
  afOrganizationChartToggleExpanded,
  afOrganizationChartVisibleIds,
} from './af-organization-chart-nodes';

const node = (
  id: string,
  extra: Partial<AfOrganizationChartNode> = {},
): AfOrganizationChartNode => ({ id, label: id, ...extra });

const NODES: readonly AfOrganizationChartNode[] = [
  node('director', {
    children: [node('coach', { children: [node('assistant')] }), node('medical')],
  }),
];

describe('afOrganizationChartNodeIds', () => {
  it('recorre el organigrama entero, incluidas las ramas colapsadas', () => {
    expect(afOrganizationChartNodeIds(NODES)).toEqual([
      'director',
      'coach',
      'assistant',
      'medical',
    ]);
  });
});

describe('afOrganizationChartFindNode', () => {
  it('encuentra un nodo a cualquier profundidad', () => {
    expect(afOrganizationChartFindNode(NODES, 'assistant')?.label).toBe('assistant');
  });

  it('no inventa un nodo que no está', () => {
    expect(afOrganizationChartFindNode(NODES, 'fantasma')).toBeUndefined();
  });
});

describe('afOrganizationChartVisibleIds', () => {
  it('sólo baja por las ramas abiertas, en el orden en que se recorren', () => {
    expect(afOrganizationChartVisibleIds(NODES, ['director'])).toEqual([
      'director',
      'coach',
      'medical',
    ]);
    expect(afOrganizationChartVisibleIds(NODES, ['director', 'coach'])).toEqual([
      'director',
      'coach',
      'assistant',
      'medical',
    ]);
  });

  it('no baja por una rama cuyo padre está cerrado', () => {
    expect(afOrganizationChartVisibleIds(NODES, ['coach'])).toEqual(['director']);
  });
});

describe('afOrganizationChartToggleExpanded', () => {
  it('abre y cierra una rama', () => {
    expect(afOrganizationChartToggleExpanded(NODES, [], 'director')).toEqual(['director']);
    expect(afOrganizationChartToggleExpanded(NODES, ['director'], 'director')).toEqual([]);
  });

  it('es un no-cambio en una hoja', () => {
    // Una persona sin equipo no tiene nada que abrir: emitir su id deja al
    // consumidor guardando un estado que no significa nada.
    expect(afOrganizationChartToggleExpanded(NODES, [], 'medical')).toBeUndefined();
  });

  it('es un no-cambio en un nodo deshabilitado o desconocido', () => {
    const nodes = [node('director', { disabled: true, children: [node('coach')] })];
    expect(afOrganizationChartToggleExpanded(nodes, [], 'director')).toBeUndefined();
    expect(afOrganizationChartToggleExpanded(NODES, [], 'fantasma')).toBeUndefined();
  });

  it('limpia los ids que ya no están en el organigrama', () => {
    expect(afOrganizationChartToggleExpanded(NODES, ['fantasma'], 'director')).toEqual([
      'director',
    ]);
  });
});

describe('afOrganizationChartNextSelection', () => {
  it('reemplaza la selección en modo simple y la alterna en múltiple', () => {
    expect(afOrganizationChartNextSelection(NODES, ['coach'], 'medical', 'single')).toEqual([
      'medical',
    ]);
    expect(afOrganizationChartNextSelection(NODES, ['coach'], 'medical', 'multiple')).toEqual([
      'coach',
      'medical',
    ]);
  });

  it('es un no-cambio al reelegir lo mismo en modo simple', () => {
    expect(afOrganizationChartNextSelection(NODES, ['coach'], 'coach', 'single')).toBeUndefined();
  });

  it('limpia los ids que ya no están en el organigrama', () => {
    expect(
      afOrganizationChartNextSelection(NODES, ['fantasma', 'coach'], 'medical', 'multiple'),
    ).toEqual(['coach', 'medical']);
  });

  it('es un no-cambio sin selección o sobre un nodo deshabilitado', () => {
    const nodes = [node('director', { disabled: true }), node('medical')];
    expect(afOrganizationChartNextSelection(NODES, [], 'coach', 'none')).toBeUndefined();
    expect(afOrganizationChartNextSelection(nodes, [], 'director', 'single')).toBeUndefined();
  });
});
