import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { ControlValueAccessor } from '@angular/forms';

import { provideArgfitUi } from '@argfit-ui/core';

import { AfCheckboxComponent } from './checkbox/af-checkbox.component';
import { AfDatePickerComponent } from './date-picker/af-date-picker.component';
import { AfInputComponent } from './input/af-input.component';
import { AfInputCountComponent } from './input-count/af-input-count.component';
import { AfMultiSelectComponent } from './multi-select/af-multi-select.component';
import { AfPasswordComponent } from './password/af-password.component';
import { AfRadioGroupComponent } from './radio-group/af-radio-group.component';
import { AfSegmentedControlComponent } from './segmented-control/af-segmented-control.component';
import { AfSelectComponent } from './select/af-select.component';
import { AfSliderComponent } from './slider/af-slider.component';
import { AfTextareaComponent } from './textarea/af-textarea.component';
import { AfTimePickerComponent } from './time-picker/af-time-picker.component';
import { AfToggleComponent } from './toggle/af-toggle.component';

/**
 * El contrato de un control con valor: el input manda cuando la aplicación lo
 * cambia, aunque el usuario ya haya tocado el control, y el formulario también.
 */
interface Case {
  readonly name: string;
  readonly component: Type<ControlValueAccessor>;
  /** Input público, valor inicial, lo que elige el usuario y lo que impone la app. */
  readonly input: string;
  readonly initial: unknown;
  readonly typed: unknown;
  readonly reset: unknown;
  /** Output del renderer con el que el usuario cambia el valor. */
  readonly output: string;
  /** Input del renderer donde se ve el resultado. */
  readonly shown: string;
  readonly extra?: Record<string, unknown>;
  /** La app refleja lo elegido antes de revertirlo (two-way). */
  readonly echoes?: boolean;
}

const text = (name: string, component: Type<ControlValueAccessor>, values = ['a', 'b', 'c']): Case => ({
  name,
  component,
  input: 'value',
  initial: values[0],
  typed: values[1],
  reset: values[2],
  output: 'valueChange',
  shown: 'value',
});

const flag = (name: string, component: Type<ControlValueAccessor>): Case => ({
  name,
  component,
  input: 'checked',
  initial: false,
  typed: true,
  reset: false,
  output: 'checkedChange',
  shown: 'checked',
  // Con dos estados, revertir sólo es un cambio si la app había reflejado el otro.
  echoes: true,
});

const CASES: readonly Case[] = [
  text('input', AfInputComponent, ['base', 'edit', '']),
  flag('checkbox', AfCheckboxComponent),
  text('date-picker', AfDatePickerComponent, ['2026-01-01', '2026-02-02', '2026-03-03']),
  { ...text('input-count', AfInputCountComponent), initial: 1, typed: 5, reset: 2 },
  {
    name: 'multi-select',
    component: AfMultiSelectComponent,
    input: 'value',
    initial: ['a'],
    typed: 'b',
    reset: ['c'],
    output: 'toggleValue',
    shown: 'selectedLabels',
    extra: { options: ['a', 'b', 'c'] },
  },
  text('password', AfPasswordComponent),
  text('radio-group', AfRadioGroupComponent),
  text('segmented-control', AfSegmentedControlComponent),
  text('select', AfSelectComponent),
  { ...text('slider', AfSliderComponent), initial: 10, typed: 50, reset: 20 },
  text('textarea', AfTextareaComponent),
  text('time-picker', AfTimePickerComponent, ['08:00', '09:00', '10:00']),
  flag('toggle', AfToggleComponent),
];

describe('valor controlado en los componentes adaptativos', () => {
  async function render(item: Case) {
    await TestBed.configureTestingModule({
      imports: [item.component],
      providers: [provideArgfitUi({ platform: 'desktop' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(item.component);
    for (const [key, value] of Object.entries({ ...item.extra, [item.input]: item.initial })) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();

    const renderer = () => fixture.debugElement.query(By.css(`af-${item.name}-desktop`)).componentInstance;
    const shown = () => renderer()[item.shown]();
    const choose = () => {
      renderer()[item.output].emit(item.typed);
      fixture.detectChanges();
    };

    return { fixture, shown, choose };
  }

  const expected = (item: Case, value: unknown) =>
    item.name === 'multi-select' && !Array.isArray(value) ? ['a', value] : value;

  for (const item of CASES) {
    it(`af-${item.name} obedece a [${item.input}] después de que el usuario lo cambia`, async () => {
      const { fixture, shown, choose } = await render(item);

      choose();
      expect(shown()).toEqual(expected(item, item.typed));
      if (item.echoes) {
        fixture.componentRef.setInput(item.input, item.typed);
        fixture.detectChanges();
      }

      fixture.componentRef.setInput(item.input, item.reset);
      fixture.detectChanges();
      expect(shown()).toEqual(item.reset);
    });

    it(`af-${item.name} sigue aceptando lo que escribe el formulario`, async () => {
      const { fixture, shown, choose } = await render(item);

      choose();
      fixture.componentInstance.writeValue(item.reset);
      fixture.detectChanges();

      expect(shown()).toEqual(item.reset);
    });
  }
});
