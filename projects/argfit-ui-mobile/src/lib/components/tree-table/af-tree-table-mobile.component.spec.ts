import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type {
  AfDataTableColumn,
  AfTreeTableExpandedIds,
  AfTreeTableNode,
  AfTreeTableSelectedIds,
} from '@argfit-ui/core';

import { AfTreeTableMobileComponent } from './af-tree-table-mobile.component';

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
    imports: [AfTreeTableMobileComponent],
  }).compileComponents();

  const fixture = TestBed.createComponent(AfTreeTableMobileComponent);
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
  const item = (nodeId: string): HTMLElement =>
    host.querySelector<HTMLElement>(`[data-node-id="${nodeId}"]`)!;

  return { fixture, host, item, selections, expansions };
}

const press = (element: HTMLElement, key: string): void => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
};

describe('AfTreeTableMobileComponent: se puede usar con el teclado', () => {
  it('elige un nodo con Enter', async () => {
    // El `article` escucha `click` pero no es enfocable ni tiene rol: con el
    // teclado no hay forma de apretar una fila, así que `nodePressed` y la
    // selección por fila son sólo para el dedo y el mouse.
    const { item, selections } = await render({ selectionMode: 'multiple' });

    item('staff').focus();
    press(item('staff'), 'Enter');

    expect(selections).toEqual([['staff']]);
  });

  it('deja un solo punto de tabulación en la lista', async () => {
    const { host } = await render();

    const tabbable = Array.from(
      host.querySelectorAll<HTMLElement>('[tabindex]'),
    ).filter((element) => element.tabIndex >= 0);

    expect(tabbable).toHaveLength(1);
  });

  it('baja y sube entre nodos con las flechas', async () => {
    const { item } = await render();

    item('club').focus();
    press(item('club'), 'ArrowDown');

    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('squad-a');
  });
});

describe('AfTreeTableMobileComponent: jerarquía anunciada', () => {
  it('le da un rol al contenedor que lleva el nombre accesible', async () => {
    // `aria-label` sobre un `div` sin rol no lo lee nadie: el nombre de la lista
    // se pierde y las tarjetas se anuncian sueltas.
    const { host } = await render({ ariaLabel: 'Estructura del club' });

    const labelled = host.querySelector('[aria-label="Estructura del club"]')!;
    expect(labelled.getAttribute('role')).toBe('tree');
  });

  it('da a cada nodo su nivel, su expansión y si está elegido', async () => {
    // La jerarquía vive sólo en el `margin-inline-start`: sin `aria-level` nadie
    // que no vea la pantalla sabe que una tarjeta cuelga de otra.
    const { item } = await render({ selectedIds: ['staff'] });

    expect(item('club').getAttribute('role')).toBe('treeitem');
    expect(item('club').getAttribute('aria-level')).toBe('1');
    expect(item('club').getAttribute('aria-expanded')).toBe('true');
    expect(item('squad-a').getAttribute('aria-level')).toBe('2');
    expect(item('squad-a').hasAttribute('aria-expanded')).toBe(false);
    expect(item('staff').getAttribute('aria-selected')).toBe('true');
  });

  it('anuncia el nodo bloqueado con aria-disabled y lo deja navegable', async () => {
    const { item } = await render({
      nodes: [node('club', { disabled: true, children: [node('squad-a')] }), node('staff')],
      expandedIds: ['club'],
    });

    expect(item('club').getAttribute('aria-disabled')).toBe('true');
    expect(item('club').querySelector('button[disabled]')).toBeNull();

    item('squad-a').focus();
    press(item('squad-a'), 'ArrowUp');

    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('club');
  });
});

describe('AfTreeTableMobileComponent: lo que emite', () => {
  it('no devuelve ids seleccionados que ya no están en la jerarquía', async () => {
    const { item, selections } = await render({
      selectionMode: 'multiple',
      selectedIds: ['staff', 'fantasma'],
    });

    item('club').click();

    expect(selections).toEqual([['staff', 'club']]);
  });

  it('no reemite la misma selección simple', async () => {
    const { item, selections } = await render({
      selectionMode: 'single',
      selectedIds: ['staff'],
    });

    item('staff').click();

    expect(selections).toEqual([]);
  });

  it('no selecciona ni expande un nodo bloqueado', async () => {
    const { item, selections, expansions } = await render({
      selectionMode: 'multiple',
      nodes: [node('club', { disabled: true, children: [node('squad-a')] })],
      expandedIds: [],
    });

    item('club').click();
    item('club').focus();
    press(item('club'), 'ArrowRight');

    expect(selections).toEqual([]);
    expect(expansions).toEqual([]);
  });
});

describe('AfTreeTableMobileComponent: anuncio', () => {
  it('anuncia en una región viva lo que se abrió', async () => {
    const { fixture, host, item } = await render({ expandedIds: [] });
    fixture.componentInstance.expandedChange.subscribe((ids) => {
      fixture.componentRef.setInput('expandedIds', ids);
    });

    const live = host.querySelector('[aria-live]');
    expect(live).not.toBeNull();

    item('club').focus();
    press(item('club'), 'ArrowRight');
    fixture.detectChanges();

    expect(live!.textContent ?? '').toContain('club');
  });
});
