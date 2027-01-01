import { Directive, TemplateRef, input } from '@angular/core';
import type { AfCalendarEventDraft, AfCalendarFieldValue } from '@argfit-ui/core';

import type { AfCalendarDayHeaderContext, AfCalendarEventContext } from '@argfit-ui/core';

/**
 * Templates tipados de `AfCalendar`.
 *
 * El contexto viaja tipado para que el consumidor no tenga que castear en el
 * template: `let-event` ya es un `AfCalendarEvent`.
 */

@Directive({
  selector: 'ng-template[afCalendarEvent]',
})
export class AfCalendarEventDirective {
  constructor(readonly templateRef: TemplateRef<AfCalendarEventContext>) {}
}

@Directive({
  selector: 'ng-template[afCalendarDayHeader]',
})
export class AfCalendarDayHeaderDirective {
  constructor(readonly templateRef: TemplateRef<AfCalendarDayHeaderContext>) {}
}

export interface AfCalendarEditorFieldsContext {
  readonly $implicit: AfCalendarEventDraft;
  readonly setField: (key: string, value: AfCalendarFieldValue) => void;
}

/** Campos de dominio del tipo indicado. El editor conserva horario, recursos y guardado. */
@Directive({ selector: 'ng-template[afCalendarEditorFields]' })
export class AfCalendarEditorFieldsDirective {
  readonly afCalendarEditorFields = input.required<string>();
  constructor(readonly templateRef: TemplateRef<AfCalendarEditorFieldsContext>) {}

  static ngTemplateContextGuard(
    _directive: AfCalendarEditorFieldsDirective,
    _context: unknown,
  ): _context is AfCalendarEditorFieldsContext {
    return true;
  }
}

export const AF_CALENDAR_TEMPLATE_DIRECTIVES = [
  AfCalendarEditorFieldsDirective,
  AfCalendarEventDirective,
  AfCalendarDayHeaderDirective,
] as const;
