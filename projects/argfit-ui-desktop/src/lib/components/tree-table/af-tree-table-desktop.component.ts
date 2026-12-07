import { NgStyle, NgTemplateOutlet } from '@angular/common';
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

import { AfBadgeDesktopComponent } from '../badge/af-badge-desktop.component';

type AfTreeTableDesktopState = 'ready' | 'loading' | 'empty' | 'error';

@Component({
  selector: 'af-tree-table-desktop',
  imports: [AfBadgeDesktopComponent, AfIconComponent, NgStyle, NgTemplateOutlet],
  templateUrl: './af-tree-table-desktop.component.html',
  styleUrl: './af-tree-table-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-tree-table-desktop',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfTreeTableDesktopComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly columns = input.required<readonly AfDataTableColumn[]>();
  readonly nodes = input<readonly AfTreeTableNode[]>([]);
  readonly treeColumnKey = input<string | undefined>(undefined);
  readonly selectedIds = input<AfTreeTableSelectedIds>([]);
  readonly expandedIds = input<AfTreeTableExpandedIds>([]);
  readonly selectionMode = input<AfTreeTableSelectionMode>('single');
  readonly density = input<AfTreeTableDensity>('normal');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly emptyTitle = input('Sin nodos');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Tabla jerarquica');
  readonly cellTemplates = input<readonly AfTreeTableCellTemplate[]>([]);
  readonly actionsTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly emptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly loadingTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly selectionChange = output<AfTreeTableSelectedIds>();
  readonly expandedChange = output<AfTreeTableExpandedIds>();
  readonly nodePressed = output<AfTreeTableNode>();

  protected readonly state = computed<AfTreeTableDesktopState>(() => {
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
  protected readonly tableColumnCount = computed(
    () => this.columns().length + (this.selectionEnabled() ? 1 : 0),
  );
  protected readonly skeletonColumns = computed(() =>
    Array.from({ length: this.tableColumnCount() }, (_, index) => index),
  );

  /**
   * Las filas que se ven, con su nivel y su lugar entre hermanos.
   *
   * El aplanado vive en `@argfit-ui/core`: era idéntico línea por línea al de
   * móvil y nada obligaba a que las dos copias siguieran coincidiendo.
   */
  protected readonly flatRows = computed(() =>
    afTreeTableRows(this.nodes(), this.expandedIds(), this.selectedIds(), {
      disabled: this.disabled(),
    }),
  );

  /** La fila con el foco, para que la tabla entera sea una sola parada de Tab. */
  private readonly focusedNodeId = signal<string | undefined>(undefined);

  /**
   * La tabla se declara `role="treegrid"`: se recorre con flechas y entera es
   * una parada de Tab. Con una parada por fila, una jerarquía de treinta nodos
   * son treinta Tabs para pasar de largo.
   *
   * La parada sigue existiendo con la tabla deshabilitada: lo que no se puede
   * es actuar, no mirar.
   */
  protected readonly tabbableNodeId = computed(() => {
    const rows = this.flatRows();
    const focused = this.focusedNodeId();

    if (focused && rows.some((row) => row.node.id === focused)) {
      return focused;
    }

    return (rows.find((row) => row.selected) ?? rows[0])?.node.id;
  });

  /** Lo último que pasó, para quien no ve la tabla. */
  protected readonly liveMessage = signal('');

  protected columnStyle(column: AfDataTableColumn): Record<string, string> | null {
    if (!column.width && !column.minWidth) {
      return null;
    }

    return {
      ...(column.width ? { width: column.width } : {}),
      ...(column.minWidth ? { minWidth: column.minWidth } : {}),
    };
  }

  protected isTreeColumn(column: AfDataTableColumn): boolean {
    return column.key === this.resolvedTreeColumn()?.key;
  }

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

  protected onRowClick(row: AfTreeTableRow): void {
    this.onRowPressed(row);
  }

  protected onRowFocus(row: AfTreeTableRow): void {
    this.focusedNodeId.set(row.node.id);
  }

  protected onRowKeydown(event: KeyboardEvent, row: AfTreeTableRow): void {
    const currentTarget = event.currentTarget as HTMLElement | null;

    switch (event.key) {
      case 'Enter':
      case ' ':
      case 'Spacebar':
        event.preventDefault();
        this.onRowPressed(row);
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

  private onRowPressed(row: AfTreeTableRow): void {
    if (row.disabled) {
      return;
    }

    this.changeSelection(row);
    this.nodePressed.emit(row.node);
  }

  /**
   * El nombre con el que se anuncia la fila: el de la columna del árbol, que es
   * lo que se lee en la pantalla, y el id sólo si no hay nada mejor.
   */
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

    const rows = this.rowElements();
    const currentIndex = rows.indexOf(currentTarget);
    if (currentIndex < 0) {
      return;
    }

    const nextIndex = currentIndex + delta;
    if (nextIndex < 0 || nextIndex >= rows.length) {
      return;
    }

    rows[nextIndex]?.focus();
  }

  private focusEdge(edge: 'start' | 'end'): void {
    const rows = this.rowElements();
    const target = edge === 'start' ? rows[0] : rows[rows.length - 1];
    target?.focus();
  }

  private focusFirstChild(parentId: string): void {
    const target = this.rowElements().find((row) => row.dataset['parentId'] === parentId);
    target?.focus();
  }

  private focusByNodeId(nodeId: string | null): void {
    if (!nodeId) {
      return;
    }

    const target = this.rowElements().find((row) => row.dataset['nodeId'] === nodeId);
    target?.focus();
  }

  /**
   * Las filas que se ven, incluidas las bloqueadas: una fila deshabilitada se
   * anuncia con `aria-disabled` y sigue siendo navegable, así que las flechas
   * no la saltan. Con el `disabled` nativo el navegador la sacaba del foco y
   * quien usa el teclado no se enteraba de que estaba ahí ni de que tenía
   * hijos.
   */
  private rowElements(): HTMLElement[] {
    return Array.from(
      this.hostRef.nativeElement.querySelectorAll<HTMLElement>('[role="row"][data-node-id]'),
    );
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }
}
