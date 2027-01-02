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

import { AfPlatformService, type AfInputSize, type AfInputTone } from '@argfit-ui/core';
import { AfPasswordDesktopComponent } from '@argfit-ui/desktop';
import { AfPasswordMobileComponent } from '@argfit-ui/mobile';

@Component({
  selector: 'af-password',
  imports: [AfPasswordDesktopComponent, AfPasswordMobileComponent],
  templateUrl: './af-password.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AfPasswordComponent),
      multi: true,
    },
  ],
})
export class AfPasswordComponent extends AfControlValueAccessor<string> {
  private readonly platform = inject(AfPlatformService);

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
