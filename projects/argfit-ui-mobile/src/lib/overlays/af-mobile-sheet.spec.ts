import { TestBed } from '@angular/core/testing';
import { GestureController } from '@ionic/angular';
import { vi } from 'vitest';
import { AfDialogMobileComponent } from '../components/dialog/af-dialog-mobile.component';
import { AfDrawerMobileComponent } from '../components/drawer/af-drawer-mobile.component';

describe('Mobile sheets', () => {
  for (const component of [AfDrawerMobileComponent, AfDialogMobileComponent]) {
    it(component.name + ' steps, cancels and requests dismissal only at the bottom', () => {
      const destroy = vi.fn();
      const create = vi.fn((_config: Parameters<GestureController['create']>[0]) => ({ enable: vi.fn(), destroy }));
      TestBed.overrideProvider(GestureController, { useValue: { create } });
      const fixture = TestBed.createComponent<AfDrawerMobileComponent | AfDialogMobileComponent>(component);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('sheetHeights', [1, 0.5, 0, -1, 0.5, 2, NaN]);
      const change = vi.fn();
      fixture.componentInstance.openChange.subscribe(change);
      fixture.detectChanges();
      const panel: HTMLElement = fixture.nativeElement.querySelector('[role=dialog]');
      const height = () => panel.style.getPropertyValue('--af-sheet-height');
      const gesture = create.mock.calls[0][0];
      const drag = (deltaY: number, type = 'touchend') => {
        const detail = { deltaY, event: new Event(type) } as Parameters<NonNullable<typeof gesture.onEnd>>[0];
        gesture.onStart?.(detail);
        gesture.onMove?.(detail);
        gesture.onEnd?.(detail);
        fixture.detectChanges();
        expect(panel.hasAttribute('data-dragging')).toBe(false);
        expect(panel.style.getPropertyValue('--af-sheet-offset')).toBe('');
      };
      expect(height()).toBe('50%');
      drag(-100);
      expect(height()).toBe('100%');
      drag(120, 'touchcancel');
      expect(height()).toBe('100%');
      drag(120);
      expect(height()).toBe('50%');
      drag(15);
      expect(change).not.toHaveBeenCalled();
      fixture.componentRef.setInput('dismissible', false);
      fixture.detectChanges();
      drag(120);
      expect(change).not.toHaveBeenCalled();
      fixture.componentRef.setInput('dismissible', true);
      fixture.detectChanges();
      drag(120);
      expect(change).toHaveBeenCalledExactlyOnceWith(false);
      expect(fixture.componentInstance.open()).toBe(true);
      fixture.componentRef.setInput('open', false);
      fixture.detectChanges();
      expect(destroy).toHaveBeenCalledOnce();
    });
  }

  it('fits the visible viewport and releases its listeners after close', async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight - 240, width: 360, offsetTop: 42, offsetLeft: 1, scale: 1,
    });
    const remove = vi.spyOn(viewport, 'removeEventListener');
    vi.stubGlobal('visualViewport', viewport);
    try {
      const fixture = TestBed.createComponent(AfDialogMobileComponent);
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();
      const backdrop: HTMLElement = fixture.nativeElement.querySelector('[data-af-dialog-backdrop]');
      expect(backdrop.hasAttribute('data-keyboard')).toBe(true);
      expect(backdrop.style.top).toBe('42px');
      expect(backdrop.style.height).toBe(viewport.height + 'px');
      viewport.height = window.innerHeight;
      viewport.width = window.innerWidth;
      viewport.offsetTop = 0;
      viewport.offsetLeft = 0;
      viewport.dispatchEvent(new Event('resize'));
      await new Promise(requestAnimationFrame);
      expect(backdrop.hasAttribute('data-keyboard')).toBe(false);
      expect(backdrop.style.height).toBe('');
      expect(backdrop.style.width).toBe('');
      fixture.destroy();
      expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
      expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
