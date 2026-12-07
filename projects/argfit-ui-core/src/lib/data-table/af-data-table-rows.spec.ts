import { describe, expect, it } from 'vitest';

import { afDataTablePageWindow, afDataTableRowId, afDataTableView } from './af-data-table-rows';

const rows = [{ n: 1 }, { n: 2 }, { n: 3 }];

describe('af-data-table-rows', () => {
  it('recorta en local y respeta lo que ya recortó el servidor', () => {
    expect(afDataTableView(rows, undefined, { pageIndex: 1, pageSize: 2 }).rows).toEqual([{ n: 3 }]);

    const server = afDataTableView(rows, undefined, { pageIndex: 2, pageSize: 3, totalItems: 30 });
    expect(server.rows).toHaveLength(3);
    expect([server.firstItem, server.lastItem, server.pageCount]).toEqual([7, 9, 10]);
    expect(afDataTableRowId(rows[0], 'id', server)).toBe('6');
  });

  it('queda en rango y no inventa elementos cuando no hay filas', () => {
    const view = afDataTableView([], undefined, { pageIndex: 3, pageSize: 5 });

    expect([view.pageIndex, view.pageCount, view.firstItem, view.lastItem]).toEqual([0, 1, 0, 0]);
  });

  it('conserva la identidad sin id aunque cambie el orden', () => {
    const view = afDataTableView(rows, { key: 'n', direction: 'desc' }, undefined);

    expect(view.rows.map((row) => afDataTableRowId(row, 'id', view))).toEqual(['2', '1', '0']);
  });

  it('abrevia las páginas lejanas', () => {
    expect(afDataTablePageWindow(0, 3)).toEqual([0, 1, 2]);
    expect(afDataTablePageWindow(0, 10)).toEqual([0, 1, null, 9]);
    expect(afDataTablePageWindow(5, 10)).toEqual([0, null, 4, 5, 6, null, 9]);
  });
});
