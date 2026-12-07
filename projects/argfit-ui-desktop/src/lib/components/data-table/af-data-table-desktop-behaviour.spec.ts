import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfDataTableColumn } from '@argfit-ui/core';

import { AfDataTableDesktopComponent } from './af-data-table-desktop.component';

const COLUMNS: readonly AfDataTableColumn[] = [
  { key: 'name', header: 'Nombre', sortable: true, mobilePriority: 'primary' },
  { key: 'joined', header: 'Alta', sortable: true },
];

const rows = (count: number, from = 1) =>
  Array.from({ length: count }, (_, i) => ({ id: `r${from + i}`, name: `Atleta ${from + i}` }));

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfDataTableDesktopComponent] }).compileComponents();

  const fixture = TestBed.createComponent(AfDataTableDesktopComponent);
  for (const [key, value] of Object.entries({ columns: COLUMNS, rows: rows(3), ...inputs })) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();

  const pressed: unknown[] = [];
  const selections: (readonly string[])[] = [];
  fixture.componentInstance.rowPressed.subscribe((row) => pressed.push(row));
  fixture.componentInstance.selectionChange.subscribe((ids) => selections.push(ids));

  const host = fixture.nativeElement as HTMLElement;
  const bodyRows = () => Array.from(host.querySelectorAll<HTMLTableRowElement>('tbody tr'));
  const names = () => bodyRows().map((row) => /Atleta \d+/.exec(row.textContent ?? '')?.[0]);

  return { fixture, host, bodyRows, names, pressed, selections };
}

const key = (element: Element, name: string): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
  element.dispatchEvent(event);
  return event;
};

describe('AfDataTableDesktopComponent: controles dentro de una fila', () => {
  it('no activa la fila ni se come la tecla al usar el checkbox con el teclado', async () => {
    const { bodyRows, pressed } = await render({ selectionMode: 'multiple' });
    const checkbox = bodyRows()[0]!.querySelector('button')!;

    const space = key(checkbox, ' ');
    key(checkbox, 'Enter');

    expect(pressed).toEqual([]);
    expect(space.defaultPrevented).toBe(false);
  });

  it('no activa la fila al hacer click en un control proyectado en una celda', async () => {
    const { bodyRows, pressed } = await render();
    const link = document.createElement('a');
    link.href = '#detalle';
    bodyRows()[0]!.querySelector('td')!.appendChild(link);

    link.click();

    expect(pressed).toEqual([]);
  });
});

describe('AfDataTableDesktopComponent: paginación', () => {
  it('muestra la página que manda el servidor en vez de volver a recortarla', async () => {
    const { names } = await render({
      rows: rows(2, 3),
      pagination: { pageIndex: 1, pageSize: 2, totalItems: 6 },
    });

    expect(names()).toEqual(['Atleta 3', 'Atleta 4']);
  });

  it('cae en la última página cuando la pedida ya no existe', async () => {
    const { names, host } = await render({ pagination: { pageIndex: 4, pageSize: 2 } });

    expect(names()).toEqual(['Atleta 3']);
    expect(host.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('2');
  });

  it('no dibuja un botón por cada una de cien páginas', async () => {
    const { host } = await render({ rows: rows(500), pagination: { pageIndex: 50, pageSize: 5 } });
    const labels = Array.from(host.querySelectorAll('.af-data-table-desktop__pages button'))
      .map((button) => button.textContent?.trim())
      .filter(Boolean);

    expect(labels).toEqual(['1', '50', '51', '52', '100']);
  });

  it('no confunde filas sin id de páginas distintas', async () => {
    const { bodyRows } = await render({
      rows: [{ name: 'Atleta 1' }, { name: 'Atleta 2' }],
      selectionMode: 'multiple',
      selectedRowIds: ['0'],
      pagination: { pageIndex: 1, pageSize: 1 },
    });

    expect(bodyRows()[0]!.hasAttribute('data-selected')).toBe(false);
  });
});

describe('AfDataTableDesktopComponent: orden y selección', () => {
  it('ordena fechas por tiempo y no por el nombre del día', async () => {
    const { names } = await render({
      rows: [
        { id: 'b', name: 'Atleta 2', joined: new Date(2026, 0, 9) },
        { id: 'a', name: 'Atleta 1', joined: new Date(2026, 0, 5) },
      ],
      sort: { key: 'joined', direction: 'asc' },
    });

    expect(names()).toEqual(['Atleta 1', 'Atleta 2']);
  });

  it('ordena los números dentro del texto como números', async () => {
    const { names } = await render({
      rows: [{ id: 'x', name: 'Atleta 10' }, { id: 'y', name: 'Atleta 2' }],
      sort: { key: 'name', direction: 'asc' },
    });

    expect(names()).toEqual(['Atleta 2', 'Atleta 10']);
  });

  it('anuncia el estado de cada checkbox y a qué fila pertenece', async () => {
    const { host, bodyRows } = await render({ selectionMode: 'multiple', selectedRowIds: ['r1'] });
    const header = host.querySelector('thead [role="checkbox"]')!;
    const first = bodyRows()[0]!.querySelector('[role="checkbox"]')!;

    expect(header.getAttribute('aria-checked')).toBe('mixed');
    expect(first.getAttribute('aria-checked')).toBe('true');
    expect(first.getAttribute('aria-label')).toBe('Seleccionar fila: Atleta 1');
  });

  it('no ofrece «seleccionar todo» cuando sólo se puede elegir una', async () => {
    const { host } = await render({ selectionMode: 'single', selectedRowIds: ['r2'] });

    expect(host.querySelector('thead [role="checkbox"], thead button.af-data-table-desktop__checkbox')).toBeNull();
    expect(host.querySelector('.af-data-table-desktop__selection-bar')?.textContent).not.toContain('visibles');
  });
});

describe('AfDataTableDesktopComponent: encabezados', () => {
  // Un <button> no hereda `text-transform` por defecto: sin pedirlo, las columnas
  // ordenables salían en minúsculas junto a las demás en mayúsculas.
  it('escribe igual los encabezados ordenables y los que no lo son', async () => {
    const { host } = await render();
    const sortButton = host.querySelector('thead th button')!;

    expect(['inherit', 'uppercase']).toContain(getComputedStyle(sortButton).textTransform);
  });
});
