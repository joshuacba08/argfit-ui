import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AfAutocompleteLoadMoreEvent, AfAutocompleteOption } from '@argfit-ui/core';

import { AfAutocompleteMobileComponent } from './af-autocomplete-mobile.component';

const EXERCISES: readonly AfAutocompleteOption[] = [
  { value: 'squat', label: 'Sentadilla búlgara' },
  { value: 'press', label: 'Press banca' },
];

@Component({
  imports: [AfAutocompleteMobileComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-autocomplete-mobile
      label="Ejercicio"
      placeholder="Buscá por nombre…"
      inputId="exercise"
      [options]="options()"
      [value]="value()"
      [hasMore]="hasMore()"
      [allowCreate]="true"
      createLabel="Crear ejercicio"
      [footerTemplate]="footer"
      (valueChange)="values.push($event); value.set($event)"
      (optionSelect)="selections.push($event)"
      (searchChange)="searches.push($event)"
      (loadMore)="pages.push($event)"
      (createRequest)="creates.push($event)"
      (focusChange)="focus.push($event)"
    />
    <ng-template #footer let-query let-close="close">
      <button type="button" class="footer-action" (click)="close()">Pie {{ query }}</button>
    </ng-template>
  `,
})
class HostComponent {
  readonly options = signal<readonly AfAutocompleteOption[]>(EXERCISES);
  readonly value = signal('');
  readonly hasMore = signal(false);
  readonly values: string[] = [];
  readonly selections: (AfAutocompleteOption | null)[] = [];
  readonly searches: string[] = [];
  readonly pages: AfAutocompleteLoadMoreEvent[] = [];
  readonly creates: string[] = [];
  readonly focus: boolean[] = [];
}

describe('AfAutocompleteMobileComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let root: HTMLElement;

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  }

  function trigger(): HTMLButtonElement {
    return root.querySelector('.af-autocomplete-mobile__trigger') as HTMLButtonElement;
  }

  function search(): HTMLInputElement {
    return root.querySelector('input[role="combobox"]') as HTMLInputElement;
  }

  function openSheet(): void {
    trigger().click();
    fixture.detectChanges();
  }

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('opens a searchable sheet from a trigger and focuses the search field', async () => {
    await setup();
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger().textContent?.trim()).toBe('Buscá por nombre…');

    openSheet();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve));

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.activeElement).toBe(search());
    expect(host.searches).toEqual(['']);
    expect(host.focus).toEqual([true]);
  });

  it('selects an option with the keyboard, closes the sheet and shows the label', async () => {
    await setup();
    openSheet();
    const field = search();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    expect(field.getAttribute('aria-activedescendant')).toBe('exercise-option-0');

    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(host.values).toEqual(['squat']);
    expect(host.selections[0]?.label).toBe('Sentadilla búlgara');
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(trigger().textContent?.trim()).toBe('Sentadilla búlgara');
    expect(host.focus).toEqual([true, false]);
  });

  it('debounces the query and offers quick creation with the typed text', async () => {
    await setup();
    vi.useFakeTimers();
    openSheet();
    search().value = 'Remo ';
    search().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    vi.advanceTimersByTime(250);
    expect(host.searches).toEqual(['', 'Remo']);

    host.options.set([]);
    fixture.detectChanges();
    const create = root.querySelector('.af-autocomplete-mobile__create') as HTMLElement;
    expect(create.textContent?.trim()).toBe('Crear ejercicio «Remo»');
    create.click();
    fixture.detectChanges();
    expect(host.creates).toEqual(['Remo']);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('requests the next page once when the list nears its end', async () => {
    await setup();
    openSheet();
    const list = root.querySelector('.af-autocomplete-mobile__list') as HTMLElement;
    Object.defineProperties(list, {
      scrollHeight: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 300 },
      scrollTop: { configurable: true, writable: true, value: 280 },
    });
    host.hasMore.set(true);
    fixture.detectChanges();
    list.dispatchEvent(new Event('scroll'));
    list.dispatchEvent(new Event('scroll'));
    expect(host.pages).toEqual([{ query: '', offset: 2 }]);
  });

  it('renders the footer template with a close callback and clears the selection', async () => {
    await setup();
    host.value.set('press');
    fixture.detectChanges();
    openSheet();
    const footer = root.querySelector('.footer-action') as HTMLButtonElement;
    expect(footer).not.toBeNull();
    footer.click();
    fixture.detectChanges();
    expect(root.querySelector('[role="dialog"]')).toBeNull();

    const clear = root.querySelector('.af-autocomplete-mobile__clear') as HTMLButtonElement;
    expect(clear.getAttribute('aria-label')).toBe('Limpiar selección');
    clear.click();
    fixture.detectChanges();
    expect(host.values).toEqual(['']);
    expect(host.selections).toEqual([null]);
    expect(trigger().textContent?.trim()).toBe('Buscá por nombre…');
  });
});
