/** Lee un token de duración (`200ms` o `0.2s`) como milisegundos. */
export function readMs(view: Window | null, element: HTMLElement, token: string): number {
  const raw = view?.getComputedStyle(element).getPropertyValue(token).trim();
  if (!raw) return 0;

  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return 0;

  return raw.endsWith('ms') ? value : value * 1000;
}
