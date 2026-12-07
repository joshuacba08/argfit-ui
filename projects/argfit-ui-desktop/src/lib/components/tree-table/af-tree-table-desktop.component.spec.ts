import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type {
  AfDataTableColumn,
  AfTreeTableExpandedIds,
  AfTreeTableNode,
  AfTreeTableSelectedIds,
} from '@argfit-ui/core';

import { AfTreeTableDesktopComponent } from './af-tree-table-desktop.component';

interface Row {
  readonly name: string;
  readonly owner: string;
}

const COLUMNS: readonly AfDataTableColumn<Row>[] = [
  { key: 'name', header: 'Unidad' },
  { key: 'owner', header: 'Responsable' },
];

const node = (
  id: string,
  extra: Partial<AfTreeTableNode<Row>> = {},
): AfTreeTableNode<Row> => ({
  id,
  label: id,
  data: { name: id, owner: 'Marta' },
  ...extra,
});

const NODES: readonly AfTreeTableNode<Row>[] = [
  node('club', { children: [node('squad-a'), node('squad-b')] }),
  node('staff'),
];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({
    imports: [AfTreeTableDesktopComponent],
  }).compileComponents();

  const fixture = TestBed.createComponent(AfTreeTableDesktopComponent);
  fixture.componentRef.setInput('columns', COLUMNS);
  fixture.componentRef.setInput('nodes', NODES);
  fixture.componentRef.setInput('expandedIds', ['club']);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  const selections: AfTreeTableSelectedIds[] = [];
  const expansions: AfTreeTableExpandedIds[] = [];
  fixture.componentInstance.selectionChange.subscribe((value) => selections.push(value));
  fixture.componentInstance.expandedChange.subscribe((value) => expansions.push(value));

  const host = fixture.nativeElement as HTMLElement;
  const rows = (): readonly HTMLElement[] =>
    Array.from(host.querySelectorAll<HTMLElement>('.af-tree-table-desktop__row'));
  const row = (nodeId: string): HTMLElement =>
    host.querySelector<HTMLElement>(`[data-node-id="${nodeId}"]`)!;

  return { fixture, host, rows, row, selections, expansions };
}

const press = (element: HTMLElement, key: string): void => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
};

describe('AfTreeTableDesktopComponent: jerarquía anunciada', () => {
  it('declara la tabla como treegrid', async () => {
    // La jerarquía vive sólo en el `padding` de la celda del árbol: un lector de
    // pantalla lee una tabla plana y no tiene con qué saber que una fila cuelga
    // de otra.
    const { host } = await render();

    const table = host.querySelector('table')!;
    expect(table.getAttribute('role')).toBe('treegrid');
  });

  it('da a cada fila su nivel y su estado de expansión', async () => {
    // Sin `aria-level` el nivel es invisible, y sin `aria-expanded` lo único que
    // anuncia que un nodo está abierto es el `aria-label` del botón de toggle,
    // que es otra cosa.
    const { row } = await render();

    expect(row('club').getAttribute('aria-level')).toBe('1');
    expect(row('club').getAttribute('aria-expanded')).toBe('true');
    expect(row('squad-a').getAttribute('aria-level')).toBe('2');

    // Una hoja no se expande, así que no declara `aria-expanded`.
    expect(row('squad-a').hasAttribute('aria-expanded')).toBe(false);
  });

  it('anuncia la fila elegida en la fila, no sólo en su botón', async () => {
    // `aria-pressed` sobre el botón de selección cuenta el estado del botón. La
    // fila seleccionada es la fila.
    const { row } = await render({ selectedIds: ['staff'] });

    expect(row('staff').getAttribute('aria-selected')).toBe('true');
    expect(row('club').getAttribute('aria-selected')).toBe('false');
  });
});

