import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';

import {
  AfThemeService,
  type AfButtonIconPosition,
  type AfButtonSize,
  type AfButtonType,
  type AfButtonVariant,
  type AfIconName,
} from '@argfit-ui/core';
import { AfButtonFeedbackDirective, AfIconComponent } from '@argfit-ui/primitives';

import { AF_DESKTOP_BASE_STYLES } from '../../providers/af-desktop-base-styles';

@Component({
  selector: 'af-button-desktop',
  imports: [AfButtonFeedbackDirective, AfIconComponent],
  templateUrl: './af-button-desktop.component.html',
  styleUrl: './af-button-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.af-button-host-full]': 'fullWidth()',
  },
})
export class AfButtonDesktopComponent {
  readonly variant = input<AfButtonVariant>('primary');
  readonly size = input<AfButtonSize>('md');
  readonly type = input<AfButtonType>('button');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly fullWidth = input(false, { transform: booleanAttribute });
  readonly icon = input<AfIconName | null>(null);
  readonly iconPosition = input<AfButtonIconPosition>('start');
  readonly label = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly pressed = output<MouseEvent>();

  constructor() {
    inject(AfThemeService);
    inject(AF_DESKTOP_BASE_STYLES);
  }

  protected onClick(event: MouseEvent): void {
    if (this.disabled() || this.loading()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    this.pressed.emit(event);
  }
}
