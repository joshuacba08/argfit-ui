import { isPlatformBrowser } from '@angular/common';
import {
  afterEveryRender,
  booleanAttribute,
  Directive,
  DestroyRef,
  ElementRef,
  inject,
  input,
  PLATFORM_ID,
} from '@angular/core';

/**
 * Anima el cambio de lugar de los hijos marcados, con la técnica FLIP.
 *
 * El problema que resuelve: estos componentes no guardan estado. La lista que
 * se ve es un input, así que cuando la aplicación responde a un movimiento el
 * elemento simplemente aparece dibujado en otro lado. No hay transición que
 * valga porque no cambió ninguna propiedad animable: cambió el orden del DOM.
 *
 * FLIP invierte el orden del problema. Después de cada render se anota dónde
 * quedó cada hijo; en el render siguiente se compara contra lo anotado, se lo
 * devuelve visualmente a su lugar anterior con un `transform` y se lo deja
 * viajar hasta el nuevo. El navegador anima un `transform`, que es barato, y
 * el DOM nunca miente sobre dónde está cada cosa.
 *
 * Se aplica al contenedor común de todo lo que puede moverse — en un tablero,
 * al tablero entero y no a cada columna — porque las medidas son de viewport y
 * así un elemento que cambia de columna también tiene de dónde y hacia dónde.
 *
 * Los hijos se marcan con `data-af-flip`, cuyo valor es la identidad estable
 * del elemento. Sin identidad no hay nada que comparar entre dos renders.
 */

/** Atributo que marca un hijo animable; su valor es la identidad. */
export const AF_FLIP_ATTRIBUTE = 'data-af-flip';

/** Clases de CDK drag-drop: durante el gesto, el arrastre manda. */
const DRAG_CLASSES = ['cdk-drag-dragging', 'cdk-drag-placeholder', 'cdk-drag-preview'];

/**
 * Tope de recorrido cuando no se puede medir la ventana.
 *
 * Un salto más grande que esto no es un movimiento: es un scroll o un reflujo
 * de la página entera.
 */
const FALLBACK_MAX_TRAVEL_PX = 2000;

interface Spot {
  readonly x: number;
  readonly y: number;
}

@Directive({
  selector: '[afFlip]',
})
export class AfFlipDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Apaga la animación sin sacar la directiva del template. */
  readonly disabled = input(false, { alias: 'afFlipDisabled', transform: booleanAttribute });
  /** Duración en ms. `0` o menos deja el cambio instantáneo. */
  readonly durationMs = input(0, { alias: 'afFlipDuration' });
  readonly easing = input('', { alias: 'afFlipEasing' });

  private spots = new Map<string, Spot>();
  private readonly running = new Map<string, Animation>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const animation of this.running.values()) animation.cancel();
      this.running.clear();
    });

    if (!this.isBrowser) return;

    // `afterEveryRender`, no `afterRenderEffect`: el segundo sólo vuelve a correr
    // cuando cambia una señal que leyó, y acá hace falta anotar las posiciones
    // después de *cada* render. Si se saltea uno, la próxima animación arranca
    // desde un lugar donde el elemento ya no estaba.
    //
    // Las fases separan lecturas de escrituras: así el navegador resuelve un
    // solo layout para todas las medidas en vez de uno por tarjeta.
    afterEveryRender({
      earlyRead: () => this.plan(),
      write: (moves) => this.play(moves),
    });
  }

  private plan(): readonly { element: HTMLElement; dx: number; dy: number }[] {
    const previous = this.spots;
    const next = new Map<string, Spot>();
    const moves: { element: HTMLElement; dx: number; dy: number }[] = [];
    const animate = !this.disabled() && this.resolvedDuration() > 0;
    const limit = this.travelLimit();

    for (const element of this.host.nativeElement.querySelectorAll<HTMLElement>(
      `[${AF_FLIP_ATTRIBUTE}]`,
    )) {
      const key = element.getAttribute(AF_FLIP_ATTRIBUTE);
      if (!key) continue;

      const rect = element.getBoundingClientRect();
      const spot = { x: rect.left, y: rect.top };
      next.set(key, spot);

      // Mientras CDK arrastra, el elemento ya está donde lo puso el puntero:
      // animarlo encima lo haría pelear contra el gesto.
      if (!animate || DRAG_CLASSES.some((name) => element.classList.contains(name))) continue;

      const before = previous.get(key);
      if (!before) continue;

      const dx = before.x - spot.x;
      const dy = before.y - spot.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      if (Math.abs(dx) > limit.x || Math.abs(dy) > limit.y) continue;

      moves.push({ element, dx, dy });
    }

    this.spots = next;
    return moves;
  }

  private play(moves: readonly { element: HTMLElement; dx: number; dy: number }[]): void {
    const duration = this.resolvedDuration();

    for (const { element, dx, dy } of moves) {
      const key = element.getAttribute(AF_FLIP_ATTRIBUTE) ?? '';
      // Dos movimientos seguidos no se encadenan: el segundo sale desde donde
      // esté el elemento, no desde el final del primero.
      this.running.get(key)?.cancel();

      const animation = element.animate(
        [{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
        { duration, easing: this.resolvedEasing(), composite: 'replace' },
      );

      this.running.set(key, animation);
      animation.finished.then(
        () => {
          if (this.running.get(key) === animation) this.running.delete(key);
        },
        () => undefined,
      );
    }
  }

  /**
   * Recorrido máximo que vale la pena animar: lo que entra en la ventana.
   *
   * Más lejos que eso el destino no está en pantalla, así que el viaje no se
   * puede seguir: la tarjeta sale volando y no se la ve llegar. Pasa en los
   * tableros apilados, donde la columna siguiente queda mucho más abajo. Sin
   * animación la tarjeta simplemente ya no está acá, que es igual de claro y
   * no cuesta un vuelo de media pantalla.
   */
  private travelLimit(): { x: number; y: number } {
    const view = this.host.nativeElement.ownerDocument.defaultView;
    return {
      x: view?.innerWidth || FALLBACK_MAX_TRAVEL_PX,
      y: view?.innerHeight || FALLBACK_MAX_TRAVEL_PX,
    };
  }

  /**
   * Duración efectiva.
   *
   * `prefers-reduced-motion` la lleva a cero: quien pidió menos movimiento
   * sigue viendo el resultado, sin el viaje.
   */
  private resolvedDuration(): number {
    const view = this.host.nativeElement.ownerDocument.defaultView;
    if (view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0;

    const declared = this.durationMs();
    if (declared > 0) return declared;

    return readMs(view, this.host.nativeElement, '--af-duration-normal');
  }

  private resolvedEasing(): string {
    if (this.easing()) return this.easing();

    const view = this.host.nativeElement.ownerDocument.defaultView;
    const token = view
      ?.getComputedStyle(this.host.nativeElement)
      .getPropertyValue('--af-ease-out')
      .trim();

    return token || 'cubic-bezier(0.22, 1, 0.36, 1)';
  }
}

/** Lee un token de duración (`200ms` o `0.2s`) como milisegundos. */
function readMs(view: Window | null, element: HTMLElement, token: string): number {
  const raw = view?.getComputedStyle(element).getPropertyValue(token).trim();
  if (!raw) return 0;

  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return 0;

  return raw.endsWith('ms') ? value : value * 1000;
}
