import { DOCUMENT } from '@angular/common';
import {
    afterRenderEffect,
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    inject,
    input,
    linkedSignal,
    output,
    signal,
    viewChild,
    ViewEncapsulation,
} from '@angular/core';

import type { AfIconName, AfInputSize, AfInputTone } from '@argfit-ui/core';
import { AfIconComponent, AfLiveRegionComponent } from '@argfit-ui/primitives';

import { AF_DESKTOP_BASE_STYLES } from '../../providers/af-desktop-base-styles';
import { afPasswordStrength } from './af-password-strength';

let nextAfDesktopPasswordId = 0;

/** Separación entre el campo y el panel, y margen contra el borde de la ventana. */
const PANEL_GAP = 4;
const VIEWPORT_MARGIN = 8;

@Component({
  selector: 'af-password-desktop',
  imports: [AfIconComponent, AfLiveRegionComponent],
  templateUrl: './af-password-desktop.component.html',
  styleUrl: './af-password-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-password-desktop',
    '[attr.data-size]': 'size()',
    '[attr.data-tone]': 'effectiveTone()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-readonly]': 'readonly() ? "" : null',
    '[attr.data-visible]': 'passwordVisible() ? "" : null',
  },
})
export class AfPasswordDesktopComponent {
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly defaultInputId = `af-password-desktop-${++nextAfDesktopPasswordId}`;

  readonly value = input<string>('');
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly error = input<string | undefined>(undefined);
  readonly size = input<AfInputSize>('md');
  readonly tone = input<AfInputTone>('neutral');
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly autocomplete = input<string | undefined>(undefined);
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);
  readonly feedback = input(false, { transform: booleanAttribute });
  readonly revealLabel = input('Mostrar contrasena');
  readonly hideLabel = input('Ocultar contrasena');
  readonly promptLabel = input('Ingresa una contrasena');
  readonly weakLabel = input('Debil');
  readonly mediumLabel = input('Media');
  readonly strongLabel = input('Fuerte');

  readonly valueChange = output<string>();
  readonly focusChange = output<boolean>();

  protected readonly passwordVisible = signal(false);
  private readonly focused = signal(false);
  /** Lo tecleado manda sobre `value` aunque quien consume no lo devuelva. */
  private readonly currentValue = linkedSignal(() => this.value());
  private readonly fieldRef = viewChild.required<ElementRef<HTMLElement>>('field');
  private readonly strengthPanelRef = viewChild<ElementRef<HTMLElement>>('strengthPanel');

  protected readonly strength = computed(() => afPasswordStrength(this.currentValue()));
  protected readonly strengthOpen = computed(
    () => this.feedback() && this.focused() && !this.disabled(),
  );
  protected readonly strengthLabel = computed(() => {
    switch (this.strength()) {
      case 'weak':
        return this.weakLabel();
      case 'medium':
        return this.mediumLabel();
      case 'strong':
        return this.strongLabel();
      default:
        return this.promptLabel();
    }
  });
  /** Solo se anuncia el nivel: la etiqueta inicial ya la cubre el nombre del campo. */
  protected readonly strengthAnnouncement = computed(() =>
    this.strengthOpen() && this.strength() ? this.strengthLabel() : '',
  );
  protected readonly resolvedInputId = computed(() => this.inputId() ?? this.defaultInputId);
  protected readonly hintId = computed(() => `${this.resolvedInputId()}-hint`);
  protected readonly errorId = computed(() => `${this.resolvedInputId()}-error`);
  protected readonly resolvedAutocomplete = computed(() => this.autocomplete() ?? 'current-password');
  protected readonly effectiveTone = computed<AfInputTone>(() => (this.error() ? 'danger' : this.tone()));
  protected readonly toggleLabel = computed(() =>
    this.passwordVisible() ? this.hideLabel() : this.revealLabel(),
  );
  protected readonly toggleIcon = computed<AfIconName>(() =>
    this.passwordVisible() ? 'eye-off' : 'eye',
  );
  protected readonly describedBy = computed(() => {
    if (this.error()) {
      return this.errorId();
    }
    if (this.hint()) {
      return this.hintId();
    }
    return null;
  });

  constructor() {
    inject(AF_DESKTOP_BASE_STYLES);

    // El panel va en la capa superior para que un modal con `overflow` no lo recorte.
    // Sin soporte de `popover`, el CSS lo deja absoluto debajo del campo.
    afterRenderEffect((onCleanup) => {
      const panel = this.strengthPanelRef()?.nativeElement;
      const view = this.view;
      if (!panel || !view || typeof panel.showPopover !== 'function') {
        return;
      }
      panel.showPopover();
      const reposition = () => this.positionStrengthPanel();
      view.addEventListener('scroll', reposition, { capture: true, passive: true });
      view.addEventListener('resize', reposition, { passive: true });
      onCleanup(() => {
        view.removeEventListener('scroll', reposition, { capture: true });
        view.removeEventListener('resize', reposition);
      });
    });
    // El mensaje de ayuda o error cambia el alto del campo con el panel abierto.
    afterRenderEffect(() => {
      this.hint();
      this.error();
      this.positionStrengthPanel();
    });
  }

  protected onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.currentValue.set(target.value);
    this.valueChange.emit(target.value);
  }

  protected onFocus(): void {
    this.focused.set(true);
    this.focusChange.emit(true);
  }

  protected onBlur(): void {
    this.focused.set(false);
    this.focusChange.emit(false);
  }

  protected toggleVisibility(): void {
    if (this.disabled()) {
      return;
    }
    this.passwordVisible.update((visible) => !visible);
  }

  private positionStrengthPanel(): void {
    const panel = this.strengthPanelRef()?.nativeElement;
    const view = this.view;
    if (!panel || !view || typeof panel.showPopover !== 'function') {
      return;
    }
    const field = this.fieldRef().nativeElement.getBoundingClientRect();
    panel.style.left = `${field.left}px`;
    panel.style.width = `${field.width}px`;

    const height = panel.offsetHeight;
    const below = field.bottom + PANEL_GAP;
    const above = field.top - PANEL_GAP - height;
    const fitsBelow = below + height + VIEWPORT_MARGIN <= view.innerHeight;
    panel.style.top = `${fitsBelow || above < VIEWPORT_MARGIN ? below : above}px`;
  }
}
