import { booleanAttribute, computed, Directive, input, output, type WritableSignal } from '@angular/core';
import {
  type AfAccordionChange,
  type AfAccordionExpandedIds,
  type AfAccordionItem,
  type AfAccordionPanelDefinition,
} from '@argfit-ui/core';

/** Shared controlled state for ArgFit accordion renderers. */
@Directive()
export abstract class AfAccordionBehavior {
  readonly expandedIds = input<AfAccordionExpandedIds>([]);
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly panelTemplates = input<readonly AfAccordionPanelDefinition[]>([]);

  readonly expandedChange = output<AfAccordionExpandedIds>();
  readonly itemToggle = output<AfAccordionChange>();

  private readonly expandedIdSet = computed(() => new Set(this.expandedIds()));

  protected isExpanded(itemId: string): boolean {
    return this.expandedIdSet().has(itemId);
  }

  protected panelTemplateFor(itemId: string) {
    return this.panelTemplates().find((panelTemplate) => panelTemplate.id === itemId)?.templateRef;
  }

  protected requestToggle(
    item: AfAccordionItem,
    index: number,
    expanded: boolean,
    triggerState: WritableSignal<boolean>,
  ): void {
    // Aria toggles its model before notifying us. Keep the input authoritative
    // until the host accepts the request. The reset also emits, once, synchronously.
    const current = this.isExpanded(item.id);
    if (expanded === current) return;
    triggerState.set(current);
    if (this.disabled() || item.disabled) return;

    const nextExpandedIds = expanded
      ? this.multiple()
        ? [...this.expandedIds(), item.id]
        : [item.id]
      : this.expandedIds().filter((expandedId) => expandedId !== item.id);

    this.expandedChange.emit(nextExpandedIds);
    this.itemToggle.emit({ expandedIds: nextExpandedIds, item, expanded, index });
  }
}
