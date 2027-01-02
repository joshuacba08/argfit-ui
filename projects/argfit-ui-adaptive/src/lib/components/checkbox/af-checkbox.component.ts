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

import { AfPlatformService, type AfControlSize, type AfValidationState } from '@argfit-ui/core';
import { AfCheckboxDesktopComponent } from '@argfit-ui/desktop';
import { AfCheckboxMobileComponent } from '@argfit-ui/mobile';

@Component({
  selector: 'af-checkbox',
  imports: [AfCheckboxDesktopComponent, AfCheckboxMobileComponent],
  templateUrl: './af-checkbox.component.html',
  styleUrl: './af-checkbox.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AfCheckboxComponent),
      multi: true,
    },
  ],
})
export class AfCheckboxComponent extends AfControlValueAccessor<boolean> {
  private readonly platform = inject(AfPlatformService);

  readonly checked = input(false, { transform: booleanAttribute });
  readonly label = input<string | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly error = input<string | undefined>(undefined);
  readonly state = input<AfValidationState>('default');
  readonly size = input<AfControlSize>('md');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly name = input<string | undefined>(undefined);
  readonly inputId = input<string | undefined>(undefined);

  readonly checkedChange = output<boolean>();
  readonly focusChange = output<boolean>();

  protected readonly isMobile = this.platform.isMobile;
  /** Sigue a `checked` y se deja pisar por el usuario o por el formulario. */
  private readonly internalChecked = linkedSignal(() => this.checked());

  protected resolvedChecked(): boolean {
    return this.internalChecked();
  }

  protected onInternalCheckedChange(next: boolean): void {
    this.commitFromView(this.internalChecked, next, this.checkedChange);
  }

  protected onInternalFocusChange(focused: boolean): void {
    if (!focused) {
      this.onTouched();
    }
    this.focusChange.emit(focused);
  }

  writeValue(value: boolean | null | undefined): void {
    this.internalChecked.set(Boolean(value));
    this.cdr.markForCheck();
  }
}
