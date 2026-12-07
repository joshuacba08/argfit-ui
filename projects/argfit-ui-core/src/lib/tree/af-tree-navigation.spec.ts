import { describe, expect, it } from 'vitest';

import type { AfTreeNode } from '../types/tree.types';

import {
  afTreeFindNode,
  afTreeVisibleIds,
  afTreeNextSelection,
  afTreeNodeIds,
  afTreeToggleExpanded,
} from './af-tree-navigation';

const node = (id: string, extra: Partial<AfTreeNode> = {}): AfTreeNode => ({
  id,
  label: id,
  ...extra,
});

const NODES: readonly AfTreeNode[] = [
  node('club', { children: [node('equipo', { children: [node('maria')] }), node('cantera')] }),
  node('socias'),
];

describe('afTreeNodeIds', () => {
  it('recorre el árbol entero, incluidos los subárboles cerrados', () => {
    expect(afTreeNodeIds(NODES)).toEqual(['club', 'equipo', 'maria', 'cantera', 'socias']);
  });
});

describe('afTreeVisibleIds', () => {
  it('sólo baja por los nodos expandidos', () => {
    expect(afTreeVisibleIds(NODES, ['club'])).toEqual(['club', 'equipo', 'cantera', 'socias']);
  });

  it('recorre en el orden en que se ven', () => {
    expect(afTreeVisibleIds(NODES, ['club', 'equipo'])).toEqual([
      'club',
      'equipo',
      'maria',
      'cantera',
      'socias',
    ]);
  });

  it('ignora un id expandido cuyo padre está cerrado', () => {
    expect(afTreeVisibleIds(NODES, ['equipo'])).toEqual(['club', 'socias']);
  });
});

describe('afTreeFindNode', () => {
  it('encuentra un nodo a cualquier profundidad', () => {
    expect(afTreeFindNode(NODES, 'maria')?.label).toBe('maria');
  });

  it('devuelve undefined para un id que no está', () => {
    expect(afTreeFindNode(NODES, 'fantasma')).toBeUndefined();
  });
});

describe('afTreeToggleExpanded', () => {
  it('abre un nodo cerrado', () => {
    expect(afTreeToggleExpanded(NODES, [], 'club')).toEqual(['club']);
  });

  it('cierra un nodo abierto', () => {
    expect(afTreeToggleExpanded(NODES, ['club'], 'club')).toEqual([]);
  });

  it('conserva los ids de un subárbol colapsado', () => {
    // `equipo` no se ve con `club` cerrado, pero su estado tiene que volver
    // cuando `club` se abra de nuevo.
    expect(afTreeToggleExpanded(NODES, ['club', 'equipo'], 'club')).toEqual(['equipo']);
  });

  it('descarta los ids que ya no están en el árbol', () => {
    expect(afTreeToggleExpanded(NODES, ['fantasma'], 'club')).toEqual(['club']);
  });

  it('limpia los ids fantasma aunque el nodo no cambie de estado', () => {
    expect(afTreeToggleExpanded(NODES, ['club', 'fantasma'], 'club')).toEqual([]);
  });

  it('no abre un nodo deshabilitado', () => {
    const nodes = [node('club', { disabled: true, children: [node('equipo')] })];
    expect(afTreeToggleExpanded(nodes, [], 'club')).toBeUndefined();
  });

  it('no abre una hoja', () => {
    expect(afTreeToggleExpanded(NODES, [], 'socias')).toBeUndefined();
  });

  it('no abre un id que no está en el árbol', () => {
    expect(afTreeToggleExpanded(NODES, [], 'fantasma')).toBeUndefined();
  });

  it('es un no-cambio cuando no hay nada que limpiar ni que mover', () => {
    const nodes = [node('club')];
    expect(afTreeToggleExpanded(nodes, [], 'club')).toBeUndefined();
  });
});

describe('afTreeNextSelection', () => {
  it('reemplaza la selección en modo simple', () => {
    expect(afTreeNextSelection(NODES, ['club'], 'socias', 'single')).toEqual(['socias']);
  });

  it('es un no-cambio al reelegir lo ya elegido en modo simple', () => {
    expect(afTreeNextSelection(NODES, ['club'], 'club', 'single')).toBeUndefined();
  });

  it('suma y resta en modo múltiple', () => {
    expect(afTreeNextSelection(NODES, ['club'], 'socias', 'multiple')).toEqual(['club', 'socias']);
    expect(afTreeNextSelection(NODES, ['club', 'socias'], 'club', 'multiple')).toEqual(['socias']);
  });

  it('limpia los ids que ya no están en el árbol', () => {
    expect(afTreeNextSelection(NODES, ['fantasma'], 'socias', 'multiple')).toEqual(['socias']);
  });

  it('no selecciona un nodo deshabilitado', () => {
    const nodes = [node('club', { disabled: true })];
    expect(afTreeNextSelection(nodes, [], 'club', 'single')).toBeUndefined();
  });

  it('no selecciona nada con la selección apagada', () => {
    expect(afTreeNextSelection(NODES, [], 'club', 'none')).toBeUndefined();
  });

  it('no toca la selección que recibe', () => {
    const selected = ['club'];
    afTreeNextSelection(NODES, selected, 'socias', 'multiple');
    expect(selected).toEqual(['club']);
  });
});
