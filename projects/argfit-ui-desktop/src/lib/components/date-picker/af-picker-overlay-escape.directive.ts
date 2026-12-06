import { DestroyRef, Directive, ElementRef, inject, Renderer2 } from '@angular/core';
import { DatePicker } from 'primeng/datepicker';

/** Owns Escape from the trigger and from the panel that PrimeNG appends to the body. */
@Directive({ selector: 'p-datepicker[afPickerOverlayEscape]' })
export class AfPickerOverlayEscapeDirective {
  constructor() {
    const picker = inject(DatePicker);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    let unlistenPanel: (() => void) | undefined;
    const closePanel = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !picker.overlayVisible) return;
      event.preventDefault();
      event.stopPropagation();
      picker.hideOverlay();
    };
    const capture = { capture: true };
    const unlistenTrigger = renderer.listen(host, 'keydown', closePanel, capture);
    const show = picker.onShow.subscribe((panel) => {
      unlistenPanel?.();
      unlistenPanel = renderer.listen(panel, 'keydown', closePanel, capture);
    });
    const close = picker.onClose.subscribe(() => {
      unlistenPanel?.();
      unlistenPanel = undefined;
    });

    inject(DestroyRef).onDestroy(() => {
      show.unsubscribe();
      close.unsubscribe();
      unlistenTrigger();
      unlistenPanel?.();
    });
  }
}
