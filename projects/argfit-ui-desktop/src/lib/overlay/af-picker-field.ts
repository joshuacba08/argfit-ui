import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  Directive,
  DOCUMENT,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { AfThemeService, type AfControlSize } from '@argfit-ui/core';

import { AF_DESKTOP_BASE_STYLES } from '../providers/af-desktop-base-styles';
import { AF_PICKER_TEXTS } from '../providers/af-picker-texts';
import { AfAnchoredPanel } from './af-anchored-panel';

const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';

/**
 * Lo que comparten los selectores de fecha y hora: un campo de sólo lectura que abre un
 * diálogo anclado debajo, y el recorrido del foco entre los dos.
 *
 * Cada componente aporta la plantilla, con `#field`, `#anchor` y `#panel`, y el contenido
 * del panel.
 */
@Directive()
export abstract class AfPickerFieldBase implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  protected readonly injector = inject(Injector);
  protected readonly texts = inject(AF_PICKER_TEXTS);
  /** El foco se está moviendo dentro del panel mientras se redibuja: no es salir del campo. */
  protected movingFocus = false;
  private focused = false;
  private restoringFocus = false;

  private readonly fieldRef = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly anchorRef = viewChild.required<ElementRef<HTMLElement>>('anchor');
  protected readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

  readonly value = input('');
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly helperText = input<string | undefined>(undefined);
  readonly errorText = input<string | undefined>(undefined);
  readonly min = input<string | undefined>(undefined);
  readonly max = input<string | undefined>(undefined);
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly size = input<AfControlSize>('md');
  readonly density = input<'compact' | 'comfortable'>('comfortable');
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);

  readonly valueChange = output<string>();
  readonly focusChange = output<boolean>();

  protected abstract readonly defaultInputId: string;
  protected abstract readonly displayValue: () => string;

  protected readonly open = signal(false);
  /** Lo elegido manda sobre `value` aunque quien consume no lo devuelva. */
  protected readonly current = linkedSignal(() => this.value());
  protected readonly resolvedInputId = computed(() => this.inputId() ?? this.defaultInputId);
  protected readonly labelId = computed(() => `${this.resolvedInputId()}-label`);
  protected readonly panelId = computed(() => `${this.resolvedInputId()}-panel`);
  protected readonly hintId = computed(() => `${this.resolvedInputId()}-hint`);
  protected readonly errorId = computed(() => `${this.resolvedInputId()}-error`);
  protected readonly describedBy = computed(() => {
    if (this.errorText()) {
      return this.errorId();
    }
    if (this.helperText()) {
      return this.hintId();
    }
    return null;
  });
  protected readonly editable = computed(() => !this.disabled() && !this.readonly());
  protected readonly clearable = computed(
    () => this.editable() && !this.required() && this.displayValue() !== '',
  );

  private readonly overlay: AfAnchoredPanel;

  constructor(panelWidth: 'anchor' | 'own') {
    inject(AfThemeService);
    inject(AF_DESKTOP_BASE_STYLES);

    this.overlay = new AfAnchoredPanel({
      view: this.document.defaultView,
      anchor: () => this.anchorRef().nativeElement,
      panel: () => this.panelRef()?.nativeElement,
      gap: 8,
      maxHeight: 480,
      fit: 'content',
      width: panelWidth,
    });

    afterRenderEffect((onCleanup) => {
      if (!this.panelRef()) {
        return;
      }
      untracked(() => this.overlay.show());
      onCleanup(() => this.overlay.hide());
    });
  }

  ngOnDestroy(): void {
    this.overlay.hide();
  }

  /** Lleva el foco al control del panel con el que se empieza a navegar. */
  protected abstract focusPanel(): void;

  /** Prepara el contenido del panel cada vez que se abre. */
  protected abstract onOpen(): void;

  /** Guarda lo que haya quedado a medias antes de cerrar. */
  protected onClose(): void {}

  protected onFocusIn(event: FocusEvent): void {
    if (this.disabled()) {
      return;
    }
    if (!this.focused) {
      this.focused = true;
      this.focusChange.emit(true);
    }
    if (event.target === this.fieldRef().nativeElement && !this.restoringFocus) {
      this.openPanel();
    }
  }

  protected onFocusOut(event: FocusEvent): void {
    const control = event.currentTarget as HTMLElement;
    const staysInside =
      event.relatedTarget instanceof Node && control.contains(event.relatedTarget);
    // Al cambiar de ventana el elemento sigue siendo el activo: no es salir del campo.
    const leavesWindow = this.document.activeElement === event.target;
    if (staysInside || leavesWindow || this.movingFocus) {
      return;
    }
    if (this.open()) {
      this.onClose();
      this.open.set(false);
    }
    if (this.focused) {
      this.focused = false;
      this.focusChange.emit(false);
    }
  }

  protected onFieldKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        if (!this.editable()) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (this.open()) {
          // Si recién se abrió, el panel todavía no está en el DOM.
          afterNextRender(() => this.focusPanel(), { injector: this.injector });
        } else {
          this.openPanel();
        }
        return;
      case 'Enter':
        // Cerrado, Enter envía el formulario como en cualquier campo de texto.
        if (this.open()) {
          event.preventDefault();
          this.close();
        }
        return;
      case ' ':
        event.preventDefault();
        if (this.open()) {
          this.close();
        } else {
          this.openPanel();
        }
        return;
      case 'Backspace':
      case 'Delete':
        if (this.clearable()) {
          event.preventDefault();
          this.clear();
        }
        return;
      case 'Tab':
        if (this.open()) {
          this.close();
        }
        return;
      case 'Escape':
        this.onEscape(event);
    }
  }

  /** Cierra sólo el panel: un modal que lo contiene no debe cerrarse también. */
  protected onEscape(event: Event): void {
    if (this.open()) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  }

  /** El panel es modal: Tab da la vuelta dentro en lugar de salir. */
  protected onPanelTab(event: KeyboardEvent): void {
    const panel = this.panelRef()?.nativeElement;
    const stops = panel ? [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)] : [];
    const current = stops.indexOf(event.target as HTMLElement);
    if (current < 0) {
      return;
    }
    event.preventDefault();
    const step = event.shiftKey ? -1 : 1;
    stops[(current + step + stops.length) % stops.length].focus();
  }

  /** El mouse opera el panel sin sacar el foco de donde está. */
  protected keepFocus(event: Event): void {
    event.preventDefault();
  }

  protected toggle(event: Event): void {
    event.preventDefault();
    if (this.open()) {
      this.close();
    } else {
      this.openPanel();
      this.focusField();
    }
  }

  protected clear(): void {
    this.close();
    this.commit('');
  }

  protected commit(value: string): void {
    if (value !== this.current()) {
      this.current.set(value);
      this.valueChange.emit(value);
    }
  }

  protected openPanel(): void {
    if (this.open() || !this.editable()) {
      return;
    }
    this.onOpen();
    this.open.set(true);
  }

  protected close(): void {
    if (this.open()) {
      this.onClose();
      this.open.set(false);
    }
    this.focusField();
    // Ocultarlo ya, sin esperar el render: si no, Tab entraría en un panel que se va.
    this.overlay.hide();
  }

  private focusField(): void {
    this.restoringFocus = true;
    this.fieldRef().nativeElement.focus({ preventScroll: true });
    this.restoringFocus = false;
  }
}
