import { ChangeDetectorRef, computed, inject, signal, type OutputEmitterRef, type Signal, type WritableSignal } from '@angular/core';
import type { ControlValueAccessor } from '@angular/forms';

/**
 * Angular 22 connects both FormField and Reactive Forms through NG_VALUE_ACCESSOR.
 * Keep model writes silent. Only a renderer event can notify the form and the app.
 */
export abstract class AfControlValueAccessor<T> implements ControlValueAccessor {
  abstract readonly disabled: Signal<boolean>;
  protected readonly cdr = inject(ChangeDetectorRef);
  private readonly formDisabled = signal(false);
  protected readonly resolvedDisabled = computed(() => this.disabled() || this.formDisabled());
  private onChange: (value: T) => void = () => {};
  protected onTouched: () => void = () => {};

  abstract writeValue(value: T | null | undefined): void;

  registerOnChange(fn: (value: T) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
  }

  protected commitFromView(state: WritableSignal<T>, next: T, change: OutputEmitterRef<T>): void {
    if (this.resolvedDisabled()) return;
    state.set(next);
    this.onChange(next);
    change.emit(next);
  }
}
