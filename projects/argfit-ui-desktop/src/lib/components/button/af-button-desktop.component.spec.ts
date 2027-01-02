import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AF_DESKTOP_BASE_STYLES_ATTRIBUTE } from '../../providers/af-desktop-base-styles';
import { AfButtonDesktopComponent } from './af-button-desktop.component';

@Component({
  imports: [AfButtonDesktopComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<af-button-desktop variant="danger">Delete</af-button-desktop>`,
})
class AfButtonDesktopHostComponent {}

@Component({
  imports: [AfButtonDesktopComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<af-button-desktop icon="save">Save</af-button-desktop>`,
})
class AfButtonDesktopIconHostComponent {}

describe('AfButtonDesktopComponent', () => {
  it('renders projected button content with the requested variant', async () => {
    await TestBed.configureTestingModule({
      imports: [AfButtonDesktopHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfButtonDesktopHostComponent);

    fixture.detectChanges();
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('Delete');
    expect(button.classList).toContain('af-button-desktop--danger');
  });

  it('renders a decorative leading icon from the shared icon registry', async () => {
    await TestBed.configureTestingModule({
      imports: [AfButtonDesktopIconHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfButtonDesktopIconHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    const icon = button.querySelector('af-icon') as HTMLElement;

    expect(button.firstElementChild).toBe(icon);
    expect(icon.querySelector('ng-icon')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps the page-wide border-box reset, once and before the app styles', async () => {
    const selector = `style[${AF_DESKTOP_BASE_STYLES_ATTRIBUTE}]`;
    document.head.querySelectorAll(selector).forEach((style) => style.remove());

    await TestBed.configureTestingModule({
      imports: [AfButtonDesktopHostComponent],
    }).compileComponents();
    TestBed.createComponent(AfButtonDesktopHostComponent).detectChanges();
    TestBed.createComponent(AfButtonDesktopHostComponent).detectChanges();

    expect(document.head.querySelectorAll(selector)).toHaveLength(1);
    expect(document.head.firstElementChild?.matches(selector)).toBe(true);
    expect(document.head.querySelector(selector)?.textContent).toContain('box-sizing: border-box');
  });

  it('blocks presses and reports busy while loading or disabled', async () => {
    @Component({
      imports: [AfButtonDesktopComponent],
      template: `
        <af-button-desktop
          [loading]="loading()"
          [disabled]="disabled()"
          (pressed)="presses = presses + 1"
          >Save</af-button-desktop
        >
      `,
    })
    class StateHost {
      readonly loading = signal(false);
      readonly disabled = signal(false);
      presses = 0;
    }

    await TestBed.configureTestingModule({ imports: [StateHost] }).compileComponents();
    const fixture = TestBed.createComponent(StateHost);
    fixture.detectChanges();
    const host = fixture.componentInstance;
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    button.click();
    expect(host.presses).toBe(1);

    host.loading.set(true);
    fixture.detectChanges();
    button.click();
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('.af-button-desktop__spinner')).not.toBeNull();

    host.loading.set(false);
    host.disabled.set(true);
    fixture.detectChanges();
    button.click();
    expect(button.disabled).toBe(true);
    expect(button.hasAttribute('aria-busy')).toBe(false);
    expect(host.presses).toBe(1);
  });
});
