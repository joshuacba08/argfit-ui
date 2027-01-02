import { computed, Directive, inject } from '@angular/core';
import type { AfCalendarAvailabilityRequest, AfCalendarRemoteAvailability } from '@argfit-ui/core';

import { reactiveRead, waitForResponse } from '../reactive-read.example';
import { AfCalendarComponent } from './af-calendar.component';

function balance(query: AfCalendarAvailabilityRequest): AfCalendarRemoteAvailability {
  return {
    mode: 'remote',
    requestId: query.requestId,
    slots: query.assignments.map(({ resourceId }) => ({
      start: query.start,
      end: query.end,
      resourceId,
      free: resourceId === 'bands' ? 4 : 1,
    })),
    occurrences: query.visibleOccurrences?.map(balance),
  };
}

/** Only this story simulates a failed first lookup for the coach. */
@Directive({ selector: 'af-calendar[demoAvailability]', exportAs: 'demoAvailability' })
export class CalendarAvailabilityExample {
  private readonly query = inject(AfCalendarComponent).availabilityQuery;
  private failCoachOnce = true;

  private readonly read = reactiveRead(this.query, async (selection, signal) => {
    await waitForResponse(selection.assignments.length === 1 ? 420 : 180, signal);
    if (this.failCoachOnce && selection.assignments.some(item => item.resourceId === 'coach')) {
      this.failCoachOnce = false;
      throw new Error('No se pudo consultar la agenda de la entrenadora.');
    }
    return balance(selection);
  });

  readonly availability = computed<AfCalendarRemoteAvailability | undefined>(() => {
    const selection = this.query();
    if (selection && this.read.pending()) {
      return { mode: 'remote', requestId: selection.requestId, slots: [], pending: true };
    }
    const error = this.read.error();
    if (selection && error) {
      return { mode: 'remote', requestId: selection.requestId, slots: [], error: error.message };
    }
    return this.read.result();
  });
}
