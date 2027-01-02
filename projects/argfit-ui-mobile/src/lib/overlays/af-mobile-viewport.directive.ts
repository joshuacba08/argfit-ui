import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

/** Bound the overlay to the visible viewport when the keyboard overlays the layout viewport. */
@Directive({ selector: '[afMobileViewport]' })
export class AfMobileViewportDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroy = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const host = this.host;
      const win = host.ownerDocument.defaultView;
      const viewport = win?.visualViewport;
      if (!win || !viewport) return;
      let frame = 0;
      const measure = () => {
        // Leave normal rotation to CSS (100dvh / 100vw). Pixel overrides would
        // otherwise keep the previous orientation until the next animation frame.
        host.style.height = viewport.height < win.innerHeight - 1 ? viewport.height + 'px' : '';
        host.style.width = viewport.width < win.innerWidth - 1 ? viewport.width + 'px' : '';
        host.style.top = viewport.offsetTop + 'px';
        host.style.left = viewport.offsetLeft + 'px';
        host.toggleAttribute('data-keyboard', viewport.scale === 1 && win.innerHeight - viewport.height > 100);
        const active = host.ownerDocument.activeElement;
        if (active && host.contains(active)) {
          const field = active.matches('input, textarea, select, [contenteditable], ion-input');
          active.scrollIntoView?.({ block: field ? 'center' : 'nearest', inline: 'nearest' });
        }
      };
      const schedule = () => {
        win.cancelAnimationFrame(frame);
        frame = win.requestAnimationFrame(measure);
      };
      measure();
      viewport.addEventListener('resize', schedule);
      viewport.addEventListener('scroll', schedule);
      host.addEventListener('focusin', schedule);
      this.destroy.onDestroy(() => {
        viewport.removeEventListener('resize', schedule);
        viewport.removeEventListener('scroll', schedule);
        host.removeEventListener('focusin', schedule);
        win.cancelAnimationFrame(frame);
      });
    });
  }
}
