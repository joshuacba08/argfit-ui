import {
  afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef,
  inject, input, linkedSignal, output,
} from '@angular/core';
import { GestureController } from '@ionic/angular';
import { AfIconComponent } from '@argfit-ui/primitives';

/** The panel owns size, the application owns visibility. Only the handle claims vertical gestures. */
@Component({
  selector: 'af-mobile-sheet-handle',
  imports: [AfIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (steps().length > 1) {
      <button type="button" [attr.aria-label]="atTop() ? 'Reducir panel' : 'Ampliar panel'"
        (click)="toggle($event)">
        <af-icon name="chevron-up" [class.expanded]="atTop()" size="sm" decorative />
      </button>
    } @else if (dismissible()) {
      <span aria-hidden="true"></span>
    }
  `,
  styles: `
    :host { display: grid; place-items: center; align-self: center; flex: none;
      touch-action: none; user-select: none; cursor: grab; min-width: 5rem; }
    :host:empty { display: none; }
    :host:active { cursor: grabbing; }
    button, span { display: grid; width: 100%; place-items: center; }
    span { height: 1.75rem; }
    span::before, button::before { content: ''; width: 2.5rem; height: var(--af-space-1);
      border-radius: var(--af-radius-pill); background: var(--af-border-strong, var(--af-border)); }
    button { min-height: 44px; align-content: center; gap: var(--af-space-1);
      border: none; background: transparent; color: var(--af-text-muted);
      border-radius: var(--af-radius-md); cursor: inherit; }
    af-icon { display: inline-flex; }
    af-icon.expanded { transform: rotate(180deg); }
    @media (prefers-reduced-motion: no-preference) {
      af-icon { transition: transform var(--af-duration-normal) var(--af-motion-ease); }
      button { transition: background-color var(--af-duration-fast), color var(--af-duration-fast); }
    }
    button:hover, button:focus-visible { color: var(--af-primary); background: var(--af-bg-interactive); }
    button:focus-visible { outline: none; box-shadow: var(--af-focus-ring); }
  `,
})
export class AfMobileSheetHandleComponent {
  private readonly gestures = inject(GestureController);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroy = inject(DestroyRef);
  readonly panel = input.required<HTMLElement>();
  readonly heights = input<readonly number[]>([]);
  readonly dismissible = input(true);
  readonly dismiss = output<void>();
  readonly steps = computed(() =>
    [...new Set(this.heights().filter(value => value > 0 && value <= 1))].sort((a, b) => a - b),
  );
  private readonly index = linkedSignal({ source: this.steps, computation: () => 0 });
  readonly atTop = computed(() => this.index() === this.steps().length - 1);
  private ignoreClickUntil = 0;

  constructor() {
    effect(() => {
      const step = this.steps()[this.index()];
      const panel = this.panel();
      if (step) panel.style.setProperty('--af-sheet-height', step * 100 + '%');
      else panel.style.removeProperty('--af-sheet-height');
      panel.toggleAttribute('data-sized', !!step);
    });

    afterNextRender(() => {
      const panel = this.panel();
      let start = 0;
      let limit = 0;
      const reset = () => {
        panel.removeAttribute('data-dragging');
        panel.style.removeProperty('--af-sheet-drag-height');
        panel.style.removeProperty('--af-sheet-offset');
      };
      const gesture = this.gestures.create({
        el: this.host,
        gestureName: 'af-sheet',
        direction: 'y',
        threshold: 6,
        canStart: () => this.dismissible() || this.steps().length > 1,
        onStart: () => {
          start = panel.offsetHeight;
          limit = panel.parentElement?.clientHeight || start;
          panel.toggleAttribute('data-dragging', true);
        },
        onMove: ({ deltaY }) => {
          const max = (this.steps().at(-1) ?? 0) * limit;
          const offset = Math.max(0, deltaY);
          panel.style.setProperty('--af-sheet-offset', (this.dismissible() ? offset : offset * 0.25) + 'px');
          if (deltaY < 0 && max > start) {
            panel.style.setProperty('--af-sheet-drag-height', Math.min(max, start - deltaY) + 'px');
          } else {
            panel.style.removeProperty('--af-sheet-drag-height');
          }
        },
        onEnd: ({ deltaY, event }) => {
          reset();
          this.ignoreClickUntil = Date.now() + 400;
          if (event.type.endsWith('cancel') || Math.abs(deltaY) < 32) return;
          if (deltaY < 0) this.index.update(i => Math.min(i + 1, Math.max(0, this.steps().length - 1)));
          else if (this.index() > 0) this.index.update(i => i - 1);
          else if (this.dismissible() && deltaY >= Math.min(96, Math.max(48, start * 0.2))) this.dismiss.emit();
        },
      });
      gesture.enable();
      this.destroy.onDestroy(() => {
        gesture.destroy();
        reset();
        panel.style.removeProperty('--af-sheet-height');
        panel.removeAttribute('data-sized');
      });
    });
  }

  toggle(event: MouseEvent) {
    // A completed pointer drag may synthesize a click. Keyboard activation has detail zero.
    if (event.detail && Date.now() < this.ignoreClickUntil) return;
    this.index.update(i => this.atTop() ? 0 : i + 1);
  }
}
