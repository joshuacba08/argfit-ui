import { vi } from 'vitest';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AfButtonMobileComponent } from './af-button-mobile.component';

@Component({
  imports: [AfButtonMobileComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<af-button-mobile variant="secondary">Continue</af-button-mobile>`,
})
class AfButtonMobileHostComponent {}

@Component({
  imports: [AfButtonMobileComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<af-button-mobile fullWidth>Continue</af-button-mobile>`,
})
class AfButtonMobileFullWidthHostComponent {}

@Component({
  imports: [AfButtonMobileComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<af-button-mobile icon="log-in" iconPosition="end">Ingresar</af-button-mobile>`,
})
class AfButtonMobileIconHostComponent {}

describe('AfButtonMobileComponent', () => {
  it('renders projected button content with the requested variant', async () => {
    await TestBed.configureTestingModule({
      imports: [AfButtonMobileHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfButtonMobileHostComponent);

    fixture.detectChanges();
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector('ion-button') as HTMLElement;
    expect(button.textContent?.trim()).toBe('Continue');
    expect(button.classList).toContain('af-button-mobile--secondary');
  });

  it('stretches the Ionic button when fullWidth is requested', async () => {
    await TestBed.configureTestingModule({
      imports: [AfButtonMobileFullWidthHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfButtonMobileFullWidthHostComponent);

    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement.querySelector('af-button-mobile') as HTMLElement;
    const button = host.querySelector('ion-button') as HTMLElement;

    expect(host.classList).toContain('af-button-host-full');
    expect(getComputedStyle(button).width).toBe('100%');
  });

  it('renders a decorative trailing icon from the shared icon registry', async () => {
    await TestBed.configureTestingModule({
      imports: [AfButtonMobileIconHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfButtonMobileIconHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector('ion-button') as HTMLElement;
    const icon = button.querySelector('af-icon') as HTMLElement;

    expect(button.lastElementChild).toBe(icon);
    expect(icon.querySelector('ng-icon')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps the action independent from support, bridge failures and disabled feedback', async () => {
    const vibrate = vi.fn();
    const original = Object.getOwnPropertyDescriptor(navigator, 'vibrate');
    try {
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
      const fixture = TestBed.createComponent(AfButtonMobileComponent);
      const pressed = vi.fn();
      fixture.componentInstance.pressed.subscribe(pressed);
      fixture.detectChanges();
      const click = () => {
        fixture.detectChanges();
        fixture.nativeElement.querySelector('ion-button').dispatchEvent(new MouseEvent('click'));
      };
      click();
      expect(vibrate).not.toHaveBeenCalled();
      fixture.componentRef.setInput('haptic', true);
      click();
      expect(vibrate).toHaveBeenCalledExactlyOnceWith(10);
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined });
      click();
      const failed = vi.fn(async () => { throw new Error('Unavailable'); });
      fixture.componentRef.setInput('haptic', failed);
      click();
      fixture.componentRef.setInput('disabled', true);
      click();
      fixture.componentRef.setInput('disabled', false);
      fixture.componentRef.setInput('loading', true);
      click();
      await fixture.whenStable();
      expect(pressed).toHaveBeenCalledTimes(4);
      expect(failed).toHaveBeenCalledOnce();
    } finally {
      if (original) Object.defineProperty(navigator, 'vibrate', original);
      else Reflect.deleteProperty(navigator, 'vibrate');
    }
  });
});
