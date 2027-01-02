import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { tablerChevronRight } from '@ng-icons/tabler-icons';
import type { AfAccordionDensity, AfAccordionItem } from '@argfit-ui/core';
import { AfAccordionBehavior, AfIconComponent } from '@argfit-ui/primitives';

import { AfBadgeDesktopComponent } from '../badge/af-badge-desktop.component';

@Component({
  selector: 'af-accordion-desktop',
  imports: [
    AccordionGroup,
    AccordionTrigger,
    AccordionPanel,
    AccordionContent,
    AfBadgeDesktopComponent,
    AfIconComponent,
    NgIcon,
    NgTemplateOutlet,
  ],
  templateUrl: './af-accordion-desktop.component.html',
  styleUrl: './af-accordion-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-accordion-desktop',
    '[attr.data-density]': 'density()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfAccordionDesktopComponent extends AfAccordionBehavior {
  protected readonly chevron = tablerChevronRight;

  readonly items = input<readonly AfAccordionItem[]>([]);
  readonly density = input<AfAccordionDensity>('comfortable');
  readonly ariaLabel = input('Accordion');
}
