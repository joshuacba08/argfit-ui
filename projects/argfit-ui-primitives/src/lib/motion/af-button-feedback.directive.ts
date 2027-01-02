import { InputModalityDetector } from '@angular/cdk/a11y';
import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

import { readMs } from './motion-duration';

/** Visual feedback only. The native control owns activation and form behaviour. */
@Directive({
  selector: '[afButtonFeedback]',
  host: {
    '[class.af-keyboard-focused]': 'keyboardFocused',
    '[class.af-touch-active]': 'touchActive',
    '(focusin)': 'onFocus()',
    '(focusout)': 'keyboardFocused = false',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointerup)': 'touchActive = false',
    '(lostpointercapture)': 'touchActive = false',
    '(pointercancel)': 'cancel()',
    '(keydown)': 'onKeyDown($event)',
  },
})
export class AfButtonFeedbackDirective {
  private readonly modality = inject(InputModalityDetector);
  private readonly button = inject<ElementRef<HTMLElement & { disabled: boolean }>>(ElementRef).nativeElement;
  protected keyboardFocused = false;
  protected touchActive = false;
  // A sibling keeps the wave outside the content layout and any native shadow root.
  readonly layer = input.required<HTMLElement>({ alias: 'afButtonFeedback' });
  private wave?: Animation;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
  }

  // focusin crosses the shadow boundary when the native control lives inside a custom element.
  protected onFocus(): void {
    this.keyboardFocused = this.modality.mostRecentModality === 'keyboard';
  }

  protected onPointerDown(event: PointerEvent): void {
    if (this.button.disabled || event.button !== 0 || !event.isPrimary || event.defaultPrevented) return;
    this.keyboardFocused = false;
    this.play(event);
    // Touch browsers can defer :active until release. Leave scrolling to the browser.
    this.touchActive = event.pointerType === 'touch';
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (this.button.disabled || event.repeat || event.isComposing || event.defaultPrevented) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    this.keyboardFocused = true;
    this.play();
  }

  protected cancel(): void {
    this.touchActive = false;
    this.wave?.cancel();
    this.wave = undefined;
  }

  private play(pointer?: PointerEvent): void {
    const layer = this.layer();
    const view = layer.ownerDocument.defaultView;
    if (!view || !layer.animate) return;
    this.cancel();
    if (view.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const duration = readMs(view, layer, '--af-duration-slower');
    if (duration <= 0) return;

    // The surface may already be scaled by the press or by a device preview.
    const rect = layer.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { offsetWidth: width, offsetHeight: height } = layer;
    const x = pointer ? (pointer.clientX - rect.left) * width / rect.width : width / 2;
    const y = pointer ? (pointer.clientY - rect.top) * height / rect.height : height / 2;
    const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
    const origin = `${x}px ${y}px`;
    layer.style.backgroundColor = view.getComputedStyle(this.button).color;
    this.wave = layer.animate(
      [
        { clipPath: `circle(0px at ${origin})`, opacity: 0.22, easing: 'ease-out' },
        { clipPath: `circle(${radius}px at ${origin})`, opacity: 0.11, offset: 0.65 },
        { clipPath: `circle(${radius}px at ${origin})`, opacity: 0 },
      ],
      { duration },
    );
  }
}
