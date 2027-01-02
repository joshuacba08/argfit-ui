import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  contentChild,
  input,
  ViewEncapsulation,
} from '@angular/core';

import { AfIconComponent } from '@argfit-ui/primitives';
import type { AfFieldDensity, AfFieldLabelMode, AfFieldState, AfIconName } from '@argfit-ui/core';

import { AfFieldComponent } from '../field/af-field.component';
import {
  AfIconFieldPrefixDirective,
  AfIconFieldControlDirective,
  AfIconFieldSuffixDirective,
} from './af-icon-field-slots.directive';

@Component({
  selector: 'af-icon-field',
  imports: [AfFieldComponent, AfIconComponent],
  templateUrl: './af-icon-field.component.html',
  encapsulation: ViewEncapsulation.None,
  styleUrl: './af-icon-field.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'af-icon-field',
  },
})
export class AfIconFieldComponent {
  /** A projected prefix takes precedence over this decorative icon. */
  readonly prefixIcon = input<AfIconName>();
  readonly label = input<string | undefined>(undefined);
  readonly helperText = input<string | undefined>(undefined);
  readonly errorText = input<string | undefined>(undefined);
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly density = input<AfFieldDensity>('comfortable');
  readonly labelMode = input<AfFieldLabelMode>('stacked');
  readonly state = input<AfFieldState>('default');
  readonly inputId = input<string | undefined>(undefined);

  protected readonly prefix = contentChild(AfIconFieldPrefixDirective);
  protected readonly control = contentChild(AfIconFieldControlDirective);
  protected readonly suffix = contentChild(AfIconFieldSuffixDirective);
}
