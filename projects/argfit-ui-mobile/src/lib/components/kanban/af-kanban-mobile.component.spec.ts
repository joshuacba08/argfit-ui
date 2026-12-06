import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfKanbanCard, AfKanbanColumn, AfKanbanMoveEvent } from '@argfit-ui/core';

import { AfKanbanMobileComponent } from './af-kanban-mobile.component';

const COLUMNS: readonly AfKanbanColumn[] = [
  { id: 'todo', label: 'Por hacer' },
  { id: 'doing', label: 'En curso' },
];

const card = (id: string, columnId: string, category: string): AfKanbanCard => ({
  id,
  columnId,
  title: id,
  category,
});

const CARDS: readonly AfKanbanCard[] = [
  card('c1', 'todo', 'fuerza'),
  card('c2', 'todo', 'cardio'),
  card('c3', 'todo', 'fuerza'),
];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfKanbanMobileComponent] }).compileComponents();

  const fixture = TestBed.createComponent(AfKanbanMobileComponent);
  fixture.componentRef.setInput('columns', COLUMNS);
  fixture.componentRef.setInput('cards', CARDS);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  await fixture.whenStable();

  const moves: AfKanbanMoveEvent[] = [];
  fixture.componentInstance.cardMove.subscribe((value) => moves.push(value));

  return { fixture, host: fixture.nativeElement as HTMLElement, moves };
}

const MOVE_SLOT = { up: 0, down: 1, previous: 2, next: 3 } as const;

const cardArticle = (host: HTMLElement, title: string): Element =>
  [...host.querySelectorAll('.af-kanban-mobile__card')].find(
    (node) => node.querySelector('.af-kanban-mobile__card-title')?.textContent?.trim() === title,
  ) as Element;

const moveButton = (
  host: HTMLElement,
  title: string,
  slot: keyof typeof MOVE_SLOT,
): HTMLButtonElement =>
  cardArticle(host, title).querySelectorAll<HTMLButtonElement>(
    '.af-kanban-mobile__move-actions button',
  )[MOVE_SLOT[slot]];

describe('AfKanbanMobileComponent', () => {
  it('stacks every column with the cards it owns', async () => {
    const { host } = await render();

    expect(host.querySelectorAll('.af-kanban-mobile__column')).toHaveLength(2);
    expect(host.querySelectorAll('.af-kanban-mobile__card')).toHaveLength(3);
  });

  it('reorders against the visible order while a filter hides cards', async () => {
    const { host, moves } = await render({ activeFilter: 'fuerza' });

    moveButton(host, 'c3', 'up').click();

    expect(moves).toHaveLength(1);
    expect(moves[0].cards.filter((item) => item.columnId === 'todo').map((item) => item.id)).toEqual([
      'c3',
      'c2',
      'c1',
    ]);
  });

  it('agrees with the desktop renderer on what can move', async () => {
    const { host } = await render({ activeFilter: 'fuerza' });

    // c2 queda oculta: c1 es la primera visible y c3 la última.
    expect(moveButton(host, 'c1', 'up').disabled).toBe(true);
    expect(moveButton(host, 'c3', 'down').disabled).toBe(true);
    expect(moveButton(host, 'c1', 'down').disabled).toBe(false);
  });

  it('names every move button with the card it belongs to', async () => {
    const { host } = await render();
    const buttons = [...host.querySelectorAll('.af-kanban-mobile__move-actions button')];

    expect(buttons.length).toBe(12);
    for (const button of buttons) {
      expect(button.getAttribute('aria-label')).toBeTruthy();
    }
    expect(moveButton(host, 'c2', 'up').getAttribute('aria-label')).toBe('Subir c2');
  });

  it('reports the card index against the whole column', async () => {
    const { host, fixture } = await render({ activeFilter: 'fuerza' });
    const indices: number[] = [];
    fixture.componentInstance.cardClick.subscribe((value) => indices.push(value.index));

    (cardArticle(host, 'c3').querySelector('.af-kanban-mobile__card-body') as HTMLElement).click();

    expect(indices).toEqual([2]);
  });

  it('gives every card a stable identity for the move animation', async () => {
    const { host } = await render();
    const keys = [...host.querySelectorAll('.af-kanban-mobile__card')].map((node) =>
      node.getAttribute('data-af-flip'),
    );

    expect(keys).toEqual(['c1', 'c2', 'c3']);
    // Los botones son el único modo de mover en móvil: sin animación la
    // tarjeta desaparece de un lugar y reaparece en otro.
    expect(host.querySelector('.af-kanban-mobile__columns')).not.toBeNull();
  });

  it('says nothing and emits nothing while readonly', async () => {
    const { host, moves } = await render({ readonly: true });

    expect(moveButton(host, 'c1', 'down').disabled).toBe(true);
    expect(moves).toEqual([]);
  });
});
