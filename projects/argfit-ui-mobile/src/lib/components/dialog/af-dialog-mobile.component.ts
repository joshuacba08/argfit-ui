import { captureMobileFocus } from '../../overlays/af-mobile-focus';
import { AfMobileSheetHandleComponent } from '../../overlays/af-mobile-sheet-handle.component';
import { AfMobileViewportDirective } from '../../overlays/af-mobile-viewport.directive';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    input,
    output,
    PLATFORM_ID,
    signal,
    ViewEncapsulation,
} from '@angular/core';

import type {
    AfDialogMobilePresentation,
    AfDialogSize,
    AfDialogTone,
  AfIconName,
  AfIconTone,
} from '@argfit-ui/core';
import { afLockBodyScroll } from '@argfit-ui/core';
import {
    AfEscapeKeyDirective,
    AfFocusInitialDirective,
    AfFocusTrapDirective,
  AfIconComponent,
} from '@argfit-ui/primitives';

let nextAfMobileDialogId = 0;

@Component({
  selector: 'af-dialog-mobile',
  imports: [AfMobileSheetHandleComponent, AfMobileViewportDirective, AfEscapeKeyDirective, AfFocusTrapDirective, AfFocusInitialDirective, AfIconComponent],
  templateUrl: './af-dialog-mobile.component.html',
  styleUrl: './af-dialog-mobile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-dialog-mobile',
    '[attr.data-open]': 'open() ? "" : null',
    '[attr.data-presentation]': 'presentation()',
  },
})
export class AfDialogMobileComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly open = input(false, { transform: booleanAttribute });
  readonly title = input<string | undefined>(undefined);
  readonly description = input<string | undefined>(undefined);
  readonly size = input<AfDialogSize>('md');
  readonly tone = input<AfDialogTone>('neutral');
  readonly presentation = input<AfDialogMobilePresentation>('sheet');
  readonly sheetHeights = input<readonly number[]>([]);
  readonly dismissible = input(true, { transform: booleanAttribute });
  readonly closeOnBackdrop = input(true, { transform: booleanAttribute });
  readonly closeOnEscape = input(true, { transform: booleanAttribute });
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly ariaDescribedBy = input<string | undefined>(undefined);
  readonly closeLabel = input<string>('Cerrar');

  readonly openChange = output<boolean>();
  readonly opened = output<void>();
  readonly closed = output<void>();
  readonly backdropPress = output<void>();
  readonly escapePress = output<KeyboardEvent>();

  protected readonly id = ++nextAfMobileDialogId;
  protected readonly titleId = `af-dialog-mobile-${this.id}-title`;
  protected readonly descriptionId = `af-dialog-mobile-${this.id}-desc`;

  protected readonly role = computed<'dialog' | 'alertdialog'>(() =>
    this.tone() === 'danger' ? 'alertdialog' : 'dialog',
  );

  protected readonly toneIconName = computed<AfIconName | null>(() => {
    switch (this.tone()) {
      case 'danger':
        return 'circle-alert';
      case 'info':
        return 'info';
      case 'success':
        return 'check';
      case 'neutral':
        return null;
    }
  });

  protected readonly toneIconTone = computed<AfIconTone>(() => {
    switch (this.tone()) {
      case 'danger':
        return 'danger';
      case 'success':
        return 'success';
      case 'info':
      case 'neutral':
        return 'primary';
    }
  });

  protected readonly labelledBy = computed<string | null>(() => {
    if (this.ariaLabel()) {
      return null;
    }
    return this.title() ? this.titleId : null;
  });

  protected readonly describedBy = computed<string | null>(() => {
    if (this.ariaDescribedBy()) {
      return this.ariaDescribedBy() ?? null;
    }
    return this.description() ? this.descriptionId : null;
  });

  private previousActiveElement: HTMLElement | null = null;
  private releaseBodyScroll: (() => void) | null = null;
  private readonly wasOpen = signal(false);

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const previously = this.wasOpen();
      if (isOpen === previously) {
        return;
      }
      this.wasOpen.set(isOpen);
      if (isOpen) {
        this.handleOpen();
      } else {
        this.handleClose();
      }
    });
  }

  ngOnDestroy(): void {
    if (this.wasOpen()) {
      this.unlockBodyScroll();
      this.restoreFocus();
    }
  }

  /** A click ends on the backdrop even if the press (a text selection) began inside. */
  private pressStartedInside = false;

  protected onBackdropPointerDown(event: MouseEvent): void {
    this.pressStartedInside = event.target !== event.currentTarget;
  }

  protected onBackdropClick(event: MouseEvent): void {
    const startedInside = this.pressStartedInside;
    this.pressStartedInside = false;
    if (startedInside || event.target !== event.currentTarget) {
      return;
    }
    this.backdropPress.emit();
    if (!this.dismissible() || !this.closeOnBackdrop()) {
      return;
    }
    this.requestClose();
  }

  protected onEscape(event: KeyboardEvent): void {
    this.escapePress.emit(event);
    // The overlay is modal: a locked one must not hand Escape to the one behind it.
    event.stopPropagation();

    if (!this.dismissible() || !this.closeOnEscape()) {
      return;
    }

    this.requestClose();
  }

  protected onCloseButton(): void {
    this.requestClose();
  }

  private requestClose(): void {
    this.openChange.emit(false);
  }

  private handleOpen(): void {
    if (this.isBrowser) {
      this.previousActiveElement = captureMobileFocus(this.document, this.hostRef.nativeElement);
      this.lockBodyScroll();
    }
    this.opened.emit();
  }

  private handleClose(): void {
    if (this.isBrowser) {
      this.unlockBodyScroll();
      this.restoreFocus();
    }
    this.closed.emit();
  }

  private lockBodyScroll(): void {
    this.releaseBodyScroll ??= afLockBodyScroll(this.document);
  }

  private unlockBodyScroll(): void {
    this.releaseBodyScroll?.();
    this.releaseBodyScroll = null;
  }

  private restoreFocus(): void {
    const target = this.previousActiveElement;
    this.previousActiveElement = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  }
}
