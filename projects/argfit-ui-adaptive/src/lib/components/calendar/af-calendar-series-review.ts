import {
  afCalendarAddDays,
  afCalendarBookingWindow,
  afCalendarCheckAvailability,
  afCalendarDiffDays,
  afCalendarEventKey,
  afCalendarProjectEvent,
  type AfCalendarAvailabilityRequest,
  type AfCalendarAvailabilityResult,
  type AfCalendarBookingCheck,
  type AfCalendarEvent,
  type AfCalendarEventDraft,
  type AfCalendarRecurrenceEngine,
  type AfCalendarRecurrenceScope,
  type AfCalendarVisibleRange,
} from '@argfit-ui/core';

type Selection = Omit<AfCalendarAvailabilityRequest, 'requestId'>;

/** Mantener la hora local del origen al aplicar un cambio a varias semanas. */
export function seriesSelection(
  base: Selection,
  draft: AfCalendarEventDraft,
  previous: AfCalendarEvent | undefined,
  scope: AfCalendarRecurrenceScope,
  events: readonly AfCalendarEvent[],
  range: AfCalendarVisibleRange,
  expand?: AfCalendarRecurrenceEngine,
): Selection {
  const proposed: AfCalendarEvent = {
    id: previous?.id ?? '',
    colorToken: 'neutral',
    ...draft,
    timeZone: base.timeZone,
  };
  let slots: readonly AfCalendarEvent[];
  if (!previous && draft.recurrence && expand) {
    scope = 'all';
    slots = expand(proposed, range);
    if (!slots.some((e) => e.date === draft.date)) slots = [proposed, ...slots];
  } else if (previous?.seriesId && scope !== 'this') {
    const zone = previous.sourceTimeZone ?? base.timeZone;
    const local = (e: AfCalendarEvent) => afCalendarProjectEvent(e, base.timeZone, zone);
    const edit = local(proposed);
    const first = local(previous);
    const deltaDays = afCalendarDiffDays(first.date, edit.date);
    const duration = edit.endDate ? afCalendarDiffDays(edit.date, edit.endDate) : 1;
    const key = afCalendarEventKey(previous);
    const others = events.filter(
      (e) =>
        e.seriesId === previous.seriesId &&
        e.state !== 'cancelled' &&
        e.date >= range.start &&
        e.date < range.end &&
        afCalendarEventKey(e) !== key &&
        (scope === 'all' ||
          (e.recurrence && previous.recurrence && e.occurrenceId && previous.occurrenceId
            ? e.occurrenceId > previous.occurrenceId
            : e.date + 'T' + e.start >= previous.date + 'T' + previous.start)),
    );
    slots = [
      { ...proposed, occurrenceId: previous.occurrenceId, seriesId: previous.seriesId },
      ...others.map((e) => {
        const date = afCalendarAddDays(local(e).date, deltaDays);
        return afCalendarProjectEvent(
          {
            ...edit,
            id: e.id,
            occurrenceId: e.occurrenceId,
            seriesId: e.seriesId,
            sourceVersion: e.sourceVersion,
            date,
            endDate: edit.kind === 'all-day' ? afCalendarAddDays(date, duration) : undefined,
          },
          zone,
          base.timeZone,
        );
      }),
    ];
  } else return base;
  const visibleOccurrences = slots.map((e, i) => ({
    ...base,
    ...afCalendarBookingWindow(e),
    requestId: String(i),
    eventId: previous ? e.id : undefined,
    occurrenceId: e.occurrenceId,
    seriesId: previous?.seriesId,
    sourceVersion: e.sourceVersion ?? base.sourceVersion,
  }));
  return { ...base, recurrenceScope: scope, visibleOccurrences };
}

export function checkVisibleSeries(check: AfCalendarBookingCheck): AfCalendarAvailabilityResult {
  const { query, availability } = check;
  const slots = query.visibleOccurrences;
  if (!slots || (availability?.mode === 'remote' && availability.pending)) {
    return afCalendarCheckAvailability(check);
  }
  if (availability?.mode === 'remote' && availability.requestId !== query.requestId)
    return { status: 'unknown', message: 'Comprobando sesiones visibles…' };
  if (availability?.mode === 'remote' && availability.error)
    return { status: 'unknown', message: availability.error };
  // Sustituir el conjunto en edición y computar las demás propuestas como ocupación.
  const ids = new Set(slots.map((s) => JSON.stringify([s.eventId, s.seriesId, s.occurrenceId])));
  const local =
    availability?.mode === 'local'
      ? {
          ...availability,
          events: availability.events.filter((e) => !ids.has(afCalendarEventKey(e))),
        }
      : undefined;
  const replies = new Map(
    availability?.mode === 'remote'
      ? availability.occurrences?.map((reply) => [reply.requestId, reply])
      : [],
  );
  for (const slot of slots) {
    const data = local
      ? {
          ...local,
          holds: [
            ...(local.holds ?? []),
            ...slots
              .filter((other) => other !== slot && other.start < slot.end && other.end > slot.start)
              .flatMap((other) =>
                other.assignments.map((a) => ({ ...a, start: other.start, end: other.end })),
              ),
          ],
        }
      : replies.get(slot.requestId);
    const result = afCalendarCheckAvailability({ ...check, query: slot, availability: data });
    if (result.status !== 'available')
      return { ...result, message: slot.start.slice(0, 10) + ' · ' + result.message };
  }
  return {
    status: 'available',
    message: slots.length + ' en el rango revisado · El resto de la serie requiere confirmación',
  };
}
