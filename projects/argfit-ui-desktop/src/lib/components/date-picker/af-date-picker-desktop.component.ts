import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  ViewEncapsulation,
} from '@angular/core';

import {
  AF_DATE_PICKER_PLACEHOLDER,
  afCalendarAddDays,
  afCalendarAddMonths,
  afCalendarDayOfWeek,
  afCalendarIsSameMonth,
  afCalendarMonthCells,
  afCalendarParseCivilDate,
  afCalendarToday,
  isAfDateValue,
} from '@argfit-ui/core';
import { AfIconComponent, AfLiveRegionComponent } from '@argfit-ui/primitives';

import { AfPickerFieldBase } from '../../overlay/af-picker-field';

let nextAfDesktopDatePickerId = 0;

type AfDatePickerView = 'day' | 'month' | 'year';

/** Columnas de las grillas de meses y de años. */
const MONTH_COLUMNS = 3;
const YEAR_COLUMNS = 4;
const FIRST_WEEKDAY = 0;

/**
 * Selector de fecha de escritorio. Trabaja siempre con fechas civiles `YYYY-MM-DD`.
 *
 * `cursor` es el día sobre el que está el teclado, y el mes que se ve es siempre el suyo:
 * pasar de mes, de año o de década es mover el cursor.
 */
@Component({
  selector: 'af-date-picker-desktop',
  imports: [AfIconComponent, AfLiveRegionComponent],
  templateUrl: './af-date-picker-desktop.component.html',
  styleUrl: './af-date-picker-desktop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-date-picker-desktop',
    '[attr.data-size]': 'size()',
    '[attr.data-density]': 'density()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-readonly]': 'readonly() ? "" : null',
    '[attr.data-invalid]': 'errorText() ? "" : null',
  },
})
export class AfDatePickerDesktopComponent extends AfPickerFieldBase {
  protected readonly defaultInputId = `af-date-picker-desktop-${++nextAfDesktopDatePickerId}`;
  private readonly fullDate = new Intl.DateTimeFormat(this.texts.tag, { dateStyle: 'full' });
  private readonly today = signal('');

  protected readonly view = signal<AfDatePickerView>('day');
  protected readonly cursor = signal(afCalendarToday());
  /** Sólo se anuncia el período cuando alguien lo cambió, no al abrir. */
  private readonly navigated = signal(false);

  protected readonly resolvedPlaceholder = computed(
    () => this.placeholder() ?? AF_DATE_PICKER_PLACEHOLDER,
  );
  protected readonly ariaLabel = computed(() =>
    this.label() ? null : this.resolvedPlaceholder(),
  );
  private readonly selected = computed(() => {
    const value = this.current();
    return isAfDateValue(value) ? value : '';
  });
  protected readonly displayValue = computed(() => this.selected().split('-').reverse().join('/'));

  protected readonly year = computed(() => Number(this.cursor().slice(0, 4)));
  protected readonly month = computed(() => Number(this.cursor().slice(5, 7)) - 1);
  private readonly decade = computed(() => Math.floor(this.year() / 10) * 10);
  protected readonly decadeTitle = computed(() => `${this.decade()} - ${this.decade() + 9}`);
  private readonly period = computed(() => {
    switch (this.view()) {
      case 'day':
        return `${this.texts.months[this.month()]} ${this.year()}`;
      case 'month':
        return `${this.year()}`;
      case 'year':
        return this.decadeTitle();
    }
  });
  protected readonly gridLabel = this.period;
  protected readonly announcement = computed(() =>
    this.open() && this.navigated() ? this.period() : '',
  );
  protected readonly previousLabel = computed(
    () =>
      ({ day: this.texts.prevMonth, month: this.texts.prevYear, year: this.texts.prevDecade })[
        this.view()
      ],
  );
  protected readonly nextLabel = computed(
    () =>
      ({ day: this.texts.nextMonth, month: this.texts.nextYear, year: this.texts.nextDecade })[
        this.view()
      ],
  );

  protected readonly weeks = computed(() => {
    const cells = afCalendarMonthCells(this.cursor(), FIRST_WEEKDAY).map((date) => ({
      date,
      day: Number(date.slice(8)),
      label: this.fullDate.format(afCalendarParseCivilDate(date) ?? undefined),
      outside: !afCalendarIsSameMonth(date, this.cursor()),
      today: date === this.today(),
      selected: date === this.selected(),
      disabled: !this.inRange(date, date),
    }));
    return Array.from({ length: cells.length / 7 }, (_, week) =>
      cells.slice(week * 7, week * 7 + 7),
    );
  });
  protected readonly monthCells = computed(() =>
    this.texts.months.map((label, month) => {
      const key = `${this.cursor().slice(0, 4)}-${String(month + 1).padStart(2, '0')}`;
      return {
        label,
        text: this.texts.monthsShort[month],
        month,
        selected: this.selected().startsWith(key),
        disabled: !this.inRange(`${key}-01`, `${key}-31`),
      };
    }),
  );
  protected readonly yearCells = computed(() =>
    Array.from({ length: 10 }, (_, index) => {
      const year = this.decade() + index;
      return {
        year,
        selected: this.selected().startsWith(`${year}-`),
        disabled: !this.inRange(`${year}-01-01`, `${year}-12-31`),
      };
    }),
  );
  protected readonly todayDisabled = computed(() => !this.inRange(this.today(), this.today()));

