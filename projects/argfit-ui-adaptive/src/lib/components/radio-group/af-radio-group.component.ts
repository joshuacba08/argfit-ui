import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';

import { AfControlValueAccessor } from '../af-control-value-accessor';

import { AfPlatformService, type AfControlSize, type AfFormOption, type AfValidationState } from '@argfit-ui/core';
import { AfRadioGroupDesktopComponent } from '@argfit-ui/desktop';
import { AfRadioGroupMobileComponent } from '@argfit-ui/mobile';

@Component({
  selector: 'af-radio-group',
  imports: [AfRadioGroupDesktopComponent, AfRadioGroupMobileComponent],
  templateUrl: './af-radio-group.component.html',
  styleUrl: './af-radio-group.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AfRadioGroupComponent),
      multi: true,
    },
  ],
})
export class AfRadioGroupComponent extends AfControlValueAccessor<string> {
  private readonly platform = inject(AfPlatformService);

  readonly value = input<string>('');
  readonly options = input<readonly AfFormOption[]>([]);
  readonly label = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly error = input<string | undefined>(undefined);
  readonly state = input<AfValidationState>('default');
  readonly size = input<AfControlSize>('md');
  readonly layout = input<'inline' | 'stacked'>('inline');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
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
