import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { provideArgfitUi, type AfListboxOption } from '@argfit-ui/core';

import { AfListboxComponent } from './af-listbox.component';

@Component({
  imports: [ReactiveFormsModule, AfListboxComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-listbox
      label="Tests visibles"
      helperText="Seleccion multiple para el dashboard"
      selectionMode="multiple"
      [options]="testOptions"
      [formControl]="selectedTests"
    />
  `,
})
class AfListboxHostComponent {
  readonly testOptions: readonly AfListboxOption<string>[] = [
    { value: 'cmj', label: 'CMJ', hint: 'Potencia bilateral' },
    { value: 'sj', label: 'SJ', hint: 'Salto sin contramovimiento' },
    { value: 'dj', label: 'DJ', hint: 'Reactividad' },
  ];

  readonly selectedTests = new FormControl<readonly string[]>(['cmj'], { nonNullable: true });
}

describe('AfListboxComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders the desktop implementation and synchronizes multiple selection through ControlValueAccessor', async () => {
    await TestBed.configureTestingModule({
      imports: [AfListboxHostComponent],
      providers: [provideArgfitUi({ platform: 'desktop' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfListboxHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    const desktop = root.querySelector('af-listbox-desktop') as HTMLElement | null;
    const options = Array.from(root.querySelectorAll('af-listbox-desktop button')) as HTMLButtonElement[];

    expect(desktop).not.toBeNull();
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');

    options[1]?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedTests.value).toEqual(['cmj', 'sj']);

    options[1]?.dispatchEvent(new FocusEvent('focus'));
    options[1]?.dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedTests.touched).toBe(true);

    fixture.componentInstance.selectedTests.disable();
    fixture.detectChanges();
    expect(desktop?.hasAttribute('data-disabled')).toBe(true);
  });

  it('renders the mobile implementation when platform is mobile', async () => {
    await TestBed.configureTestingModule({
      imports: [AfListboxHostComponent],
      providers: [provideArgfitUi({ platform: 'mobile' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfListboxHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('af-listbox-mobile')).not.toBeNull();
    expect(root.querySelector('af-listbox-desktop')).toBeNull();
  });

  it('sigue obedeciendo a [value] después de que el usuario elige', async () => {
    await TestBed.configureTestingModule({
      imports: [AfListboxComponent],
      providers: [provideArgfitUi({ platform: 'desktop' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfListboxComponent);
    fixture.componentRef.setInput('options', ['a', 'b', 'c']);
    fixture.componentRef.setInput('value', 'a');
    fixture.detectChanges();
    const options = () =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="option"]'));
    const selected = () => options().map((item) => item.getAttribute('aria-selected'));

    options()[1]!.click();
    fixture.detectChanges();
    expect(selected()).toEqual(['false', 'true', 'false']);

    fixture.componentRef.setInput('value', 'c');
    fixture.detectChanges();
    expect(selected()).toEqual(['false', 'false', 'true']);
  });

  it('expone la búsqueda que los renderers ya tenían', async () => {
    await TestBed.configureTestingModule({
      imports: [AfListboxComponent],
      providers: [provideArgfitUi({ platform: 'desktop' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(AfListboxComponent);
    fixture.componentRef.setInput('options', ['a', 'b']);
    fixture.componentRef.setInput('searchable', true);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('input[type="search"]')).not.toBeNull();
  });
});
