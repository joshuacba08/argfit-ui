import { describe, expect, it } from 'vitest';

import type { AfTreeTableNode } from '../types/tree-table.types';

import {
  afTreeTableFindNode,
  afTreeTableNextSelection,
  afTreeTableNodeIds,
  afTreeTableRows,
  afTreeTableToggleExpanded,
} from './af-tree-table-rows';

interface Row {
  readonly name: string;
}

const node = (id: string, extra: Partial<AfTreeTableNode<Row>> = {}): AfTreeTableNode<Row> => ({
  id,
  label: id,
  data: { name: id },
  ...extra,
});

const NODES: readonly AfTreeTableNode<Row>[] = [
  node('club', {
    children: [node('squad-a', { children: [node('athlete-1')] }), node('squad-b')],
  }),
  node('staff'),
];

const ids = (rows: ReturnType<typeof afTreeTableRows<Row>>): readonly string[] =>
  rows.map((row) => row.node.id);

describe('afTreeTableNodeIds', () => {
  it('recorre la jerarquía entera, incluidos los subárboles colapsados', () => {
    expect(afTreeTableNodeIds(NODES)).toEqual([
      'club',
      'squad-a',
      'athlete-1',
      'squad-b',
      'staff',
    ]);
  });
});

describe('afTreeTableFindNode', () => {
  it('encuentra un nodo a cualquier profundidad', () => {
    expect(afTreeTableFindNode(NODES, 'athlete-1')?.label).toBe('athlete-1');
  });

  it('no inventa un nodo que no está', () => {
    expect(afTreeTableFindNode(NODES, 'fantasma')).toBeUndefined();
  });
});

describe('afTreeTableRows', () => {
  it('aplana sólo lo que se ve, en el orden en que se lee', () => {
    expect(ids(afTreeTableRows(NODES, ['club'], []))).toEqual([
      'club',
      'squad-a',
      'squad-b',
      'staff',
    ]);
  });

  it('baja por los nodos expandidos a cualquier profundidad', () => {
    expect(ids(afTreeTableRows(NODES, ['club', 'squad-a'], []))).toEqual([
      'club',
      'squad-a',
      'athlete-1',
      'squad-b',
      'staff',
    ]);
  });

  it('no baja por un nodo cuyo padre está cerrado', () => {
    // `expandedIds` recuerda cómo estaba un subárbol por dentro: un hijo
    // expandido dentro de un padre cerrado no se ve, pero su id se conserva.
    expect(ids(afTreeTableRows(NODES, ['squad-a'], []))).toEqual(['club', 'staff']);
  });

  it('da a cada fila su nivel, su padre y su lugar entre hermanos', () => {
    const rows = afTreeTableRows(NODES, ['club'], []);
    const squadB = rows.find((row) => row.node.id === 'squad-b')!;

    expect(squadB.level).toBe(1);
    expect(squadB.parentId).toBe('club');
    expect(squadB.position).toBe(2);
    expect(squadB.siblingCount).toBe(2);
    expect(squadB.hasChildren).toBe(false);
  });

  it('marca como expandida sólo una fila que tiene por dónde bajar', () => {
    // Una hoja en `expandedIds` no se anuncia como abierta: `aria-expanded` en
    // algo que no tiene hijos dice que hay contenido que no existe.
    const rows = afTreeTableRows(NODES, ['club', 'staff'], []);

    expect(rows.find((row) => row.node.id === 'club')!.expanded).toBe(true);
    expect(rows.find((row) => row.node.id === 'staff')!.expanded).toBe(false);
  });

  it('bloquea todas las filas cuando el componente entero está deshabilitado', () => {
    const rows = afTreeTableRows(NODES, [], [], { disabled: true });

    expect(rows.every((row) => row.disabled)).toBe(true);
  });

  it('marca bloqueada la fila del nodo deshabilitado y sólo esa', () => {
    const rows = afTreeTableRows([node('club', { disabled: true }), node('staff')], [], []);

    expect(rows.map((row) => row.disabled)).toEqual([true, false]);
  });

  it('marca elegidas las filas de la selección', () => {
    const rows = afTreeTableRows(NODES, ['club'], ['squad-b']);

    expect(rows.filter((row) => row.selected).map((row) => row.node.id)).toEqual(['squad-b']);
  });
});

describe('afTreeTableToggleExpanded', () => {
  it('abre un nodo cerrado', () => {
    expect(afTreeTableToggleExpanded(NODES, [], 'club')).toEqual(['club']);
  });

  it('cierra un nodo abierto y conserva el resto', () => {
    expect(afTreeTableToggleExpanded(NODES, ['club', 'squad-a'], 'club')).toEqual(['squad-a']);
  });

  it('es un no-cambio en una hoja', () => {
    // Una hoja no tiene nada que abrir: emitir un `expandedIds` con su id deja
    // al consumidor guardando un estado que no significa nada.
    expect(afTreeTableToggleExpanded(NODES, [], 'staff')).toBeUndefined();
  });

  it('es un no-cambio en un id que no está en la jerarquía', () => {
    expect(afTreeTableToggleExpanded(NODES, [], 'fantasma')).toBeUndefined();
  });

  it('es un no-cambio en un nodo deshabilitado', () => {
    const nodes = [node('club', { disabled: true, children: [node('squad-a')] })];
    expect(afTreeTableToggleExpanded(nodes, [], 'club')).toBeUndefined();
  });

  it('limpia los ids que ya no están en la jerarquía', () => {
    expect(afTreeTableToggleExpanded(NODES, ['fantasma'], 'club')).toEqual(['club']);
  });

  it('conserva los ids de un subárbol colapsado', () => {
    expect(afTreeTableToggleExpanded(NODES, ['squad-a'], 'club')).toEqual(['squad-a', 'club']);
  });

  it('no toca la lista que recibe', () => {
    const expanded = ['club'];
    afTreeTableToggleExpanded(NODES, expanded, 'club');
    expect(expanded).toEqual(['club']);
  });
});

describe('afTreeTableNextSelection', () => {
  it('reemplaza la selección en modo simple', () => {
    expect(afTreeTableNextSelection(NODES, ['staff'], 'club', 'single')).toEqual(['club']);
  });

  it('es un no-cambio al reelegir lo mismo en modo simple', () => {
    expect(afTreeTableNextSelection(NODES, ['staff'], 'staff', 'single')).toBeUndefined();
  });

  it('suma y resta en modo múltiple', () => {
    expect(afTreeTableNextSelection(NODES, ['staff'], 'club', 'multiple')).toEqual([
      'staff',
      'club',
    ]);
    expect(afTreeTableNextSelection(NODES, ['staff', 'club'], 'club', 'multiple')).toEqual([
      'staff',
    ]);
  });

  it('limpia los ids que ya no están en la jerarquía', () => {
    expect(afTreeTableNextSelection(NODES, ['fantasma', 'staff'], 'club', 'multiple')).toEqual([
      'staff',
      'club',
    ]);
  });

  it('es un no-cambio sin selección', () => {
    expect(afTreeTableNextSelection(NODES, ['staff'], 'club', 'none')).toBeUndefined();
  });

  it('es un no-cambio en un nodo deshabilitado', () => {
    const nodes = [node('club', { disabled: true }), node('staff')];
    expect(afTreeTableNextSelection(nodes, [], 'club', 'single')).toBeUndefined();
    expect(afTreeTableNextSelection(nodes, [], 'club', 'multiple')).toBeUndefined();
  });

  it('es un no-cambio en un id que no está en la jerarquía', () => {
    expect(afTreeTableNextSelection(NODES, [], 'fantasma', 'single')).toBeUndefined();
  });
});
