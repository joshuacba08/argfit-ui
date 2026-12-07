import {
  afHierarchyFind,
  afHierarchyIds,
  afHierarchyNextSelection,
  afHierarchyToggleExpanded,
  afHierarchyVisibleIds,
} from '../hierarchy/af-hierarchy';
import type {
  AfOrganizationChartExpandedIds,
  AfOrganizationChartNode,
  AfOrganizationChartSelectedIds,
  AfOrganizationChartSelectionMode,
} from '../types/organization-chart.types';

/**
 * Semántica de `AfOrganizationChart` con sus propios tipos, sobre la definición
 * única de `af-hierarchy`.
 *
 * Es la misma pregunta que contestan `AfTree` y `AfTreeTable` sobre nodos de
 * otro tipo, y acá estaba escrita dos veces más —escritorio y móvil, idénticas
 * línea por línea—. El renderer decide cómo se ve; acá se decide qué se abre y
 * qué queda elegido. Las reglas están en `af-hierarchy`.
 */

/** Todos los ids del organigrama, incluidas las ramas colapsadas. */
export function afOrganizationChartNodeIds<TData>(
  nodes: readonly AfOrganizationChartNode<TData>[],
): readonly string[] {
  return afHierarchyIds(nodes);
}

/** El nodo con ese id, a cualquier profundidad. */
export function afOrganizationChartFindNode<TData>(
  nodes: readonly AfOrganizationChartNode<TData>[],
  nodeId: string,
): AfOrganizationChartNode<TData> | undefined {
  return afHierarchyFind(nodes, nodeId);
}

/**
 * Ids de los nodos que hoy se ven, en el orden en que se recorren con las
 * flechas: las raíces y los descendientes de cada nodo expandido.
 */
export function afOrganizationChartVisibleIds<TData>(
  nodes: readonly AfOrganizationChartNode<TData>[],
  expandedIds: AfOrganizationChartExpandedIds,
): readonly string[] {
  return afHierarchyVisibleIds(nodes, expandedIds);
}

/** Abre o cierra un nodo, o `undefined` si no cambia nada. */
export function afOrganizationChartToggleExpanded<TData>(
  nodes: readonly AfOrganizationChartNode<TData>[],
  expandedIds: AfOrganizationChartExpandedIds,
  nodeId: string,
): AfOrganizationChartExpandedIds | undefined {
  return afHierarchyToggleExpanded(nodes, expandedIds, nodeId);
}

/** La selección que deja apretar un nodo, o `undefined` si no cambia nada. */
export function afOrganizationChartNextSelection<TData>(
  nodes: readonly AfOrganizationChartNode<TData>[],
  selectedIds: AfOrganizationChartSelectedIds,
  nodeId: string,
  mode: AfOrganizationChartSelectionMode,
): AfOrganizationChartSelectedIds | undefined {
  return afHierarchyNextSelection(nodes, selectedIds, nodeId, mode);
}
