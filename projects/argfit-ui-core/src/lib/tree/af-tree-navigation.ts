import {
  afHierarchyFind,
  afHierarchyIds,
  afHierarchyNextSelection,
  afHierarchyToggleExpanded,
  afHierarchyVisibleIds,
} from '../hierarchy/af-hierarchy';
import type {
  AfTreeExpandedIds,
  AfTreeNode,
  AfTreeSelectedIds,
  AfTreeSelectionMode,
} from '../types/tree.types';

/**
 * Semántica de expansión y selección de `AfTree` con sus propios tipos, sobre
 * la definición única de `af-hierarchy`.
 *
 * `AfTreeTable` responde exactamente las mismas preguntas sobre nodos de otro
 * tipo, así que las reglas viven en `af-hierarchy` y acá queda sólo el tipado
 * público: el consumidor nunca ve la forma genérica. Las reglas están escritas
 * ahí.
 */

/** Todos los ids del árbol, incluidos los de los subárboles colapsados. */
export function afTreeNodeIds(nodes: readonly AfTreeNode[]): readonly string[] {
  return afHierarchyIds(nodes);
}

/**
 * Ids de los nodos que hoy se ven: las raíces y los descendientes de cada nodo
 * expandido, en el orden en que se recorren con las flechas.
 */
export function afTreeVisibleIds(
  nodes: readonly AfTreeNode[],
  expandedIds: AfTreeExpandedIds,
): readonly string[] {
  return afHierarchyVisibleIds(nodes, expandedIds);
}

/** El nodo con ese id, a cualquier profundidad. */
export function afTreeFindNode(
  nodes: readonly AfTreeNode[],
  nodeId: string,
): AfTreeNode | undefined {
  return afHierarchyFind(nodes, nodeId);
}

/**
 * Abre o cierra un nodo, o `undefined` si no cambia nada.
 *
 * Que el no-cambio sea `undefined` deja a quien pregunta «se puede» y a quien
 * emite el evento compartir una sola definición.
 */
export function afTreeToggleExpanded(
  nodes: readonly AfTreeNode[],
  expandedIds: AfTreeExpandedIds,
  nodeId: string,
): AfTreeExpandedIds | undefined {
  return afHierarchyToggleExpanded(nodes, expandedIds, nodeId);
}

/** La selección que deja apretar un nodo, o `undefined` si no cambia nada. */
export function afTreeNextSelection(
  nodes: readonly AfTreeNode[],
  selectedIds: AfTreeSelectedIds,
  nodeId: string,
  mode: AfTreeSelectionMode,
): AfTreeSelectedIds | undefined {
  return afHierarchyNextSelection(nodes, selectedIds, nodeId, mode);
}
