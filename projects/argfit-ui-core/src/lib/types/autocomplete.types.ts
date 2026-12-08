import type { TemplateRef } from '@angular/core';

import type { AfFormOption } from './form-control.types';

/**
 * Dónde se resuelve la búsqueda.
 *
 * - `remote`: el componente sólo avisa el término con `searchChange` y muestra las
 *   opciones que recibe; la aplicación consulta su servidor.
 * - `local`: el componente filtra las opciones recibidas por etiqueta, ayuda y
 *   `searchText`, sin distinguir mayúsculas ni tildes.
 */
export type AfAutocompleteSearchMode = 'local' | 'remote';

/**
 * Una opción del autocompletado. Extiende `AfFormOption` con datos propios de la
 * aplicación (`data`) para pintarlos desde la plantilla `afAutocompleteOption`, y con
 * texto adicional de búsqueda para el modo local.
 */
export interface AfAutocompleteOption<TData = unknown> extends AfFormOption<string> {
  /** Datos de la aplicación disponibles en la plantilla del ítem (etiquetas, tipo, estado). */
  readonly data?: TData;
  /** Texto adicional que el modo `local` también compara (sinónimos, código, categoría). */
  readonly searchText?: string;
}

/** Pedido de la página siguiente: el término vigente y cuántas opciones ya se ven. */
export interface AfAutocompleteLoadMoreEvent {
  readonly query: string;
  readonly offset: number;
}

/** Contexto de `ng-template[afAutocompleteOption]`. */
export interface AfAutocompleteOptionContext<TData = unknown> {
  readonly $implicit: AfAutocompleteOption<TData>;
  readonly option: AfAutocompleteOption<TData>;
  /** La opción es el valor actual del control. */
  readonly selected: boolean;
  /** La opción es la activa del recorrido por teclado. */
  readonly active: boolean;
  /** Término escrito, para resaltar coincidencias si la aplicación quiere. */
  readonly query: string;
}

/** Contexto de `ng-template[afAutocompleteEmpty]`. */
export interface AfAutocompleteEmptyContext {
  readonly $implicit: string;
  readonly query: string;
}

/** Contexto de `ng-template[afAutocompleteFooter]`. */
export interface AfAutocompleteFooterContext {
  readonly $implicit: string;
  readonly query: string;
  /** Cierra el desplegable o la hoja, por ejemplo antes de abrir un modal de alta. */
  readonly close: () => void;
}

export type AfAutocompleteOptionTemplate<TData = unknown> = TemplateRef<AfAutocompleteOptionContext<TData>>;
export type AfAutocompleteEmptyTemplate = TemplateRef<AfAutocompleteEmptyContext>;
export type AfAutocompleteFooterTemplate = TemplateRef<AfAutocompleteFooterContext>;
