/** Margen contra el borde de la ventana. */
const VIEWPORT_MARGIN = 8;
const MIN_HEIGHT = 120;

export interface AfAnchoredPanelConfig {
  readonly view: Window | null;
  readonly anchor: () => HTMLElement | undefined;
  readonly panel: () => HTMLElement | undefined;
  /** Separación entre el campo y el panel. */
  readonly gap: number;
  readonly maxHeight: number;
  /**
   * Alto que tiene que entrar abajo para no abrir hacia arriba. `content` mide el panel;
   * un número sirve cuando el contenido todavía está por llegar.
   */
  readonly fit: number | 'content';
  /**
   * Ancho del panel: el del campo, al menos el del campo (`grow`), o el que le ponga su
   * propio CSS (`own`).
   */
  readonly width?: 'anchor' | 'grow' | 'own';
}

/**
 * Desplegable anclado a un campo, en la capa superior (`popover="manual"`) para que un
 * modal con `overflow` o `transform` no lo recorte.
 *
 * Sin soporte de `popover` no hace nada: el CSS de cada componente lo deja absoluto
 * debajo del campo.
 */
export class AfAnchoredPanel {
  private detachListeners: (() => void) | null = null;

  constructor(private readonly config: AfAnchoredPanelConfig) {}

  /** Requiere que el panel ya esté en el DOM. */
  show(): void {
    const panel = this.supportedPanel();
    if (!panel) {
      return;
    }
    if (!isPopoverOpen(panel)) {
      panel.showPopover();
    }
    this.position();
    this.attachListeners();
  }

  hide(): void {
    this.detachListeners?.();
    this.detachListeners = null;

    const panel = this.supportedPanel();
    if (panel && isPopoverOpen(panel)) {
      panel.hidePopover();
    }
  }

  private position(): void {
    const { view, gap, maxHeight, fit, width = 'anchor' } = this.config;
    const panel = this.supportedPanel();
    const anchor = this.config.anchor();
    if (!panel || !anchor || !view) {
      return;
    }

    const rect = anchor.getBoundingClientRect();
    panel.style.maxHeight = `${maxHeight}px`;
    if (width === 'anchor') {
      panel.style.width = `${rect.width}px`;
    } else if (width === 'grow') {
      panel.style.width = 'max-content';
      panel.style.minWidth = `${rect.width}px`;
      panel.style.maxWidth = `${view.innerWidth - VIEWPORT_MARGIN * 2}px`;
    }

    const overflow = rect.left + panel.offsetWidth + VIEWPORT_MARGIN - view.innerWidth;
    const left = width !== 'anchor' && overflow > 0 ? Math.max(VIEWPORT_MARGIN, rect.left - overflow) : rect.left;
    panel.style.left = `${left}px`;

    const below = view.innerHeight - rect.bottom - gap - VIEWPORT_MARGIN;
    const above = rect.top - gap - VIEWPORT_MARGIN;
    const needed = fit === 'content' ? panel.offsetHeight : fit;
    const placeAbove = below < needed && above > below;

    panel.style.maxHeight = `${Math.max(MIN_HEIGHT, Math.min(maxHeight, placeAbove ? above : below))}px`;
    panel.style.top = placeAbove ? 'auto' : `${rect.bottom + gap}px`;
    panel.style.bottom = placeAbove ? `${view.innerHeight - rect.top + gap}px` : 'auto';
    panel.dataset['placement'] = placeAbove ? 'top' : 'bottom';
  }

  private attachListeners(): void {
    const view = this.config.view;
    if (!view || this.detachListeners) {
      return;
    }
    const reposition = (event: Event) => {
      // El scroll de la propia lista no mueve el campo.
      if (event.target instanceof Node && this.config.panel()?.contains(event.target)) {
        return;
      }
      this.position();
    };
    view.addEventListener('scroll', reposition, { capture: true, passive: true });
    view.addEventListener('resize', reposition, { passive: true });
    this.detachListeners = () => {
      view.removeEventListener('scroll', reposition, { capture: true });
      view.removeEventListener('resize', reposition);
    };
  }

  private supportedPanel(): HTMLElement | undefined {
    const panel = this.config.panel();
    return panel && typeof panel.showPopover === 'function' ? panel : undefined;
  }
}

function isPopoverOpen(element: HTMLElement): boolean {
  try {
    return element.matches(':popover-open');
  } catch {
    // Motores sin el pseudo-selector rechazan la consulta.
    return false;
  }
}
