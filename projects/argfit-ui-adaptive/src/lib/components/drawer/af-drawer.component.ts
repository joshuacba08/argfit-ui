import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import {
  AfPlatformService,
  type AfDrawerPlacement,
  type AfDrawerSize,
  type AfDrawerTone,
} from '@argfit-ui/core';
import { AfDrawerDesktopComponent } from '@argfit-ui/desktop';
import { AfDrawerMobileComponent } from '@argfit-ui/mobile';

@Component({
  selector: 'af-drawer',
  imports: [AfDrawerDesktopComponent, AfDrawerMobileComponent, NgTemplateOutlet],
  templateUrl: './af-drawer.component.html',
  styleUrl: './af-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AfDrawerComponent {
  private readonly platform = inject(AfPlatformService);

  /** Controls visibility. The component never closes itself: apply `openChange` to this value. */
  readonly open = input(false, { transform: booleanAttribute });
  /** Mobile bottom sheet heights as fractions of the visible viewport. The smallest opens first. */
  readonly sheetHeights = input<readonly number[]>([]);
  /** Visible heading; it also names the overlay for assistive technology. */
  readonly title = input<string | undefined>(undefined);
  /** Supporting text announced with the overlay. */
  readonly description = input<string | undefined>(undefined);
  /** Edge the drawer slides from. */
  readonly placement = input<AfDrawerPlacement>('end');
  /** Panel size. */
  readonly size = input<AfDrawerSize>('md');
  /** Visual intent. In a dialog, `danger` also announces it as an `alertdialog`. */
  readonly tone = input<AfDrawerTone>('neutral');
  /** Shows the close button and allows closing with the backdrop or Escape. Set to false while an action cannot be interrupted. */
  readonly dismissible = input(true, { transform: booleanAttribute });
  /** Whether a press on the backdrop requests closing. */
  readonly closeOnBackdrop = input(true, { transform: booleanAttribute });
  /** Whether Escape requests closing. */
  readonly closeOnEscape = input(true, { transform: booleanAttribute });
  /** Accessible name when there is no `title`. */
  readonly ariaLabel = input<string | undefined>(undefined);
  /** Id of the element that describes the overlay, replacing `description`. */
  readonly ariaDescribedBy = input<string | undefined>(undefined);
  /** Accessible name of the close button. */
  readonly closeLabel = input('Cerrar panel');

  /** Asks the application to change `open`. */
  readonly openChange = output<boolean>();
  /** Emitted after opening. */
  readonly opened = output<void>();
  /** Emitted after closing. */
  readonly closed = output<void>();
  /** The backdrop was pressed, even when it does not close. */
  readonly backdropPress = output<void>();
  /** Escape was pressed, even when it does not close. */
  readonly escapePress = output<KeyboardEvent>();

  protected readonly isMobile = this.platform.isMobile;

  protected onOpenChange(next: boolean): void {
    this.openChange.emit(next);
  }

  protected onOpened(): void {
    this.opened.emit();
  }

  protected onClosed(): void {
    this.closed.emit();
  }

  protected onBackdropPress(): void {
    this.backdropPress.emit();
  }

  protected onEscapePress(event: KeyboardEvent): void {
    this.escapePress.emit(event);
  }
}
