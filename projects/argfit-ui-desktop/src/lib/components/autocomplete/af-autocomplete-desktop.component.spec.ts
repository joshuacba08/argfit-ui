import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AfAutocompleteLoadMoreEvent, AfAutocompleteOption } from '@argfit-ui/core';

import { AfAutocompleteDesktopComponent } from './af-autocomplete-desktop.component';

const EXERCISES: readonly AfAutocompleteOption<{ type: string }>[] = [
  { value: 'squat', label: 'Sentadilla búlgara', data: { type: 'Fuerza' } },
  { value: 'press', label: 'Press banca', hint: 'Pecho', data: { type: 'Fuerza' } },
  { value: 'run', label: 'Carrera continua', data: { type: 'Resistencia' } },
];

@Component({
  imports: [AfAutocompleteDesktopComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-autocomplete-desktop
      label="Ejercicio"
      placeholder="Buscá por nombre…"
      inputId="exercise"
      [options]="options()"
      [value]="value()"
      [selectedOption]="selectedOption()"
      [searchMode]="searchMode()"
      [minSearchLength]="minSearchLength()"
      [loading]="loading()"
      [hasMore]="hasMore()"
      [allowCreate]="allowCreate()"
      [optionTemplate]="withTemplate() ? optionTemplate : undefined"
      (valueChange)="values.push($event); value.set($event)"
      (optionSelect)="selections.push($event)"
      (searchChange)="searches.push($event)"
      (loadMore)="pages.push($event)"
      (createRequest)="creates.push($event)"
    />
    <ng-template #optionTemplate let-option let-selected="selected">
      <span class="custom-option"
        >{{ option.label }} · {{ option.data?.type }}{{ selected ? ' ✓' : '' }}</span
      >
    </ng-template>
  `,
})
class HostComponent {
  readonly options = signal<readonly AfAutocompleteOption[]>(EXERCISES);
  readonly value = signal('');
  readonly selectedOption = signal<AfAutocompleteOption | null>(null);
  readonly searchMode = signal<'local' | 'remote'>('remote');
  readonly minSearchLength = signal(0);
  readonly loading = signal(false);
  readonly hasMore = signal(false);
  readonly allowCreate = signal(false);
  readonly withTemplate = signal(false);
  readonly values: string[] = [];
  readonly selections: (AfAutocompleteOption | null)[] = [];
  readonly searches: string[] = [];
  readonly pages: AfAutocompleteLoadMoreEvent[] = [];
  readonly creates: string[] = [];
}

describe('AfAutocompleteDesktopComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let root: HTMLElement;

  async function setup(configure?: (host: HostComponent) => void): Promise<void> {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    configure?.(host);
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  }

  function input(): HTMLInputElement {
    return root.querySelector('input[role="combobox"]') as HTMLInputElement;
  }

  function options(): HTMLElement[] {
    return Array.from(root.querySelectorAll('[role="option"]'));
  }

  function focus(): void {
    input().dispatchEvent(new Event('focus'));
    fixture.detectChanges();
  }

  function type(text: string): void {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function key(name: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    input().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('exposes the ARIA combobox pattern and loads the first page on focus', async () => {
    await setup();
    const field = input();
    expect(field.getAttribute('aria-expanded')).toBe('false');
    expect(field.getAttribute('aria-autocomplete')).toBe('list');
    expect(root.querySelector('label')?.getAttribute('for')).toBe('exercise');

    focus();

    expect(field.getAttribute('aria-expanded')).toBe('true');
    const listbox = root.querySelector('[role="listbox"]') as HTMLElement;
    expect(field.getAttribute('aria-controls')).toBe(listbox.id);
    expect(listbox.getAttribute('aria-labelledby')).toBe('exercise-label');
    expect(options().map((option) => option.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Sentadilla búlgara',
      'Press banca Pecho',
      'Carrera continua',
    ]);
    expect(host.searches).toEqual(['']);

    // Un segundo foco no repite la búsqueda ya pedida.
    field.dispatchEvent(new Event('blur'));
    focus();
    expect(host.searches).toEqual(['']);
  });

  it('emits the debounced, trimmed search term while typing', async () => {
    await setup();
    vi.useFakeTimers();
    focus();
    type('sent');
    type('senta ');
    vi.advanceTimersByTime(249);
    expect(host.searches).toEqual(['']);
    vi.advanceTimersByTime(1);
    expect(host.searches).toEqual(['', 'senta']);
  });

  it('asks for the minimum length before searching', async () => {
    await setup((h) => h.minSearchLength.set(3));
    focus();
    expect(host.searches).toEqual([]);
    expect(root.textContent).toContain('Escribí al menos 3 caracteres');
    expect(root.querySelector('[role="listbox"]')).toBeNull();
  });

  it('navigates with the keyboard and selects with Enter', async () => {
    await setup();
    focus();
    key('ArrowDown');
    key('ArrowDown');
    expect(input().getAttribute('aria-activedescendant')).toBe('exercise-option-1');
    expect(options()[1].hasAttribute('data-active')).toBe(true);

    key('End');
    expect(input().getAttribute('aria-activedescendant')).toBe('exercise-option-2');
    key('Home');
    expect(input().getAttribute('aria-activedescendant')).toBe('exercise-option-0');

    const enter = key('Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(host.values).toEqual(['squat']);
    expect(host.selections[0]?.value).toBe('squat');
    expect(input().getAttribute('aria-expanded')).toBe('false');
    expect(input().value).toBe('Sentadilla búlgara');
  });

  it('closes with Escape without letting an enclosing dialog close', async () => {
    await setup();
    focus();
    const outer = vi.fn();
    root.addEventListener('keydown', outer);
    const escape = key('Escape');
    expect(escape.defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
    expect(input().getAttribute('aria-expanded')).toBe('false');
  });

  it('shows the resolved selected option when the loaded page does not contain it', async () => {
    await setup((h) => {
      h.value.set('deadlift');
      h.selectedOption.set({ value: 'deadlift', label: 'Peso muerto' });
    });
    expect(input().value).toBe('Peso muerto');
  });

  it('filters locally without accents and keeps previous results while a new search loads', async () => {
    await setup((h) => h.searchMode.set('local'));
    focus();
    type('BULGARA');
    expect(options().map((option) => option.textContent?.trim())).toEqual(['Sentadilla búlgara']);

    host.searchMode.set('remote');
    host.loading.set(true);
    fixture.detectChanges();
    expect(options()).toHaveLength(3);
    expect(root.querySelector('.af-autocomplete-desktop__skeleton')).toBeNull();

    host.options.set([]);
    fixture.detectChanges();
    expect(root.querySelector('.af-autocomplete-desktop__skeleton')).not.toBeNull();
  });

  it('requests each page once when the list reaches the scroll threshold', async () => {
    await setup();
    focus();
    const list = root.querySelector('.af-autocomplete-desktop__list') as HTMLElement;
    Object.defineProperties(list, {
      scrollHeight: { configurable: true, value: 400 },
      clientHeight: { configurable: true, value: 200 },
      scrollTop: { configurable: true, writable: true, value: 0 },
    });
    host.hasMore.set(true);
    fixture.detectChanges();

    list.dispatchEvent(new Event('scroll'));
    expect(host.pages).toEqual([]);

    list.scrollTop = 170;
    list.dispatchEvent(new Event('scroll'));
    list.dispatchEvent(new Event('scroll'));
    expect(host.pages).toEqual([{ query: '', offset: 3 }]);

    host.options.set([...EXERCISES, { value: 'row', label: 'Remo con barra' }]);
    fixture.detectChanges();
    list.dispatchEvent(new Event('scroll'));
    expect(host.pages).toEqual([
      { query: '', offset: 3 },
      { query: '', offset: 4 },
    ]);

    host.hasMore.set(false);
    host.options.set([
      ...EXERCISES,
      { value: 'row', label: 'Remo con barra' },
      { value: 'pull', label: 'Dominadas' },
    ]);
    fixture.detectChanges();
    list.dispatchEvent(new Event('scroll'));
    expect(host.pages).toHaveLength(2);
  });

  it('offers quick creation for an unknown term and emits the typed text', async () => {
    await setup((h) => h.allowCreate.set(true));
    focus();
    type('Sentadilla sumo');
    host.options.set([]);
    fixture.detectChanges();

    expect(root.textContent).toContain('Sin resultados');
    const create = options().at(-1) as HTMLElement;
    expect(create.textContent?.trim()).toBe('Crear «Sentadilla sumo»');

    key('Enter');
    expect(host.creates).toEqual(['Sentadilla sumo']);
    expect(input().getAttribute('aria-expanded')).toBe('false');
  });

  it('clears the selection with the clear action', async () => {
    await setup((h) => h.value.set('press'));
    const clear = root.querySelector('.af-autocomplete-desktop__clear') as HTMLButtonElement;
    expect(clear.getAttribute('aria-label')).toBe('Limpiar selección');
    clear.click();
    fixture.detectChanges();
    expect(host.values).toEqual(['']);
    expect(host.selections).toEqual([null]);
    expect(input().value).toBe('');
  });

  it('renders the projected option template with its context', async () => {
    await setup((h) => {
      h.withTemplate.set(true);
      h.value.set('run');
    });
    focus();
    const rendered = Array.from(root.querySelectorAll('.custom-option')).map((node) =>
      node.textContent?.trim(),
    );
    expect(rendered).toEqual([
      'Sentadilla búlgara · Fuerza',
      'Press banca · Fuerza',
      'Carrera continua · Resistencia ✓',
    ]);
  });
});
