import type { AfDataTablePagination, AfDataTableSort } from '../types/data-table.types';

/** Lo que se pinta de una tabla, resuelto igual para escritorio y móvil. */
export interface AfDataTableView {
  readonly rows: readonly unknown[];
  /** Página que se está mostrando, que puede no ser la pedida. */
  readonly pageIndex: number;
  readonly pageCount: number;
  readonly totalItems: number;
  readonly firstItem: number;
  readonly lastItem: number;
  /** Posición de cada fila visible dentro del conjunto completo. */
  readonly positions: ReadonlyMap<unknown, number>;
}

export function afDataTableValue(row: unknown, key: string): unknown {
  return typeof row === 'object' && row !== null ? (row as Record<string, unknown>)[key] : undefined;
}

function compare(left: unknown, right: unknown): number {
  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }

  if (left instanceof Date && right instanceof Date) {
    return left.getTime() - right.getTime();
  }

  return String(left ?? '').localeCompare(String(right ?? ''), undefined, { numeric: true });
}

/**
 * Ordena y pagina.
 *
 * `totalItems` mayor que las filas recibidas, y filas que caben en una página,
 * significan que el servidor ya recortó: volver a recortar dejaba vacía toda
 * página a partir de la segunda. Si la página pedida no existe (se filtró o se
 * borró) se muestra la última, porque una tabla vacía no deja cómo volver.
 */
export function afDataTableView(
  rows: readonly unknown[],
  sort: AfDataTableSort | undefined,
  pagination: AfDataTablePagination | undefined,
): AfDataTableView {
  const sorted = sort
    ? [...rows].sort((left, right) => {
        const result = compare(afDataTableValue(left, sort.key), afDataTableValue(right, sort.key));
        return sort.direction === 'asc' ? result : -result;
      })
    : rows;
  const original = new Map(rows.map((row, index) => [row, index]));
  const totalItems = pagination?.totalItems ?? rows.length;

  if (!pagination || pagination.pageSize <= 0) {
    return {
      rows: sorted,
      pageIndex: 0,
      pageCount: 1,
      totalItems,
      firstItem: rows.length > 0 ? 1 : 0,
      lastItem: rows.length,
      positions: original,
    };
  }

  const { pageSize } = pagination;
  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
  const pageIndex = Math.min(Math.max(pagination.pageIndex, 0), pageCount - 1);
  const start = pageIndex * pageSize;
  const sliced = totalItems > rows.length && rows.length <= pageSize;
  const visible = sliced ? sorted : sorted.slice(start, start + pageSize);

  return {
    rows: visible,
    pageIndex,
    pageCount,
    totalItems,
    firstItem: totalItems > 0 ? start + 1 : 0,
    lastItem: Math.min(start + pageSize, totalItems),
    positions: sliced ? new Map(rows.map((row, index) => [row, start + index])) : original,
  };
}

/**
 * El id de la fila. Sin id propio se usa su posición en el conjunto, no en la
 * página: si no, la primera fila de cada página compartía selección.
 */
export function afDataTableRowId(
  row: unknown,
  idKey: string,
  view: AfDataTableView,
): string {
  const value = afDataTableValue(row, idKey);

  if (value === null || value === undefined || value === '') {
    return String(view.positions.get(row) ?? 0);
  }

  return String(value);
}

/** Páginas a dibujar: extremos y vecinas de la actual; `null` marca un salto. */
export function afDataTablePageWindow(pageIndex: number, pageCount: number): readonly (number | null)[] {
  const wanted = Array.from({ length: pageCount }, (_, index) => index).filter(
    (index) => pageCount <= 7 || index === 0 || index === pageCount - 1 || Math.abs(index - pageIndex) <= 1,
  );

  return wanted.flatMap((index, position) =>
    position > 0 && index - wanted[position - 1]! > 1 ? [null, index] : [index],
  );
}

const INTERACTIVE = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

/**
 * Si el evento es de la fila y no de un control que vive dentro de ella. Sin
 * esto, Espacio sobre el checkbox activaba la fila y cancelaba el checkbox.
 */
export function afDataTableIsRowEvent(event: Event): boolean {
  const row = event.currentTarget as Element;
  const target = event.target as Element;

  if (event.type === 'keydown') {
    return target === row;
  }

  const control = target.closest(INTERACTIVE);
  return control === null || control === row || !row.contains(control);
}
