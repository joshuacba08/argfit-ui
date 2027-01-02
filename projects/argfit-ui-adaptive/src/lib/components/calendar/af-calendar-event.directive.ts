import { Directive, TemplateRef, input } from '@angular/core';
import type { AfCalendarEventDraft, AfCalendarFieldValue } from '@argfit-ui/core';

import type { AfCalendarView, AfCalendarEventContext, AfCalendarDayHeaderContext, AfCalendarCellContext, AfCalendarResourceContext, AfCalendarPanelContext, AfCalendarBarContext } from '@argfit-ui/core';

/**
 * Templates tipados de `AfCalendar`.
 *
 * El contexto viaja tipado para que el consumidor no tenga que castear en el
 * template: `let-event` ya es un `AfCalendarEvent`.
 */

@Directive({ selector: 'ng-template[afCalendarEvent]' })
export class AfCalendarEventDirective {
  readonly afCalendarFor = input<AfCalendarView>();
  constructor(readonly templateRef: TemplateRef<AfCalendarEventContext>) {}

  static ngTemplateContextGuard(
    _directive: AfCalendarEventDirective,
    _context: unknown,
  ): _context is AfCalendarEventContext {
    return true;
  }
}

@Directive({ selector: 'ng-template[afCalendarDayHeader]' })
export class AfCalendarDayHeaderDirective {
  readonly afCalendarFor = input<AfCalendarView>();
  constructor(readonly templateRef: TemplateRef<AfCalendarDayHeaderContext>) {}

  static ngTemplateContextGuard(
    _directive: AfCalendarDayHeaderDirective,
    _context: unknown,
  ): _context is AfCalendarDayHeaderContext {
    return true;
  }
}

@Directive({ selector: 'ng-template[afCalendarCell]' })
export class AfCalendarCellDirective {
  readonly afCalendarFor = input<AfCalendarView>();
  constructor(readonly templateRef: TemplateRef<AfCalendarCellContext>) {}

  static ngTemplateContextGuard(
    _directive: AfCalendarCellDirective,
    _context: unknown,
  ): _context is AfCalendarCellContext {
    return true;
  }
}

@Directive({ selector: 'ng-template[afCalendarResource]' })
export class AfCalendarResourceDirective {
  readonly afCalendarFor = input<AfCalendarView>();
  constructor(readonly templateRef: TemplateRef<AfCalendarResourceContext>) {}

  static ngTemplateContextGuard(
    _directive: AfCalendarResourceDirective,
    _context: unknown,
  ): _context is AfCalendarResourceContext {
    return true;
  }
}

@Directive({ selector: 'ng-template[afCalendarPanel]' })
export class AfCalendarPanelDirective {
  readonly afCalendarFor = input<AfCalendarView>();
  constructor(readonly templateRef: TemplateRef<AfCalendarPanelContext>) {}

  static ngTemplateContextGuard(
    _directive: AfCalendarPanelDirective,
    _context: unknown,
  ): _context is AfCalendarPanelContext {
    return true;
  }
}

@Directive({ selector: 'ng-template[afCalendarBar]' })
export class AfCalendarBarDirective {
  readonly afCalendarFor = input<AfCalendarView>();
  constructor(readonly templateRef: TemplateRef<AfCalendarBarContext>) {}

  static ngTemplateContextGuard(
    _directive: AfCalendarBarDirective,
    _context: unknown,
  ): _context is AfCalendarBarContext {
    return true;
  }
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
  AfCalendarCellDirective,
  AfCalendarResourceDirective,
  AfCalendarPanelDirective,
  AfCalendarBarDirective,
  AfCalendarEventDirective,
  AfCalendarDayHeaderDirective,
] as const;
