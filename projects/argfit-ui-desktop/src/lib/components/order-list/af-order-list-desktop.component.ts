import { NgTemplateOutlet } from '@angular/common';
import { isPlatformBrowser } from '@angular/common';
import {
  afterEveryRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  PLATFORM_ID,
  signal,
  type TemplateRef,
  ViewEncapsulation,
} from '@angular/core';

import {
  afOrderListCanMove,
  afOrderListMove,
  type AfOrderListDensity,
  type AfOrderListItem,
  type AfOrderListItemContext,
  type AfOrderListItemTemplate,
  type AfOrderListMoveDirection,
  type AfOrderListReorderChange,
  type AfOrderListSelectedIds,
  type AfOrderListSelectionMode,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { AfBadgeDesktopComponent } from '../badge/af-badge-desktop.component';

type AfOrderListDesktopState = 'ready' | 'loading' | 'empty' | 'error';

const PLURAL_MOVE: Readonly<Record<AfOrderListMoveDirection, string>> = {
  up: 'subieron un lugar',
  down: 'bajaron un lugar',
  top: 'subieron al inicio',
  bottom: 'bajaron al final',
};

@Component({
  selector: 'af-order-list-desktop',
  imports: [AfBadgeDesktopComponent, AfIconComponent, NgTemplateOutlet],
  templateUrl: './af-order-list-desktop.component.html',
  styleUrl: './af-order-list-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-order-list-desktop',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfOrderListDesktopComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /**
   * Item que tiene que quedar con el foco después del próximo render.
   *
   * No es una señal porque no la lee ninguna plantilla, y escribir señales
   * dentro de un hook de render es pedir problemas.
   */
  private pendingFocusId: string | undefined;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    // El foco se aplica después del render, no en el handler del click: al
    // reordenar, la vista reubica el nodo del item, y tomar el foco antes de
    // eso deja al teclado donde el nodo ya no está.
    afterEveryRender({ write: () => this.applyPendingFocus() });
  }

  readonly items = input<readonly AfOrderListItem[]>([]);
  readonly selectedIds = input<AfOrderListSelectedIds>([]);
  readonly selectionMode = input<AfOrderListSelectionMode>('single');
  readonly density = input<AfOrderListDensity>('comfortable');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly emptyTitle = input('Sin items');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Lista ordenable');
  readonly itemTemplate = input<AfOrderListItemTemplate | undefined>(undefined);
  readonly actionsTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly emptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly loadingTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly selectionChange = output<AfOrderListSelectedIds>();
  readonly reorderChange = output<AfOrderListReorderChange>();

  protected readonly moveDirections: readonly AfOrderListMoveDirection[] = ['top', 'up', 'down', 'bottom'];
  protected readonly state = computed<AfOrderListDesktopState>(() => {
    if (this.error()) {
      return 'error';
    }

    if (this.loading()) {
      return 'loading';
    }

    return this.items().length > 0 ? 'ready' : 'empty';
  });
  protected readonly liveMessage = signal('');
  /** Item que tiene la parada de Tab; lo mueven el foco y las flechas. */
  private readonly focusedItemId = signal<string | undefined>(undefined);
  protected readonly selectedIdSet = computed(() => new Set(this.selectedIds()));

  /**
   * Un `role="listbox"` es una sola parada de Tab y se recorre con flechas.
   *
   * Con un botón tabulable por item, una lista de treinta items son treinta
   * Tabs para pasarla de largo.
   */
  protected readonly tabbableItemId = computed(() => {
    const reachable = this.items().filter((item) => !this.isItemDisabled(item));
    if (reachable.length === 0) return undefined;

    const focused = this.focusedItemId();
    if (focused && reachable.some((item) => item.id === focused)) return focused;

    const selected = reachable.find((item) => this.selectedIdSet().has(item.id));
    return (selected ?? reachable[0]!).id;
  });
  protected readonly selectedCount = computed(() =>
    this.items().filter((item) => this.selectedIdSet().has(item.id)).length,
  );
  protected readonly skeletonItems = computed(() => Array.from({ length: 4 }, (_, index) => index));

  protected itemContext(item: AfOrderListItem, itemIndex: number): AfOrderListItemContext {
    return {
      $implicit: item,
      item,
      itemId: item.id,
      itemIndex,
      selected: this.isSelected(item.id),
    };
  }

  protected isSelected(itemId: string): boolean {
    return this.selectedIdSet().has(itemId);
  }

  protected isItemDisabled(item: AfOrderListItem): boolean {
    return this.disabled() || item.disabled === true;
  }

  protected onItemPressed(item: AfOrderListItem): void {
    if (this.isItemDisabled(item)) {
      return;
    }

    this.focusedItemId.set(item.id);
    this.selectionChange.emit(this.nextSelection(item.id));
  }

  protected onItemFocus(item: AfOrderListItem): void {
    this.focusedItemId.set(item.id);
  }

  protected onItemKeydown(event: KeyboardEvent, item: AfOrderListItem): void {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      this.onItemPressed(item);
      return;
    }

    const currentTarget = event.currentTarget as HTMLButtonElement | null;

    if (!currentTarget) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.focusSibling(currentTarget, 'next');
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.focusSibling(currentTarget, 'previous');
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      this.focusEdge('start');
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      this.focusEdge('end');
    }
  }

  protected onMove(direction: AfOrderListMoveDirection): void {
    if (this.disabled()) {
      return;
    }

    const change = afOrderListMove(this.items(), this.selectedIds(), direction);
    if (!change) {
      return;
    }

    this.reorderChange.emit(change);
    this.liveMessage.set(this.moveAnnouncement(change.items, change.movedIds, direction));

    // El control que se acaba de apretar puede quedar deshabilitado con el
    // movimiento, y el navegador saca el foco de un botón deshabilitado: el
    // teclado volvía al principio del documento en medio de la tarea. El foco
    // pasa al item movido, que es donde está la atención. El elemento es el
    // mismo —la lista se sigue por `item.id`—, así que tomarlo ahora sobrevive
    // al reordenamiento del DOM.
    if (!afOrderListCanMove(change.items, change.selectedIds, direction)) {
      this.pendingFocusId = change.movedIds[0];
    }
  }

  protected canMove(direction: AfOrderListMoveDirection): boolean {
    if (this.disabled()) {
      return false;
    }

    return afOrderListCanMove(this.items(), this.selectedIds(), direction);
  }

  protected moveButtonText(direction: AfOrderListMoveDirection): string {
    switch (direction) {
      case 'top':
        return 'Inicio';
      case 'up':
        return 'Subir';
      case 'down':
        return 'Bajar';
      case 'bottom':
        return 'Final';
    }
  }

  protected moveButtonIcon(direction: AfOrderListMoveDirection): 'arrow-up' | 'chevron-up' | 'chevron-down' | 'arrow-down' {
    switch (direction) {
      case 'top':
        return 'arrow-up';
      case 'up':
        return 'chevron-up';
      case 'down':
        return 'chevron-down';
      case 'bottom':
        return 'arrow-down';
    }
  }

  private nextSelection(itemId: string): AfOrderListSelectedIds {
    if (this.selectionMode() === 'multiple') {
      const next = [...this.selectedIds()];
      const index = next.indexOf(itemId);

      if (index >= 0) {
        next.splice(index, 1);
      } else {
        next.push(itemId);
      }

      return next;
    }

    return [itemId];
  }

  private focusSibling(currentTarget: HTMLButtonElement, direction: 'next' | 'previous'): void {
    const list = currentTarget.closest('.af-order-list-desktop__list');
    const items = Array.from(list?.querySelectorAll('.af-order-list-desktop__item') ?? []).filter(
      (item): item is HTMLButtonElement => item instanceof HTMLButtonElement && !item.disabled,
    );
    const currentIndex = items.indexOf(currentTarget);

    if (currentIndex < 0) {
      return;
    }

    const nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    this.focusTarget(items[nextIndex]);
  }

  /**
   * Acotado al propio componente, como `focusSibling` con su `closest`.
   *
   * Consultaba `document`: con dos listas en la pantalla, Home saltaba a la
   * primera lista del documento y End a la última, no a la que se usaba.
   */
  private focusEdge(edge: 'start' | 'end'): void {
    const items = Array.from(
      this.host.nativeElement.querySelectorAll('.af-order-list-desktop__item'),
    ).filter((item): item is HTMLButtonElement => item instanceof HTMLButtonElement && !item.disabled);
    const target = edge === 'start' ? items[0] : items[items.length - 1];
    this.focusTarget(target);
  }

  private applyPendingFocus(): void {
    const itemId = this.pendingFocusId;
    if (!itemId) return;
    this.pendingFocusId = undefined;
    this.focusItem(itemId);
  }

  private focusItem(itemId: string | undefined): void {
    if (!itemId) return;
    // Buscar por `dataset` en vez de interpolar el id en un selector: un id es
    // dato del consumidor y puede traer cualquier carácter, y `CSS.escape` no
    // existe en todos los entornos donde corre esto.
    const target = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.af-order-list-desktop__item'),
    ).find((item) => item.dataset['itemId'] === itemId);
    this.focusTarget(target);
  }

  private focusTarget(target: HTMLButtonElement | null | undefined): void {
    if (!target) return;
    this.focusedItemId.set(target.dataset['itemId']);
    target.focus();
  }

  private moveAnnouncement(
    items: readonly AfOrderListItem[],
    movedIds: readonly string[],
    direction: AfOrderListMoveDirection,
  ): string {
    const moved = items.filter((item) => movedIds.includes(item.id));

    if (moved.length !== 1) {
      // Sin el texto del botón: «subieron a subir» es lo que sale de reusarlo.
      return `${moved.length} items ${PLURAL_MOVE[direction]}`;
    }

    const verb = direction === 'up' || direction === 'top' ? 'subió' : 'bajó';
    const position = items.findIndex((item) => item.id === moved[0]!.id) + 1;
    return `${moved[0]!.label} ${verb} a la posición ${position} de ${items.length}`;
  }
}
