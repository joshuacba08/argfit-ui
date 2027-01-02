import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { disabled, form, FormField } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import { provideArgfitUi } from '@argfit-ui/core';

import { AfInputComponent } from './input/af-input.component';
import { AfCheckboxComponent } from './checkbox/af-checkbox.component';
import { AfInputCountComponent } from './input-count/af-input-count.component';
import { AfAutocompleteComponent } from './autocomplete/af-autocomplete.component';
import { AfDatePickerComponent } from './date-picker/af-date-picker.component';
import { AfListboxComponent } from './listbox/af-listbox.component';
import { AfMultiSelectComponent } from './multi-select/af-multi-select.component';
import { AfPasswordComponent } from './password/af-password.component';
import { AfRadioGroupComponent } from './radio-group/af-radio-group.component';
import { AfSegmentedControlComponent } from './segmented-control/af-segmented-control.component';
import { AfSelectComponent } from './select/af-select.component';
import { AfSliderComponent } from './slider/af-slider.component';
import { AfTextareaComponent } from './textarea/af-textarea.component';
import { AfTimePickerComponent } from './time-picker/af-time-picker.component';
import { AfToggleComponent } from './toggle/af-toggle.component';

const initial = {
  input: '', checkbox: false, inputCount: 0, autocomplete: '', datePicker: '',
  listbox: '', multiSelect: [] as string[], password: '', radioGroup: '',
  segmentedControl: '', select: '', slider: 0, textarea: '', timePicker: '', toggle: false,
};

@Component({
  imports: [
    FormField,
    AfInputComponent,
    AfCheckboxComponent,
    AfInputCountComponent,
    AfAutocompleteComponent,
    AfDatePickerComponent,
    AfListboxComponent,
    AfMultiSelectComponent,
    AfPasswordComponent,
    AfRadioGroupComponent,
    AfSegmentedControlComponent,
    AfSelectComponent,
    AfSliderComponent,
    AfTextareaComponent,
    AfTimePickerComponent,
    AfToggleComponent,
  ],
  template: `
    <af-input [formField]="fields.input" />
    <af-checkbox [formField]="fields.checkbox" />
    <af-input-count [formField]="fields.inputCount" />
    <af-autocomplete [formField]="fields.autocomplete" />
    <af-date-picker [formField]="fields.datePicker" />
    <af-listbox [formField]="fields.listbox" [options]="['b']" />
    <af-multi-select [formField]="fields.multiSelect" [options]="['b']" />
    <af-password [formField]="fields.password" />
    <af-radio-group [formField]="fields.radioGroup" />
    <af-segmented-control [formField]="fields.segmentedControl" />
    <af-select [formField]="fields.select" />
    <af-slider [formField]="fields.slider" />
    <af-textarea [formField]="fields.textarea" />
    <af-time-picker [formField]="fields.timePicker" />
    <af-toggle [formField]="fields.toggle" />
  `,
})
class SignalHost {
  readonly locked = signal(false);
  readonly data = signal(initial);
  readonly fields = form(this.data, schema => disabled(schema, () => this.locked()));
}

const cases = [
  ['input', 'input', 'b'],
  ['checkbox', 'checkbox', true],
  ['input-count', 'inputCount', 5],
  ['autocomplete', 'autocomplete', 'b'],
  ['date-picker', 'datePicker', '2027-01-02'],
  ['listbox', 'listbox', 'b'],
  ['multi-select', 'multiSelect', 'b'],
  ['password', 'password', 'b'],
  ['radio-group', 'radioGroup', 'b'],
  ['segmented-control', 'segmentedControl', 'b'],
  ['select', 'select', 'b'],
  ['slider', 'slider', 5],
  ['textarea', 'textarea', 'b'],
  ['time-picker', 'timePicker', '12:30'],
  ['toggle', 'toggle', true],
] as const;

for (const platform of ['desktop', 'mobile'] as const) {
  describe('FormField · ' + platform, () => {
    it('connects every accessor, sends user edits once and silently resets falsy values', async () => {
      TestBed.configureTestingModule({ providers: [provideArgfitUi({ platform })] });
      const fixture = TestBed.createComponent(SignalHost);
      fixture.detectChanges();
      await fixture.whenStable();
      const host = fixture.componentInstance;
      const controls = cases.map(([tag, key, edit]) => {
        const facade = fixture.debugElement.query(By.css('af-' + tag));
        const renderer = facade.query(By.css('af-' + tag + '-' + platform)).componentInstance;
        const prop = typeof edit === 'boolean' ? 'checked' : 'value';
        const output = prop + 'Change';
        const notify = vi.fn();
        facade.componentInstance[output].subscribe(notify);
        const userEdit = () => renderer[tag === 'multi-select' ? 'toggleValue' : output].emit(edit);
        const read = () => tag === 'listbox' ? (renderer.options()[0]?.selected ? 'b' : '')
          : tag === 'multi-select' ? renderer.selectedLabels() : renderer[prop]();
        return { tag, key, edit, read, userEdit, notify, renderer };
      });
      for (const { key, tag, edit, read, renderer, userEdit, notify } of controls) {
        expect(read(), tag).toEqual(initial[key]);
        userEdit();
        fixture.detectChanges();
        const expected = tag === 'multi-select' ? [edit] : edit;
        expect(host.data()[key], tag).toEqual(expected);
        expect(notify, tag).toHaveBeenCalledExactlyOnceWith(expected);
        expect(host.fields[key]().dirty(), tag).toBe(true);
        if (tag === 'multi-select') {
          renderer.openChange.emit(true);
          renderer.openChange.emit(false);
        } else {
          renderer.focusChange.emit(false);
        }
        expect(host.fields[key]().touched(), tag).toBe(true);
      }
      host.fields().reset(initial);
      fixture.detectChanges();
      host.locked.set(true);
      fixture.detectChanges();
      for (const { tag, key, read, renderer, userEdit, notify } of controls) {
        expect(read(), tag).toEqual(initial[key]);
        expect(renderer.disabled(), tag).toBe(true);
        userEdit();
        expect(notify, tag).toHaveBeenCalledTimes(1);
        expect(host.fields[key]().dirty(), tag).toBe(false);
        expect(host.fields[key]().touched(), tag).toBe(false);
      }
      expect(host.data()).toEqual(initial);
    });
  });
}
