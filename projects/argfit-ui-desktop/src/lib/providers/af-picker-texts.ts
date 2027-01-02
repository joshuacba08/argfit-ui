import { inject, InjectionToken } from '@angular/core';

import { AF_UI_CONFIG } from '@argfit-ui/core';

export interface AfPickerTexts {
  /** Etiqueta BCP 47 para nombrar los días completos. */
  readonly tag: string;
  readonly today: string;
  readonly clear: string;
  readonly clearValue: string;
  readonly chooseDate: string;
  readonly chooseMonth: string;
  readonly chooseYear: string;
  readonly prevDecade: string;
  readonly nextDecade: string;
  readonly prevYear: string;
  readonly nextYear: string;
  readonly prevMonth: string;
  readonly nextMonth: string;
  readonly prevHour: string;
  readonly nextHour: string;
  readonly prevMinute: string;
  readonly nextMinute: string;
  /** Empiezan en domingo, como `Date#getDay`. */
  readonly weekdays: readonly string[];
  readonly months: readonly string[];
  readonly monthsShort: readonly string[];
}

const english: AfPickerTexts = {
  tag: 'en-US',
  today: 'Today',
  clear: 'Clear',
  clearValue: 'Clear value',
  chooseDate: 'Choose Date',
  chooseMonth: 'Choose Month',
  chooseYear: 'Choose Year',
  prevDecade: 'Previous Decade',
  nextDecade: 'Next Decade',
  prevYear: 'Previous Year',
  nextYear: 'Next Year',
  prevMonth: 'Previous Month',
  nextMonth: 'Next Month',
  prevHour: 'Previous Hour',
  nextHour: 'Next Hour',
  prevMinute: 'Previous Minute',
  nextMinute: 'Next Minute',
  weekdays: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

const spanish: AfPickerTexts = {
  tag: 'es',
  today: 'Hoy',
  clear: 'Limpiar',
  clearValue: 'Borrar valor',
  chooseDate: 'Elegir fecha',
  chooseMonth: 'Elegir mes',
  chooseYear: 'Elegir año',
  prevDecade: 'Década anterior',
  nextDecade: 'Década siguiente',
  prevYear: 'Año anterior',
  nextYear: 'Año siguiente',
  prevMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  prevHour: 'Hora anterior',
  nextHour: 'Hora siguiente',
  prevMinute: 'Minuto anterior',
  nextMinute: 'Minuto siguiente',
  weekdays: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
  months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  monthsShort: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
};

/** Textos de los selectores de fecha y hora según el `locale` de `provideArgfitUi`. */
export const AF_PICKER_TEXTS = new InjectionToken<AfPickerTexts>('AF_PICKER_TEXTS', {
  providedIn: 'root',
  factory: () => (inject(AF_UI_CONFIG).locale === 'es' ? spanish : english),
});
