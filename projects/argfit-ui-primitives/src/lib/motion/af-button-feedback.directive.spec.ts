import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AfButtonFeedbackDirective } from './af-button-feedback.directive';

@Component({
  imports: [AfButtonFeedbackDirective],
  template: `<button [afButtonFeedback]="layer">Save</button><span #layer></span>`,
})
class FeedbackFixture {}

function render() {
  const fixture = TestBed.createComponent(FeedbackFixture);
  fixture.detectChanges();
  const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  const layer = fixture.nativeElement.querySelector('span') as HTMLElement;
  layer.style.setProperty('--af-duration-slower', '0.5s');
  layer.getBoundingClientRect = () => new DOMRect(40, 10, 120, 40);
  Object.defineProperties(layer, { offsetWidth: { value: 120 }, offsetHeight: { value: 40 } });
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }) as unknown as Animation);
  layer.animate = animate;
  const press = (options: PointerEventInit = {}) => button.dispatchEvent(
    new PointerEvent('pointerdown', { isPrimary: true, clientX: 50, clientY: 30, ...options }),
  );
  return { fixture, button, layer, animate, cancel, press };
}

describe('AfButtonFeedbackDirective', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the local pointer position and reaches the furthest corner', () => {
    const { animate, press } = render();
    press({ pointerType: 'touch' });
    expect(animate).toHaveBeenCalledWith([
      expect.objectContaining({ clipPath: 'circle(0px at 10px 20px)' }),
      expect.objectContaining({ clipPath: `circle(${Math.hypot(110, 20)}px at 10px 20px)` }),
      expect.objectContaining({ opacity: 0 }),
    ], expect.objectContaining({ duration: 500 }));
  });

  it('maps a scaled preview back to the button coordinate system', () => {
    const { animate, press, layer } = render();
    layer.getBoundingClientRect = () => new DOMRect(40, 10, 60, 20);
    press({ clientX: 45, clientY: 20 });
    expect(animate).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ clipPath: 'circle(0px at 10px 20px)' })]),
      expect.anything(),
    );
  });

  it('shows the CDK keyboard focus indication and clears it on pointer input or blur', () => {
    const { button, fixture, press } = render();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    button.focus();
    fixture.detectChanges();
    expect(button.classList.contains('af-keyboard-focused')).toBe(true);
    press();
    fixture.detectChanges();
    expect(button.classList.contains('af-keyboard-focused')).toBe(false);
    button.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    fixture.detectChanges();
    expect(button.classList.contains('af-keyboard-focused')).toBe(true);
    button.blur();
    fixture.detectChanges();
    expect(button.classList.contains('af-keyboard-focused')).toBe(false);
  });

  it('centers keyboard feedback without activating a second click or repeating on hold', () => {
    const { button, animate } = render();
    const click = vi.fn();
    button.addEventListener('click', click);
    for (const key of ['Enter', ' ', 'Tab']) {
      button.dispatchEvent(new KeyboardEvent('keydown', { key }));
      button.dispatchEvent(new KeyboardEvent('keydown', { key, repeat: true }));
    }
    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ clipPath: 'circle(0px at 60px 20px)' })]),
      expect.anything(),
    );
    expect(click).not.toHaveBeenCalled();
  });

  it('cancels on a second press, an interrupted gesture and teardown', () => {
    const { button, press, cancel, fixture } = render();
    press();
    press();
    expect(cancel).toHaveBeenCalledTimes(1);
    button.dispatchEvent(new PointerEvent('pointercancel'));
    expect(cancel).toHaveBeenCalledTimes(2);
    press();
    fixture.destroy();
    expect(cancel).toHaveBeenCalledTimes(3);
  });

  it('responds to touch before the native click and releases on scroll or pointer up', () => {
    const { button, press, fixture } = render();
    for (const event of ['pointercancel', 'pointerup', 'lostpointercapture']) {
      expect(press({ pointerType: 'touch', cancelable: true })).toBe(true);
      fixture.detectChanges();
      expect(button.classList.contains('af-touch-active')).toBe(true);
      button.dispatchEvent(new PointerEvent(event));
      fixture.detectChanges();
      expect(button.classList.contains('af-touch-active')).toBe(false);
    }
  });

  it('ignores secondary input, disabled controls, zero duration and reduced motion', () => {
    const { press, button, layer, animate } = render();
    press({ button: 2 });
    press({ isPrimary: false });
    button.disabled = true;
    press();
    button.disabled = false;
    layer.style.setProperty('--af-duration-slower', '0ms');
    press();
    layer.style.setProperty('--af-duration-slower', '500ms');
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    press();
    expect(animate).not.toHaveBeenCalled();
  });
});
