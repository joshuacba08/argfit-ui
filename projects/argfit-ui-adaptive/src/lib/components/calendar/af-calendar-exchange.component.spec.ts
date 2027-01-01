import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it, vi } from 'vitest';
import {
  afCalendarExport,
  type AfCalendarEvent,
  type AfCalendarImportReview,
} from '@argfit-ui/core';
import { AfFileUploadComponent } from '../file-upload/af-file-upload.component';
import { AfCalendarComponent } from './af-calendar.component';
import { provideAfCalendarExchange } from './af-calendar-exchange.component';
import { printCalendar } from './af-calendar-print';

const event: AfCalendarEvent = {
  id: 'one',
  title: 'Actividad',
  kind: 'timed',
  date: '2026-08-12',
  start: '15:00',
  end: '16:00',
  colorToken: 'neutral',
};

describe('AfCalendar · archivos', () => {
  it('solo envía el lote revisado al confirmar y revalida si la aplicación cambia', async () => {
    TestBed.configureTestingModule({providers:[provideAfCalendarExchange()]});
    const fixture = TestBed.createComponent(AfCalendarComponent);
    fixture.componentRef.setInput('timeZone', 'UTC');
    fixture.componentRef.setInput('anchorDate', event.date);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-slot=exchange]')).toBeNull();
    fixture.componentRef.setInput('exchange', true);
    const requests: AfCalendarImportReview[] = [];
    fixture.componentInstance.importRequest.subscribe((r) => requests.push(r));
    fixture.detectChanges();
    const open = el.querySelector<HTMLButtonElement>('.tools button')!;
    open.click();
    fixture.detectChanges();
    const upload: AfFileUploadComponent = fixture.debugElement.query(
      By.directive(AfFileUploadComponent),
    ).componentInstance;
    const { text } = afCalendarExport('json', { events: [event], timeZone: 'UTC' });
    upload.filesChange.emit({ files: [new File([text], 'events.json')], rejected: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    const confirm = el.querySelector<HTMLButtonElement>(
      '.sheet footer af-button:last-child button',
    )!;
    expect(confirm.disabled).toBe(false);
    expect(requests).toHaveLength(0);
    fixture.componentRef.setInput('events', [event]);
    fixture.detectChanges();
    expect(confirm.disabled).toBe(true);
    expect(el.textContent).toContain('Duplicados omitidos');
    fixture.componentRef.setInput('events', []);
    fixture.detectChanges();
    confirm.click();
    fixture.detectChanges();
    expect(requests[0].events).toMatchObject([event]);
    expect(fixture.componentInstance.events()).toEqual([]);
    expect(el.querySelector('.sheet')).toBeNull();
  });

  it('imprime todas las filas como texto y retira el documento al terminar', () => {
    const append = document.body.append.bind(document.body);
    let count = 0;
    const spy = vi.spyOn(document.body, 'append').mockImplementation((...nodes) => {
      append(...nodes);
      const frame = nodes[0] as HTMLIFrameElement;
      const win = frame.contentWindow!;
      win.print = () => {
        count = win.document.querySelectorAll('article').length;
        expect(win.document.querySelector('img')).toBeNull();
        expect(win.document.body.textContent).toContain('<img>');
        win.dispatchEvent(new Event('afterprint'));
      };
    });
    try {
      printCalendar(document, {
        title: 'Agosto',
        dir: 'ltr',
        filters: 'UTC',
        rows: Array(50).fill({ title: '<img>', when: 'Hoy', detail: '' }),
      });
      expect(count).toBe(50);
      expect(document.querySelector('iframe[title="Impresión del calendario"]')).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });
});
