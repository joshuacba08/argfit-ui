import { isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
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
  afPickListCanTransfer,
  afPickListTransfer,
  type AfPickListChange,
  type AfPickListDensity,
  type AfPickListItem,
  type AfPickListItemContext,
  type AfPickListItemTemplate,
  type AfPickListListKey,
  type AfPickListSelectedIds,
  type AfPickListTransferDirection,
  type AfPickListTransferState,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { AfBadgeDesktopComponent } from '../badge/af-badge-desktop.component';

type AfPickListDesktopState = 'ready' | 'loading' | 'empty' | 'error';

@Component({
  selector: 'af-pick-list-desktop',
  imports: [AfBadgeDesktopComponent, AfIconComponent, NgTemplateOutlet],
  templateUrl: './af-pick-list-desktop.component.html',
  styleUrl: './af-pick-list-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-pick-list-desktop',
    '[attr.data-density]': 'density()',
    '[attr.data-state]': 'state()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfPickListDesktopComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  /**
   * No es señal: no la lee ninguna plantilla. Es el recado de un click para el
   * render que viene, porque el item al que hay que ir todavía no existe cuando
   * se emite el cambio: lo crea el consumidor al aplicarlo.
   */
  private pendingFocus: { readonly list: AfPickListListKey; readonly itemId: string } | undefined;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      return;
    }

    afterEveryRender({ write: () => this.applyPendingFocus() });
  }

  readonly sourceItems = input<readonly AfPickListItem[]>([]);
  readonly targetItems = input<readonly AfPickListItem[]>([]);
  readonly sourceSelectedIds = input<AfPickListSelectedIds>([]);
  readonly targetSelectedIds = input<AfPickListSelectedIds>([]);
  readonly sourceTitle = input('Disponibles');
  readonly sourceDescription = input<string | undefined>(undefined);
  readonly targetTitle = input('Asignados');
  readonly targetDescription = input<string | undefined>(undefined);
  readonly density = input<AfPickListDensity>('comfortable');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly error = input<string | undefined>(undefined);
  readonly sourceEmptyTitle = input('Sin items disponibles');
  readonly sourceEmptyDescription = input<string | undefined>(undefined);
  readonly targetEmptyTitle = input('Sin items asignados');
  readonly targetEmptyDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input('Pick list');
  readonly itemTemplate = input<AfPickListItemTemplate | undefined>(undefined);
  readonly actionsTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly sourceEmptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly targetEmptyTemplate = input<TemplateRef<unknown> | undefined>(undefined);
  readonly loadingTemplate = input<TemplateRef<unknown> | undefined>(undefined);

  readonly sourceSelectionChange = output<AfPickListSelectedIds>();
  readonly targetSelectionChange = output<AfPickListSelectedIds>();
  readonly transferChange = output<AfPickListChange>();

  protected readonly transferDirections: readonly AfPickListTransferDirection[] = [
    'toTarget',
    'toSource',
    'allToTarget',
    'allToSource',
  ];
  protected readonly state = computed<AfPickListDesktopState>(() => {
    if (this.error()) {
      return 'error';
    }

    if (this.loading()) {
      return 'loading';
    }

    return this.sourceItems().length === 0 && this.targetItems().length === 0 ? 'empty' : 'ready';
  });
  protected readonly sourceSelectedSet = computed(() => new Set(this.sourceSelectedIds()));
  protected readonly targetSelectedSet = computed(() => new Set(this.targetSelectedIds()));
  protected readonly skeletonItems = computed(() => Array.from({ length: 3 }, (_, index) => index));

  protected readonly liveMessage = signal('');

  /** El item con el foco, para que cada columna sea una sola parada de Tab. */
  private readonly focused = signal<{ list: AfPickListListKey; itemId: string } | undefined>(
    undefined,
  );

  private readonly transferState = computed<AfPickListTransferState>(() => ({
    sourceItems: this.sourceItems(),
    targetItems: this.targetItems(),
    sourceSelectedIds: this.sourceSelectedIds(),
    targetSelectedIds: this.targetSelectedIds(),
  }));

  /**
   * La columna se declara `role="listbox"`: se recorre con flechas y entera es
   * una parada de Tab. Con un botón tabulable por item, dos columnas de veinte
   * son cuarenta Tabs para pasar de largo.
   */
  protected readonly sourceTabbableId = computed(() => this.tabbableId('source'));
  protected readonly targetTabbableId = computed(() => this.tabbableId('target'));

  protected tabbableId(list: AfPickListListKey): string | undefined {
    const items = list === 'source' ? this.sourceItems() : this.targetItems();
    const focused = this.focused();

    if (focused?.list === list && items.some((item) => item.id === focused.itemId)) {
      return focused.itemId;
    }

    const selected = list === 'source' ? this.sourceSelectedSet() : this.targetSelectedSet();
    return (items.find((item) => selected.has(item.id)) ?? items[0])?.id;
  }

  protected onItemFocus(list: AfPickListListKey, item: AfPickListItem): void {
    this.focused.set({ list, itemId: item.id });
  }

  protected itemContext(item: AfPickListItem, itemIndex: number, list: AfPickListListKey): AfPickListItemContext {
    return {
      $implicit: item,
      item,
      itemId: item.id,
      itemIndex,
      list,
      selected: this.isSelected(list, item.id),
    };
  }

  protected isSelected(list: AfPickListListKey, itemId: string): boolean {
    return list === 'source' ? this.sourceSelectedSet().has(itemId) : this.targetSelectedSet().has(itemId);
  }

  protected isItemDisabled(item: AfPickListItem): boolean {
    return this.disabled() || item.disabled === true;
  }

  protected onItemPressed(list: AfPickListListKey, item: AfPickListItem): void {
    if (this.isItemDisabled(item)) {
      return;
    }

    const nextSelection = this.nextSelection(list, item.id);

    if (list === 'source') {
      this.sourceSelectionChange.emit(nextSelection);
      return;
    }

    this.targetSelectionChange.emit(nextSelection);
  }

  protected onItemKeydown(event: KeyboardEvent, list: AfPickListListKey, item: AfPickListItem): void {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      this.onItemPressed(list, item);
      return;
    }

    const currentTarget = event.currentTarget as HTMLButtonElement | null;

    if (!currentTarget) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.focusSibling(list, currentTarget, 'next');
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.focusSibling(list, currentTarget, 'previous');
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      this.focusEdge(list, 'start');
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      this.focusEdge(list, 'end');
    }
  }

  protected onTransfer(direction: AfPickListTransferDirection): void {
    if (this.disabled()) {
      return;
    }

    const change = afPickListTransfer(this.transferState(), direction);

    if (!change) {
      return;
    }

    this.transferChange.emit(change);
    this.liveMessage.set(this.transferAnnouncement(change));

    // El foco está en el control, que al vaciar la columna se deshabilita a sí
    // mismo: el navegador lo saca de un botón deshabilitado y lo manda al body,
    // así que el teclado vuelve al principio del documento en medio de la tarea.
    this.pendingFocus = { list: this.destination(direction), itemId: change.movedIds[0]! };
  }

  protected canTransfer(direction: AfPickListTransferDirection): boolean {
    if (this.disabled()) {
      return false;
    }

    return afPickListCanTransfer(this.transferState(), direction);
  }

  protected transferButtonText(direction: AfPickListTransferDirection): string {
    switch (direction) {
      case 'toTarget':
        return 'Asignar';
      case 'toSource':
        return 'Quitar';
      case 'allToTarget':
        return 'Asignar todo';
      case 'allToSource':
        return 'Quitar todo';
    }
  }

  protected transferButtonIcon(
    direction: AfPickListTransferDirection,
  ): 'chevron-right' | 'chevron-left' {
    switch (direction) {
      case 'toTarget':
        return 'chevron-right';
      case 'toSource':
        return 'chevron-left';
      case 'allToTarget':
        return 'chevron-right';
      case 'allToSource':
        return 'chevron-left';
    }
  }

  private nextSelection(list: AfPickListListKey, itemId: string): AfPickListSelectedIds {
    const current = list === 'source' ? [...this.sourceSelectedIds()] : [...this.targetSelectedIds()];
    const index = current.indexOf(itemId);

    if (index >= 0) {
      current.splice(index, 1);
    } else {
      current.push(itemId);
    }

    return current;
  }

  private destination(direction: AfPickListTransferDirection): AfPickListListKey {
    return direction === 'toTarget' || direction === 'allToTarget' ? 'target' : 'source';
  }

  private transferAnnouncement(change: AfPickListChange): string {
    const list = this.destination(change.direction);
    const title = list === 'target' ? this.targetTitle() : this.sourceTitle();
    const items = list === 'target' ? change.targetItems : change.sourceItems;

    if (change.movedIds.length === 1) {
      const moved = items.find((item) => item.id === change.movedIds[0]);
      return `${moved?.label ?? ''} pasó a ${title}: ${items.length} en total.`;
    }

    return `${change.movedIds.length} items pasaron a ${title}: ${items.length} en total.`;
  }

  private applyPendingFocus(): void {
    const pending = this.pendingFocus;

    if (!pending) {
      return;
    }

    this.pendingFocus = undefined;
    const item = this.itemElements(pending.list).find(
      (element) => element.dataset['itemId'] === pending.itemId,
    );

    if (item) {
      item.focus();
      this.focused.set({ list: pending.list, itemId: pending.itemId });
    }
  }

  /**
   * Los items de una columna, incluidos los bloqueados: un item deshabilitado
   * se anuncia con `aria-disabled` y sigue siendo navegable, así que las flechas
   * no lo saltan. Con el `disabled` nativo el navegador lo sacaba del foco y
   * quien usa el teclado no se enteraba de que estaba ahí.
   */
  private itemElements(list: AfPickListListKey): readonly HTMLButtonElement[] {
    return Array.from(
      this.hostRef.nativeElement.querySelectorAll<HTMLButtonElement>(
        `.af-pick-list-desktop__item[data-list="${list}"]`,
      ),
    );
  }

  private focusSibling(
    list: AfPickListListKey,
    currentTarget: HTMLButtonElement,
    direction: 'next' | 'previous',
  ): void {
    const items = this.itemElements(list);
    const currentIndex = items.indexOf(currentTarget);

    if (currentIndex < 0) {
      return;
    }

    items[direction === 'next' ? currentIndex + 1 : currentIndex - 1]?.focus();
  }

  private focusEdge(list: AfPickListListKey, edge: 'start' | 'end'): void {
    const items = this.itemElements(list);
    (edge === 'start' ? items[0] : items[items.length - 1])?.focus();
  }
}
