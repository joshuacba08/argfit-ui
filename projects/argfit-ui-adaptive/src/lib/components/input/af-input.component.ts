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

import {
    AfPlatformService,
    type AfIconName,
    type AfInputSize,
    type AfInputTone,
    type AfInputType,
} from '@argfit-ui/core';
import { AfInputDesktopComponent } from '@argfit-ui/desktop';
import { AfInputMobileComponent } from '@argfit-ui/mobile';

@Component({
  selector: 'af-input',
  imports: [AfInputDesktopComponent, AfInputMobileComponent],
  templateUrl: './af-input.component.html',
  styleUrl: './af-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AfInputComponent),
      multi: true,
    },
  ],
})
export class AfInputComponent extends AfControlValueAccessor<string> {
  private readonly platform = inject(AfPlatformService);

  readonly value = input<string>('');
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly error = input<string | undefined>(undefined);
  readonly type = input<AfInputType>('text');
  readonly size = input<AfInputSize>('md');
  readonly tone = input<AfInputTone>('neutral');
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly prefix = input<string | undefined>(undefined);
  readonly suffix = input<string | undefined>(undefined);
  readonly prefixIcon = input<AfIconName | undefined>(undefined);
  readonly autocomplete = input<string | undefined>(undefined);
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);

  readonly valueChange = output<string>();
  readonly focusChange = output<boolean>();

  protected readonly isMobile = this.platform.isMobile;

  protected readonly internalValue = linkedSignal(() => this.value());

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
  }
}
