import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
    AfPlatformService,
    provideArgfitUi,
    type AfAccordionChange,
    type AfAccordionExpandedIds,
    type AfAccordionItem,
} from '@argfit-ui/core';

import { AfAccordionPanelDirective } from './af-accordion-panel.directive';
import { AfAccordionComponent } from './af-accordion.component';

@Component({
  imports: [AfAccordionComponent, AfAccordionPanelDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <af-accordion
      [items]="items()"
      [expandedIds]="expandedIds()"
      [multiple]="multiple()"
      [disabled]="disabled()"
      ariaLabel="Athlete accordion"
      (expandedChange)="accept() && expandedIds.set($event)"
      (itemToggle)="changes.set([...changes(), $event])"
    >
      <ng-template afAccordionPanel="evaluation" let-item>
        <article class="accordion-panel">{{ item.label }} panel</article>
      </ng-template>

      <ng-template afAccordionPanel="readiness" let-item>
        <article class="accordion-panel">{{ item.label }} panel</article>
      </ng-template>
    </af-accordion>
  `,
})
class AdaptiveAccordionHostComponent {
  readonly items = signal<readonly AfAccordionItem[]>([
    {
      id: 'evaluation',
      label: 'Evaluacion',
      description: 'Screening inicial',
      meta: '12 campos',
      badge: { label: 'Core', tone: 'accent' },
    },
    {
      id: 'readiness',
      label: 'Readiness',
      description: 'Disponibilidad de sesion',
    },
    {
      id: 'history',
      label: 'Historial',
      description: 'Bloque deshabilitado',
      disabled: true,
    },
  ]);
  readonly expandedIds = signal<AfAccordionExpandedIds>(['evaluation']);
  readonly multiple = signal(false);
  readonly disabled = signal(false);
  readonly accept = signal(true);
  readonly changes = signal<readonly AfAccordionChange[]>([]);
}

describe('AfAccordionComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders desktop accordion and supports keyboard toggle', async () => {
    await TestBed.configureTestingModule({
      imports: [AdaptiveAccordionHostComponent],
      providers: [provideArgfitUi({ platform: 'desktop' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdaptiveAccordionHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('af-accordion-desktop')).not.toBeNull();
    expect(root.querySelector('af-accordion-mobile')).toBeNull();
    expect(root.querySelector('.accordion-panel')?.textContent).toContain('Evaluacion');

    const headerButtons = root.querySelectorAll('.af-accordion-desktop__header-button');
    const evaluationButton = headerButtons[0] as HTMLButtonElement;
    evaluationButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();

    const readinessButton = headerButtons[1] as HTMLButtonElement;
    readinessButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.expandedIds()).toEqual(['readiness']);
    expect(fixture.componentInstance.changes()).toContainEqual(
      expect.objectContaining({ expanded: true, index: 1 }),
    );
    expect(root.querySelector('.accordion-panel')?.textContent).toContain('Readiness');
  });

  it('renders mobile accordion and supports multiple expansion', async () => {
    await TestBed.configureTestingModule({
      imports: [AdaptiveAccordionHostComponent],
      providers: [provideArgfitUi({ platform: 'mobile' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdaptiveAccordionHostComponent);
    fixture.componentInstance.multiple.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('af-accordion-mobile')).not.toBeNull();
    expect(root.querySelector('af-accordion-desktop')).toBeNull();

    const headerButtons = root.querySelectorAll('.af-accordion-mobile__header-button');
    (headerButtons[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.expandedIds()).toEqual(['evaluation', 'readiness']);
    expect(root.querySelectorAll('.accordion-panel').length).toBe(2);
  });

  for (const platform of ['desktop', 'mobile'] as const) {
    function createAccordion() {
      TestBed.configureTestingModule({
        imports: [AdaptiveAccordionHostComponent],
        providers: [provideArgfitUi({ platform })],
      });
      const fixture = TestBed.createComponent(AdaptiveAccordionHostComponent);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      return { fixture, host: fixture.componentInstance, root };
    }

    it(platform + ' keeps the same decorative NgIcon when a section toggles', async () => {
      const { fixture, root } = createAccordion();
      await fixture.whenStable();
      const button = root.querySelector('button')!;
      const chevron = button.querySelector('ng-icon[class$="__chevron"]');
      expect(chevron?.getAttribute('aria-hidden')).toBe('true');
      expect(chevron?.querySelector('svg')).not.toBeNull();
      button.click();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.querySelector('ng-icon[class$="__chevron"]')).toBe(chevron);
    });

    it(platform + ' links every header to a stable region across reorders and platform changes', async () => {
      const { fixture, host, root } = createAccordion();
      await fixture.whenStable();
      const checkLinks = () => {
        expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Athlete accordion');
        const buttons = Array.from(root.querySelectorAll('h3 button'));
        expect(buttons).toHaveLength(3);
        expect(new Set(buttons.map(b => b.id)).size).toBe(3);
        for (const button of buttons) {
          const panel = document.getElementById(button.getAttribute('aria-controls')!);
          expect(panel?.getAttribute('role')).toBe('region');
          expect(panel?.getAttribute('aria-labelledby')).toBe(button.id);
          const closed = button.getAttribute('aria-expanded') === 'false';
          expect(panel?.hidden).toBe(closed);
          expect(panel?.hasAttribute('inert')).toBe(closed);
          if (closed) expect(panel?.textContent?.trim()).toBe('');
        }
      };
      checkLinks();
      const id = root.querySelector('button')!.id;
      host.items.update(items => [...items].reverse());
      fixture.detectChanges();
      await fixture.whenStable();
      expect(root.querySelectorAll('button')[2].id).toBe(id);
      checkLinks();
      TestBed.inject(AfPlatformService).setPreference(platform === 'mobile' ? 'desktop' : 'mobile');
      fixture.detectChanges();
      await fixture.whenStable();
      checkLinks();
      expect(host.changes()).toEqual([]);
      expect(root.querySelector('.accordion-panel')?.textContent).toContain('Evaluacion');
    });

    it(platform + ' keeps rejected proposals controlled and emits once per activation', async () => {
      const { fixture, host, root } = createAccordion();
      host.accept.set(false);
      await fixture.whenStable();
      const [first, second, disabled] = root.querySelectorAll('button');
      expect(disabled.disabled).toBe(true);
      disabled.click();
      expect(host.changes()).toHaveLength(0);
      for (let i = 1; i <= 2; i++) {
        second.click();
        fixture.detectChanges();
        await fixture.whenStable();
        expect(host.changes()).toHaveLength(i);
        expect(host.changes().at(-1)?.expandedIds).toEqual(['readiness']);
        expect(first.getAttribute('aria-expanded')).toBe('true');
        expect(second.getAttribute('aria-expanded')).toBe('false');
      }
      host.expandedIds.set(['readiness']);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(second.getAttribute('aria-expanded')).toBe('true');
      expect(host.changes()).toHaveLength(2);
      host.disabled.set(true);
      fixture.detectChanges();
      expect(second.disabled).toBe(true);
      second.click();
      expect(host.changes()).toHaveLength(2);
    });

    it(platform + ' skips disabled headers, wraps and collapses with Space', async () => {
      const { fixture, host, root } = createAccordion();
      await fixture.whenStable();
      const [first, second] = root.querySelectorAll('button');
      const press = async (key: string, expected: HTMLButtonElement) => {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(document.activeElement).toBe(expected);
      };
      first.focus();
      await press('ArrowUp', second);
      await press('ArrowDown', first);
      await press('End', second);
      await press('Home', first);
      expect(host.changes()).toHaveLength(0);
      await press(' ', first);
      expect(host.expandedIds()).toEqual([]);
      expect(host.changes()).toHaveLength(1);
      expect(root.querySelector('.accordion-panel')).toBeNull();
    });
  }
});
