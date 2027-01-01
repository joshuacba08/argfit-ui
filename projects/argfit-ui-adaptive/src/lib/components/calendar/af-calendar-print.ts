interface Schedule {
  title: string;
  filters: string;
  dir: string;
  rows: readonly { when: string; title: string; detail: string }[];
}

/** Documento aislado para que el paginado no herede el scroll de la aplicación. */
export function printCalendar(doc: Document, schedule: Schedule) {
  const frame = doc.createElement('iframe');
  frame.title = 'Impresión del calendario';
  frame.style.cssText = 'position:fixed;inset:0;width:0;height:0;border:0';
  doc.body.append(frame);
  const cleanup = () => frame.remove();
  try {
    const win = frame.contentWindow!;
    const page = win.document;
    page.title = schedule.title;
    page.dir = schedule.dir;
    const add = (parent: HTMLElement, tag: string, text: string) => {
      const node = page.createElement(tag);
      node.textContent = text;
      parent.append(node);
      return node;
    };
    add(
      page.head,
      'style',
      `
      @page {margin:15mm}
      body {font:11pt/1.45 system-ui;overflow-wrap:anywhere}
      h1 {font-size:16pt;margin:0}
      p {margin:0 0 1em}
      article {break-inside:avoid;border-block-start:1px solid;padding:0.6em 0}
      small {display:block;font-size:10pt}
    `,
    );
    add(page.body, 'h1', schedule.title);
    add(page.body, 'p', schedule.filters);
    for (const row of schedule.rows) {
      const item = add(page.body, 'article', '');
      add(item, 'small', row.when);
      add(item, 'strong', row.title);
      if (row.detail) add(item, 'small', row.detail);
    }
    const timer = setTimeout(cleanup, 120000);
    win.addEventListener(
      'afterprint',
      () => {
        clearTimeout(timer);
        cleanup();
      },
      { once: true },
    );
    win.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}
