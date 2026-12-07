import {
  afHierarchyFind,
  afHierarchyIds,
  afHierarchyNextSelection,
  afHierarchyRows,
  afHierarchyToggleExpanded,
  type AfHierarchyRow,
} from '../hierarchy/af-hierarchy';
import type {
  AfTreeTableExpandedIds,
  AfTreeTableNode,
  AfTreeTableSelectedIds,
  AfTreeTableSelectionMode,
} from '../types/tree-table.types';

/**
 * Semántica de `AfTreeTable` con sus propios tipos, sobre la definición única
 * de `af-hierarchy`.
 *
 * El aplanado estaba escrito dos veces, idéntico línea por línea entre
 * escritorio y móvil, y la expansión y la selección otras dos. Es el mismo
 * reparto que `af-kanban-move.ts`, `af-order-list-move.ts`,
 * `af-pick-list-transfer.ts` y `af-tree-navigation.ts`: el renderer decide cómo
 * se ve, acá se decide qué se abre, qué queda elegido y en qué orden se lee.
 */

export type AfTreeTableRow<TData extends object = object> = AfHierarchyRow<
  AfTreeTableNode<TData>
>;

/** Todos los ids de la jerarquía, incluidos los de los subárboles colapsados. */
export function afTreeTableNodeIds<TData extends object>(
  nodes: readonly AfTreeTableNode<TData>[],
): readonly string[] {
  return afHierarchyIds(nodes);
}

/** El nodo con ese id, a cualquier profundidad. */
export function afTreeTableFindNode<TData extends object>(
  nodes: readonly AfTreeTableNode<TData>[],
  nodeId: string,
): AfTreeTableNode<TData> | undefined {
  return afHierarchyFind(nodes, nodeId);
}

/**
 * Las filas que hoy se ven, en el orden en que se leen y se recorren con las
 * flechas, con el nivel y la posición que cada fila necesita anunciar.
 *
 * `disabled` del componente entero llega acá en vez de resolverse en la
 * plantilla: una fila sabe si está bloqueada sin que quien la dibuja tenga que
 * acordarse de mirar también el estado del componente.
 */
export function afTreeTableRows<TData extends object>(
  nodes: readonly AfTreeTableNode<TData>[],
  expandedIds: AfTreeTableExpandedIds,
  selectedIds: AfTreeTableSelectedIds,
  options: { readonly disabled?: boolean } = {},
): readonly AfTreeTableRow<TData>[] {
  return afHierarchyRows(nodes, expandedIds, selectedIds, options);
}

/** Abre o cierra un nodo, o `undefined` si no cambia nada. */
export function afTreeTableToggleExpanded<TData extends object>(
  nodes: readonly AfTreeTableNode<TData>[],
  expandedIds: AfTreeTableExpandedIds,
  nodeId: string,
): AfTreeTableExpandedIds | undefined {
  return afHierarchyToggleExpanded(nodes, expandedIds, nodeId);
}

/** La selección que deja apretar un nodo, o `undefined` si no cambia nada. */
export function afTreeTableNextSelection<TData extends object>(
  nodes: readonly AfTreeTableNode<TData>[],
  selectedIds: AfTreeTableSelectedIds,
  nodeId: string,
  mode: AfTreeTableSelectionMode,
): AfTreeTableSelectedIds | undefined {
  return afHierarchyNextSelection(nodes, selectedIds, nodeId, mode);
}