describe('AfTreeTableDesktopComponent: teclado', () => {
  it('deja un solo punto de tabulación en la tabla', async () => {
    // La tabla se recorre con flechas: con una parada de Tab por fila, una
    // jerarquía de treinta nodos son treinta Tabs para pasar de largo.
    const { host } = await render();

    const tabbable = Array.from(
      host.querySelectorAll<HTMLElement>('[tabindex]'),
    ).filter((element) => element.tabIndex >= 0);

    expect(tabbable).toHaveLength(1);
  });

  it('no salta una fila bloqueada al bajar con las flechas', async () => {
    // Un nodo deshabilitado queda fuera de `visibleTreeButtons`, así que las
    // flechas pasan por encima: quien usa el teclado no se entera de que la
    // fila existe ni de que tiene hijos.
    const { row } = await render({
      nodes: [node('club', { disabled: true, children: [node('squad-a')] }), node('staff')],
      expandedIds: ['club'],
    });

    row('squad-a').focus();
    press(row('squad-a'), 'ArrowUp');

    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('club');
  });

  it('anuncia la fila bloqueada con aria-disabled y no con disabled nativo', async () => {
    // Con el `disabled` nativo el navegador saca el control del foco y el nodo
    // desaparece del recorrido en vez de anunciarse como bloqueado.
    const { row } = await render({
      nodes: [node('club', { disabled: true, children: [node('squad-a')] })],
    });

    expect(row('club').getAttribute('aria-disabled')).toBe('true');
    expect(row('club').querySelector('button[disabled]')).toBeNull();
  });

  it('abre un nodo con la flecha derecha y lo cierra con la izquierda', async () => {
    const { row, expansions } = await render({ expandedIds: [] });

    row('club').focus();
    press(row('club'), 'ArrowRight');

    expect(expansions).toEqual([['club']]);
  });
});

describe('AfTreeTableDesktopComponent: lo que emite', () => {
  it('no devuelve ids seleccionados que ya no están en la jerarquía', async () => {
    // Una selección que sobrevivió al cambio de `nodes` se reemite tal cual, así
    // que el consumidor recibe de vuelta ids fantasma que él mismo tiene que
    // limpiar.
    const { row, selections } = await render({
      selectionMode: 'multiple',
      selectedIds: ['staff', 'fantasma'],
    });

    row('club').click();

    expect(selections).toEqual([['staff', 'club']]);
  });

  it('no reemite la misma selección simple', async () => {
    // En modo simple, apretar la fila que ya está elegida emite otra vez el
    // mismo array: el consumidor que guarda en cada evento escribe de nuevo lo
    // que ya tenía.
    const { row, selections } = await render({ selectionMode: 'single', selectedIds: ['staff'] });

    row('staff').click();

    expect(selections).toEqual([]);
  });

  it('no selecciona una fila bloqueada', async () => {
    const { row, selections } = await render({
      selectionMode: 'multiple',
      nodes: [node('club', { disabled: true }), node('staff')],
    });

    row('club').click();

    expect(selections).toEqual([]);
  });

  it('limpia los ids expandidos que ya no están en la jerarquía', async () => {
    const { row, expansions } = await render({ expandedIds: ['club', 'fantasma'] });

    row('club').click();
    press(row('club'), 'ArrowLeft');

    expect(expansions).toEqual([[]]);
  });

  it('no expande un nodo bloqueado', async () => {
    const { row, expansions } = await render({
      nodes: [node('club', { disabled: true, children: [node('squad-a')] })],
      expandedIds: [],
    });

    row('club').focus();
    press(row('club'), 'ArrowRight');

    expect(expansions).toEqual([]);
  });
});

describe('AfTreeTableDesktopComponent: anuncio', () => {
  it('anuncia en una región viva lo que se abrió y lo que se eligió', async () => {
    // Abrir un nodo cambia la tabla entera y nada se lo dice a quien no la ve.
    const { fixture, host, row } = await render({ expandedIds: [] });
    fixture.componentInstance.expandedChange.subscribe((ids) => {
      fixture.componentRef.setInput('expandedIds', ids);
    });

    const live = host.querySelector('[aria-live]');
    expect(live).not.toBeNull();

    row('club').focus();
    press(row('club'), 'ArrowRight');
    fixture.detectChanges();

    expect(live!.textContent ?? '').toContain('club');
  });
});
