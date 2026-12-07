import { NgTemplateOutlet } from '@angular/common';
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    inject,
    input,
    output,
    signal,
    type TemplateRef,
    ViewEncapsulation,
} from '@angular/core';

import {
    afTreeNextSelection,
    afTreeToggleExpanded,
    afTreeVisibleIds,
    type AfTreeDensity,
    type AfTreeExpandedIds,
    type AfTreeNode,
    type AfTreeNodeContext,
    type AfTreeNodeTemplate,
    type AfTreeSelectedIds,
    type AfTreeSelectionMode,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { AfBadgeDesktopComponent } from '../badge/af-badge-desktop.component';

type AfTreeDesktopState = 'ready' | 'loading' | 'empty' | 'error';

/**
 * Los ids de las filas tienen que ser únicos en el documento, y nada impide que
 * dos árboles de la misma pantalla compartan los ids de sus nodos.
 */
let nextTreeInstance = 0;

@Component({
  selector: 'af-tree-desktop',
  imports: [AfBadgeDesktopComponent, AfIconComponent, NgTemplateOutlet],
  templateUrl: './af-tree-desktop.component.html',
  styleUrl: './af-tree-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-tree-desktop',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfTreeDesktopComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly instance = `af-tree-${(nextTreeInstance += 1)}`;

  readonly nodes = input<readonly AfTreeNode[]>([]);
  readonly selectedIds = input<AfTreeSelectedIds>([]);
  readonly expandedIds = input<AfTreeExpandedIds>([]);
  readonly selectionMode = input<AfTreeSelectionMode>('single');
  readonly density = input<AfTreeDensity>('comfortable');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly emptyTitle = input('Sin nodos');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Arbol');
  readonly nodeTemplate = input<AfTreeNodeTemplate | undefined>(undefined);
  readonly actionsTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly emptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly loadingTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly selectionChange = output<AfTreeSelectedIds>();
  readonly expandedChange = output<AfTreeExpandedIds>();
  readonly nodePressed = output<AfTreeNode>();

  protected readonly state = computed<AfTreeDesktopState>(() => {
    if (this.error()) {
      return 'error';
    }

    if (this.loading()) {
      return 'loading';
    }

    return this.nodes().length > 0 ? 'ready' : 'empty';
  });

  protected readonly selectedIdSet = computed(() => new Set(this.selectedIds()));
  protected readonly expandedIdSet = computed(() => new Set(this.expandedIds()));
  protected readonly selectionEnabled = computed(() => this.selectionMode() !== 'none');
  protected readonly skeletonItems = computed(() => Array.from({ length: 4 }, (_, index) => index));

  /** El nodo con el foco, para que el árbol entero sea una sola parada de Tab. */
  private readonly focusedNodeId = signal<string | undefined>(undefined);

  /**
   * El árbol se declara `role="tree"`: se recorre con flechas y entero es una
   * parada de Tab. Con un botón tabulable por nodo, un árbol de treinta nodos
   * son treinta Tabs para pasar de largo.
   *
   * La parada sigue existiendo con el árbol deshabilitado: lo que no se puede
   * es actuar, no mirar.
   */
  protected readonly tabbableNodeId = computed(() => {
    const visible = afTreeVisibleIds(this.nodes(), this.expandedIds());
    const focused = this.focusedNodeId();

    if (focused && visible.includes(focused)) {
      return focused;
    }

    const selected = this.selectedIdSet();
    return visible.find((id) => selected.has(id)) ?? visible[0];
  });

  /**
   * De dónde sale el nombre del nodo.
   *
   * El subárbol cuelga del treeitem, que es lo que pide `tree`. Sin esto el
   * cálculo del nombre baja por todo lo que hay adentro, y la raíz de un árbol
   * de veinte nodos se llama con los veinte: un nodo con hijos deja de ser
   * distinguible por su nombre.
   */
  protected labelId(node: AfTreeNode): string {
    return `${this.instance}-${node.id}`;
  }

  protected isNodeDisabled(node: AfTreeNode): boolean {
    return this.disabled() || node.disabled === true;
  }

  protected onNodeFocus(node: AfTreeNode): void {
    this.focusedNodeId.set(node.id);
  }

  protected hasChildren(node: AfTreeNode): boolean {
    return (node.children?.length ?? 0) > 0;
  }

  protected isExpanded(nodeId: string): boolean {
    return this.expandedIdSet().has(nodeId);
  }

  protected isSelected(nodeId: string): boolean {
    return this.selectedIdSet().has(nodeId);
  }

  protected nodeContext(node: AfTreeNode, level: number): AfTreeNodeContext {
    return {
      $implicit: node,
      node,
      nodeId: node.id,
      level,
      expanded: this.isExpanded(node.id),
      selected: this.isSelected(node.id),
      hasChildren: this.hasChildren(node),
    };
  }

  protected onToggleClick(event: MouseEvent, nodeId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.toggleExpanded(nodeId);
  }

  /**
   * Los treeitem ahora anidan unos dentro de otros, que es lo que pide `tree`:
   * un click o una tecla en un hijo pasa por todos sus ancestros. El dueño del
   * evento es el treeitem más cercano al origen, no cada uno que lo ve pasar.
   */
  private isOwnEvent(event: Event, nodeId: string): boolean {
    const target = event.target as HTMLElement | null;
    return target?.closest('[role="treeitem"]')?.getAttribute('data-node-id') === nodeId;
  }

  protected onNodeClick(event: MouseEvent, node: AfTreeNode): void {
    if (this.isOwnEvent(event, node.id)) {
      this.onNodePressed(node);
    }
  }

  protected onNodePressed(node: AfTreeNode): void {
    if (this.isNodeDisabled(node)) {
      return;
    }

    const next = afTreeNextSelection(this.nodes(), this.selectedIds(), node.id, this.selectionMode());

    if (next) {
      this.selectionChange.emit(next);
    }

    this.nodePressed.emit(node);
  }

  protected onNodeKeydown(event: KeyboardEvent, node: AfTreeNode, parentId: string | null): void {
    if (!this.isOwnEvent(event, node.id)) {
      return;
    }

    const currentTarget = event.currentTarget as HTMLElement | null;

    switch (event.key) {
      case 'Enter':
      case ' ':
      case 'Spacebar':
        event.preventDefault();
        this.onNodePressed(node);
        return;
      case 'ArrowRight':
        event.preventDefault();
        if (this.hasChildren(node)) {
          if (!this.isExpanded(node.id)) {
            this.toggleExpanded(node.id);
            return;
          }

          this.focusFirstChild(node.id);
        }
        return;
      case 'ArrowLeft':
        event.preventDefault();
        if (this.hasChildren(node) && this.isExpanded(node.id)) {
          this.toggleExpanded(node.id);
          return;
        }

        this.focusByNodeId(parentId);
        return;
      case 'ArrowDown':
        event.preventDefault();
        this.focusRelative(currentTarget, 1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        this.focusRelative(currentTarget, -1);
        return;
      case 'Home':
        event.preventDefault();
        this.focusEdge('start');
        return;
      case 'End':
        event.preventDefault();
        this.focusEdge('end');
        return;
      default:
        return;
    }
  }

  private toggleExpanded(nodeId: string): void {
    if (this.disabled()) {
      return;
    }

    const next = afTreeToggleExpanded(this.nodes(), this.expandedIds(), nodeId);

    if (next) {
      this.expandedChange.emit(next);
    }
  }

  private focusRelative(currentTarget: HTMLElement | null, delta: number): void {
    if (!currentTarget) {
      return;
    }

    const buttons = this.visibleNodeButtons();
    const currentIndex = buttons.indexOf(currentTarget);
    if (currentIndex < 0) {
      return;
    }

    const nextIndex = currentIndex + delta;
    if (nextIndex < 0 || nextIndex >= buttons.length) {
      return;
    }

    buttons[nextIndex]?.focus();
  }

  private focusEdge(edge: 'start' | 'end'): void {
    const buttons = this.visibleNodeButtons();
    const target = edge === 'start' ? buttons[0] : buttons[buttons.length - 1];
    target?.focus();
  }

  private focusFirstChild(parentId: string): void {
    const target = this.visibleNodeButtons().find((button) => button.dataset['parentId'] === parentId);
    target?.focus();
  }

  private focusByNodeId(nodeId: string | null): void {
    if (!nodeId) {
      return;
    }

    const target = this.visibleNodeButtons().find((button) => button.dataset['nodeId'] === nodeId);
    target?.focus();
  }

  /**
   * Los nodos que se ven, incluidos los bloqueados: un nodo deshabilitado se
   * anuncia con `aria-disabled` y sigue siendo navegable, así que las flechas
   * no lo saltan. Con el `disabled` nativo el navegador lo sacaba del foco y
   * quien usa el teclado no se enteraba de que estaba ahí ni de que tenía
   * hijos.
   */
  private visibleNodeButtons(): HTMLElement[] {
    return Array.from(
      this.hostRef.nativeElement.querySelectorAll<HTMLElement>('[role="treeitem"]'),
    );
  }
}
