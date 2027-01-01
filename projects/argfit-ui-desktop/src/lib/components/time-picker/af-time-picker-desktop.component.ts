import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  numberAttribute,
  signal,
  ViewEncapsulation,
} from '@angular/core';

import { afMinutesToTime, afTimeToMinutes, type AfTimePickerMinuteStep } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { AfPickerFieldBase } from '../../overlay/af-picker-field';

let nextAfDesktopTimePickerId = 0;

const DAY_MINUTES = 24 * 60;
const HOLD_DELAY_MS = 500;
const HOLD_REPEAT_MS = 100;

type AfTimeUnit = 'hour' | 'minute';

/**
 * Selector de hora de escritorio. El contrato es un `HH:mm` civil: adentro sólo hay
 * minutos desde medianoche, así que ninguna zona horaria puede moverlo.
 */
@Component({
  selector: 'af-time-picker-desktop',
  imports: [AfIconComponent],
  templateUrl: './af-time-picker-desktop.component.html',
  styleUrl: './af-time-picker-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-time-picker-desktop',
    '[attr.data-size]': 'size()',
    '[attr.data-density]': 'density()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-readonly]': 'readonly() ? "" : null',
    '[attr.data-invalid]': 'errorText() ? "" : null',
  },
})
export class AfTimePickerDesktopComponent extends AfPickerFieldBase {
  protected readonly defaultInputId = `af-time-picker-desktop-${++nextAfDesktopTimePickerId}`;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;

  readonly minuteStep = input<AfTimePickerMinuteStep, unknown>(5, {
    transform: (raw) => numberAttribute(raw, 5) as AfTimePickerMinuteStep,
  });

  protected readonly units = [
    { unit: 'hour', next: this.texts.nextHour, previous: this.texts.prevHour },
    { unit: 'minute', next: this.texts.nextMinute, previous: this.texts.prevMinute },
  ] as const;

  /** Lo que muestra el campo mientras se mantiene apretado un botón; se emite al soltar. */
  private readonly draft = linkedSignal(() => afTimeToMinutes(this.current()));
  /** Desde dónde se empieza a contar cuando todavía no hay hora. */
  private readonly start = signal(0);
  private readonly minutes = computed(() => this.draft() ?? this.start());

  protected readonly displayValue = computed(() => {
    const draft = this.draft();
    return draft === null ? '' : afMinutesToTime(draft);
  });
  protected readonly ariaLabel = computed(() =>
    this.label() ? null : (this.placeholder() ?? 'Seleccioná una hora'),
  );

  constructor() {
    super('anchor');
  }

  override ngOnDestroy(): void {
    this.stopHold();
    super.ngOnDestroy();
  }

  protected digits(unit: AfTimeUnit): string {
    const time = afMinutesToTime(this.minutes());
    return unit === 'hour' ? time.slice(0, 2) : time.slice(3);
  }

  protected onPressStart(event: PointerEvent, unit: AfTimeUnit, direction: 1 | -1): void {
    if (event.button !== 0) {
      return;
    }
    this.stopHold();
    this.step(unit, direction);
    const repeat = () => {
      this.step(unit, direction);
      this.holdTimer = setTimeout(repeat, HOLD_REPEAT_MS);
    };
    this.holdTimer = setTimeout(repeat, HOLD_DELAY_MS);
  }

  protected onPressEnd(): void {
    this.stopHold();
    this.commitDraft();
  }

  /** El puntero ya contó al apretar; un `click` sin puntero llega con `detail` en 0. */
  protected onPress(event: MouseEvent, unit: AfTimeUnit, direction: 1 | -1): void {
    if (event.detail === 0) {
      this.step(unit, direction);
      this.commitDraft();
    }
  }

  protected onUnitKeydown(event: KeyboardEvent, unit: AfTimeUnit): void {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.step(unit, event.key === 'ArrowUp' ? 1 : -1);
    this.commitDraft();
  }

  protected override onOpen(): void {
    const now = new Date();
    const step = this.minuteStep();
    const minute = Math.floor(now.getMinutes() / step) * step;
    this.start.set(this.clamp(now.getHours() * 60 + minute));
  }

  protected override onClose(): void {
    this.onPressEnd();
  }

  protected override focusPanel(): void {
    this.panelRef()?.nativeElement.querySelector('button')?.focus();
  }

  /** La hora y los minutos dan la vuelta por separado: 23 → 00 y 55 → 00. */
  private step(unit: AfTimeUnit, direction: 1 | -1): void {
    const total = this.minutes();
    const minute = total % 60;
    const next =
      unit === 'hour'
        ? (total + direction * 60 + DAY_MINUTES) % DAY_MINUTES
        : total - minute + ((minute + direction * this.minuteStep() + 60) % 60);
    this.draft.set(this.clamp(next));
  }

  /** Se recorta en vez de rechazar: un clic que no hace nada no explica por qué. */
  private clamp(minutes: number): number {
    const min = afTimeToMinutes(this.min()) ?? 0;
    const max = afTimeToMinutes(this.max()) ?? DAY_MINUTES - 1;
    return Math.max(min, Math.min(max, minutes));
  }

  private commitDraft(): void {
    const draft = this.draft();
    if (draft !== null) {
      this.commit(afMinutesToTime(draft));
    }
  }

  private stopHold(): void {
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
  }
}
