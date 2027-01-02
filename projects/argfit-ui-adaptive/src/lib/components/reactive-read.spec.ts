import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideArgfitUi, type AfAutocompleteOption } from '@argfit-ui/core';

import { suggestionPages } from './autocomplete/af-autocomplete-pages.example';
import { TablePagesExample } from './data-table/af-data-table-pages.example';
import { reactiveRead, waitForResponse } from './reactive-read.example';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

@Component({ template: '' })
class ReadHost {
  readonly key = signal<string | undefined>(undefined);
  readonly calls: { id: string; signal: AbortSignal; response: ReturnType<typeof deferred<string[]>> }[] = [];
  readonly read = reactiveRead(this.key, (id, signal) => {
    const response = deferred<string[]>();
    this.calls.push({ id, signal, response });
    // An uncooperative backend may still respond after cancellation.
    return response.promise;
  });
}

describe('Consumer resources', () => {
  it('ignores reversed responses and cancels when the selection disappears or the host is destroyed', async () => {
    const fixture = TestBed.createComponent(ReadHost);
    const { key, read, calls } = fixture.componentInstance;
    const select = (value?: string) => { key.set(value); fixture.detectChanges(); };
    select();
    expect(calls).toHaveLength(0);
    select('A');
    select('B');
    expect(calls[0].signal.aborted).toBe(true);
    expect(read.pending()).toBe(true);
    calls[1].response.resolve(['B']);
    await fixture.whenStable();
    expect(read.result()).toEqual(['B']);
    calls[0].response.resolve(['A']);
    await calls[0].response.promise;
    expect(read.result()).toEqual(['B']);
    select('C');
    expect(read.result()).toBeUndefined();
    select();
    expect(calls[2].signal.aborted).toBe(true);
    expect(read.pending()).toBe(false);
    expect(read.error()).toBeUndefined();
    select('D');
    fixture.destroy();
    expect(calls[3].signal.aborted).toBe(true);
  });

  it('retries the same parameters, distinguishes empty success and recovers with fresh data', async () => {
    const fixture = TestBed.createComponent(ReadHost);
    const { key, read, calls } = fixture.componentInstance;
    key.set('A');
    fixture.detectChanges();
    calls[0].response.reject(new Error('offline'));
    await fixture.whenStable();
    expect(read.error()?.message).toBe('offline');
    expect(read.result()).toBeUndefined();
    expect(read.retry()).toBe(true);
    fixture.detectChanges();
    expect(calls[1].id).toBe('A');
    calls[1].response.resolve([]);
    await fixture.whenStable();
    expect(read.result()).toEqual([]);
    expect(read.error()).toBeUndefined();
    key.set('B');
    fixture.detectChanges();
    calls[2].response.resolve(['B']);
    await fixture.whenStable();
    expect(read.result()).toEqual(['B']);
  });

  it('clears the actual timer on abort, including before the delay starts', async () => {
    vi.useFakeTimers();
    try {
      const controller = new AbortController();
      const pending = waitForResponse(200, controller.signal);
      controller.abort();
      await expect(pending).rejects.toBe(controller.signal.reason);
      await expect(waitForResponse(200, controller.signal)).rejects.toBe(controller.signal.reason);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('never appends a late next page to another term, even with identical offsets', async () => {
    const later = deferred<{ items: AfAutocompleteOption[]; total: number }>();
    const signals: AbortSignal[] = [];
    const pages = TestBed.runInInjectionContext(() => suggestionPages(async ({ query, offset }, signal) => {
      signals.push(signal);
      if (offset) return later.promise;
      return { items: [{ label: query, value: query }], total: 2 };
    }));
    pages.search('press');
    TestBed.tick();
    await vi.waitFor(() => expect(pages.hasMore()).toBe(true));
    pages.loadNextPage({ query: 'press', offset: 1 });
    TestBed.tick();
    expect(pages.loadingMore()).toBe(true);
    expect(pages.options()[0].value).toBe('press');
    pages.search('remo');
    TestBed.tick();
    expect(signals[1].aborted).toBe(true);
    expect(pages.options()).toEqual([]);
    expect(pages.loadingMore()).toBe(false);
    await vi.waitFor(() => expect(pages.options()[0]?.value).toBe('remo'));
    pages.loadNextPage({ query: 'press', offset: 1 });
    TestBed.tick();
    expect(signals).toHaveLength(3);
    later.resolve({ items: [{ label: 'press 2', value: 'press 2' }], total: 2 });
    await later.promise;
    expect(pages.options().map(item => item.value)).toEqual(['remo']);
  });
});

for (const platform of ['desktop', 'mobile'] as const) {
  it('resets server paging on sort or search and recovers after a failed read · ' + platform, async () => {
    TestBed.configureTestingModule({ providers: [provideArgfitUi({ platform })] });
    const fixture = TestBed.createComponent(TablePagesExample);
    fixture.componentRef.setInput('columns', [{ key: 'name', header: 'Nombre', mobilePriority: 'primary' }]);
    fixture.componentRef.setInput('athletes', ['Eva', 'Rita', 'Paz', 'Ada'].map(name => ({ name, id: name })));
    const table = fixture.componentInstance;
    fixture.detectChanges();
    table.page({ pageIndex: 1, pageSize: 3 });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(table.read.result()?.rows).toEqual([{ id: 'Ada', name: 'Ada' }]);
    table.sort({ key: 'name', direction: 'asc' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(table.pagination()?.pageIndex).toBe(0);
    expect(table.read.result()?.rows[0]).toMatchObject({ name: 'Ada' });
    table.search('error');
    fixture.detectChanges();
    expect(table.pagination()).toBeUndefined();
    await fixture.whenStable();
    expect(table.read.error()).toBeDefined();
    table.read.retry();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(table.read.result()?.rows).toEqual([]);
    table.search('e');
    fixture.detectChanges();
    table.search('paz');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(table.read.result()?.rows).toEqual([{ id: 'Paz', name: 'Paz' }]);
  });
}
