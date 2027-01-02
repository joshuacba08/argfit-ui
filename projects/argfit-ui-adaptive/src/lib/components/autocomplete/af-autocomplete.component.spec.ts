import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { afterEach, describe, expect, it } from 'vitest';

import { provideArgfitUi, type AfAutocompleteOption } from '@argfit-ui/core';

import { AfAutocompleteComponent } from './af-autocomplete.component';
import { AF_AUTOCOMPLETE_SLOT_DIRECTIVES } from './af-autocomplete-slots.directive';

@Component({
  imports: [ReactiveFormsModule, AfAutocompleteComponent, ...AF_AUTOCOMPLETE_SLOT_DIRECTIVES],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-autocomplete
      label="Ejercicio"
      inputId="exercise"
      [options]="options()"
      [allowCreate]="true"
      [formControl]="exercise"
    >
      <ng-template afAutocompleteOption let-option let-selected="selected">
        <span class="custom-option">{{ option.label }} · {{ option.data?.type }}</span>
      </ng-template>
      <ng-template afAutocompleteEmpty let-query="query">
        <span class="custom-empty">No hay «{{ query }}»</span>
      </ng-template>
      <ng-template afAutocompleteFooter>
        <span class="custom-footer">Pie fijo</span>
      </ng-template>
    </af-autocomplete>
  `,
})
class HostComponent {
  readonly options = signal<readonly AfAutocompleteOption<{ type: string }>[]>([
    { value: 'squat', label: 'Sentadilla búlgara', data: { type: 'Fuerza' } },
    { value: 'run', label: 'Carrera continua', data: { type: 'Resistencia' } },
  ]);
  readonly exercise = new FormControl('run', { nonNullable: true });
}

describe('AfAutocompleteComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders the desktop combobox with projected slots and syncs the form control', async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideArgfitUi({ platform: 'desktop' })],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('af-autocomplete-desktop')).not.toBeNull();
    const input = root.querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(input.value).toBe('Carrera continua');

    input.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(Array.from(root.querySelectorAll('.custom-option')).map((node) => node.textContent?.trim())).toEqual([
      'Sentadilla búlgara · Fuerza',
      'Carrera continua · Resistencia',
    ]);
    expect(root.querySelector('.custom-footer')?.textContent).toContain('Pie fijo');

    (root.querySelector('[role="option"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.exercise.value).toBe('squat');

    fixture.componentInstance.exercise.setValue('run');
    fixture.detectChanges();
    expect(input.value).toBe('Carrera continua');

    fixture.componentInstance.exercise.disable();
    fixture.detectChanges();
    expect(input.disabled).toBe(true);
  });

  it('renders the projected empty state and the mobile trigger on phones', async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideArgfitUi({ platform: 'mobile' })],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('af-autocomplete-mobile')).not.toBeNull();
    const trigger = root.querySelector('.af-autocomplete-mobile__trigger') as HTMLButtonElement;
    expect(trigger.textContent?.trim()).toBe('Carrera continua');

    trigger.click();
    fixture.detectChanges();
    const search = root.querySelector('input[role="combobox"]') as HTMLInputElement;
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    // En modo remoto la aplicación responde a la búsqueda con una página vacía.
    fixture.componentInstance.options.set([]);
    fixture.detectChanges();
    expect(root.querySelector('.custom-empty')?.textContent?.trim()).toBe('No hay «zzz»');
    expect(root.querySelector('.af-autocomplete-mobile__create')?.textContent?.trim()).toBe('Crear «zzz»');
  });
});
