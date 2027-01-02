import { InjectionToken, type Type } from '@angular/core';
import type { CalendarExchangeComponent } from './af-calendar-exchange.component';
import type { CalendarTimelineComponent } from './af-calendar-timeline.component';

export const AF_TIMELINE_RENDERER = new InjectionToken<Type<CalendarTimelineComponent>>(
  'AfCalendar Timeline',
);

export const AF_EXCHANGE_RENDERER = new InjectionToken<Type<CalendarExchangeComponent>>('AfCalendar Exchange');
