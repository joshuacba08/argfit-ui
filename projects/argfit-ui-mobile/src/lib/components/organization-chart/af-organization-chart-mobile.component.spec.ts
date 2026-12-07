import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type {
  AfOrganizationChartExpandedIds,
  AfOrganizationChartNode,
  AfOrganizationChartSelectedIds,
} from '@argfit-ui/core';

import { AfOrganizationChartMobileComponent } from './af-organization-chart-mobile.component';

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
    imports: [AfOrganizationChartMobileComponent],
  }).compileComponents();

  const fixture = TestBed.createComponent(AfOrganizationChartMobileComponent);
  fixture.componentRef.setInput('nodes', NODES);
  fixture.componentRef.setInput('expandedIds', ['director', 'coach']);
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

describe('AfOrganizationChartMobileComponent: sangría', () => {
  it('sangra el subárbol y no cada nodo', async () => {
    // Los nodos anidan unos dentro de otros, así que un margen por nivel se
    // suma al de todos sus ancestros: la sangría crecía el doble en cada nivel
    // y a la tercera generación las ramas se iban del ancho del teléfono.
    const { item } = await render();

    expect(item('coach').style.marginInlineStart).toBe('');
    expect(item('assistant').style.marginInlineStart).toBe('');

    const group = item('director').querySelector<HTMLElement>('[role="group"]')!;
    expect(group.style.marginInlineStart).not.toBe('');
  });
});

describe('AfOrganizationChartMobileComponent: jerarquía anunciada', () => {
  it('le da un rol al contenedor que lleva el nombre accesible', async () => {
    const { host } = await render({ ariaLabel: 'Estructura deportiva' });

    const labelled = host.querySelector('[aria-label="Estructura deportiva"]')!;
    expect(labelled.getAttribute('role')).toBe('tree');
  });

  it('declara cada nodo como treeitem con su nivel y su estado', async () => {
    const { item } = await render({ selectedIds: ['medical'] });

    expect(item('director').getAttribute('role')).toBe('treeitem');
    expect(item('director').getAttribute('aria-level')).toBe('1');
    expect(item('assistant').getAttribute('aria-level')).toBe('3');
    expect(item('medical').hasAttribute('aria-expanded')).toBe(false);
    expect(item('medical').getAttribute('aria-selected')).toBe('true');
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

describe('AfOrganizationChartMobileComponent: teclado', () => {
  it('deja un solo punto de tabulación en el organigrama', async () => {
    const { host } = await render();

    const tabbable = Array.from(
      host.querySelectorAll<HTMLElement>('[tabindex]'),
    ).filter((element) => element.tabIndex >= 0);

    expect(tabbable).toHaveLength(1);
  });

  it('recorre el organigrama con las flechas', async () => {
    const { item } = await render();

    item('director').focus();
    press(item('director'), 'ArrowDown');
    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('coach');

    press(document.activeElement as HTMLElement, 'End');
    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('medical');
  });

  it('elige un nodo con Enter', async () => {
    const { item, selections } = await render({ selectionMode: 'multiple' });

    item('medical').focus();
    press(item('medical'), 'Enter');

    expect(selections).toEqual([['medical']]);
  });

  it('no salta un nodo bloqueado al recorrer', async () => {
    const { item } = await render({
      nodes: [node('director', { children: [node('coach', { disabled: true }), node('medical')] })],
      expandedIds: ['director'],
    });

    expect(item('coach').getAttribute('aria-disabled')).toBe('true');
    expect(item('coach').querySelector('button[disabled]')).toBeNull();

    item('director').focus();
    press(item('director'), 'ArrowDown');

    expect((document.activeElement as HTMLElement).dataset['nodeId']).toBe('coach');
  });
});

describe('AfOrganizationChartMobileComponent: lo que emite', () => {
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

  it('limpia los ids expandidos que ya no están en el organigrama', async () => {
    const { item, expansions } = await render({ expandedIds: ['director', 'fantasma'] });

    item('director').focus();
    press(item('director'), 'ArrowLeft');

    expect(expansions).toEqual([[]]);
  });
});

describe('AfOrganizationChartMobileComponent: anuncio', () => {
  it('anuncia en una región viva lo que se abrió', async () => {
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
