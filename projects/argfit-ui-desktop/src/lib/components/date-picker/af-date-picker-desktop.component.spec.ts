import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { type AfUiConfig, provideArgfitUi } from '@argfit-ui/core';

import { AfDatePickerDesktopComponent } from './af-date-picker-desktop.component';

@Component({
  imports: [AfDatePickerDesktopComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-date-picker-desktop
      label="Fecha"
      helperText="Del microciclo"
      [value]="value()"
      [min]="min()"
      [max]="max()"
      [required]="required()"
      [readonly]="readonly()"
      (valueChange)="values.push($event)"
      (focusChange)="focus.push($event)"
    />
    <button id="after">Después</button>
  `,
})
class DateHost {
  readonly value = signal('2026-08-11');
  readonly min = signal<string | undefined>(undefined);
  readonly max = signal<string | undefined>(undefined);
  readonly required = signal(false);
  readonly readonly = signal(false);
  readonly values: string[] = [];
  readonly focus: boolean[] = [];
}

describe('AfDatePickerDesktopComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 7, 19, 10, 20) });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll('[data-date-spec]').forEach((element) => element.remove());
  });

  const render = async (
    setup: (host: DateHost) => void = () => undefined,
    config: AfUiConfig = { locale: 'es' },
  ) => {
    await TestBed.configureTestingModule({
      imports: [DateHost],
      providers: [provideArgfitUi({ platform: 'desktop', ...config })],
    }).compileComponents();
    const fixture = TestBed.createComponent(DateHost);
    const root = fixture.nativeElement as HTMLElement;
    // Sin estar en el documento, jsdom no mueve el foco.
    root.setAttribute('data-date-spec', '');
    document.body.appendChild(root);
    setup(fixture.componentInstance);
    fixture.detectChanges();

    const field = root.querySelector('[role="combobox"]') as HTMLInputElement;
    const panel = () => root.querySelector<HTMLElement>('[role="dialog"]');
    const button = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (element) => (element.getAttribute('aria-label') ?? element.textContent?.trim()) === name,
      ) as HTMLButtonElement;
    const click = (element: HTMLElement) => {
      element.click();
      fixture.detectChanges();
    };

    return {
      fixture,
      host: fixture.componentInstance,
      root,
      field,
      panel,
      button,
      click,
      open: () => {
        field.focus();
        fixture.detectChanges();
      },
      /** Manda la tecla a donde está el foco, como el navegador. */
      press: (key: string, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent('keydown', {
          key,
          bubbles: true,
          cancelable: true,
          ...init,
        });
        document.activeElement?.dispatchEvent(event);
        fixture.detectChanges();
        return event;
      },
      focused: () => document.activeElement?.getAttribute('aria-label'),
      title: () =>
        [...root.querySelectorAll('.af-date-picker-desktop__period')]
          .map((element) => element.textContent?.trim())
          .join(' '),
    };
  };

  it('opens on focus showing the month of its value', async () => {
    const { field, panel, title, open, button } = await render();
    expect(field.value).toBe('11/08/2026');
    expect(field.getAttribute('aria-expanded')).toBe('false');

    open();
    expect(field.getAttribute('aria-expanded')).toBe('true');
    expect(field.getAttribute('aria-controls')).toBe(panel()?.id);
    expect(document.getElementById(panel()?.getAttribute('aria-labelledby') ?? '')?.textContent)
      .toContain('Fecha');
    expect(title()).toBe('agosto 2026');
    expect(
      button('martes, 11 de agosto de 2026').closest('td')?.getAttribute('aria-selected'),
    ).toBe('true');
    expect(button('miércoles, 19 de agosto de 2026').getAttribute('aria-current')).toBe('date');
  });

  it('chooses a day, including the visible ones from adjacent months', async () => {
    const { host, field, panel, open, button, click } = await render();
    open();
    click(button('sábado, 5 de septiembre de 2026'));

    expect(host.values).toEqual(['2026-09-05']);
    expect(field.value).toBe('05/09/2026');
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  it('moves day by day and month by month with the keyboard', async () => {
    const { host, open, press, focused, title } = await render();
    open();
    press('ArrowDown');
    expect(focused()).toBe('martes, 11 de agosto de 2026');

    press('ArrowRight');
    press('ArrowDown');
    expect(focused()).toBe('miércoles, 19 de agosto de 2026');
    press('Home');
    expect(focused()).toBe('domingo, 16 de agosto de 2026');
    press('End');
    expect(focused()).toBe('sábado, 22 de agosto de 2026');

    press('ArrowDown');
    press('ArrowDown');
    expect(focused()).toBe('sábado, 5 de septiembre de 2026');
    expect(title()).toBe('septiembre 2026');

    press('PageUp');
    expect(focused()).toBe('miércoles, 5 de agosto de 2026');
    press('PageDown', { shiftKey: true });
    expect(focused()).toBe('jueves, 5 de agosto de 2027');

    (document.activeElement as HTMLElement).click();
    expect(host.values).toEqual(['2027-08-05']);
  });

  it('goes through years and months to reach a date', async () => {
    const { host, open, press, focused, button, click, title } = await render();
    open();
    press('ArrowDown');
    click(button('Elegir año'));
    expect(document.activeElement?.textContent?.trim()).toBe('2026');

    click(button('Década anterior'));
    click(button('2016'));
    expect(focused()).toBe('agosto');
    press('ArrowUp');
    press('ArrowUp');
    press('ArrowLeft');
    expect(focused()).toBe('enero');
    click(button('febrero'));
    expect(title()).toBe('febrero 2016');
    click(button('lunes, 29 de febrero de 2016'));
    expect(host.values).toEqual(['2016-02-29']);
  });

  it('marks and refuses the dates outside min and max', async () => {
    const { host, panel, open, button, click } = await render((date) => {
      date.value.set('');
      date.min.set('2026-08-20');
      date.max.set('2026-10-10');
    });
    open();

    const blocked = button('miércoles, 19 de agosto de 2026');
    expect(blocked.getAttribute('aria-disabled')).toBe('true');
    click(blocked);
    expect(panel()).not.toBeNull();
    expect(button('Hoy').disabled).toBe(true);
    // Sin valor y con hoy fuera de rango, se empieza por el día válido más cercano.
    expect(button('jueves, 20 de agosto de 2026').hasAttribute('data-active')).toBe(true);

    click(button('Elegir mes'));
    expect(button('julio').getAttribute('aria-disabled')).toBe('true');
    expect(button('agosto').hasAttribute('aria-disabled')).toBe(false);
    expect(button('noviembre').getAttribute('aria-disabled')).toBe('true');
    expect(host.values).toEqual([]);
  });

  it('chooses today and clears from the panel', async () => {
    const { host, field, open, button, click } = await render();
    open();
    click(button('Hoy'));
    expect(host.values).toEqual(['2026-08-19']);

    click(field);
    click(button('Limpiar'));
    expect(host.values).toEqual(['2026-08-19', '']);
    expect(field.value).toBe('');
  });

  it('clears with Delete unless it is required', async () => {
    const { host, fixture, open, press } = await render((date) => date.required.set(true));
    open();
    press('Delete');
    expect(host.values).toEqual([]);

    host.required.set(false);
    fixture.detectChanges();
    press('Delete');
    expect(host.values).toEqual(['']);
  });

  it('keeps Tab inside the panel and closes only the panel on Escape', async () => {
    const { root, field, panel, open, press, button } = await render();
    const outer = vi.fn();
    open();
    press('ArrowDown');

    button('Limpiar').focus();
    press('Tab');
    expect(document.activeElement).toBe(button('Mes anterior'));
    press('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(button('Limpiar'));

    root.addEventListener('keydown', outer);
    press('Escape');
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(field);
    expect(outer).not.toHaveBeenCalled();
  });

  it('reports one focus cycle and closes when focus leaves', async () => {
    const { host, root, panel, fixture, open, press } = await render();
    open();
    press('ArrowDown');
    press('PageDown');
    expect(host.focus).toEqual([true]);

    (root.querySelector('#after') as HTMLElement).focus();
    fixture.detectChanges();
    expect(panel()).toBeNull();
    expect(host.focus).toEqual([true, false]);
  });

  it('does not open nor clear when it is read-only', async () => {
    const { host, panel, open, press } = await render((date) => date.readonly.set(true));
    open();
    press('ArrowDown');
    press('Delete');
    expect(panel()).toBeNull();
    expect(host.values).toEqual([]);
  });

  it('ignores a value that is not a real date', async () => {
    const { field, open, title } = await render((date) => date.value.set('2026-02-31'));
    expect(field.value).toBe('');
    open();
    expect(title()).toBe('agosto 2026');
  });

  it('describes the field and speaks English without a locale', async () => {
    const { root, field, open, button } = await render(undefined, {});
    const hint = root.querySelector('.af-date-picker-desktop__message--hint');
    expect(field.getAttribute('aria-describedby')).toBe(hint?.id);
    open();
    expect(button('Next Month')).toBeDefined();
    expect(button('Tuesday, August 11, 2026')).toBeDefined();
  });
});
