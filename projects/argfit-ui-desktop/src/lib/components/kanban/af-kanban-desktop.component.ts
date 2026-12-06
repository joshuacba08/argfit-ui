import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    output,
    signal,
    ViewEncapsulation,
} from '@angular/core';

import { AfFlipDirective } from '@argfit-ui/primitives';

import {
    AF_KANBAN_DEFAULT_EMPTY_STATE,
    AF_KANBAN_DEFAULT_LABELS,
    afKanbanCanMove,
    afKanbanCardColumnId,
    afKanbanCardId,
    afKanbanCardsForColumn,
    afKanbanMove,
    afKanbanMoveByDirection,
    afKanbanVisibleCards,
    type AfKanbanAddCardEvent,
    type AfKanbanCard,
    type AfKanbanCardClickEvent,
    type AfKanbanCardFooterContext,
    type AfKanbanCardFooterTemplate,
    type AfKanbanCardTemplate,
    type AfKanbanColumn,
    type AfKanbanColumnActionEvent,
    type AfKanbanColumnHeaderContext,
    type AfKanbanColumnHeaderTemplate,
    type AfKanbanDensity,
    type AfKanbanEmptyContext,
    type AfKanbanEmptyState,
    type AfKanbanLabels,
    type AfKanbanEmptyTemplate,
    type AfKanbanFilter,
    type AfKanbanBoardOptions,
    type AfKanbanFilterChange,
    type AfKanbanMoveDirection,
    type AfKanbanMoveEvent,
} from '@argfit-ui/core';


@Component({
  selector: 'af-kanban-desktop',
  imports: [AfFlipDirective, CdkDrag, CdkDropList, CdkDropListGroup, NgTemplateOutlet],
  templateUrl: './af-kanban-desktop.component.html',
  styleUrl: './af-kanban-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-kanban-desktop',
    '[class]': 'hostClasses()',
    '[attr.data-density]': 'density()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-readonly]': 'readonly() ? "" : null',
    '[attr.aria-label]': 'ariaLabel()',
  },
})
export class AfKanbanDesktopComponent {
  readonly columns = input<readonly AfKanbanColumn[]>([]);
  readonly cards = input<readonly AfKanbanCard[]>([]);
  readonly filters = input<readonly AfKanbanFilter[]>([]);
  readonly activeFilter = input<string | undefined>(undefined);
  readonly title = input<string | undefined>(undefined);
  readonly ariaLabel = input('Kanban');
  readonly cardIdKey = input<keyof AfKanbanCard>('id');
  readonly columnIdKey = input<keyof AfKanbanCard>('columnId');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly allowReorder = input(true, { transform: booleanAttribute });
  readonly allowCrossColumnMove = input(true, { transform: booleanAttribute });
  readonly density = input<AfKanbanDensity>('comfortable');
  readonly emptyState = input<AfKanbanEmptyState>(AF_KANBAN_DEFAULT_EMPTY_STATE);
  /** Personaliza los textos de las acciones y el contador del tablero. */
  readonly labels = input<AfKanbanLabels>();
  /**
   * Anima el cambio de lugar de las tarjetas, reordenando y entre columnas.
   *
   * El tablero no guarda estado: cuando la aplicación responde al movimiento,
   * la tarjeta aparece dibujada en otro lado y no hay forma de seguirla con la
   * vista. Con esto hace el recorrido.
   */
  readonly animateMoves = input(true, { transform: booleanAttribute });
  readonly cardTemplate = input<AfKanbanCardTemplate | undefined>(undefined);
  readonly columnHeaderTemplate = input<AfKanbanColumnHeaderTemplate | undefined>(undefined);
  readonly emptyTemplate = input<AfKanbanEmptyTemplate | undefined>(undefined);
  readonly cardFooterTemplate = input<AfKanbanCardFooterTemplate | undefined>(undefined);

  protected readonly defaultLabels = AF_KANBAN_DEFAULT_LABELS;

  readonly cardMove = output<AfKanbanMoveEvent>();
  readonly cardClick = output<AfKanbanCardClickEvent>();
  readonly addCard = output<AfKanbanAddCardEvent>();
  readonly filterChange = output<AfKanbanFilterChange>();
  readonly columnAction = output<AfKanbanColumnActionEvent>();

