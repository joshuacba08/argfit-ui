import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type {
  AfOrganizationChartExpandedIds,
  AfOrganizationChartNode,
  AfOrganizationChartSelectedIds,
} from '@argfit-ui/core';

import { AfOrganizationChartDesktopComponent } from './af-organization-chart-desktop.component';

const node = (
  id: string,
  extra: Partial<AfOrganizationChartNode> = {},
): AfOrganizationChartNode => ({ id, label: id, ...extra });

const NODES: readonly AfOrganizationChartNode[] = [
  node('director', {
    children: [node('coach', { children: [node('assistant')] }), node('medical')],
  }),
];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({
    imports: [AfOrganizationChartDesktopComponent],
  }).compileComponents();

  const fixture = TestBed.createComponent(AfOrganizationChartDesktopComponent);
  fixture.componentRef.setInput('nodes', NODES);
  fixture.componentRef.setInput('expandedIds', ['director']);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  const selections: AfOrganizationChartSelectedIds[] = [];
  const expansions: AfOrganizationChartExpandedIds[] = [];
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

describe('AfOrganizationChartDesktopComponent: jerarquía anunciada', () => {
  it('le da un rol al contenedor que lleva el nombre accesible', async () => {
    // `aria-label` sobre un `div` sin rol no lo lee nadie: el organigrama se
    // anuncia como un montón de botones sueltos y su nombre se pierde.
    const { host } = await render({ ariaLabel: 'Estructura deportiva' });

    const labelled = host.querySelector('[aria-label="Estructura deportiva"]')!;
    expect(labelled.getAttribute('role')).toBe('tree');
  });

  it('declara cada nodo como treeitem con su nivel y su estado', async () => {
    // La jerarquía vivía sólo en el dibujo: sin `aria-level` ni `aria-expanded`
    // nadie que no vea la pantalla sabe de quién depende cada persona ni si su
    // equipo está desplegado.
    const { item } = await render({ selectedIds: ['medical'] });

    expect(item('director').getAttribute('role')).toBe('treeitem');
    expect(item('director').getAttribute('aria-level')).toBe('1');
    expect(item('director').getAttribute('aria-expanded')).toBe('true');
    expect(item('coach').getAttribute('aria-level')).toBe('2');
    expect(item('coach').getAttribute('aria-expanded')).toBe('false');
    expect(item('medical').hasAttribute('aria-expanded')).toBe(false);
    expect(item('medical').getAttribute('aria-selected')).toBe('true');
  });

  it('agrupa a los hijos de cada nodo', async () => {
    // Los `treeitem` anidados tienen que colgar de un `group`: sin eso la
    // anidación del DOM no dice nada.
    const { item } = await render();

    const group = item('director').querySelector('[role="group"]')!;
    expect(group).not.toBeNull();
    expect(group.querySelector('[data-node-id="coach"]')).not.toBeNull();
  });

  it('no deja que un nodo se llame con todo su equipo', async () => {
    // El subárbol cuelga del treeitem, que es lo que pide `tree`, y el cálculo
    // del nombre baja por todo lo que hay adentro: la raíz de un organigrama de
    // veinte personas se llamaba con las veinte y dejaba de ser distinguible.
    const { item } = await render();

    expect(item('director').getAttribute('aria-label')).toBe('director');
    expect(item('coach').getAttribute('aria-label')).toBe('coach');
  });

  it('suma el cargo al nombre del nodo, que es lo que lo identifica', async () => {
    const { item } = await render({
      nodes: [node('director', { title: 'Directora deportiva' })],
    });

    expect(item('director').getAttribute('aria-label')).toBe('director, Directora deportiva');
  });
});

describe('AfOrganizationChartDesktopComponent: teclado', () => {
  it('deja un solo punto de tabulación en el organigrama', async () => {
    // Antes había un botón de nodo tabulable por persona y otro de toggle por
    // cada una con equipo: un organigrama de treinta personas eran sesenta
    // Tabs para pasar de largo.
    const { host } = await render();

    const tabbable = Array.from(
      host.querySelectorAll<HTMLElement>('[tabindex]'),
    ).filter((element) => element.tabIndex >= 0);

    expect(tabbable).toHaveLength(1);
  });

  it('recorre el organigrama con las flechas', async () => {
    // `onNodeKeydown` sólo abría y cerraba: no había forma de moverse entre
    // nodos con el teclado.
    const { item } = await render();

    item('director').focus();
    press(item('director'), 'ArrowDown');
    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('coach');

    press(document.activeElement as HTMLElement, 'ArrowDown');
    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('medical');

    press(document.activeElement as HTMLElement, 'Home');
    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('director');
  });

  it('sube al responsable con la flecha izquierda', async () => {
    const { item } = await render();

    item('medical').focus();
    press(item('medical'), 'ArrowLeft');

    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('director');
  });

  it('no salta un nodo bloqueado al recorrer', async () => {
    // Con el `disabled` nativo el navegador saca el botón del foco: quien usa
    // el teclado no se entera de que la persona está en el organigrama.
    const { item } = await render({
      nodes: [node('director', { children: [node('coach', { disabled: true }), node('medical')] })],
    });

    expect(item('coach').getAttribute('aria-disabled')).toBe('true');
    expect(item('coach').querySelector('button[disabled]')).toBeNull();

    item('director').focus();
    press(item('director'), 'ArrowDown');

    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('coach');
  });

  it('elige un nodo con Enter', async () => {
    const { item, selections } = await render({ selectionMode: 'multiple' });

    item('medical').focus();
    press(item('medical'), 'Enter');

    expect(selections).toEqual([['medical']]);
  });
});

describe('AfOrganizationChartDesktopComponent: lo que emite', () => {
  it('no devuelve ids seleccionados que ya no están en el organigrama', async () => {
    const { item, selections } = await render({
      selectionMode: 'multiple',
      selectedIds: ['medical', 'fantasma'],
    });

    item('coach').click();

    expect(selections).toEqual([['medical', 'coach']]);
  });

  it('no reemite la misma selección simple', async () => {
    const { item, selections } = await render({
      selectionMode: 'single',
      selectedIds: ['medical'],
    });

    item('medical').click();

    expect(selections).toEqual([]);
  });

  it('no selecciona ni expande un nodo bloqueado', async () => {
    const { item, selections, expansions } = await render({
      nodes: [node('director', { disabled: true, children: [node('coach')] })],
      expandedIds: [],
    });

    item('director').click();
    item('director').focus();
    press(item('director'), 'ArrowRight');

    expect(selections).toEqual([]);
    expect(expansions).toEqual([]);
  });

  it('limpia los ids expandidos que ya no están en el organigrama', async () => {
    const { item, expansions } = await render({ expandedIds: ['director', 'fantasma'] });

    item('director').focus();
    press(item('director'), 'ArrowLeft');

    expect(expansions).toEqual([[]]);
  });
});

describe('AfOrganizationChartDesktopComponent: anuncio', () => {
  it('anuncia en una región viva lo que se abrió', async () => {
    // Desplegar un equipo cambia el organigrama entero y nada se lo dice a
    // quien no lo ve.
    const { fixture, host, item } = await render({ expandedIds: [] });
    fixture.componentInstance.expandedChange.subscribe((ids) => {
      fixture.componentRef.setInput('expandedIds', ids);
    });

    const live = host.querySelector('[aria-live]');
    expect(live).not.toBeNull();

    item('director').focus();
    press(item('director'), 'ArrowRight');
    fixture.detectChanges();

    expect(live!.textContent ?? '').toContain('director');
  });
});
