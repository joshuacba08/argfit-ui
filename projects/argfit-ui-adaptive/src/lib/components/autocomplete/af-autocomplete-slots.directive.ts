import { Directive, TemplateRef, inject } from '@angular/core';

import type {
  AfAutocompleteEmptyContext,
  AfAutocompleteFooterContext,
  AfAutocompleteOptionContext,
} from '@argfit-ui/core';

/**
 * Contenido de cada ítem: nombre, etiquetas secundarias, un `af-badge` de tipo.
 *
 * ```html
 * <ng-template afAutocompleteOption let-option let-selected="selected">…</ng-template>
 * ```
 */
@Directive({
  selector: 'ng-template[afAutocompleteOption]',
})
// `data` llega con la forma que la aplicación eligió y la plantilla no puede inferirla:
// con `any` por defecto, `option.data?.typeLabel` compila con `strictTemplates`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class AfAutocompleteOptionDirective<TData = any> {
  readonly templateRef = inject<TemplateRef<AfAutocompleteOptionContext<TData>>>(TemplateRef);

  static ngTemplateContextGuard<TData>(
    _directive: AfAutocompleteOptionDirective<TData>,
    context: unknown,
  ): context is AfAutocompleteOptionContext<TData> {
    return true;
  }
}

/** Estado vacío propio. Recibe el término buscado como `let-query="query"`. */
@Directive({
  selector: 'ng-template[afAutocompleteEmpty]',
})
export class AfAutocompleteEmptyDirective {
  readonly templateRef = inject<TemplateRef<AfAutocompleteEmptyContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: AfAutocompleteEmptyDirective,
    context: unknown,
  ): context is AfAutocompleteEmptyContext {
    return true;
  }
}

/** Pie fijo del desplegable, fuera del scroll; recibe `query` y `close`. */
@Directive({
  selector: 'ng-template[afAutocompleteFooter]',
})
export class AfAutocompleteFooterDirective {
  readonly templateRef = inject<TemplateRef<AfAutocompleteFooterContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _directive: AfAutocompleteFooterDirective,
    context: unknown,
  ): context is AfAutocompleteFooterContext {
    return true;
  }
}

export const AF_AUTOCOMPLETE_SLOT_DIRECTIVES = [
  AfAutocompleteOptionDirective,
  AfAutocompleteEmptyDirective,
  AfAutocompleteFooterDirective,
] as const;