  protected readonly activeDropColumnId = signal<string | null>(null);
  protected readonly liveMessage = signal('');
  protected readonly hostClasses = computed(() => ['af-kanban-desktop', `af-kanban-desktop--${this.density()}`].join(' '));
  /**
   * Columnas a las que se puede soltar.
   *
   * Conectarlas todas con `allowCrossColumnMove` apagado dejaba arrastrar la
   * tarjeta hasta otra columna, con su hueco y su animación, para que al
   * soltar volviera de un salto: el tablero ofrecía algo que no iba a hacer.
   */
  protected readonly connectedDropListIds = computed(() =>
    this.allowCrossColumnMove() ? this.columns().map((column) => this.dropListId(column.id)) : [],
  );
  protected readonly isFiltering = computed(() => !!this.activeFilter() && this.activeFilter() !== 'all');

  protected readonly boardOptions = computed<AfKanbanBoardOptions>(() => ({
    cardIdKey: this.cardIdKey(),
    columnIdKey: this.columnIdKey(),
    activeFilter: this.activeFilter(),
    allowReorder: this.allowReorder(),
    allowCrossColumnMove: this.allowCrossColumnMove(),
  }));

  protected onFilterClick(filter: AfKanbanFilter): void {
    if (this.disabled() || filter.disabled) {
      return;
    }

    this.filterChange.emit({ filter, filterId: filter.id });
  }

  protected onBoardAdd(): void {
    if (this.disabled() || this.readonly()) {
      return;
    }

    const firstColumn = this.columns().find((column) => !column.disabled);
    this.addCard.emit({ trigger: 'board', column: firstColumn, columnId: firstColumn?.id });
  }

  protected onColumnAdd(column: AfKanbanColumn): void {
    if (this.disabled() || this.readonly() || column.disabled) {
      return;
    }

    this.addCard.emit({ trigger: 'column', column, columnId: column.id });
  }

  protected onColumnActionClick(column: AfKanbanColumn, actionId = 'menu'): void {
    if (this.disabled()) {
      return;
    }

    this.columnAction.emit({ column, columnId: column.id, actionId });
  }

  protected onCardClickSelect(
    card: AfKanbanCard,
    columnId: string,
    index: number,
    visibleIndex: number,
  ): void {
    if (this.disabled()) {
      return;
    }

    this.cardClick.emit({ card, columnId, index, visibleIndex });
  }

  protected onDrop(event: CdkDragDrop<readonly AfKanbanCard[]>, targetColumn: AfKanbanColumn): void {
    // El resaltado se apaga pase lo que pase: al salir antes de tiempo quedaba
    // encendido en la columna hasta el siguiente arrastre.
    this.activeDropColumnId.set(null);

    if (this.dropDisabled(targetColumn)) return;

    const draggedCard = event.item.data as AfKanbanCard | undefined;
    if (!draggedCard) return;

    const sourceColumnId = afKanbanCardColumnId(draggedCard, this.columnIdKey());
    if (!sourceColumnId) return;

    // Los índices de CDK son de la lista que se renderizó, que es la visible.
    const moveEvent = afKanbanMove(this.cards(), this.columns(), {
      fromColumnId: sourceColumnId,
      toColumnId: targetColumn.id,
      fromVisibleIndex: event.previousIndex,
      toVisibleIndex: event.currentIndex,
      options: this.boardOptions(),
    });

    if (moveEvent) this.emitMove(moveEvent);
  }

  protected onDropListEntered(columnId: string): void {
    this.activeDropColumnId.set(columnId);
  }

  protected onDropListExited(columnId: string): void {
    if (this.activeDropColumnId() === columnId) {
      this.activeDropColumnId.set(null);
    }
  }

  protected requestMove(event: Event, card: AfKanbanCard, direction: AfKanbanMoveDirection): void {
    event.stopPropagation();
    event.preventDefault();

    if (this.disabled() || this.readonly()) return;

    const moveEvent = afKanbanMoveByDirection(
      this.cards(),
      this.columns(),
      card,
      direction,
      this.boardOptions(),
    );
    if (moveEvent) this.emitMove(moveEvent);
  }

