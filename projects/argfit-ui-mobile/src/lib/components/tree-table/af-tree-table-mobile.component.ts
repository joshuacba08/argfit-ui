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
    afTreeTableNextSelection,
    afTreeTableRows,
    afTreeTableToggleExpanded,
    type AfDataTableColumn,
    type AfTreeTableCellContext,
    type AfTreeTableCellTemplate,
    type AfTreeTableDensity,
    type AfTreeTableExpandedIds,
    type AfTreeTableNode,
    type AfTreeTableRow,
    type AfTreeTableSelectedIds,
    type AfTreeTableSelectionMode,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { AfBadgeMobileComponent } from '../badge/af-badge-mobile.component';

type AfTreeTableMobileState = 'ready' | 'loading' | 'empty' | 'error';

@Component({
  selector: 'af-tree-table-mobile',
  imports: [AfBadgeMobileComponent, AfIconComponent, NgTemplateOutlet],
  templateUrl: './af-tree-table-mobile.component.html',
  styleUrl: './af-tree-table-mobile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-tree-table-mobile',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfTreeTableMobileComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly columns = input.required<readonly AfDataTableColumn[]>();
  readonly nodes = input<readonly AfTreeTableNode[]>([]);
  readonly treeColumnKey = input<string | undefined>(undefined);
  readonly selectedIds = input<AfTreeTableSelectedIds>([]);
  readonly expandedIds = input<AfTreeTableExpandedIds>([]);
  readonly selectionMode = input<AfTreeTableSelectionMode>('single');
  readonly density = input<AfTreeTableDensity>('compact');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly emptyTitle = input('Sin nodos');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Lista jerarquica');
  readonly cellTemplates = input<readonly AfTreeTableCellTemplate[]>([]);
  readonly actionsTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly emptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly loadingTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly selectionChange = output<AfTreeTableSelectedIds>();
  readonly expandedChange = output<AfTreeTableExpandedIds>();
  readonly nodePressed = output<AfTreeTableNode>();

  protected readonly state = computed<AfTreeTableMobileState>(() => {
    if (this.error()) {
      return 'error';
    }

    if (this.loading()) {
      return 'loading';
    }

    return this.nodes().length > 0 ? 'ready' : 'empty';
  });

  protected readonly selectionEnabled = computed(() => this.selectionMode() !== 'none');
  protected readonly cellTemplateMap = computed(
    () => new Map(this.cellTemplates().map((item) => [item.columnKey, item.template])),
  );
  protected readonly resolvedTreeColumn = computed(
    () => this.columns().find((column) => column.key === this.treeColumnKey()) ?? this.columns()[0],
  );
  protected readonly secondaryColumns = computed(() =>
    this.columns().filter((column) => column.key !== this.resolvedTreeColumn()?.key),
  );
  protected readonly skeletonItems = computed(() => Array.from({ length: 4 }, (_, index) => index));

  /**
   * Las filas que se ven, con su nivel y su lugar entre hermanos.
   *
   * El aplanado vive en `@argfit-ui/core`: era idéntico línea por línea al de
   * escritorio y nada obligaba a que las dos copias siguieran coincidiendo.
   */
  protected readonly flatRows = computed(() =>
    afTreeTableRows(this.nodes(), this.expandedIds(), this.selectedIds(), {
      disabled: this.disabled(),
    }),
  );

  /** El nodo con el foco, para que la lista entera sea una sola parada de Tab. */
  private readonly focusedNodeId = signal<string | undefined>(undefined);

  protected readonly tabbableNodeId = computed(() => {
    const rows = this.flatRows();
    const focused = this.focusedNodeId();

    if (focused && rows.some((row) => row.node.id === focused)) {
      return focused;
    }

    return (rows.find((row) => row.selected) ?? rows[0])?.node.id;
  });

  /** Lo último que pasó, para quien no ve la lista. */
  protected readonly liveMessage = signal('');

  protected cellTemplateFor(
    column: AfDataTableColumn,
  ): TemplateRef<AfTreeTableCellContext> | undefined {
    return this.cellTemplateMap().get(column.key);
  }

  protected cellContext(
    row: AfTreeTableRow,
    column: AfDataTableColumn,
  ): AfTreeTableCellContext {
    const value = this.cellValue(row.node, column);

    return {
      $implicit: value,
      value,
      node: row.node,
      data: row.node.data,
      column,
      nodeId: row.node.id,
      level: row.level,
      expanded: row.expanded,
      selected: row.selected,
      hasChildren: row.hasChildren,
    };
  }

  protected displayValue(node: AfTreeTableNode, column: AfDataTableColumn): string {
    const labelledValue = column.valueLabel?.(node.data);
    if (labelledValue !== undefined) {
      return labelledValue;
    }

    const value = this.cellValue(node, column);
    if (value === null || value === undefined || value === '') {
      return '-';
    }

    return String(value);
  }

  protected isTreeColumn(column: AfDataTableColumn): boolean {
    return column.key === this.resolvedTreeColumn()?.key;
  }

  protected onToggleClick(event: MouseEvent, nodeId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.toggleExpanded(nodeId);
  }

  protected onSelectionToggle(event: MouseEvent, row: AfTreeTableRow): void {
    event.preventDefault();
    event.stopPropagation();
    this.changeSelection(row);
  }

  protected onNodeClick(row: AfTreeTableRow): void {
    this.onNodePressed(row);
  }

  protected onNodeFocus(row: AfTreeTableRow): void {
    this.focusedNodeId.set(row.node.id);
  }

  /**
   * La tarjeta escuchaba `click` y nada más: no era enfocable ni tenía rol, así
   * que con el teclado no había forma de apretar una fila. Ahora la lista es un
   * `tree` que se recorre con flechas y es una sola parada de Tab.
   */
  protected onNodeKeydown(event: KeyboardEvent, row: AfTreeTableRow): void {
    const currentTarget = event.currentTarget as HTMLElement | null;

    switch (event.key) {
      case 'Enter':
      case ' ':
      case 'Spacebar':
        event.preventDefault();
        this.onNodePressed(row);
        return;
      case 'ArrowRight':
        event.preventDefault();
        if (row.hasChildren) {
          if (!row.expanded) {
            this.toggleExpanded(row.node.id);
            return;
          }

          this.focusFirstChild(row.node.id);
        }
        return;
      case 'ArrowLeft':
        event.preventDefault();
        if (row.hasChildren && row.expanded) {
          this.toggleExpanded(row.node.id);
          return;
        }

        this.focusByNodeId(row.parentId);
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

  private onNodePressed(row: AfTreeTableRow): void {
    if (row.disabled) {
      return;
    }

    this.changeSelection(row);
    this.nodePressed.emit(row.node);
  }

  private nodeName(node: AfTreeTableNode): string {
    const treeColumn = this.resolvedTreeColumn();
    const shown = treeColumn ? this.displayValue(node, treeColumn) : '-';
    return shown === '-' ? (node.label ?? node.id) : shown;
  }

  private changeSelection(row: AfTreeTableRow): void {
    if (row.disabled) {
      return;
    }

    const next = afTreeTableNextSelection(
      this.nodes(),
      this.selectedIds(),
      row.node.id,
      this.selectionMode(),
    );

    if (!next) {
      return;
    }

    const name = this.nodeName(row.node);
    this.liveMessage.set(
      next.includes(row.node.id) ? `${name} seleccionado` : `${name} deseleccionado`,
    );
    this.selectionChange.emit(next);
  }

  private toggleExpanded(nodeId: string): void {
    const next = afTreeTableToggleExpanded(this.nodes(), this.expandedIds(), nodeId);

    if (!next) {
      return;
    }

    const row = this.flatRows().find((entry) => entry.node.id === nodeId);
    if (row) {
      const name = this.nodeName(row.node);
      this.liveMessage.set(next.includes(nodeId) ? `${name} expandido` : `${name} contraido`);
    }

    this.expandedChange.emit(next);
  }

  private cellValue(node: AfTreeTableNode, column: AfDataTableColumn): unknown {
    const value = this.valueByKey(node.data, column.key);
    if ((value === null || value === undefined || value === '') && this.isTreeColumn(column)) {
      return node.label ?? value;
    }

    return value;
  }

  private valueByKey(value: unknown, key: string): unknown {
    if (!this.isRecord(value)) {
      return undefined;
    }

    return value[key];
  }

  private focusRelative(currentTarget: HTMLElement | null, delta: number): void {
    if (!currentTarget) {
      return;
    }

    const items = this.itemElements();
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
    const items = this.itemElements();
    const target = edge === 'start' ? items[0] : items[items.length - 1];
    target?.focus();
  }

  private focusFirstChild(parentId: string): void {
    const target = this.itemElements().find((item) => item.dataset['parentId'] === parentId);
    target?.focus();
  }

  private focusByNodeId(nodeId: string | null): void {
    if (!nodeId) {
      return;
    }

    const target = this.itemElements().find((item) => item.dataset['nodeId'] === nodeId);
    target?.focus();
  }

  /**
   * Los nodos que se ven, incluidos los bloqueados: un nodo deshabilitado se
   * anuncia con `aria-disabled` y sigue siendo navegable, así que las flechas
   * no lo saltan.
   */
  private itemElements(): HTMLElement[] {
    return Array.from(
      this.hostRef.nativeElement.querySelectorAll<HTMLElement>('[role="treeitem"]'),
    );
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }
}
