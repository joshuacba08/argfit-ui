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
    afOrganizationChartFindNode,
    afOrganizationChartNextSelection,
    afOrganizationChartToggleExpanded,
    afOrganizationChartVisibleIds,
    type AfOrganizationChartDensity,
    type AfOrganizationChartExpandedIds,
    type AfOrganizationChartNode,
    type AfOrganizationChartNodeContext,
    type AfOrganizationChartNodeTemplate,
    type AfOrganizationChartSelectedIds,
    type AfOrganizationChartSelectionMode,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { AfAvatarDesktopComponent } from '../avatar/af-avatar-desktop.component';
import { AfBadgeDesktopComponent } from '../badge/af-badge-desktop.component';

type AfOrganizationChartDesktopState = 'ready' | 'loading' | 'empty' | 'error';

@Component({
  selector: 'af-organization-chart-desktop',
  imports: [AfAvatarDesktopComponent, AfBadgeDesktopComponent, AfIconComponent, NgTemplateOutlet],
  templateUrl: './af-organization-chart-desktop.component.html',
  styleUrl: './af-organization-chart-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-organization-chart-desktop',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfOrganizationChartDesktopComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly nodes = input<readonly AfOrganizationChartNode[]>([]);
  readonly selectedIds = input<AfOrganizationChartSelectedIds>([]);
  readonly expandedIds = input<AfOrganizationChartExpandedIds>([]);
  readonly selectionMode = input<AfOrganizationChartSelectionMode>('single');
  readonly density = input<AfOrganizationChartDensity>('comfortable');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly emptyTitle = input('Sin estructura');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Organigrama');
  readonly nodeTemplate = input<AfOrganizationChartNodeTemplate | undefined>(undefined);
  readonly actionsTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly emptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly loadingTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly selectionChange = output<AfOrganizationChartSelectedIds>();
  readonly expandedChange = output<AfOrganizationChartExpandedIds>();
  readonly nodePressed = output<AfOrganizationChartNode>();

  protected readonly state = computed<AfOrganizationChartDesktopState>(() => {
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
  protected readonly skeletonItems = computed(() => Array.from({ length: 3 }, (_, index) => index));

  /** El nodo con el foco, para que el organigrama sea una sola parada de Tab. */
  private readonly focusedNodeId = signal<string | undefined>(undefined);

  /**
   * El organigrama se declara `role="tree"`: se recorre con flechas y entero es
   * una parada de Tab. Antes había un botón tabulable por persona y otro de
   * toggle por cada una con equipo, así que un organigrama de treinta personas
   * eran sesenta Tabs para pasar de largo.
   *
   * La parada sigue existiendo con el organigrama deshabilitado: lo que no se
   * puede es actuar, no mirar.
   */
  protected readonly tabbableNodeId = computed(() => {
    const visible = afOrganizationChartVisibleIds(this.nodes(), this.expandedIds());
    const focused = this.focusedNodeId();

    if (focused && visible.includes(focused)) {
      return focused;
    }

    const selected = this.selectedIdSet();
    return visible.find((id) => selected.has(id)) ?? visible[0];
  });

  /** Lo último que pasó, para quien no ve el organigrama. */
  protected readonly liveMessage = signal('');

  protected hasChildren(node: AfOrganizationChartNode): boolean {
    return (node.children?.length ?? 0) > 0;
  }

  protected isExpanded(nodeId: string): boolean {
    return this.expandedIdSet().has(nodeId);
  }

  protected isSelected(nodeId: string): boolean {
    return this.selectedIdSet().has(nodeId);
  }

  protected isNodeDisabled(node: AfOrganizationChartNode): boolean {
    return this.disabled() || node.disabled === true;
  }

  protected childrenFor(node: AfOrganizationChartNode): readonly AfOrganizationChartNode[] {
    return node.children ?? [];
  }

  /**
   * El nombre del nodo.
   *
   * El subárbol cuelga del treeitem, que es lo que pide `tree`, y el cálculo
   * del nombre baja por todo lo que hay adentro: la raíz de un organigrama de
   * veinte personas se llamaba con las veinte y dejaba de ser distinguible.
   * El cargo entra porque es lo que identifica a la persona en el organigrama;
   * la descripción y el meta quedan como contenido del nodo.
   */
  protected nodeName(node: AfOrganizationChartNode): string {
    return node.title ? `${node.label}, ${node.title}` : node.label;
  }

  protected nodeContext(node: AfOrganizationChartNode, level: number): AfOrganizationChartNodeContext {
    return {
      $implicit: node,
      node,
      nodeId: node.id,
      level,
      expanded: this.isExpanded(node.id),
      selected: this.isSelected(node.id),
      hasChildren: this.hasChildren(node),
      childCount: node.children?.length ?? 0,
    };
  }

  protected onToggleClick(event: MouseEvent, nodeId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.toggleExpanded(nodeId);
  }

  /**
   * Los treeitem anidan unos dentro de otros, que es lo que pide `tree`: un
   * click o una tecla en un hijo pasa por todos sus ancestros. El dueño del
   * evento es el treeitem más cercano al origen, no cada uno que lo ve pasar.
   */
  private isOwnEvent(event: Event, nodeId: string): boolean {
    const target = event.target as HTMLElement | null;
    return target?.closest('[role="treeitem"]')?.getAttribute('data-node-id') === nodeId;
  }

  protected onNodeClick(event: MouseEvent, node: AfOrganizationChartNode): void {
    if (this.isOwnEvent(event, node.id)) {
      this.onNodePressed(node);
    }
  }

  protected onNodeFocus(node: AfOrganizationChartNode): void {
    this.focusedNodeId.set(node.id);
  }

  protected onNodePressed(node: AfOrganizationChartNode): void {
    if (this.isNodeDisabled(node)) {
      return;
    }

    this.changeSelection(node);
    this.nodePressed.emit(node);
  }

  protected onNodeKeydown(
    event: KeyboardEvent,
    node: AfOrganizationChartNode,
    parentId: string | null,
  ): void {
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

  private changeSelection(node: AfOrganizationChartNode): void {
    const next = afOrganizationChartNextSelection(
      this.nodes(),
      this.selectedIds(),
      node.id,
      this.selectionMode(),
    );

    if (!next) {
      return;
    }

    const name = this.nodeName(node);
    this.liveMessage.set(next.includes(node.id) ? `${name} seleccionado` : `${name} deseleccionado`);
    this.selectionChange.emit(next);
  }

  private toggleExpanded(nodeId: string): void {
    if (this.disabled()) {
      return;
    }

    const next = afOrganizationChartToggleExpanded(this.nodes(), this.expandedIds(), nodeId);

    if (!next) {
      return;
    }

    const node = afOrganizationChartFindNode(this.nodes(), nodeId);
    if (node) {
      const name = this.nodeName(node);
      this.liveMessage.set(next.includes(nodeId) ? `${name} expandido` : `${name} contraido`);
    }

    this.expandedChange.emit(next);
  }

  private focusRelative(currentTarget: HTMLElement | null, delta: number): void {
    if (!currentTarget) {
      return;
    }

    const items = this.nodeElements();
    const currentIndex = items.indexOf(currentTarget);
    if (currentIndex < 0) {
      return;
    }

    const nextIndex = currentIndex + delta;
    if (nextIndex < 0 || nextIndex >= items.length) {
      return;
    }

    items[nextIndex]?.focus();
  }

  private focusEdge(edge: 'start' | 'end'): void {
    const items = this.nodeElements();
    const target = edge === 'start' ? items[0] : items[items.length - 1];
    target?.focus();
  }

  private focusFirstChild(parentId: string): void {
    const target = this.nodeElements().find((item) => item.dataset['parentId'] === parentId);
    target?.focus();
  }

  private focusByNodeId(nodeId: string | null): void {
    if (!nodeId) {
      return;
    }

    const target = this.nodeElements().find((item) => item.dataset['nodeId'] === nodeId);
    target?.focus();
  }

  /**
   * Los nodos que se ven, incluidos los bloqueados: un nodo deshabilitado se
   * anuncia con `aria-disabled` y sigue siendo navegable. Con el `disabled`
   * nativo el navegador lo sacaba del foco y quien usa el teclado no se
   * enteraba de que la persona estaba en el organigrama ni de que tenía equipo.
   */
  private nodeElements(): HTMLElement[] {
    return Array.from(
      this.hostRef.nativeElement.querySelectorAll<HTMLElement>('[role="treeitem"]'),
    );
  }
}
