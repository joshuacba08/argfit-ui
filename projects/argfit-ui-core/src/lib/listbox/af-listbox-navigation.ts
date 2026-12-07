import type { AfResolvedListboxOption } from '../types/selection.types';

/**
 * Lo que se ve con un texto de búsqueda. Mira `searchText`, que incluye la
 * ayuda de la opción y lo que la aplicación quiera sumar, no sólo la etiqueta.
 * El filtro no toca la selección: sólo decide qué se ve.
 */
export function afListboxFilter(
  options: readonly AfResolvedListboxOption[],
  query: string,
): readonly AfResolvedListboxOption[] {
  const needle = query.trim().toLocaleLowerCase();

  if (needle === '') {
    return options;
  }

  return options.filter((option) => option.searchText.toLocaleLowerCase().includes(needle));
}

/**
 * La única opción que entra en el recorrido de Tab: la que tenía el foco, si
 * sigue a la vista; si no, la primera elegida; si no, la primera.
 */
export function afListboxTabbableKey(
  visible: readonly AfResolvedListboxOption[],
  focusedKey: string | undefined,
): string | undefined {
  const target =
    visible.find((option) => option.key === focusedKey) ??
    visible.find((option) => option.selected) ??
    visible[0];

  return target?.key;
}

/**
 * A qué posición lleva una tecla, o `undefined` si la tecla no mueve. No da la
 * vuelta en los extremos y no saltea opciones bloqueadas: se anuncian como
 * tales, y saltearlas escondería que existen.
 */
export function afListboxMoveIndex(key: string, index: number, count: number): number | undefined {
  switch (key) {
    case 'ArrowDown':
      return Math.min(index + 1, count - 1);
    case 'ArrowUp':
      return Math.max(index - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return undefined;
  }
}
