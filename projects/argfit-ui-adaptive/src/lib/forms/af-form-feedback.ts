import { computed, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { AbstractControl } from '@angular/forms';
import type { FieldState } from '@angular/forms/signals';

export interface AfFormFeedback {
  readonly pending: boolean;
  readonly error: string | undefined;
}

type FeedbackField = () => Pick<FieldState<unknown>, 'touched' | 'disabled' | 'pending' | 'errors'>;

/**
 * Create once in the component's injection context. The form owns validation.
 * Pass error to the control's error or errorText input. No business copy is assumed.
 */
export function afFormFeedback(
  field: AbstractControl | FeedbackField,
  messages: Readonly<Record<string, string>> = {},
): Signal<AfFormFeedback> {
  if (typeof field === 'function') {
    return computed(() => {
      const state = field();
      return resolveFeedback(state.disabled(), state.pending(), state.touched(), state.errors(), messages);
    });
  }

  const events = toSignal(field.events);
  return computed(() => {
    events();
    const issues = Object.keys(field.errors ?? {}).map(kind => ({ kind }));
    return resolveFeedback(field.disabled, field.pending, field.touched, issues, messages);
  });
}

function resolveFeedback(
  disabled: boolean,
  pending: boolean,
  touched: boolean,
  issues: readonly { kind: string; message?: string }[],
  messages: Readonly<Record<string, string>>,
): AfFormFeedback {
  if (disabled || pending || !touched) {
    return { pending: !disabled && pending, error: undefined };
  }
  for (const issue of issues) {
    const error = issue.message || (Object.hasOwn(messages, issue.kind) ? messages[issue.kind] : undefined);
    if (error) return { pending: false, error };
  }
  return { pending: false, error: undefined };
}
