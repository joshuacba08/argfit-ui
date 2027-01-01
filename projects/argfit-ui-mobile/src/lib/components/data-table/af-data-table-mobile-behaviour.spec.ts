import { Component, viewChild, type TemplateRef, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfDataTableColumn } from '@argfit-ui/core';

import { AfDataTableMobileComponent } from './af-data-table-mobile.component';

const COLUMNS: readonly AfDataTableColumn[] = [
  { key: 'name', header: 'Nombre', mobilePriority: 'primary' },
  { key: 'club', header: 'Club', mobilePriority: 'tertiary' },
];

const rows = (count: number, from = 1) =>
  Array.from({ length: count }, (_, i) => ({ id: `r${from + i}`, name: `Atleta ${from + i}`, club: 'Norte' }));

@Component({
  imports: [AfDataTableMobileComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<ng-template #detail>Detalle propio</ng-template>`,
})
class TemplateHost {
  readonly detail = viewChild.required<TemplateRef<never>>('detail');
}

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfDataTableMobileComponent, TemplateHost] }).compileComponents();

  const fixture = TestBed.createComponent(AfDataTableMobileComponent);
  for (const [key, value] of Object.entries({ columns: COLUMNS, rows: rows(3), ...inputs })) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();

  const pressed: unknown[] = [];
  fixture.componentInstance.rowPressed.subscribe((row) => pressed.push(row));
  const host = fixture.nativeElement as HTMLElement;
  const items = () => Array.from(host.querySelectorAll<HTMLElement>('[role="listitem"]'));

  return { fixture, host, items, pressed };
}

describe('AfDataTableMobileComponent: comportamiento', () => {
  it('no activa el registro al usar sus botones con el teclado', async () => {
    const { items, pressed } = await render({ selectionMode: 'multiple' });
    const button = items()[0]!.querySelector('button')!;
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });

    button.dispatchEvent(space);

    expect(pressed).toEqual([]);
    expect(space.defaultPrevented).toBe(false);
  });

  it('muestra la página que manda el servidor', async () => {
    const { items } = await render({ rows: rows(2, 3), pagination: { pageIndex: 1, pageSize: 2, totalItems: 6 } });

    expect(items()).toHaveLength(2);
  });

  it('cae en la última página cuando la pedida ya no existe', async () => {
    const { items } = await render({ pagination: { pageIndex: 4, pageSize: 2 } });

    expect(items()).toHaveLength(1);
  });

  it('no esconde las columnas terciarias cuando además hay detalle propio', async () => {
    await TestBed.configureTestingModule({ imports: [AfDataTableMobileComponent, TemplateHost] }).compileComponents();
    const host = TestBed.createComponent(TemplateHost);
    host.detectChanges();

    const fixture = TestBed.createComponent(AfDataTableMobileComponent);
    fixture.componentRef.setInput('columns', [
      ...COLUMNS,
      { key: 'id', header: 'Ficha', mobilePriority: 'secondary' },
    ]);
    fixture.componentRef.setInput('rows', rows(1));
    fixture.componentRef.setInput('expandedRowIds', ['r1']);
    fixture.componentRef.setInput('expandedRowTemplate', host.componentInstance.detail());
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Detalle propio');
    expect(text).toContain('Norte');
  });

  it('anuncia el estado del checkbox y a qué registro pertenece', async () => {
    const { items } = await render({ selectionMode: 'multiple', selectedRowIds: ['r1'] });
    const checkbox = items()[0]!.querySelector('[role="checkbox"]')!;

    expect(checkbox.getAttribute('aria-checked')).toBe('true');
    expect(checkbox.getAttribute('aria-label')).toBe('Seleccionar fila: Atleta 1');
  });

  it('no adelanta a la vista una columna marcada como terciaria', async () => {
    const { items } = await render();

    expect(items()[0]!.textContent).not.toContain('Norte');
  });
});
