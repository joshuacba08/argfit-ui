import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { AfKanbanCard, AfKanbanColumn, AfKanbanMoveEvent } from '@argfit-ui/core';

import { AfKanbanDesktopComponent } from './af-kanban-desktop.component';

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

/** Dos categorías entrelazadas: el filtro deja huecos en el orden real. */
const CARDS: readonly AfKanbanCard[] = [
  card('c1', 'todo', 'fuerza'),
  card('c2', 'todo', 'cardio'),
  card('c3', 'todo', 'fuerza'),
  card('d1', 'doing', 'fuerza'),
];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AfKanbanDesktopComponent] }).compileComponents();

  const fixture = TestBed.createComponent(AfKanbanDesktopComponent);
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

const titles = (host: HTMLElement, columnIndex = 0): string[] =>
  [
    ...host
      .querySelectorAll('.af-kanban-desktop__column')
      [columnIndex].querySelectorAll('.af-kanban-desktop__card-title'),
  ].map((node) => node.textContent?.trim() ?? '');

/** Los botones se ubican por posición: el orden es subir, bajar, anterior, siguiente. */
const MOVE_SLOT = { up: 0, down: 1, previous: 2, next: 3 } as const;

const cardArticle = (host: HTMLElement, cardTitle: string): Element =>
  [...host.querySelectorAll('.af-kanban-desktop__card')].find(
    (node) => node.querySelector('.af-kanban-desktop__card-title')?.textContent?.trim() === cardTitle,
  ) as Element;

const moveButton = (
  host: HTMLElement,
  cardTitle: string,
  slot: keyof typeof MOVE_SLOT,
): HTMLButtonElement =>
  cardArticle(host, cardTitle).querySelectorAll<HTMLButtonElement>(
    '.af-kanban-desktop__move-actions button',
  )[MOVE_SLOT[slot]];

describe('AfKanbanDesktopComponent', () => {
  it('renders a column body per column with the cards it owns', async () => {
    const { host } = await render();

    expect(host.querySelectorAll('.af-kanban-desktop__column')).toHaveLength(2);
    expect(titles(host)).toEqual(['c1', 'c2', 'c3']);
    expect(titles(host, 1)).toEqual(['d1']);
  });

  it('reorders against the visible order while a filter hides cards', async () => {
    const { host, moves } = await render({ activeFilter: 'fuerza' });
    expect(titles(host)).toEqual(['c1', 'c3']);

    // Subir c3 tiene que dejarla sobre c1, la tarjeta que se ve encima. Contra
    // el orden sin filtrar se intercambia con c2, que está oculta, y el tablero
    // no cambia: el botón parece no hacer nada.
    moveButton(host, 'c3', 'up').click();

    expect(moves).toHaveLength(1);
    // c2 está oculta y se queda en su lugar del tablero: sólo se reordena
    // entre sí lo que está a la vista, así que al quitar el filtro nada se
    // corrió de donde estaba.
    expect(moves[0].cards.filter((item) => item.columnId === 'todo').map((item) => item.id)).toEqual([
      'c3',
      'c2',
      'c1',
    ]);
    expect(moves[0].previousIndex).toBe(2);
    expect(moves[0].currentIndex).toBe(0);
  });

  it('does not offer to move the first visible card up', async () => {
    const { host } = await render({ activeFilter: 'fuerza' });

    expect(moveButton(host, 'c1', 'up').disabled).toBe(true);
    expect(moveButton(host, 'c3', 'down').disabled).toBe(true);
  });

  it('turns off list sorting when reordering is not allowed', async () => {
    const { host } = await render({ allowReorder: false });
    const body = host.querySelector('.af-kanban-desktop__column-body') as HTMLElement;

    // Sin esto la tarjeta se anima hasta la posición nueva y vuelve de golpe.
    expect(body.classList.contains('cdk-drop-list-disabled')).toBe(false);
    expect(body.getAttribute('data-sorting-disabled')).toBe('true');
  });

  it('connects a column only to itself when cross-column moves are off', async () => {
    const { fixture } = await render({ allowCrossColumnMove: false });
    const instance = fixture.componentInstance as unknown as {
      connectedDropListIds: () => readonly string[];
    };

    // Una lista siempre acepta sus propias tarjetas, así que no conectarla con
    // ninguna otra alcanza: la tarjeta deja de poder arrastrarse a una columna
    // que de todas formas iba a rechazarla.
    expect(instance.connectedDropListIds()).toEqual([]);
  });

  it('names every move button for screen readers', async () => {
    const { host } = await render();
    const buttons = [...host.querySelectorAll('.af-kanban-desktop__move-actions button')];

    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      expect(button.getAttribute('aria-label')).toBeTruthy();
    }
    expect(moveButton(host, 'c2', 'up').getAttribute('aria-label')).toContain('c2');
  });

  it('gives every card a stable identity for the move animation', async () => {
    const { host } = await render();
    const keys = [...host.querySelectorAll('.af-kanban-desktop__card')].map((node) =>
      node.getAttribute('data-af-flip'),
    );

    // Sin identidad estable no hay con qué comparar dos renders, y la tarjeta
    // vuelve a aparecer de un salto en su lugar nuevo.
    expect(keys).toEqual(['c1', 'c2', 'c3', 'd1']);
  });

  it('hangs the animation off the board so a card can cross columns', async () => {
    const { host } = await render();
    const board = host.querySelector('.af-kanban-desktop__board') as HTMLElement;
    const cards = board.querySelectorAll('[data-af-flip]');

    // Tiene que estar en el ancestro común de las dos columnas: puesta en cada
    // columna, un cambio de columna no tendría desde dónde ni hacia dónde.
    expect(cards).toHaveLength(4);
    expect(host.querySelector('.af-kanban-desktop__column [afFlip]')).toBeNull();
  });

  it('reports the card index against the same list the move events use', async () => {
    const { host, fixture } = await render({ activeFilter: 'fuerza' });
    const clicks: { id: string; index: number }[] = [];
    fixture.componentInstance.cardClick.subscribe((value) =>
      clicks.push({ id: value.card.id, index: value.index }),
    );

    (cardArticle(host, 'c3').querySelector('.af-kanban-desktop__card-body') as HTMLElement).click();

    // El índice tiene que servir para localizar la tarjeta en el tablero, no
    // sólo en lo que quedó a la vista.
    expect(clicks).toEqual([{ id: 'c3', index: 2 }]);
  });
});
