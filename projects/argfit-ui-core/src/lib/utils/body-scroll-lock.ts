interface AfScrollLock {
  holders: number;
  readonly overflow: string;
  readonly paddingRight: string;
}

const locks = new WeakMap<Document, AfScrollLock>();

/**
 * Locks page scroll for one overlay and returns the function that releases it.
 *
 * Overlays share one counter: the page gets its original styles back when the last
 * one closes, whatever the closing order.
 */
export function afLockBodyScroll(document: Document): () => void {
  const body = document.body;
  if (!body) {
    return () => undefined;
  }

  let lock = locks.get(document);
  if (!lock) {
    const view = document.defaultView;
    const scrollbarWidth = view ? view.innerWidth - document.documentElement.clientWidth : 0;
    lock = { holders: 0, overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    locks.set(document, lock);
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  lock.holders += 1;

  const held = lock;
  let released = false;
  return () => {
    if (released) {
      return;
    }
    released = true;
    held.holders -= 1;
    if (held.holders === 0) {
      body.style.overflow = held.overflow;
      body.style.paddingRight = held.paddingRight;
      locks.delete(document);
    }
  };
}