  protected readonly MOVE_DIRECTIONS: readonly AfKanbanMoveDirection[] = [
    'up',
    'down',
    'previous-column',
    'next-column',
  ];

  protected moveGlyph(direction: AfKanbanMoveDirection): string {
    switch (direction) {
      case 'up':
        return '↑';
      case 'down':
        return '↓';
      case 'previous-column':
        return '←';
      default:
        return '→';
    }
  }

  /** Nombre del botón de mover: sin esto el lector dice sólo «botón». */
  protected moveLabel(card: AfKanbanCard, direction: AfKanbanMoveDirection): string {
    switch (direction) {
      case 'up':
        return `Subir ${card.title}`;
      case 'down':
        return `Bajar ${card.title}`;
      case 'previous-column':
        return `Mover ${card.title} a la columna anterior`;
      default:
        return `Mover ${card.title} a la columna siguiente`;
    }
  }

  protected dropDisabled(column: AfKanbanColumn): boolean {
    return this.disabled() || this.readonly() || column.disabled || this.isFiltering();
  }

  protected cardsForColumn(columnId: string): readonly AfKanbanCard[] {
    return afKanbanCardsForColumn(this.cards(), columnId, this.boardOptions());
  }

  protected visibleCardsForColumn(columnId: string): readonly AfKanbanCard[] {
    return afKanbanVisibleCards(this.cards(), columnId, this.boardOptions());
  }

  /** Posición de la tarjeta en el tablero, no en lo que quedó a la vista. */
  protected boardIndex(card: AfKanbanCard, columnId: string): number {
    return this.cardsForColumn(columnId).findIndex(
      (candidate) => this.resolveCardId(candidate) === this.resolveCardId(card),
    );
  }

  protected headerContext(column: AfKanbanColumn): AfKanbanColumnHeaderContext {
    const visibleCards = this.visibleCardsForColumn(column.id);
    return {
      $implicit: column,
      column,
      columnId: column.id,
      cards: visibleCards,
      count: visibleCards.length,
    };
  }

  protected cardContext(card: AfKanbanCard, column: AfKanbanColumn, index: number) {
    return {
      $implicit: card,
      card,
      column,
      columnId: column.id,
      cardIndex: index,
    };
  }

  protected cardFooterContext(card: AfKanbanCard, column: AfKanbanColumn): AfKanbanCardFooterContext {
    return {
      $implicit: card,
      card,
      column,
      columnId: column.id,
    };
  }

  protected emptyContext(column: AfKanbanColumn): AfKanbanEmptyContext {
    return {
      $implicit: column,
      column,
      columnId: column.id,
    };
  }

  protected columnAccent(column: AfKanbanColumn): string | null {
    return column.accentColor ?? null;
  }

  protected trackColumn(_: number, column: AfKanbanColumn): string {
    return column.id;
  }

  protected trackCard(_: number, card: AfKanbanCard): string {
    return this.resolveCardId(card);
  }

  protected priorityLabel(priority: AfKanbanCard['priority']): string {
    switch (priority) {
      case 'high':
        return 'Alta';
      case 'medium':
        return 'Media';
      case 'low':
      default:
        return 'Baja';
    }
  }

  protected canMove(card: AfKanbanCard, direction: AfKanbanMoveDirection): boolean {
    if (this.disabled() || this.readonly()) return false;
    return afKanbanCanMove(this.cards(), this.columns(), card, direction, this.boardOptions());
  }

  protected dropListId(columnId: string): string {
    return `af-kanban-desktop-drop-${columnId}`;
  }






  private emitMove(moveEvent: AfKanbanMoveEvent): void {
    this.cardMove.emit(moveEvent);
    this.liveMessage.set(
      `${moveEvent.card.title} movida a ${this.columns().find((column) => column.id === moveEvent.toColumnId)?.label ?? moveEvent.toColumnId}`,
    );
  }

  private resolveCardId(card: AfKanbanCard): string {
    return afKanbanCardId(card, this.cardIdKey());
  }
}
