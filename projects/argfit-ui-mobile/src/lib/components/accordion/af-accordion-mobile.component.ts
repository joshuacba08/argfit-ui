import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import type { AfAccordionDensity, AfAccordionItem } from '@argfit-ui/core';
import { AfAccordionBehavior, AfIconComponent } from '@argfit-ui/primitives';

import { AfBadgeMobileComponent } from '../badge/af-badge-mobile.component';

@Component({
  selector: 'af-accordion-mobile',
  imports: [
    AccordionGroup,
    AccordionTrigger,
    AccordionPanel,
    AccordionContent,
    AfBadgeMobileComponent,
    AfIconComponent,
    NgTemplateOutlet,
  ],
  templateUrl: './af-accordion-mobile.component.html',
  styleUrl: './af-accordion-mobile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-accordion-mobile',
    '[attr.data-density]': 'density()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
})
export class AfAccordionMobileComponent extends AfAccordionBehavior {
  readonly items = input<readonly AfAccordionItem[]>([]);
  readonly density = input<AfAccordionDensity>('comfortable');
  readonly ariaLabel = input('Accordion');
}
