import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfOrderListItem, AfOrderListReorderChange } from '@argfit-ui/core';

import { AfOrderListDesktopComponent } from './af-order-list-desktop.component';

const item = (id: string, extra: Partial<AfOrderListItem> = {}): AfOrderListItem => ({
  id,
  label: id,
  ...extra,
});

const ITEMS: readonly AfOrderListItem[] = [item('a'), item('b'), item('c')];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfOrderListDesktopComponent] }).compileComponents();

  const fixture = TestBed.createComponent(AfOrderListDesktopComponent);
  fixture.componentRef.setInput('items', ITEMS);
  fixture.componentRef.setInput('selectionMode', 'multiple');
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  const reorders: AfOrderListReorderChange[] = [];
  fixture.componentInstance.reorderChange.subscribe((value) => reorders.push(value));

  const host = fixture.nativeElement as HTMLElement;
  const control = (direction: string): HTMLButtonElement =>
    host.querySelector(`.af-order-list-desktop__control[data-direction="${direction}"]`) as HTMLButtonElement;
  const options = (): readonly HTMLButtonElement[] =>
    Array.from(host.querySelectorAll<HTMLButtonElement>('.af-order-list-desktop__item'));

  return { fixture, host, reorders, control, options };
}

describe('AfOrderListDesktopComponent: movimiento', () => {
  it('reporta como movidos sólo los items que cambiaron de lugar', async () => {
    // `a` ya está arriba: subir la selección mueve `c` y deja `a` donde estaba.
    // Quien escuche `reorderChange` usa `movedIds` para animar, resaltar o
    // registrar el cambio, y con `a` dentro resalta algo que no se movió.
    const { control, reorders } = await render({ selectedIds: ['a', 'c'] });

    control('up').click();

    expect(reorders).toHaveLength(1);
    expect(reorders[0]!.items.map((entry) => entry.id)).toEqual(['a', 'c', 'b']);
    expect(reorders[0]!.movedIds).toEqual(['c']);
  });

  it('no reordena un item deshabilitado', async () => {
    // Un click no puede seleccionarlo, pero `selectedIds` entra por input: el
    // consumidor que guarda la selección y después deshabilita el item termina
    // moviendo con los controles algo que la lista declara bloqueado.
    const { control, reorders } = await render({
      items: [item('a'), item('b', { disabled: true }), item('c')],
      selectedIds: ['b'],
    });

    expect(control('up').disabled).toBe(true);
    control('up').click();
    expect(reorders).toHaveLength(0);
  });

  it('ignora los ids seleccionados que no están en la lista', async () => {
    // Una selección que sobrevivió al cambio de `items` se emite tal cual, así
    // que el consumidor recibe de vuelta ids fantasma que él mismo tiene que
    // limpiar.
    const { control, reorders } = await render({ selectedIds: ['a', 'fantasma'] });

    control('down').click();

    expect(reorders).toHaveLength(1);
    expect(reorders[0]!.selectedIds).toEqual(['a']);
  });
});

describe('AfOrderListDesktopComponent: foco y anuncio', () => {
  it('no deja el foco en el aire cuando el control que se apretó se deshabilita', async () => {
    // Subir `b` hasta el tope deshabilita «Subir»: el navegador saca el foco de
    // un botón deshabilitado y lo manda al body, así que el teclado vuelve al
    // principio del documento en medio de la tarea.
    //
    // La lista no guarda estado, así que el test aplica el reordenamiento como
    // lo haría el consumidor: sin eso el control nunca se deshabilita y el bug
    // no se reproduce.
    const { fixture, control } = await render({ selectedIds: ['b'] });
    fixture.componentInstance.reorderChange.subscribe((change) => {
      fixture.componentRef.setInput('items', change.items);
      fixture.componentRef.setInput('selectedIds', change.selectedIds);
    });

    control('up').focus();
    control('up').click();
    fixture.detectChanges();

    expect(control('up').disabled).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
    expect((document.activeElement as HTMLElement).dataset['itemId']).toBe('b');
  });

  it('anuncia el movimiento en una región viva', async () => {
    // El reordenamiento es silencioso: la lista cambia y nada se lo dice a quien
    // no la ve.
    const { fixture, host, control } = await render({ selectedIds: ['b'] });

    control('up').click();
    fixture.detectChanges();

    const live = host.querySelector('[aria-live]');
    expect(live).not.toBeNull();
    expect(live!.textContent ?? '').toContain('b');
  });

  it('deja un solo punto de tabulación en la lista', async () => {
    // El componente se declara `role="listbox"`: la navegación es con flechas y
    // la lista entera es una parada de Tab. Con un botón tabulable por item, una
    // lista de treinta items son treinta Tabs para pasar de largo.
    const { options } = await render({ selectedIds: ['b'] });

    const tabbable = options().filter((option) => option.tabIndex >= 0);
    expect(tabbable).toHaveLength(1);
  });

  it('da un nombre accesible al grupo de controles', async () => {
    // `aria-label` sobre un `div` sin rol no lo lee nadie: el grupo de
    // reordenamiento se anuncia como cuatro botones sueltos sin contexto.
    const { host } = await render({ selectedIds: ['b'] });

    const controls = host.querySelector('.af-order-list-desktop__controls')!;
    expect(controls.getAttribute('role')).toBe('group');
  });
});

describe('AfOrderListDesktopComponent: teclado', () => {
  it('lleva Home y End al borde de su propia lista', async () => {
    // `focusEdge` consulta `document`: con dos listas en la pantalla, End salta
    // al último item del documento, que está en la otra lista. `focusSibling`,
    // justo al lado, sí acota con `closest`.
    await TestBed.configureTestingModule({ imports: [AfOrderListDesktopComponent] }).compileComponents();

    const mine = TestBed.createComponent(AfOrderListDesktopComponent);
    mine.componentRef.setInput('items', ITEMS);
    mine.detectChanges();
    const mineHost = mine.nativeElement as HTMLElement;

    const other = TestBed.createComponent(AfOrderListDesktopComponent);
    other.componentRef.setInput('items', [item('z1'), item('z2')]);
    other.detectChanges();
    const otherHost = other.nativeElement as HTMLElement;

    // El orden en el documento es lo que decide el bug, así que se fija acá.
    document.body.append(mineHost, otherHost);
    const labels = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.af-order-list-desktop__item'),
    ).map((option) => option.textContent?.trim());
    expect(labels).toEqual(['a', 'b', 'c', 'z1', 'z2']);

    const mineOptions = Array.from(
      mineHost.querySelectorAll<HTMLButtonElement>('.af-order-list-desktop__item'),
    );
    mineOptions[0]!.focus();
    mineOptions[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));

    expect(mineHost.contains(document.activeElement)).toBe(true);
    expect((document.activeElement as HTMLElement).textContent?.trim()).toBe('c');

    mine.destroy();
    other.destroy();
  });
});
