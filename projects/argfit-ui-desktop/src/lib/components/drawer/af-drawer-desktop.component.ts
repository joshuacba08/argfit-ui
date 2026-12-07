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

import {
  type AfDrawerPlacement,
  type AfDrawerSize,
  type AfDrawerTone,
} from '@argfit-ui/core';
import { afLockBodyScroll } from '@argfit-ui/core';
import {
  AfEscapeKeyDirective,
  AfFocusInitialDirective,
  AfFocusTrapDirective,
} from '@argfit-ui/primitives';

@Component({
  selector: 'af-drawer-desktop',
  imports: [AfEscapeKeyDirective, AfFocusInitialDirective, AfFocusTrapDirective],
  templateUrl: './af-drawer-desktop.component.html',
  styleUrl: './af-drawer-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-drawer-desktop',
    '[attr.data-open]': 'open() ? "" : null',
  },
})
export class AfDrawerDesktopComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly open = input(false, { transform: booleanAttribute });
  readonly title = input<string | undefined>(undefined);
  readonly description = input<string | undefined>(undefined);
  readonly placement = input<AfDrawerPlacement>('end');
  readonly size = input<AfDrawerSize>('md');
  readonly tone = input<AfDrawerTone>('neutral');
  readonly dismissible = input(true, { transform: booleanAttribute });
  readonly closeOnBackdrop = input(true, { transform: booleanAttribute });
  readonly closeOnEscape = input(true, { transform: booleanAttribute });
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly ariaDescribedBy = input<string | undefined>(undefined);
  readonly closeLabel = input('Cerrar panel');

  readonly openChange = output<boolean>();
  readonly opened = output<void>();
  readonly closed = output<void>();
  readonly backdropPress = output<void>();
  readonly escapePress = output<KeyboardEvent>();

  protected readonly id = nextAfDesktopDrawerId++;
  protected readonly titleId = `af-drawer-desktop-${this.id}-title`;
  protected readonly descriptionId = `af-drawer-desktop-${this.id}-desc`;
  protected readonly labelledBy = computed<string | null>(() => (this.ariaLabel() ? null : this.title() ? this.titleId : null));
  protected readonly describedBy = computed<string | null>(() => {
    if (this.ariaDescribedBy()) {
      return this.ariaDescribedBy() ?? null;
    }
    return this.description() ? this.descriptionId : null;
  });

  private readonly wasOpen = signal(false);
  private previousActiveElement: HTMLElement | null = null;
  private releaseBodyScroll: (() => void) | null = null;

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
      this.previousActiveElement = (this.document.activeElement as HTMLElement | null) ?? null;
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

    if (
      target &&
      typeof target.focus === 'function' &&
      this.document.contains(target) &&
      !this.hostRef.nativeElement.contains(target)
    ) {
      target.focus();
    }
  }
}

let nextAfDesktopDrawerId = 1;
