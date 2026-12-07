import type {
  AfTreeExpandedIds,
  AfTreeNode,
  AfTreeSelectedIds,
  AfTreeSelectionMode,
} from '../types/tree.types';

/**
 * Semántica de expansión y selección de `AfTree`, sin DOM y sin renderer.
 *
 * Estaba escrita dos veces, idéntica línea por línea entre escritorio y móvil,
 * y nada obligaba a que las dos copias siguieran coincidiendo. Es el mismo
 * reparto que `af-kanban-move.ts`, `af-order-list-move.ts` y
 * `af-pick-list-transfer.ts`: el renderer decide cómo se ve, acá se decide qué
 * se abre y qué queda elegido.
 *
 * Dos reglas que el componente no tenía:
 *
 * - `expandedIds` guarda nodos que hoy no se ven, y eso está bien: un subárbol
 *   colapsado tiene que recordar cómo estaba por dentro. Lo que no puede hacer
 *   es guardar ids que ya no están en `nodes`, porque esos no vuelven nunca y
 *   nadie los limpia.
 * - Un nodo deshabilitado no se expande ni se selecciona. El clic no llega,
 *   pero el teclado sí: un nodo bloqueado sigue siendo navegable a propósito,
 *   así que las flechas podían abrirlo.
 */

/** Todos los ids del árbol, incluidos los de los subárboles colapsados. */
export function afTreeNodeIds(nodes: readonly AfTreeNode[]): readonly string[] {
  return nodes.flatMap((node) => [node.id, ...afTreeNodeIds(node.children ?? [])]);
}

/**
 * Ids de los nodos que hoy se ven: las raíces y los descendientes de cada nodo
 * expandido, en el orden en que se recorren con las flechas.
 */
export function afTreeVisibleIds(
  nodes: readonly AfTreeNode[],
  expandedIds: AfTreeExpandedIds,
): readonly string[] {
  const expanded = new Set(expandedIds);

  const walk = (current: readonly AfTreeNode[]): readonly string[] =>
    current.flatMap((node) =>
      expanded.has(node.id) ? [node.id, ...walk(node.children ?? [])] : [node.id],
    );

  return walk(nodes);
}

/** El nodo con ese id, a cualquier profundidad. */
export function afTreeFindNode(
  nodes: readonly AfTreeNode[],
  nodeId: string,
): AfTreeNode | undefined {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return node;
    }

    const found = afTreeFindNode(node.children ?? [], nodeId);

    if (found) {
      return found;
    }
  }

  return undefined;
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
  const node = afTreeFindNode(nodes, nodeId);

  if (!node || node.disabled === true || (node.children?.length ?? 0) === 0) {
    return undefined;
  }

  const known = new Set(afTreeNodeIds(nodes));
  const present = expandedIds.filter((id) => known.has(id));
  const wasExpanded = present.includes(nodeId);
  const next = wasExpanded
    ? present.filter((id) => id !== nodeId)
    : [...present, nodeId];

  // Limpiar ids fantasma es un cambio aunque el nodo no se haya movido: lo que
  // se emite tiene que ser lo que el consumidor puede guardar tal cual.
  if (next.length === expandedIds.length && next.every((id, index) => id === expandedIds[index])) {
    return undefined;
  }

  return next;
}

/** La selección que deja apretar un nodo, o `undefined` si no cambia nada. */
export function afTreeNextSelection(
  nodes: readonly AfTreeNode[],
  selectedIds: AfTreeSelectedIds,
  nodeId: string,
  mode: AfTreeSelectionMode,
): AfTreeSelectedIds | undefined {
  const node = afTreeFindNode(nodes, nodeId);

  if (mode === 'none' || !node || node.disabled === true) {
    return undefined;
  }

  const known = new Set(afTreeNodeIds(nodes));
  const present = selectedIds.filter((id) => known.has(id));

  if (mode === 'single') {
    return present.length === 1 && present[0] === nodeId ? undefined : [nodeId];
  }

  return present.includes(nodeId)
    ? present.filter((id) => id !== nodeId)
    : [...present, nodeId];
}
