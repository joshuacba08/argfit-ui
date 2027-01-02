import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  output,
} from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';

import { AfControlValueAccessor } from '../af-control-value-accessor';

import { AfPlatformService, type AfControlSize, type AfValidationState } from '@argfit-ui/core';
import { AfTextareaDesktopComponent } from '@argfit-ui/desktop';
import { AfTextareaMobileComponent } from '@argfit-ui/mobile';

function optionalNumberAttribute(value: unknown): number | undefined {
  return value === undefined || value === null || value === '' ? undefined : numberAttribute(value);
}

@Component({
  selector: 'af-textarea',
  imports: [AfTextareaDesktopComponent, AfTextareaMobileComponent],
  templateUrl: './af-textarea.component.html',
  styleUrl: './af-textarea.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AfTextareaComponent),
      multi: true,
    },
  ],
})
export class AfTextareaComponent extends AfControlValueAccessor<string> {
  private readonly platform = inject(AfPlatformService);

  readonly value = input<string>('');
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly error = input<string | undefined>(undefined);
  readonly state = input<AfValidationState>('default');
  readonly size = input<AfControlSize>('md');
  readonly rows = input(3, { transform: numberAttribute });
  readonly maxLength = input<number | undefined, unknown>(undefined, { transform: optionalNumberAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);

  readonly valueChange = output<string>();
  readonly focusChange = output<boolean>();

  protected readonly isMobile = this.platform.isMobile;
  /** Sigue a `value` y se deja pisar por el usuario o por el formulario. */
  private readonly internalValue = linkedSignal(() => this.value());

  protected resolvedValue(): string {
    return this.internalValue();
  }

  protected onInternalValueChange(next: string): void {
    this.commitFromView(this.internalValue, next, this.valueChange);
  }

  protected onInternalFocusChange(focused: boolean): void {
    if (!focused) {
      this.onTouched();
    }
    this.focusChange.emit(focused);
  }

  writeValue(value: string | null | undefined): void {
    this.internalValue.set(value ?? '');
    this.cdr.markForCheck();
  }
}
