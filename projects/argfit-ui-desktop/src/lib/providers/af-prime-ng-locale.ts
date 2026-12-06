import { inject, InjectionToken } from '@angular/core';
import { PrimeNG } from 'primeng/config';
import type { Translation } from 'primeng/api';

import { AF_UI_CONFIG } from '@argfit-ui/core';

const spanish: Translation = {
  today: 'Hoy',
  clear: 'Limpiar',
  cancel: 'Cancelar',
  apply: 'Aplicar',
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
  prevSecond: 'Segundo anterior',
  nextSecond: 'Segundo siguiente',
  emptyMessage: 'Sin resultados',
  emptyFilterMessage: 'Sin resultados',
  dayNames: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
  dayNamesShort: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
  dayNamesMin: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
  monthNames: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  monthNamesShort: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
};

/** Applies the requested locale once when the desktop renderer is first used. */
export const AF_PRIME_NG_LOCALE = new InjectionToken<void>('AF_PRIME_NG_LOCALE', {
  providedIn: 'root',
  factory: () => {
    if (inject(AF_UI_CONFIG).locale === 'es') {
      inject(PrimeNG).setTranslation(spanish);
    }
  },
});
