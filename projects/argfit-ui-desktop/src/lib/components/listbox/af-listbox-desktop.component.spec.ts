import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfResolvedListboxOption } from '@argfit-ui/core';

import { AfListboxDesktopComponent } from './af-listbox-desktop.component';

const option = (
  value: string,
  extra: Partial<AfResolvedListboxOption> = {},
): AfResolvedListboxOption => ({
  key: value,
  value,
  label: value,
  searchText: value,
  selected: false,
  ...extra,
});

const OPTIONS = [option('arco'), option('defensa', { disabled: true }), option('medio', { selected: true })];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfListboxDesktopComponent] }).compileComponents();

  const fixture = TestBed.createComponent(AfListboxDesktopComponent);
  fixture.componentRef.setInput('options', OPTIONS);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();

  const values: unknown[] = [];
  const focus: boolean[] = [];
  fixture.componentInstance.valueChange.subscribe((value) => values.push(value));
  fixture.componentInstance.focusChange.subscribe((value) => focus.push(value));

  const host = fixture.nativeElement as HTMLElement;
  const options = () => Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]'));
  const tabbable = () => options().filter((item) => item.tabIndex >= 0);

  return { fixture, host, options, tabbable, values, focus };
}

const press = (element: Element, key: string): void => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
};
const focused = (): string => document.activeElement?.textContent?.replace(/[✓•]/g, '').trim() ?? '';

describe('AfListboxDesktopComponent', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('le pone nombre accesible a la lista con la etiqueta visible', async () => {
    const { host } = await render({ label: 'Posición' });
    const list = host.querySelector('[role="listbox"]')!;
    const labelId = list.getAttribute('aria-labelledby');

    expect(labelId).toBeTruthy();
    expect(host.querySelector(`[id="${labelId}"]`)?.textContent).toContain('Posición');
  });

  it('acepta un nombre accesible cuando no hay etiqueta visible', async () => {
    const { host } = await render({ ariaLabel: 'Posiciones' });

    expect(host.querySelector('[role="listbox"]')!.getAttribute('aria-label')).toBe('Posiciones');
  });

  it('es una sola parada de Tab, puesta en lo elegido', async () => {
    const { tabbable } = await render();

    expect(tabbable()).toHaveLength(1);
    expect(tabbable()[0]!.textContent).toContain('medio');
  });

  it('no se traba en una opción bloqueada al recorrer', async () => {
    const { options } = await render();

    options()[0]!.focus();
    press(options()[0]!, 'ArrowDown');
    expect(focused()).toBe('defensa');
    press(document.activeElement!, 'ArrowDown');
    expect(focused()).toBe('medio');
  });

  it('salta a los extremos con Home y End', async () => {
    const { options } = await render();

    options()[0]!.focus();
    press(options()[0]!, 'End');
    expect(focused()).toBe('medio');
    press(document.activeElement!, 'Home');
    expect(focused()).toBe('arco');
  });

  it('anuncia la opción bloqueada sin elegirla', async () => {
    const { options, values } = await render();

    expect(options()[1]!.getAttribute('aria-disabled')).toBe('true');
    options()[1]!.click();
    press(options()[1]!, 'Enter');

    expect(values).toEqual([]);
  });

  it('en solo lectura se puede recorrer pero no cambiar', async () => {
    const { host, options, tabbable, values } = await render({ readonly: true });

    expect(host.querySelector('[role="listbox"]')!.getAttribute('aria-readonly')).toBe('true');
    expect(tabbable()).toHaveLength(1);
    expect(options().some((item) => item.disabled)).toBe(false);
    options()[0]!.click();

    expect(values).toEqual([]);
  });

  it('deshabilitada no deja ninguna parada de Tab', async () => {
    const { host, tabbable } = await render({ disabled: true });

    expect(host.querySelector('[role="listbox"]')!.getAttribute('aria-disabled')).toBe('true');
    expect(tabbable()).toHaveLength(0);
  });

  it('busca también en el texto de búsqueda, no sólo en la etiqueta', async () => {
    const { fixture, host, options } = await render({
      searchable: true,
      options: [option('cmj', { searchText: 'cmj potencia bilateral' }), option('dj', { searchText: 'dj reactividad' })],
    });
    const search = host.querySelector<HTMLInputElement>('input')!;
    search.value = 'Potencia';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(options().map((item) => item.textContent?.includes('cmj'))).toEqual([true]);
  });

  it('baja del buscador a la lista con la flecha', async () => {
    const { host } = await render({ searchable: true });
    const search = host.querySelector<HTMLInputElement>('input')!;
    search.focus();
    press(search, 'ArrowDown');

    expect(focused()).toBe('medio');
  });

  it('no da por abandonado el campo al pasar de la lista al buscador', async () => {
    const { host, options, focus } = await render({ searchable: true });

    options()[0]!.focus();
    host.querySelector<HTMLInputElement>('input')!.focus();

    expect(focus).toEqual([true]);
  });
});
