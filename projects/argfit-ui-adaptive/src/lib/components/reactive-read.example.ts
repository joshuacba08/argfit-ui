import { computed, resource } from '@angular/core';

/** Consumer-side example. Undefined params cancel the current read and return to idle. */
export function reactiveRead<P, T>(
  params: () => P | undefined,
  read: (params: P, signal: AbortSignal) => Promise<T>,
) {
  const request = resource({
    params,
    loader: ({ params, abortSignal }) => read(params, abortSignal),
  });
  return {
    pending: request.isLoading,
    error: request.error,
    // Never read a failed resource's value or show cached data during a retry.
    result: computed(() => request.status() === 'resolved' ? request.value() : undefined),
    retry: () => request.reload(),
  };
}

/** Stand-in for a transport that honors AbortSignal, including during debounce. */
export function waitForResponse(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}
