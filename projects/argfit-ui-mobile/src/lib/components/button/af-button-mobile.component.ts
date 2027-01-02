import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';
import { IonButton, IonSpinner } from '@ionic/angular';

import {
  AfThemeService,
  type AfButtonHaptic,
  type AfButtonIconPosition,
  type AfButtonSize,
  type AfButtonType,
  type AfButtonVariant,
  type AfIconName,
} from '@argfit-ui/core';
import { AfButtonFeedbackDirective, AfIconComponent } from '@argfit-ui/primitives';

let nextAfMobileButtonId = 0;

@Component({
  selector: 'af-button-mobile',
  imports: [AfButtonFeedbackDirective, AfIconComponent, IonButton, IonSpinner],
  templateUrl: './af-button-mobile.component.html',
  styleUrl: './af-button-mobile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.af-button-host-full]': 'fullWidth()',
  },
})
export class AfButtonMobileComponent {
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
  /** Opt-in mobile feedback on an enabled button press. */
  readonly haptic = input<AfButtonHaptic>(false);
  readonly pressed = output<MouseEvent>();

  protected readonly contentId = `af-button-mobile-content-${nextAfMobileButtonId++}`;

  constructor() {
    inject(AfThemeService);
  }

  protected onClick(event: MouseEvent): void {
    if (this.disabled() || this.loading()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    // WebKit does not focus tapped buttons. Give an opening overlay a return target.
    const host = event.currentTarget as HTMLElement | null;
    if (host && host.ownerDocument.activeElement !== host) {
      host.shadowRoot?.querySelector('button')?.focus({ preventScroll: true });
    }

    const feedback = this.haptic();
    if (feedback) void this.vibrate(feedback);
    this.pressed.emit(event);
  }

  private async vibrate(feedback: AfButtonHaptic): Promise<void> {
    try {
      if (typeof feedback === 'function') await feedback();
      else if (typeof navigator !== 'undefined') navigator.vibrate?.(10);
    } catch {
      // A missing bridge or denied vibration must never prevent the action.
    }
  }
}
