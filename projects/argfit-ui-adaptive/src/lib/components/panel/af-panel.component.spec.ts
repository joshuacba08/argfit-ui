import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AfPlatformService, provideArgfitUi } from '@argfit-ui/core';

import { AfFieldsetComponent } from '../fieldset/af-fieldset.component';
import { AfScrollPanelComponent } from '../scroll-panel/af-scroll-panel.component';
import { AfPanelComponent } from './af-panel.component';

@Component({
  imports: [AfPanelComponent, AfFieldsetComponent, AfScrollPanelComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <af-panel heading="Convocatoria">
      <af-fieldset legend="Jugadores">
        <af-scroll-panel ariaLabel="Lista de jugadores">
          <button type="button" (click)="clicks.update(increment)">Seleccionar</button>
        </af-scroll-panel>
      </af-fieldset>
    </af-panel>
  `,
})
class ProjectionHost {
  readonly clicks = signal(0);
  readonly increment = (count: number) => count + 1;
}

describe('Adaptive surface content projection', () => {
  it.each(['mobile', 'desktop'] as const)('preserves nested interactive content starting in %s', async (initial) => {
    await TestBed.configureTestingModule({
      imports: [ProjectionHost],
      providers: [provideArgfitUi({ platform: initial })],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProjectionHost);
    const platform = TestBed.inject(AfPlatformService);
    const root = fixture.nativeElement as HTMLElement;

    for (const mode of [initial, initial === 'mobile' ? 'desktop' : 'mobile'] as const) {
      platform.setPreference(mode);
      fixture.detectChanges();

      const selector = `af-panel-${mode} af-fieldset-${mode} af-scroll-panel-${mode} button`;
      const button = root.querySelector<HTMLButtonElement>(selector);
      expect(root.querySelectorAll('button')).toHaveLength(1);
      expect(button?.textContent).toBe('Seleccionar');
      button?.click();
    }
    expect(fixture.componentInstance.clicks()).toBe(2);
  });
});
