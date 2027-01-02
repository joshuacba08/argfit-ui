import { computed, signal } from '@angular/core';
import type { AfAutocompleteLoadMoreEvent, AfAutocompleteOption } from '@argfit-ui/core';

import { reactiveRead } from '../reactive-read.example';

interface Page<T> {
  readonly items: readonly AfAutocompleteOption<T>[];
  readonly total: number;
}

export function suggestionPages<T>(
  fetchPage: (page: AfAutocompleteLoadMoreEvent, signal: AbortSignal) => Promise<Page<T>>,
) {
  const request = signal<{ query: string; previous?: Page<T> } | undefined>(undefined);
  const read = reactiveRead(request, async ({ query, previous }, signal) => {
    const items = previous?.items ?? [];
    const page = await fetchPage({ query, offset: items.length }, signal);
    return { ...page, items: [...items, ...page.items] };
  });
  const current = computed(() => read.result() ?? request()?.previous);
  return {
    error: read.error,
    retry: read.retry,
    options: computed(() => current()?.items ?? []),
    total: computed(() => current()?.total ?? 0),
    hasMore: computed(() => {
      const page = current();
      return !!page && !read.error() && page.items.length < page.total;
    }),
    loading: computed(() => read.pending() && !request()?.previous),
    loadingMore: computed(() => read.pending() && !!request()?.previous),
    search(query: string) {
      request.set({ query });
    },
    loadNextPage({ query, offset }: AfAutocompleteLoadMoreEvent) {
      const page = read.result();
      if (!page || request()?.query !== query || offset !== page.items.length || offset >= page.total) return;
      request.set({ query, previous: page });
    },
  };
}
