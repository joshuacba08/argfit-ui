import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { AfFormOption, AfSelectLoadMoreEvent, AfSelectSearchMode } from '@argfit-ui/core';

import { AfSelectDesktopComponent } from './af-select-desktop.component';

const SPORTS: readonly AfFormOption[] = [
  { value: 'football', label: 'Fútbol' },
  { value: 'rugby', label: 'Rugby', disabled: true },
  { value: 'hockey', label: 'Hockey' },
  { value: 'handball', label: 'Handball' },
];

@Component({
  imports: [AfSelectDesktopComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-select-desktop
      label="Deporte"
      placeholder="Elegí uno"
      [options]="options()"
      [value]="value()"
      [selectedOption]="selectedOption()"
      [searchable]="searchable()"
      [searchMode]="searchMode()"
      [loading]="loading()"
      [disabled]="disabled()"
      [scrollLoad]="true"
      [hasMore]="hasMore()"
      (valueChange)="values.push($event)"
      (focusChange)="focus.push($event)"
      (searchChange)="searches.push($event)"
      (loadMore)="pages.push($event)"
    />
    <button id="after">Después</button>
  `,
})
class SelectHost {
  readonly options = signal(SPORTS);
  readonly value = signal('');
  readonly selectedOption = signal<AfFormOption | null>(null);
  readonly searchable = signal(false);
  readonly searchMode = signal<AfSelectSearchMode>('client');
  readonly loading = signal(false);
  readonly disabled = signal(false);
  readonly hasMore = signal(true);
  readonly values: string[] = [];
  readonly focus: boolean[] = [];
  readonly searches: string[] = [];
  readonly pages: AfSelectLoadMoreEvent[] = [];
}

describe('AfSelectDesktopComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll('[data-select-spec]').forEach((element) => element.remove());
  });

  const render = async (setup: (host: SelectHost) => void = () => undefined) => {
    await TestBed.configureTestingModule({ imports: [SelectHost] }).compileComponents();
    const fixture = TestBed.createComponent(SelectHost);
    const root = fixture.nativeElement as HTMLElement;
    // Sin estar en el documento, jsdom no mueve el foco.
    root.setAttribute('data-select-spec', '');
    document.body.appendChild(root);
    setup(fixture.componentInstance);
    fixture.detectChanges();

    const combobox = root.querySelector('[role="combobox"]') as HTMLElement;
    const searchbox = () => root.querySelector<HTMLInputElement>('[role="searchbox"]');
    const options = () => [...root.querySelectorAll<HTMLElement>('[role="option"]')];

    return {
      fixture,
      host: fixture.componentInstance,
      root,
      combobox,
      searchbox,
      options,
      labels: () => options().map((option) => option.textContent?.trim()),
      isOpen: () => combobox.getAttribute('aria-expanded') === 'true',
      active: () => {
        const id = (searchbox() ?? combobox).getAttribute('aria-activedescendant');
        return id ? document.getElementById(id)?.textContent?.trim() : null;
      },
      click: (element: HTMLElement) => {
        element.click();
        fixture.detectChanges();
      },
      press: (...keys: string[]) => {
        let last!: KeyboardEvent;
        for (const key of keys) {
          last = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
          (searchbox() ?? combobox).dispatchEvent(last);
          fixture.detectChanges();
        }
        return last;
      },
      search: (text: string) => {
        const input = searchbox() as HTMLInputElement;
        input.value = text;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      },
    };
  };

  it('names the combobox by its label and links the listbox while open', async () => {
    const { root, combobox, click, isOpen } = await render();
    const label = root.querySelector('label') as HTMLElement;

    expect(combobox.getAttribute('aria-labelledby')).toBe(label.id);
    expect(combobox.textContent?.trim()).toBe('Elegí uno');
    expect(isOpen()).toBe(false);
    expect(combobox.hasAttribute('aria-controls')).toBe(false);

    click(combobox);
    expect(isOpen()).toBe(true);
    expect(root.querySelector('[role="listbox"]')?.id).toBe(combobox.getAttribute('aria-controls'));

    click(combobox);
    expect(isOpen()).toBe(false);
  });

  it('emits the clicked option once and shows it even if the parent keeps its value', async () => {
    const { host, combobox, options, click, isOpen } = await render();

    click(combobox);
    click(options()[2]);
    expect(host.values).toEqual(['hockey']);
    expect(combobox.textContent?.trim()).toBe('Hockey');
    expect(isOpen()).toBe(false);

    click(combobox);
    expect(options()[2].getAttribute('aria-selected')).toBe('true');
    click(options()[2]);
    expect(host.values).toEqual(['hockey']);
  });

  it('does not choose a disabled option with the mouse or the keyboard', async () => {
    const { host, combobox, options, click, press, active, isOpen } = await render();

    click(combobox);
    click(options()[1]);
    expect(isOpen()).toBe(true);

    press('Home', 'ArrowDown');
    expect(active()).toBe('Rugby');
    press('Enter');
    expect(isOpen()).toBe(true);
    expect(host.values).toEqual([]);
  });

  it('opens, moves and chooses with the keyboard', async () => {
    const { host, press, active, isOpen } = await render();

    press('ArrowDown');
    expect(isOpen()).toBe(true);
    expect(active()).toBeNull();

    press('ArrowDown');
    expect(active()).toBe('Fútbol');
    press('End');
    expect(active()).toBe('Handball');
    press('Enter');
    expect(host.values).toEqual(['handball']);

    press(' ');
    expect(active()).toBe('Handball');
    press('Home', ' ');
    expect(host.values).toEqual(['handball', 'football']);

    press('ArrowUp', 'End', 'Tab');
    expect(host.values).toEqual(['handball', 'football', 'handball']);
    expect(isOpen()).toBe(false);
  });

  it('closes on Escape without reaching an outer dialog, and lets it pass once closed', async () => {
    const { root, press, isOpen } = await render();
    const outer = vi.fn();
    root.addEventListener('keydown', outer);

    press('ArrowDown');
    outer.mockClear();
    expect(press('Escape').defaultPrevented).toBe(true);
    expect(isOpen()).toBe(false);
    expect(outer).not.toHaveBeenCalled();

    press('Escape');
    expect(outer).toHaveBeenCalledOnce();
  });

  it('finds options by typing their label, spaces included', async () => {
    vi.useFakeTimers();
    const { host, press, active } = await render((select) =>
      select.options.set([
        { value: '1', label: 'Sub 15' },
        { value: '2', label: 'Sub 20' },
      ]),
    );

    press('s');
    expect(active()).toBe('Sub 15');
    press('u', 'b', ' ', '2');
    expect(active()).toBe('Sub 20');
    expect(host.values).toEqual([]);

    vi.advanceTimersByTime(600);
    press(' ');
    expect(host.values).toEqual(['2']);
  });

  it('treats an option with an empty value as a choice', async () => {
    const { combobox } = await render((host) =>
      host.options.set([{ value: '', label: 'Todos' }, ...SPORTS]),
    );

    expect(combobox.textContent?.trim()).toBe('Todos');
  });

  it('follows later value changes from the parent', async () => {
    const { fixture, host, combobox, options, click } = await render();
    click(combobox);
    click(options()[2]);

    host.value.set('football');
    fixture.detectChanges();
    expect(combobox.textContent?.trim()).toBe('Fútbol');
  });

  it('keeps one focus cycle while focus moves to the search box and back', async () => {
    const { host, root, combobox, searchbox, press, isOpen, fixture } = await render((select) =>
      select.searchable.set(true),
    );

    combobox.focus();
    press('ArrowDown');
    expect(document.activeElement).toBe(searchbox());
    press('Escape');
    expect(document.activeElement).toBe(combobox);
    expect(host.focus).toEqual([true]);

    press('ArrowDown');
    (root.querySelector('#after') as HTMLElement).focus();
    fixture.detectChanges();
    expect(isOpen()).toBe(false);
    expect(host.focus).toEqual([true, false]);
  });

  it('filters by label ignoring case and accents, and announces the count', async () => {
    const { host, root, combobox, labels, options, click, search, press } = await render((select) =>
      select.searchable.set(true),
    );
    click(combobox);

    search('FUTBOL');
    expect(labels()).toEqual(['Fútbol']);
    expect(root.querySelector('af-live-region')?.textContent).toContain('1 resultado disponible');

    search('xyz');
    expect(options()).toHaveLength(0);
    expect(root.querySelector('.af-select-desktop__empty')?.textContent?.trim()).toBe(
      'Sin resultados',
    );

    search('ball');
    press('ArrowDown', 'Enter');
    expect(host.values).toEqual(['handball']);
  });

  it('shows server results as they arrive instead of filtering them again', async () => {
    vi.useFakeTimers();
    const { host, fixture, combobox, labels, click, search } = await render((select) => {
      select.searchable.set(true);
      select.searchMode.set('server');
    });
    click(combobox);

    search('r');
    search('river');
    vi.advanceTimersByTime(300);
    expect(host.searches).toEqual(['river']);

    host.options.set([{ value: 'carp', label: 'Club Atlético' }]);
    fixture.detectChanges();
    expect(labels()).toEqual(['Club Atlético']);
  });

  it('keeps the label of a choice that is outside the loaded options', async () => {
    const { host, fixture, combobox, options, click } = await render((select) => {
      select.value.set('tennis');
      select.selectedOption.set({ value: 'tennis', label: 'Tenis' });
    });
    expect(combobox.textContent?.trim()).toBe('Tenis');

    click(combobox);
    expect(options()[0].textContent?.trim()).toBe('Tenis');
    click(options()[3]);

    host.options.set([]);
    fixture.detectChanges();
    expect(combobox.textContent?.trim()).toBe('Hockey');
  });

  it('does not open while loading or disabled', async () => {
    const { host, fixture, combobox, click, press, isOpen } = await render((select) =>
      select.loading.set(true),
    );
    click(combobox);
    press('ArrowDown');
    expect(isOpen()).toBe(false);
    expect(combobox.getAttribute('aria-busy')).toBe('true');

    host.loading.set(false);
    host.disabled.set(true);
    fixture.detectChanges();
    click(combobox);
    press('ArrowDown');
    expect(isOpen()).toBe(false);
    expect(combobox.hasAttribute('tabindex')).toBe(false);
    expect(combobox.getAttribute('aria-disabled')).toBe('true');
  });

  it('emits one load request per query and offset near the end of the list', async () => {
    const page = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ value: `${index}`, label: `Player ${index}` }));
    const { host, fixture, root, combobox, click, search } = await render((select) => {
      select.searchable.set(true);
      select.options.set(page(20));
    });
    click(combobox);
    search('player');

    const list = root.querySelector('.af-select-desktop__list') as HTMLElement;
    Object.defineProperties(list, {
      clientHeight: { value: 40 },
      scrollHeight: { value: 200 },
    });
    const scrollTo = (top: number) => {
      list.scrollTop = top;
      list.dispatchEvent(new Event('scroll'));
    };

    scrollTo(20);
    expect(host.pages).toEqual([]);
    scrollTo(160);
    scrollTo(160);
    expect(host.pages).toEqual([{ query: 'player', offset: 20 }]);

    host.options.set(page(40));
    fixture.detectChanges();
    scrollTo(160);
    expect(host.pages.at(-1)).toEqual({ query: 'player', offset: 40 });

    host.hasMore.set(false);
    fixture.detectChanges();
    scrollTo(160);
    expect(host.pages).toHaveLength(2);
  });
});
