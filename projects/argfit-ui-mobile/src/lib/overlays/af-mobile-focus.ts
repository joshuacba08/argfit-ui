/** Capture the actual control, including the native button inside an Ionic host. */
export function captureMobileFocus(document: Document, overlay: HTMLElement): HTMLElement | null {
  let target = document.activeElement;
  if (!target || overlay.contains(target)) return null;
  while (target.shadowRoot?.activeElement) target = target.shadowRoot.activeElement;
  return target instanceof HTMLElement ? target : null;
}
