import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfTreeExpandedIds, AfTreeNode } from '@argfit-ui/core';

import { AfTreeDesktopComponent } from './af-tree-desktop.component';

const node = (id: string, extra: Partial<AfTreeNode> = {}): AfTreeNode => ({
  id,
  label: id,
  ...extra,
});

const NODES: readonly AfTreeNode[] = [
  node('club', {
    children: [node('equipo', { children: [node('maria'), node('ana')] }), node('cantera')],
  }),
  node('socias'),
];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfTreeDesktopComponent] }).compileComponents();

  const fixture = TestBed.createComponent(AfTreeDesktopComponent);
  fixture.componentRef.setInput('nodes', NODES);
  fixture.componentRef.setInput('expandedIds', ['club', 'equipo']);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  const expansions: AfTreeExpandedIds[] = [];
  fixture.componentInstance.expandedChange.subscribe((value) => expansions.push(value));

  const host = fixture.nativeElement as HTMLElement;
  const items = (): readonly HTMLElement[] =>
    Array.from(host.querySelectorAll<HTMLElement>('[role="treeitem"]'));
  const item = (nodeId: string): HTMLElement =>
    items().find((element) => element.dataset['nodeId'] === nodeId)!;

  return { fixture, host, expansions, items, item };
}

describe('AfTreeDesktopComponent: estructura ARIA', () => {
  it('cuelga cada treeitem de su árbol o de su grupo', async () => {
    // `role="treeitem"` está sobre el botón, dentro de un `li` sin rol que el
    // `ul[role="tree"]` sí ve: entre el árbol y sus items queda un elemento
    // genérico, así que el lector de pantalla no arma la jerarquía.
    const { items } = await render();

    const owners = items().map((element) => element.parentElement?.getAttribute('role'));

    expect(new Set(owners)).toEqual(new Set(['tree', 'group']));
  });

  it('mete el subárbol adentro del treeitem que lo abre', async () => {
    // El `ul[role="group"]` es hermano de la fila, no descendiente del
    // treeitem: el nodo dice `aria-expanded` y lo que expande cuelga de otro
    // lado.
    const { host, item } = await render();

    const group = host.querySelector('[role="group"]')!;
    expect(item('club').contains(group)).toBe(true);
  });

  it('no deja botones sueltos como hijos del árbol', async () => {
    // El botón de expandir vive en la fila, fuera del treeitem: dentro de un
    // `tree` sólo puede haber treeitems y grupos.
    const { host } = await render();

    const strays = Array.from(host.querySelectorAll('[role="tree"] button, [role="group"] button'))
      .filter((button) => !button.closest('[role="treeitem"]'));

    expect(strays).toEqual([]);
  });

  it('dice la posición de cada nodo dentro de su nivel', async () => {
    // Sin `aria-setsize` ni `aria-posinset` el lector no puede decir «2 de 2»:
    // en un árbol anidado es la única forma de saber dónde se está parado.
    const { item } = await render();

    expect(item('cantera').getAttribute('aria-posinset')).toBe('2');
    expect(item('cantera').getAttribute('aria-setsize')).toBe('2');
    expect(item('socias').getAttribute('aria-posinset')).toBe('2');
  });

  it('nombra cada nodo con su fila y no con su subárbol entero', async () => {
    // El subárbol cuelga del treeitem, que es lo que pide `tree`. Sin decir de
    // dónde sale el nombre, el cálculo baja por todo lo que hay adentro y la
    // raíz se llama «Club Equipo Maria Ana Cantera»: un nodo con hijos deja de
    // ser distinguible por su nombre.
    const { host, item } = await render();

    const club = item('club');
    const labelledBy = club.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();

    const label = host.querySelector(`#${labelledBy}`)!;
    expect(club.contains(label)).toBe(true);
    expect(label.querySelector('[role="treeitem"]')).toBeNull();
    expect(label.textContent).toContain('club');
    expect(label.textContent).not.toContain('equipo');
  });
});

describe('AfTreeDesktopComponent: teclado', () => {
  it('deja un solo punto de tabulación en el árbol', async () => {
    // El árbol entero es una parada de Tab y se recorre con flechas. Con un
    // botón tabulable por nodo, un árbol de treinta nodos son treinta Tabs
    // para pasar de largo.
    const { items } = await render();

    const tabbable = items().filter((element) => element.tabIndex >= 0);
    expect(tabbable).toHaveLength(1);
  });

  it('deja navegable un nodo deshabilitado', async () => {
    // Un nodo deshabilitado se pinta con el `disabled` nativo, así que el
    // navegador lo saca del foco: las flechas lo saltan y quien usa el teclado
    // no se entera de que está ahí ni de que tiene hijos.
    const { item } = await render({
      nodes: [node('club', { children: [node('equipo', { disabled: true }), node('cantera')] })],
      expandedIds: ['club'],
    });

    const blocked = item('equipo');
    expect(blocked.getAttribute('aria-disabled')).toBe('true');

    item('club').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(blocked);
  });

  it('conserva el punto de tabulación con el árbol deshabilitado', async () => {
    // Con `disabled` todos los botones quedan deshabilitados: el navegador los
    // saltea, así que el árbol se queda sin ninguna parada de Tab y no se puede
    // ni leer con el teclado. La parada tiene que seguir ahí: lo que no se
    // puede es actuar, no mirar.
    const { items } = await render({ disabled: true });

    expect(items().filter((element) => element.tabIndex >= 0)).toHaveLength(1);
  });
});

describe('AfTreeDesktopComponent: expansión', () => {
  it('no arrastra ids que no están en el árbol', async () => {
    // `expandedIds` guarda nodos que hoy no se ven, que es correcto: un
    // subárbol colapsado recuerda cómo estaba. Pero un id que ya no existe en
    // `nodes` vuelve en cada emisión y nadie lo limpia nunca.
    const { expansions, item } = await render({ expandedIds: ['club', 'fantasma'] });

    item('club').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));

    expect(expansions).toHaveLength(1);
    expect(expansions[0]).toEqual([]);
  });
});
