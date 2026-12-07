/**
 * Expansión, selección y aplanado de cualquier colección jerárquica, sin DOM y
 * sin renderer.
 *
 * `AfTree` y `AfTreeTable` responden las mismas preguntas — qué nodos se ven
 * hoy, qué pasa al abrir uno, qué queda elegido al apretarlo — sobre nodos que
 * sólo comparten `id`, `children` y `disabled`. Sus tipos públicos no son
 * intercambiables (`AfTreeNode.label` es obligatorio y `AfTreeTableNode.label`
 * no), así que la respuesta estaba escrita dos veces por componente y cuatro en
 * total: escritorio y móvil de cada uno, idénticas línea por línea y sin nada
 * que obligara a que siguieran coincidiendo.
 *
 * Esto es la única definición. Los módulos de cada componente la envuelven con
 * sus propios tipos para que el consumidor nunca vea esta forma genérica.
 *
 * Tres reglas que los componentes no tenían:
 *
 * - `expandedIds` guarda nodos que hoy no se ven, y eso está bien: un subárbol
 *   colapsado tiene que recordar cómo estaba por dentro. Lo que no puede hacer
 *   es guardar ids que ya no están en `nodes`, porque esos no vuelven nunca y
 *   nadie los limpia.
 * - Un nodo deshabilitado no se expande ni se selecciona. El clic no llega,
 *   pero el teclado sí: un nodo bloqueado sigue siendo navegable a propósito,
 *   así que las flechas podían abrirlo.
 * - Que el no-cambio sea `undefined` deja a quien pregunta «se puede» y a quien
 *   emite el evento compartir una sola definición.
 */

export interface AfHierarchyNode {
  readonly id: string;
  readonly disabled?: boolean;
}

/**
 * Un nodo cuyos hijos son de su mismo tipo. Se escribe así, y no con
 * `children?: readonly AfHierarchyNode[]`, para que al bajar por el árbol el
 * tipo concreto del consumidor no se pierda y no haga falta ningún cast.
 */
export type AfHierarchyTree<TNode> = AfHierarchyNode & {
  readonly children?: readonly TNode[];
};

export type AfHierarchySelectionMode = 'none' | 'single' | 'multiple';

/** Una fila visible, con todo lo que el renderer necesita para dibujarla. */
export interface AfHierarchyRow<TNode> {
  readonly node: TNode;
  readonly parentId: string | null;
  readonly level: number;
  readonly hasChildren: boolean;
  readonly expanded: boolean;
  readonly selected: boolean;
  readonly disabled: boolean;
  /** Posición entre sus hermanos, desde 1, para `aria-posinset`. */
  readonly position: number;
  /** Cuántos hermanos hay en total, para `aria-setsize`. */
  readonly siblingCount: number;
}

/** Todos los ids del árbol, incluidos los de los subárboles colapsados. */
export function afHierarchyIds<TNode extends AfHierarchyTree<TNode>>(
  nodes: readonly TNode[],
): readonly string[] {
  return nodes.flatMap((node) => [node.id, ...afHierarchyIds(node.children ?? [])]);
}

/** El nodo con ese id, a cualquier profundidad. */
export function afHierarchyFind<TNode extends AfHierarchyTree<TNode>>(
  nodes: readonly TNode[],
  nodeId: string,
): TNode | undefined {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return node;
    }

    const found = afHierarchyFind(node.children ?? [], nodeId);

    if (found) {
      return found;
    }
  }

  return undefined;
}

/**
 * Ids de los nodos que hoy se ven: las raíces y los descendientes de cada nodo
 * expandido, en el orden en que se recorren con las flechas.
 */
export function afHierarchyVisibleIds<TNode extends AfHierarchyTree<TNode>>(
  nodes: readonly TNode[],
  expandedIds: readonly string[],
): readonly string[] {
  return afHierarchyRows(nodes, expandedIds, []).map((row) => row.node.id);
}

/**
 * Las filas que hoy se ven, aplanadas en el orden en que se leen.
 *
 * Un nodo expandido sin hijos no aporta nada: la expansión sólo baja por los
 * nodos que tienen por dónde bajar.
 */
export function afHierarchyRows<TNode extends AfHierarchyTree<TNode>>(
  nodes: readonly TNode[],
  expandedIds: readonly string[],
  selectedIds: readonly string[],
  options: { readonly disabled?: boolean } = {},
): readonly AfHierarchyRow<TNode>[] {
  const expanded = new Set(expandedIds);
  const selected = new Set(selectedIds);
  const allDisabled = options.disabled === true;

  const walk = (
    current: readonly TNode[],
    level: number,
    parentId: string | null,
  ): readonly AfHierarchyRow<TNode>[] =>
    current.flatMap((node, index) => {
      const children = node.children ?? [];
      const hasChildren = children.length > 0;
      const isExpanded = hasChildren && expanded.has(node.id);

      const row: AfHierarchyRow<TNode> = {
        node,
        parentId,
        level,
        hasChildren,
        expanded: isExpanded,
        selected: selected.has(node.id),
        disabled: allDisabled || node.disabled === true,
        position: index + 1,
        siblingCount: current.length,
      };

      return isExpanded ? [row, ...walk(children, level + 1, node.id)] : [row];
    });

  return walk(nodes, 0, null);
}

/** Abre o cierra un nodo, o `undefined` si no cambia nada. */
export function afHierarchyToggleExpanded<TNode extends AfHierarchyTree<TNode>>(
  nodes: readonly TNode[],
  expandedIds: readonly string[],
  nodeId: string,
): readonly string[] | undefined {
  const node = afHierarchyFind(nodes, nodeId);

  if (!node || node.disabled === true || (node.children?.length ?? 0) === 0) {
    return undefined;
  }

  const known = new Set(afHierarchyIds(nodes));
  const present = expandedIds.filter((id) => known.has(id));
  const next = present.includes(nodeId)
    ? present.filter((id) => id !== nodeId)
    : [...present, nodeId];

  // Limpiar ids fantasma es un cambio aunque el nodo no se haya movido: lo que
  // se emite tiene que ser lo que el consumidor puede guardar tal cual.
  return sameIds(next, expandedIds) ? undefined : next;
}

/** La selección que deja apretar un nodo, o `undefined` si no cambia nada. */
export function afHierarchyNextSelection<TNode extends AfHierarchyTree<TNode>>(
  nodes: readonly TNode[],
  selectedIds: readonly string[],
  nodeId: string,
  mode: AfHierarchySelectionMode,
): readonly string[] | undefined {
  const node = afHierarchyFind(nodes, nodeId);

  if (mode === 'none' || !node || node.disabled === true) {
    return undefined;
  }

  const known = new Set(afHierarchyIds(nodes));
  const present = selectedIds.filter((id) => known.has(id));

  if (mode === 'single') {
    return present.length === 1 && present[0] === nodeId ? undefined : [nodeId];
  }

  const next = present.includes(nodeId)
    ? present.filter((id) => id !== nodeId)
    : [...present, nodeId];

  return sameIds(next, selectedIds) ? undefined : next;
}

function sameIds(next: readonly string[], previous: readonly string[]): boolean {
  return next.length === previous.length && next.every((id, index) => id === previous[index]);
}
