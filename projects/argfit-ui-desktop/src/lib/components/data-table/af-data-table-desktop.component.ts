import { NgStyle, NgTemplateOutlet } from '@angular/common';
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    output,
    type TemplateRef,
    ViewEncapsulation,
} from '@angular/core';

import {
    afDataTableIsRowEvent,
    afDataTablePageWindow,
    afDataTableRowId,
    afDataTableValue,
    afDataTableView,
    type AfDataTableCellContext,
    type AfDataTableCellTemplate,
    type AfDataTableColumn,
    type AfDataTableDensity,
    type AfDataTableExpandedRowContext,
    type AfDataTableExpandedRowTemplate,
    type AfDataTablePageChange,
    type AfDataTablePagination,
    type AfDataTableSelectionMode,
    type AfDataTableSort,
    type AfIconName,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

type AfDataTableState = 'ready' | 'loading' | 'empty' | 'error';
type AfDataTableAriaSort = 'ascending' | 'descending' | 'none' | null;

@Component({
  selector: 'af-data-table-desktop',
  imports: [AfIconComponent, NgStyle, NgTemplateOutlet],
  templateUrl: './af-data-table-desktop.component.html',
  styleUrl: './af-data-table-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-data-table-desktop',
    '[class]': 'hostClasses()',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-selection-mode]': 'selectionMode()',
  },
})
export class AfDataTableDesktopComponent {
  readonly columns = input.required<readonly AfDataTableColumn[]>();
  readonly rows = input<readonly unknown[]>([]);
  readonly rowIdKey = input('id');
  readonly density = input<AfDataTableDensity>('normal');
  readonly selectionMode = input<AfDataTableSelectionMode>('none');
  readonly selectedRowIds = input<readonly string[]>([]);
  readonly expandedRowIds = input<readonly string[]>([]);
  readonly sort = input<AfDataTableSort | undefined>(undefined);
  readonly pagination = input<AfDataTablePagination | undefined>(undefined);
  readonly loading = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly emptyTitle = input('Sin datos');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Tabla de datos');
  readonly cellTemplates = input<readonly AfDataTableCellTemplate[]>([]);
  readonly expandedRowTemplate = input<AfDataTableExpandedRowTemplate | undefined>(undefined);
  readonly toolbarTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly emptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly sortChange = output<AfDataTableSort>();
  readonly pageChange = output<AfDataTablePageChange>();
  readonly rowPressed = output<unknown>();
  readonly selectionChange = output<readonly string[]>();
  readonly rowExpandedChange = output<readonly string[]>();

  protected readonly hostClasses = computed(() =>
    ['af-data-table-desktop', `af-data-table-desktop--density-${this.density()}`].join(' '),
  );

  protected readonly selectedRowIdSet = computed(() => new Set(this.selectedRowIds()));
  protected readonly expandedRowIdSet = computed(() => new Set(this.expandedRowIds()));
  protected readonly cellTemplateMap = computed(
    () => new Map(this.cellTemplates().map((item) => [item.columnKey, item.template])),
  );

  protected readonly view = computed(() => afDataTableView(this.rows(), this.sort(), this.pagination()));
  protected readonly displayRows = computed(() => this.view().rows);

  protected readonly visibleRowIds = computed(() =>
    this.displayRows().map((row, rowIndex) => this.rowId(row)),
  );

  protected readonly allVisibleRowsSelected = computed(() => {
    const rowIds = this.visibleRowIds();
    const selected = this.selectedRowIdSet();
    return rowIds.length > 0 && rowIds.every((rowId) => selected.has(rowId));
  });

  protected readonly someVisibleRowsSelected = computed(() =>
    this.visibleRowIds().some((rowId) => this.selectedRowIdSet().has(rowId)),
  );

  protected readonly hasSelection = computed(() => this.selectionMode() !== 'none');
  protected readonly hasExpandedRows = computed(() => !!this.expandedRowTemplate());
  protected readonly tableColumnCount = computed(
    () => this.columns().length + (this.hasSelection() ? 1 : 0) + (this.hasExpandedRows() ? 1 : 0),
  );
  protected readonly skeletonColumns = computed(() =>
    Array.from({ length: this.tableColumnCount() }, (_, columnIndex) => columnIndex),
  );

  protected readonly state = computed<AfDataTableState>(() => {
    if (this.error()) {
      return 'error';
    }

    if (this.loading()) {
      return 'loading';
    }

    return this.displayRows().length > 0 ? 'ready' : 'empty';
  });

  protected readonly totalItems = computed(() => this.view().totalItems);
  protected readonly totalPages = computed(() => this.view().pageCount);
  protected readonly currentPage = computed(() => this.view().pageIndex);
  protected readonly pageStart = computed(() => this.view().firstItem);
  protected readonly pageEnd = computed(() => this.view().lastItem);
  protected readonly pageWindow = computed(() =>
    afDataTablePageWindow(this.currentPage(), this.totalPages()),
  );

  protected isSortable(column: AfDataTableColumn): boolean {
    return column.sortable === true;
  }

  protected columnAlign(column: AfDataTableColumn): string {
    return column.align ?? 'start';
  }

  protected columnStyle(column: AfDataTableColumn): Record<string, string> | null {
    if (!column.width && !column.minWidth) {
      return null;
    }

    return {
      ...(column.width ? { width: column.width } : {}),
      ...(column.minWidth ? { minWidth: column.minWidth } : {}),
    };
  }

  protected ariaSort(column: AfDataTableColumn): AfDataTableAriaSort {
    if (!this.isSortable(column)) {
      return null;
    }

    const activeSort = this.sort();
    if (activeSort?.key !== column.key) {
      return 'none';
    }

    return activeSort.direction === 'asc' ? 'ascending' : 'descending';
  }

