import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { type AfTimePickerMinuteStep, provideArgfitUi } from '@argfit-ui/core';

import { AfTimePickerDesktopComponent } from './af-time-picker-desktop.component';

@Component({
  imports: [AfTimePickerDesktopComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-time-picker-desktop
      label="Hora de inicio"
      [value]="value()"
      [min]="min()"
      [max]="max()"
      [minuteStep]="step()"
      [required]="required()"
      (valueChange)="values.push($event)"
    />
  `,
})
class TimeHost {
  readonly value = signal('17:30');
  readonly min = signal<string | undefined>(undefined);
  readonly max = signal<string | undefined>(undefined);
  readonly step = signal<AfTimePickerMinuteStep>(5);
  readonly required = signal(false);
  readonly values: string[] = [];
}

describe('AfTimePickerDesktopComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll('[data-time-spec]').forEach((element) => element.remove());
  });

  const render = async (setup: (host: TimeHost) => void = () => undefined) => {
    await TestBed.configureTestingModule({
      imports: [TimeHost],
      providers: [provideArgfitUi({ platform: 'desktop', locale: 'es' })],
    }).compileComponents();
    const fixture = TestBed.createComponent(TimeHost);
    const root = fixture.nativeElement as HTMLElement;
    // Sin estar en el documento, jsdom no mueve el foco.
    root.setAttribute('data-time-spec', '');
    document.body.appendChild(root);
    setup(fixture.componentInstance);
    fixture.detectChanges();

    const field = root.querySelector('[role="combobox"]') as HTMLInputElement;
    const button = (name: string) =>
      root.querySelector(`[role="dialog"] button[aria-label="${name}"]`) as HTMLButtonElement;

    return {
      fixture,
      host: fixture.componentInstance,
      root,
      field,
      button,
      panel: () => root.querySelector('[role="dialog"]'),
      digits: () =>
        [...root.querySelectorAll('.af-time-picker-desktop__digits')]
          .map((element) => element.textContent)
          .join(':'),
      open: () => {
        field.focus();
        fixture.detectChanges();
      },
      click: (name: string) => {
        button(name).click();
        fixture.detectChanges();
      },
      pointer: (type: string, name: string) => {
        button(name).dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, detail: 1 }));
        fixture.detectChanges();
      },
      press: (key: string) => {
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
        fixture.detectChanges();
      },
    };
  };

  it('moves hours and minutes as a 24-hour HH:mm value', async () => {
    const { host, field, open, click, digits } = await render();
    open();
    expect(digits()).toBe('17:30');

    click('Hora siguiente');
    click('Minuto anterior');
    expect(host.values).toEqual(['18:30', '18:25']);
    expect(field.value).toBe('18:25');
  });

  it('wraps each unit on its own, and midnight is a valid time', async () => {
    const { host, open, click } = await render((time) => time.value.set('23:55'));
    open();
    click('Minuto siguiente');
    click('Hora siguiente');
    expect(host.values).toEqual(['23:00', '00:00']);
  });

  it('clamps to the range instead of silently ignoring the step', async () => {
    const { host, field, open, click } = await render((time) => {
      time.min.set('17:10');
      time.max.set('18:00');
    });
    open();
    click('Hora siguiente');
    expect(host.values).toEqual(['18:00']);
    expect(field.value).toBe('18:00');

    click('Hora siguiente');
    expect(host.values).toEqual(['18:00']);
    click('Hora anterior');
    expect(host.values).toEqual(['18:00', '17:10']);
  });

  it('starts from the current time, on a step, when it is empty', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 7, 19, 10, 22) });
    const { host, field, open, click, digits } = await render((time) => {
      time.value.set('');
      time.step.set(15);
    });
    open();
    expect(digits()).toBe('10:15');
    expect(field.value).toBe('');
    click('Minuto siguiente');
    expect(host.values).toEqual(['10:30']);
  });

  it('repeats while a button is held and emits once on release', async () => {
    vi.useFakeTimers();
    const { host, field, fixture, open, pointer } = await render();
    open();
    pointer('pointerdown', 'Hora siguiente');
    expect(field.value).toBe('18:30');
    vi.advanceTimersByTime(700);
    fixture.detectChanges();
    expect(field.value).toBe('21:30');
    expect(host.values).toEqual([]);

    pointer('pointerup', 'Hora siguiente');
    pointer('click', 'Hora siguiente');
    vi.advanceTimersByTime(1000);
    expect(host.values).toEqual(['21:30']);
  });

  it('keeps counting clicks that arrive without a pointer after a drag away', async () => {
    vi.useFakeTimers();
    const { host, open, pointer, click } = await render();
    open();
    pointer('pointerdown', 'Hora siguiente');
    pointer('pointerleave', 'Hora siguiente');
    click('Hora siguiente');
    expect(host.values).toEqual(['18:30', '19:30']);
  });

  it('works with the keyboard and returns focus on Escape', async () => {
    const { host, field, panel, button, open, press } = await render();
    open();
    press('ArrowDown');
    expect(document.activeElement).toBe(button('Hora siguiente'));
    press('ArrowUp');
    press('ArrowDown');
    press('ArrowDown');
    expect(host.values).toEqual(['18:30', '17:30', '16:30']);

    press('Escape');
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  it('clears with its button or with Backspace', async () => {
    const { host, root, field, fixture, open, press } = await render();
    const clear = () => root.querySelector<HTMLButtonElement>('.af-time-picker-desktop__clear');
    clear()?.click();
    fixture.detectChanges();
    expect(host.values).toEqual(['']);
    expect(field.value).toBe('');
    expect(clear()).toBeNull();

    host.value.set('09:00');
    fixture.detectChanges();
    open();
    press('Backspace');
    expect(host.values).toEqual(['', '']);

    host.value.set('10:00');
    host.required.set(true);
    fixture.detectChanges();
    expect(clear()).toBeNull();
  });
});