  constructor() {
    super('own');
  }

  protected shift(direction: 1 | -1): void {
    const months = { day: 1, month: 12, year: 120 }[this.view()];
    this.moveTo(afCalendarAddMonths(this.cursor(), direction * months));
  }

  protected showView(view: AfDatePickerView): void {
    this.navigated.set(true);
    this.view.set(view);
    this.keepFocusInPanel();
  }

  protected chooseDay(date: string, disabled = false): void {
    if (disabled) {
      return;
    }
    this.close();
    this.commit(date);
  }

  protected chooseMonth(month: number, disabled: boolean): void {
    if (!disabled) {
      this.cursor.set(afCalendarAddMonths(this.cursor(), month - this.month()));
      this.showView('day');
    }
  }

  protected chooseYear(year: number, disabled: boolean): void {
    if (!disabled) {
      this.cursor.set(afCalendarAddMonths(this.cursor(), (year - this.year()) * 12));
      this.showView('month');
    }
  }

  protected chooseToday(): void {
    this.chooseDay(this.today());
  }

  protected onGridKeydown(event: KeyboardEvent): void {
    const next = this.targetFor(event);
    if (next) {
      event.preventDefault();
      event.stopPropagation();
      this.moveTo(next, true);
    }
  }

  protected override onOpen(): void {
    this.today.set(afCalendarToday());
    this.cursor.set(this.selected() || this.nearestInRange(this.today()));
    this.view.set('day');
    this.navigated.set(false);
  }

  protected override focusPanel(): void {
    this.panelRef()?.nativeElement.querySelector<HTMLElement>('[data-active]')?.focus();
  }

  private moveTo(date: string, focus = false): void {
    this.navigated.set(true);
    this.cursor.set(date);
    this.keepFocusInPanel(focus);
  }

  /**
   * Al redibujar puede desaparecer el elemento enfocado. Si el foco estaba en el panel y se
   * perdió, sigue en la celda activa; si estaba en el campo, se queda ahí.
   */
  private keepFocusInPanel(force = false): void {
    const panel = this.panelRef()?.nativeElement;
    const before = panel?.ownerDocument.activeElement;
    if (!panel || !before || !panel.contains(before)) {
      return;
    }
    this.movingFocus = true;
    afterNextRender(
      () => {
        if (force || panel.ownerDocument.activeElement !== before) {
          this.focusPanel();
        }
        this.movingFocus = false;
      },
      { injector: this.injector },
    );
  }

  private targetFor(event: KeyboardEvent): string | null {
    const cursor = this.cursor();
    const view = this.view();
    const days = (count: number) => afCalendarAddDays(cursor, count);
    const months = (count: number) => afCalendarAddMonths(cursor, count);

    if (view === 'day') {
      switch (event.key) {
        case 'ArrowLeft':
          return days(-1);
        case 'ArrowRight':
          return days(1);
        case 'ArrowUp':
          return days(-7);
        case 'ArrowDown':
          return days(7);
        case 'Home':
          return days(-afCalendarDayOfWeek(cursor));
        case 'End':
          return days(6 - afCalendarDayOfWeek(cursor));
        case 'PageUp':
          return months(event.shiftKey ? -12 : -1);
        case 'PageDown':
          return months(event.shiftKey ? 12 : 1);
        default:
          return null;
      }
    }

    const unit = view === 'month' ? 1 : 12;
    const columns = view === 'month' ? MONTH_COLUMNS : YEAR_COLUMNS;
    const page = view === 'month' ? 12 : 120;
    const index = view === 'month' ? this.month() : this.year() - this.decade();
    const last = view === 'month' ? 11 : 9;
    switch (event.key) {
      case 'ArrowLeft':
        return months(-unit);
      case 'ArrowRight':
        return months(unit);
      case 'ArrowUp':
        return months(-unit * columns);
      case 'ArrowDown':
        return months(unit * columns);
      case 'Home':
        return months(-unit * index);
      case 'End':
        return months(unit * (last - index));
      case 'PageUp':
        return months(-page);
      case 'PageDown':
        return months(page);
      default:
        return null;
    }
  }

  /** `true` si alguna fecha entre `from` y `to` se puede elegir. */
  private inRange(from: string, to: string): boolean {
    const min = this.min();
    const max = this.max();
    return (!isAfDateValue(min) || to >= min) && (!isAfDateValue(max) || from <= max);
  }

  private nearestInRange(date: string): string {
    const min = this.min();
    const max = this.max();
    if (isAfDateValue(min) && date < min) {
      return min;
    }
    return isAfDateValue(max) && date > max ? max : date;
  }
}
