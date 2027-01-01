import {
  DOCUMENT,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  AfPlatformService,
  afCalendarAddDays,
  afCalendarClock,
  afCalendarDisplayLabels,
  afCalendarExport,
  afCalendarPreviewImport,
  afCalendarPrintModel,
  afCalendarLongDate,
  afCalendarParseCivilDate,
  type AfCalendarExchangeFormat,
  type AfFileUploadChange,
} from '@argfit-ui/core';
import { AfButtonComponent } from '../button/af-button.component';
import { AfDatePickerComponent } from '../date-picker/af-date-picker.component';
import { AfDialogComponent } from '../dialog/af-dialog.component';
import { AfFileUploadComponent } from '../file-upload/af-file-upload.component';
import { AfSegmentedControlComponent } from '../segmented-control/af-segmented-control.component';
import { AfSelectComponent } from '../select/af-select.component';
import { AfCalendarComponent } from './af-calendar.component';
import { AF_EXCHANGE_RENDERER } from './af-calendar-extensions';
import { printCalendar } from './af-calendar-print';

type Action = 'Importar' | 'Exportar' | 'Imprimir';
function attempt<T>(work: () => T) {
  try {
    return { value: work() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Revisa los datos del calendario.' };
  }
}

/** Extensión opcional de AfCalendar. @ignore */
@Component({
  selector: 'af-calendar-exchange',
  imports: [
    AfSegmentedControlComponent,
    AfButtonComponent,
    AfDatePickerComponent,
    AfDialogComponent,
    AfFileUploadComponent,
    AfSelectComponent,
  ],
  templateUrl: './af-calendar-exchange.component.html',
  styleUrl: './af-calendar-exchange.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarExchangeComponent {
  protected readonly mobile = inject(AfPlatformService).isMobile;
  private readonly doc = inject(DOCUMENT);
  protected readonly calendar = inject(AfCalendarComponent);
  protected readonly action = signal<Action | null>(null);
  protected readonly files = signal<readonly File[]>([]);
  protected readonly reading = signal(false);
  protected readonly error = signal('');
  protected readonly start = signal('');
  protected readonly last = signal('');
  protected readonly resource = signal('');
  protected readonly format = signal<AfCalendarExchangeFormat>('json');
  protected readonly formats = ['json', 'csv', 'ics'] as const;
  protected readonly choices = this.formats.map((value) => ({ value, label: value.toUpperCase() }));
  protected choose(value: string) {
    const format = this.formats.find((f) => f === value);
    if (format) this.format.set(format);
  }
  protected readonly options = computed(() => [
    { value: '', label: 'Todos los recursos' },
    ...this.calendar.resources().map((r) => ({ value: r.id, label: r.title })),
  ]);
  private readonly file = signal<{ format: AfCalendarExchangeFormat; text: string } | undefined>(
    undefined,
  );
  private readonly data = computed(() => ({
    events: this.calendar.events(),
    resources: this.calendar.resources(),
    timeZone: this.calendar.timeZone(),
    metaKeys: this.calendar.exchangeMetaKeys(),
  }));
  protected readonly review = computed(() => {
    const file = this.file();
    return file && afCalendarPreviewImport(file.format, file.text, this.data());
  });
  protected readonly downloadable = computed(() =>
    attempt(() => afCalendarExport(this.format(), this.data())),
  );
  protected readonly preview = computed(() =>
    attempt(() => {
      const cal = this.calendar;
      const labels = afCalendarDisplayLabels(cal.labels(), cal.display());
      if (!afCalendarParseCivilDate(this.last())) throw new Error('Revisa la fecha final.');
      const range = cal.currentRange();
      const model = afCalendarPrintModel({
        ...this.data(),
        start: this.start(),
        end: afCalendarAddDays(this.last(), 1),
        displayZone: range.timeZone,
        hiddenDays:
          range.view === 'work-week' ? [...new Set([...cal.hiddenDays(), 0, 6])] : cal.hiddenDays(),
        resourceId: this.resource(),
        recurrence: cal.recurrence(),
      });
      const day = (date: string) => afCalendarLongDate(date.slice(0, 10), labels);
      const hour = (v: string) => afCalendarClock(v.slice(11), labels);
      const filters = [model.timeZone, model.resource ?? 'Todos los recursos'];
      if (model.hiddenDays.length)
        filters.push('Excepto ' + model.hiddenDays.map((d) => labels.weekdaysShort[d]).join(', '));
      if (cal.partial() || cal.offline()) filters.push('Solo datos cargados');
      return {
        title: model.start + ' — ' + this.last(),
        filters: filters.join(' · '),
        dir: cal.display()?.direction ?? 'ltr',
        rows: model.rows.map(({ event, start, end, resources }) => {
          const all = event.kind === 'all-day';
          const last = all ? afCalendarAddDays(end.slice(0, 10), -1) : end.slice(0, 10);
          const until = last === event.date ? '' : day(last);
          const time = all
            ? [labels.allDay, until].filter(Boolean).join(' — ')
            : hour(start) + ' – ' + (until ? until + ' ' : '') + hour(end);
          return {
            when: day(start) + ' · ' + time,
            title: event.title,
            detail: [
              event.state && event.state !== 'normal' ? labels.stateLabels[event.state] : '',
              event.subtitle,
              ...resources,
            ]
              .filter(Boolean)
              .join(' · '),
          };
        }),
      };
    }),
  );
  protected readonly blocked = computed(() => {
    if (this.calendar.loading() || this.calendar.error()) return true;
    if (this.action() === 'Imprimir') return !this.preview().value?.rows.length;
    if (this.action() === 'Exportar') return !this.downloadable().value;
    const review = this.review();
    return (
      !review ||
      !!review.errors.length ||
      !!review.conflicts.length ||
      !(review.events.length || review.resources.length)
    );
  });

  protected open(action: Action | null) {
    this.error.set('');
    this.files.set([]);
    this.file.set(undefined);
    this.reading.set(false);
    if (action === 'Imprimir') {
      const range = this.calendar.currentRange();
      this.start.set(range.start);
      this.last.set(afCalendarAddDays(range.end, -1));
      this.resource.set(this.calendar.printResource());
    }
    this.action.set(action);
  }

  protected async read(change: AfFileUploadChange) {
    this.files.set(change.files);
    this.error.set(change.rejected[0]?.message ?? '');
    this.file.set(undefined);
    if (change.rejected.length) {
      this.files.set([]);
      this.reading.set(false);
      return;
    }
    const [file] = change.files;
    this.reading.set(!!file);
    if (!file) return;
    const format = this.formats.find((f) => file.name.toLowerCase().endsWith('.' + f));
    try {
      if (!format) throw new Error('Elige un archivo JSON, CSV o ICS.');
      const text = await file.text();
      if (change.files === this.files()) this.file.set({ format, text });
    } catch (e) {
      if (change.files === this.files())
        this.error.set(e instanceof Error ? e.message : 'No se pudo leer el archivo.');
    } finally {
      if (change.files === this.files()) this.reading.set(false);
    }
  }

  protected confirm() {
    if (!this.action() || this.blocked()) return;
    try {
      if (this.action() === 'Importar') this.calendar.importRequest.emit(this.review()!);
      if (this.action() === 'Exportar') {
        const { text, mime, format } = this.downloadable().value!;
        const link = this.doc.createElement('a');
        link.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
        link.download = 'calendar.' + format;
        try {
          link.click();
        } finally {
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        }
      }
      if (this.action() === 'Imprimir') printCalendar(this.doc, this.preview().value!);
      this.open(null);
    } catch {
      this.error.set('No se pudo completar la acción. Vuelve a intentarlo.');
    }
  }
}

/** Registra las herramientas opcionales para calendarios con exchange activo. */
export function provideAfCalendarExchange(): import('@angular/core').Provider {
  return { provide: AF_EXCHANGE_RENDERER, useValue: CalendarExchangeComponent };
}
