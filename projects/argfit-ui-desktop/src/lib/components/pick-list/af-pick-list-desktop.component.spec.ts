import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfPickListChange, AfPickListItem } from '@argfit-ui/core';

import { AfPickListDesktopComponent } from './af-pick-list-desktop.component';

const item = (id: string, extra: Partial<AfPickListItem> = {}): AfPickListItem => ({
  id,
  label: id,
  ...extra,
});

const SOURCE: readonly AfPickListItem[] = [item('a'), item('b'), item('c')];
const TARGET: readonly AfPickListItem[] = [item('x'), item('y')];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfPickListDesktopComponent] }).compileComponents();

  const fixture = TestBed.createComponent(AfPickListDesktopComponent);
  fixture.componentRef.setInput('sourceItems', SOURCE);
  fixture.componentRef.setInput('targetItems', TARGET);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  const transfers: AfPickListChange[] = [];
  fixture.componentInstance.transferChange.subscribe((value) => transfers.push(value));

  const host = fixture.nativeElement as HTMLElement;
  const control = (direction: string): HTMLButtonElement =>
    host.querySelector(`.af-pick-list-desktop__control[data-direction="${direction}"]`) as HTMLButtonElement;
  const options = (list?: string): readonly HTMLElement[] =>
    Array.from(
      host.querySelectorAll<HTMLElement>(
        list ? `.af-pick-list-desktop__item[data-list="${list}"]` : '.af-pick-list-desktop__item',
      ),
    );

  return { fixture, host, transfers, control, options };
}

describe('AfPickListDesktopComponent: transferencia', () => {
  it('no borra la selección de la lista que no se tocó', async () => {
    // Asignar mueve lo elegido en «Disponibles». La selección de «Asignados» es
    // de quien la hizo y nadie la tocó, pero el cambio la devuelve vacía: el
    // consumidor que aplica el cambio pierde una selección que sigue siendo
    // válida y que todavía se ve en la otra columna.
    const { control, transfers } = await render({
      sourceSelectedIds: ['a'],
      targetSelectedIds: ['y'],
    });

    control('toTarget').click();

    expect(transfers).toHaveLength(1);
    expect(transfers[0]!.targetSelectedIds).toEqual(['y']);
    expect(transfers[0]!.sourceSelectedIds).toEqual([]);
  });

  it('limpia los ids seleccionados que no están en su lista', async () => {
    // Una selección que sobrevivió a un cambio de `sourceItems` vuelve con ids
    // fantasma, que el consumidor tiene que limpiar por su cuenta.
    const { control, transfers } = await render({
      sourceSelectedIds: ['a'],
      targetSelectedIds: ['y', 'fantasma'],
    });

    control('toTarget').click();

    expect(transfers[0]!.targetSelectedIds).toEqual(['y']);
  });

  it('no manda a la otra lista un id que ya está ahí', async () => {
    // Las dos columnas son listas aparte y nada garantiza que no compartan un
    // id. Al transferirlo, la lista destino queda con el id dos veces y el
    // `@for ... track item.id` de la plantilla se rompe con claves duplicadas.
    const { control, transfers } = await render({
      sourceItems: [item('a'), item('x')],
      sourceSelectedIds: ['x'],
    });

    control('toTarget').click();

    const ids = transfers[0]?.targetItems.map((entry) => entry.id) ?? [];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('AfPickListDesktopComponent: foco y anuncio', () => {
  it('deja un solo punto de tabulación por lista', async () => {
    // Cada columna se declara `role="listbox"`: la navegación es con flechas y
    // la lista entera es una parada de Tab. Con un botón tabulable por item,
    // dos columnas de veinte son cuarenta Tabs para pasar de largo.
    const { options } = await render({ sourceSelectedIds: ['b'] });

    const tabbable = (list: string) =>
      options(list).filter((option) => (option as HTMLButtonElement).tabIndex >= 0);

    expect(tabbable('source')).toHaveLength(1);
    expect(tabbable('target')).toHaveLength(1);
  });

  it('deja navegable con el teclado un item deshabilitado', async () => {
    // Un item deshabilitado se pinta con el `disabled` nativo, así que el
    // navegador lo saca del foco: las flechas lo saltan y quien usa el teclado
    // no se entera de que está ahí ni de por qué no se puede mover.
    const { options } = await render({
      sourceItems: [item('a'), item('b', { disabled: true }), item('c')],
    });

    const blocked = options('source')[1]!;
    expect(blocked.getAttribute('aria-disabled')).toBe('true');
    expect((blocked as HTMLButtonElement).disabled).toBe(false);
  });

  it('anuncia la transferencia en una región viva', async () => {
    // La transferencia es silenciosa: los items cambian de columna y nada se lo
    // dice a quien no las ve.
    const { fixture, host, control } = await render({ sourceSelectedIds: ['a', 'b'] });

    control('toTarget').click();
    fixture.detectChanges();

    const live = host.querySelector('[aria-live]');
    expect(live).not.toBeNull();
    expect(live!.textContent ?? '').toContain('Asignados');
  });

  it('lleva el foco al item transferido en su nueva lista', async () => {
    // El foco queda en el control, que al vaciar la columna se deshabilita a si
    // mismo: el navegador lo saca de un boton deshabilitado y lo manda al body,
    // asi que el teclado vuelve al principio del documento en medio de la tarea.
    // Con el foco en el item que acaba de llegar, la tarea sigue donde quedo.
    //
    // El componente no guarda estado, asi que el test aplica el cambio como lo
    // haria el consumidor: sin eso nada se mueve.
    const { fixture, host, control } = await render({ sourceSelectedIds: ['b'] });
    fixture.componentInstance.transferChange.subscribe((change) => {
      fixture.componentRef.setInput('sourceItems', change.sourceItems);
      fixture.componentRef.setInput('targetItems', change.targetItems);
      fixture.componentRef.setInput('sourceSelectedIds', change.sourceSelectedIds);
      fixture.componentRef.setInput('targetSelectedIds', change.targetSelectedIds);
    });

    control('toTarget').focus();
    control('toTarget').click();
    fixture.detectChanges();
    await fixture.whenStable();

    const focused = document.activeElement as HTMLElement;
    expect(host.contains(focused)).toBe(true);
    expect(focused.dataset['list']).toBe('target');
    expect(focused.dataset['itemId']).toBe('b');
  });

  it('da un nombre accesible al grupo de controles', async () => {
    // `aria-label` sobre un `div` sin rol no lo lee nadie: el grupo de
    // transferencia se anuncia como tres botones sueltos sin contexto.
    const { host } = await render();

    const controls = host.querySelector('.af-pick-list-desktop__controls')!;
    expect(controls.getAttribute('role')).toBe('group');
  });
});
