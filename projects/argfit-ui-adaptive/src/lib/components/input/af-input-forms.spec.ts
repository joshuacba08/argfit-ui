import { TestBed } from '@angular/core/testing';
import { provideArgfitUi } from '@argfit-ui/core';
import { AfFormsExample } from './af-input-forms.example';

for (const platform of ['desktop', 'mobile'] as const) {
  describe('Reactive and Signal Forms · ' + platform, () => {
    it('uses the same blur, pending, error and reset behavior on the native controls', async () => {
      TestBed.configureTestingModule({ providers: [provideArgfitUi({ platform })] });
      const fixture = TestBed.createComponent(AfFormsExample);
      const host = fixture.componentInstance;
      const root: HTMLElement = fixture.nativeElement;
      fixture.detectChanges();
      const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('af-input input'));
      const checks = Array.from(root.querySelectorAll<HTMLInputElement>('af-checkbox input'));
      expect(inputs).toHaveLength(2);
      expect(checks).toHaveLength(2);
      const type = (value: string) => {
        for (const input of inputs) {
          input.focus();
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.blur();
        }
        fixture.detectChanges();
      };

      expect(root.textContent).not.toContain('Escribe un alias.');
      for (const input of inputs) { input.focus(); input.blur(); }
      fixture.detectChanges();
      expect(host.fields.alias().touched()).toBe(true);
      expect(host.controls.alias.touched).toBe(true);
      expect(root.textContent?.match(/Escribe un alias\./g)).toHaveLength(2);

      type('equipo');
      expect(host.feedback().pending).toBe(true);
      expect(host.reactiveFeedback().pending).toBe(true);
      expect(root.textContent).not.toContain('Escribe un alias.');
      await fixture.whenStable();
      fixture.detectChanges();
      for (const input of inputs) {
        expect(input.getAttribute('aria-invalid')).toBe('true');
        const id = input.getAttribute('aria-describedby');
        expect(root.querySelector('#' + id)?.textContent).toContain('Este alias ya está en uso.');
      }
      type('libre');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(host.feedback()).toEqual({ pending: false, error: undefined });
      expect(host.reactiveFeedback()).toEqual(host.feedback());
      for (const check of checks) check.click();
      fixture.detectChanges();
      expect(host.model().notify).toBe(true);
      expect(host.controls.notify.value).toBe(true);

      host.setLocked(true);
      fixture.detectChanges();
      for (const el of [...inputs, ...checks]) expect(el.disabled).toBe(true);
      host.setLocked(false);
      type('equipo');
      host.reset();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(host.controls.notify.value).toBe(false);
      expect(host.model()).toEqual({ alias: '', places: 0, notify: false });
      for (const input of inputs) {
        expect(input.value).toBe('');
        expect(input.getAttribute('aria-invalid')).toBeNull();
      }
      expect(host.fields.alias().touched()).toBe(false);
      expect(host.controls.alias.touched).toBe(false);
    });
  });
}
