import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AfDrawerMobileComponent } from '../drawer/af-drawer-mobile.component';
import { AfDialogMobileComponent } from './af-dialog-mobile.component';

@Component({
  imports: [AfDrawerMobileComponent, AfDialogMobileComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-drawer-mobile [open]="drawer()" title="Ficha" (openChange)="drawer.set($event)">
      <af-dialog-mobile
        [open]="dialog()"
        [title]="title()"
        description="No cierres la ventana"
        [dismissible]="dismissible()"
        (openChange)="dialog.set($event)"
      >
        <p>Guardando</p>
      </af-dialog-mobile>
    </af-drawer-mobile>
  `,
})
class Host {
  readonly drawer = signal(false);
  readonly dialog = signal(false);
  readonly title = signal<string | undefined>('Confirmar');
  readonly dismissible = signal(true);
}

describe('Dialog and drawer stacked (mobile)', () => {
  afterEach(() => (document.body.style.overflow = ''));

  async function setup() {
    const fixture = TestBed.createComponent(Host);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const find = (selector: string) => fixture.nativeElement.querySelector(selector) as HTMLElement;
    await settle();
    return { fixture, host: fixture.componentInstance, settle, find };
  }

  it('releases the page scroll when they close in the order they opened', async () => {
    const { host, settle } = await setup();
    host.drawer.set(true);
    await settle();
    host.dialog.set(true);
    await settle();

    host.drawer.set(false);
    await settle();
    host.dialog.set(false);
    await settle();

    expect(document.body.style.overflow).toBe('');
  });

  for (const overlay of ['dialog', 'drawer'] as const) {
    it(`keeps the ${overlay} open when a drag that started inside ends on the backdrop`, async () => {
      const { host, settle, find } = await setup();
      host.drawer.set(true);
      host.dialog.set(overlay === 'dialog');
      await settle();

      find(`.af-${overlay}-mobile__panel`).dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      find(`.af-${overlay}-mobile__backdrop`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle();

      expect(host[overlay]()).toBe(true);
    });
  }

  it('does not let Escape on a locked dialog close the drawer behind it', async () => {
    const { host, settle, find } = await setup();
    host.dismissible.set(false);
    host.drawer.set(true);
    host.dialog.set(true);
    await settle();

    find('.af-dialog-mobile__panel').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await settle();

    expect(host.drawer()).toBe(true);
  });

  it('shows the description of a locked dialog without a title', async () => {
    const { host, settle, find } = await setup();
    host.title.set(undefined);
    host.dismissible.set(false);
    host.drawer.set(true);
    host.dialog.set(true);
    await settle();

    expect(find('.af-dialog-mobile__panel').textContent).toContain('No cierres la ventana');
  });

  it('moves focus inside a dialog that has nothing to tab to', async () => {
    const { fixture, host, settle, find } = await setup();
    document.body.appendChild(fixture.nativeElement);
    host.dismissible.set(false);
    host.drawer.set(true);
    await settle();
    host.dialog.set(true);
    await settle();

    expect(find('.af-dialog-mobile__panel').contains(document.activeElement)).toBe(true);
    fixture.nativeElement.remove();
  });
});