  protected sortIcon(column: AfDataTableColumn): AfIconName {
    const activeSort = this.sort();
    if (activeSort?.key !== column.key) {
      return 'chevron-down';
    }

    return activeSort.direction === 'asc' ? 'arrow-up' : 'arrow-down';
  }

  protected cellTemplateFor(column: AfDataTableColumn): TemplateRef<AfDataTableCellContext> | undefined {
    return this.cellTemplateMap().get(column.key);
  }

  protected cellContext(
    row: unknown,
    column: AfDataTableColumn,
    rowIndex: number,
  ): AfDataTableCellContext {
    const value = this.valueByKey(row, column.key);
    return {
      $implicit: value,
      value,
      row,
      column,
      rowId: this.rowId(row),
      rowIndex,
    };
  }

  protected expandedRowContext(row: unknown, rowIndex: number): AfDataTableExpandedRowContext {
    return {
      $implicit: row,
      row,
      rowId: this.rowId(row),
      rowIndex,
    };
  }

  protected displayValue(row: unknown, column: AfDataTableColumn): string {
    const labelledValue = column.valueLabel?.(row);
    if (labelledValue !== undefined) {
      return labelledValue;
    }

    const value = this.valueByKey(row, column.key);
    if (value === null || value === undefined || value === '') {
      return '-';
    }

    return String(value);
  }

  protected rowId(row: unknown): string {
    return afDataTableRowId(row, this.rowIdKey(), this.view());
  }

  /** Para distinguir un checkbox de otro: el dato que identifica la fila. */
  protected selectLabel(row: unknown): string {
    const column = this.columns().find((item) => item.mobilePriority === 'primary') ?? this.columns()[0];
    return column ? `Seleccionar fila: ${this.displayValue(row, column)}` : 'Seleccionar fila';
  }

  protected isRowSelected(row: unknown, rowIndex: number): boolean {
    return this.selectedRowIdSet().has(this.rowId(row));
  }

  protected isRowExpanded(row: unknown, rowIndex: number): boolean {
    return this.expandedRowIdSet().has(this.rowId(row));
  }

  protected toggleSort(column: AfDataTableColumn): void {
    if (!this.isSortable(column)) {
      return;
    }

    const activeSort = this.sort();
    const nextSort: AfDataTableSort = {
      key: column.key,
      direction: activeSort?.key === column.key && activeSort.direction === 'asc' ? 'desc' : 'asc',
    };
    this.sortChange.emit(nextSort);
  }

  protected pressRow(row: unknown, event: Event): void {
    if (!afDataTableIsRowEvent(event)) {
      return;
    }

    if (event.type === 'keydown') {
      event.preventDefault();
    }

    this.rowPressed.emit(row);
  }

  protected toggleRowSelection(row: unknown, rowIndex: number): void {
    const mode = this.selectionMode();
    if (mode === 'none') {
      return;
    }

    const rowId = this.rowId(row);
    const current = this.selectedRowIds();
    const selected = current.includes(rowId);
    const nextSelection = mode === 'single'
      ? selected ? [] : [rowId]
      : selected ? current.filter((selectedId) => selectedId !== rowId) : [...current, rowId];

    this.selectionChange.emit(nextSelection);
  }

  protected toggleVisibleSelection(): void {
    if (this.selectionMode() === 'none') {
      return;
    }

    const visibleIds = this.visibleRowIds();
    if (this.selectionMode() === 'single') {
      this.selectionChange.emit(visibleIds.length > 0 ? [visibleIds[0]] : []);
      return;
    }

    const visibleIdSet = new Set(visibleIds);
    const current = this.selectedRowIds();
    const nextSelection = this.allVisibleRowsSelected()
      ? current.filter((selectedId) => !visibleIdSet.has(selectedId))
      : Array.from(new Set([...current, ...visibleIds]));

    this.selectionChange.emit(nextSelection);
  }

  protected clearSelection(): void {
    this.selectionChange.emit([]);
  }

  protected toggleExpanded(row: unknown, rowIndex: number): void {
    if (!this.expandedRowTemplate()) {
      return;
    }

    const rowId = this.rowId(row);
    const current = this.expandedRowIds();
    const nextExpanded = current.includes(rowId)
      ? current.filter((expandedId) => expandedId !== rowId)
      : [...current, rowId];

    this.rowExpandedChange.emit(nextExpanded);
  }

  protected goToPage(pageIndex: number): void {
    const pagination = this.pagination();
    if (!pagination) {
      return;
    }

    const boundedPageIndex = Math.min(Math.max(pageIndex, 0), this.totalPages() - 1);
    this.pageChange.emit({ pageIndex: boundedPageIndex, pageSize: pagination.pageSize });
  }

  protected previousPage(): void {
    const pagination = this.pagination();
    if (pagination) {
      this.goToPage(this.currentPage() - 1);
    }
  }

  protected nextPage(): void {
    const pagination = this.pagination();
    if (pagination) {
      this.goToPage(this.currentPage() + 1);
    }
  }

  protected canGoPrevious(): boolean {
    return this.currentPage() > 0;
  }

  protected canGoNext(): boolean {
    const pagination = this.pagination();
    return !!pagination && this.currentPage() < this.totalPages() - 1;
  }

  protected selectionLabel(): string {
    const count = this.selectedRowIds().length;
    return `${count} seleccionado${count === 1 ? '' : 's'}`;
  }

  private valueByKey(row: unknown, key: string): unknown {
    return afDataTableValue(row, key);
  }
}
