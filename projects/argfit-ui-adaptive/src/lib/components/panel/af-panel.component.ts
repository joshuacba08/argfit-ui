import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { AfPlatformService, type AfSectionDensity, type AfSurfaceTone } from '@argfit-ui/core';
import { AfPanelDesktopComponent } from '@argfit-ui/desktop';
import { AfPanelMobileComponent } from '@argfit-ui/mobile';

@Component({
  selector: 'af-panel',
  imports: [AfPanelDesktopComponent, AfPanelMobileComponent, NgTemplateOutlet],
  templateUrl: './af-panel.component.html',
  styleUrl: './af-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AfPanelComponent {
  private readonly platform = inject(AfPlatformService);

  readonly heading = input<string | undefined>(undefined);
  readonly eyebrow = input<string | undefined>(undefined);
  readonly description = input<string | undefined>(undefined);
  readonly density = input<AfSectionDensity>('comfortable');
  readonly tone = input<AfSurfaceTone>('neutral');

  protected readonly isMobile = this.platform.isMobile;
}
