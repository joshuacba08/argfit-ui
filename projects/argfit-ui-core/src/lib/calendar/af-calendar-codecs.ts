import type { AfCalendarEvent } from '../types/calendar.types';
import { afCalendarAddDays, afCalendarParseCivilDate } from './af-calendar-date';
import { afCalendarBookingWindow } from './af-calendar-booking';
import { afCalendarProjectEvent } from './af-calendar-display';
import { afCalendarInstants } from './af-calendar-format';

const columns = [
  'id',
  'seriesId',
  'occurrenceId',
  'title',
  'subtitle',
  'date',
  'start',
  'end',
  'kind',
  'endDate',
  'timeZone',
  'type',
  'colorToken',
  'state',
] as const;
const risky = /^(?:[\s\uFEFF]*[=+@\-']|[\t\r\n])/u;

function quote(field: string) {
  const safe = risky.test(field) ? "'" + field : field;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function writeCsv(events: readonly AfCalendarEvent[], zone: string) {
  return (
    [
      columns.join(','),
      ...events.map((e) =>
        columns.map((k) => quote(e[k] ?? (k === 'timeZone' ? zone : ''))).join(','),
      ),
    ].join('\r\n') + '\r\n'
  );
}

export function readCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false,
    closed = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? '\n';
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === ',' || ch === '\r' || ch === '\n') {
      row.push(cell.startsWith("'") && risky.test(cell.slice(1)) ? cell.slice(1) : cell);
      cell = '';
      closed = false;
      if (ch !== ',') {
        if (row.length > 1 || row[0]) rows.push(row);
        row = [];
        if (ch === '\r' && text[i + 1] === '\n') i++;
      }
    } else if (closed || (ch === '"' && cell)) throw new Error('Comillas CSV incorrectas.');
    else if (ch === '"') quoted = true;
    else cell += ch;
  }
  const header = rows.shift();
  if (quoted || header?.length !== columns.length || !columns.every((key, i) => header[i] === key))
    throw new Error('Revisa la cabecera o las comillas del CSV.');
  return rows.map((values, i) => {
    if (values.length !== columns.length) throw new Error('Registro CSV incompleto · ' + (i + 2));
    return Object.fromEntries(columns.flatMap((key, j) => (values[j] ? [[key, values[j]]] : [])));
  });
}

const escapeText = (v: string) =>
  v
    .replaceAll('\\', '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[,;]/g, '\\$&');
const unescapeText = (v: string) =>
  v.replace(/\\([\\,;nN])/g, (_, c: string) => (/[nN]/.test(c) ? '\n' : c));
const compact = (date: string) => date.replace(/[-:]/g, '');
const utc = (ms: number) => compact(new Date(ms).toISOString().slice(0, 19)) + 'Z';

function fold(line: string) {
  const encoder = new TextEncoder();
  let length = 0,
    out = '';
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    if (length + bytes > 75) {
      out += '\r\n ';
      length = 1;
    }
    out += ch;
    length += bytes;
  }
  return out;
}

export function writeIcs(events: readonly AfCalendarEvent[], zone: string) {
  const stamp = utc(Date.now());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ArgFit UI//Calendar//ES'];
  for (const event of events) {
    if (event.seriesId || event.occurrenceId || event.recurrence)
      throw new Error('Usa JSON para conservar las series y sus identidades.');
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + escapeText(event.id),
      'DTSTAMP:' + stamp,
      'SUMMARY:' + escapeText(event.title),
    );
    if (event.subtitle) lines.push('DESCRIPTION:' + escapeText(event.subtitle));
    const span = afCalendarBookingWindow(event);
    let start = 0;
    for (const [key, value] of [
      ['DTSTART', span.start],
      ['DTEND', span.end],
    ]) {
      if (event.kind === 'all-day') lines.push(key + ';VALUE=DATE:' + compact(value.slice(0, 10)));
      else {
        const times = afCalendarInstants(value, event.timeZone ?? zone);
        if (times.length !== 1) throw new Error('Hora ambigua o inexistente · ' + value);
        if (key === 'DTSTART') start = times[0];
        else if (times[0] <= start || times[0] - start >= 86400000)
          throw new Error('Usa JSON para intervalos horarios de 24 horas o más.');
        lines.push(key + ':' + utc(times[0]));
      }
    }
    lines.push('END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

function parseDate(value: string) {
  const date = value.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  if (value.length !== 8 || !afCalendarParseCivilDate(date))
    throw new Error('Fecha iCalendar inválida.');
  return date;
}

export function readIcs(text: string, zone: string, warnings: Set<string>) {
  const lines = text
    .trim()
    .replace(/\r?\n[ \t]/g, '')
    .split(/\r?\n/);
  if (
    lines.shift() !== 'BEGIN:VCALENDAR' ||
    lines.pop() !== 'END:VCALENDAR' ||
    !lines.includes('VERSION:2.0')
  )
    throw new Error('Se requiere iCalendar 2.0.');
  const events: AfCalendarEvent[] = [];
  let fields: Map<string, string> | undefined;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT' && !fields) {
      fields = new Map();
      continue;
    }
    if (!fields) {
      if (/^(BEGIN:|END:|METHOD:)/.test(line)) throw new Error('Solo se admiten eventos simples.');
      continue;
    }
    if (line !== 'END:VEVENT') {
      const colon = line.indexOf(':');
      const key = line.slice(0, colon).toUpperCase();
      if (
        colon < 1 ||
        fields.has(key) ||
        (/^(?:BEGIN|END|RRULE|RDATE|EXDATE|RECURRENCE-ID|STATUS|DTSTART|DTEND)(?:;|$)/.test(key) &&
          !/^DT(?:START|END)(?:;VALUE=DATE)?$/.test(key))
      )
        throw new Error('Propiedad no compatible · ' + key);
      if (
        ![
          'UID',
          'DTSTAMP',
          'SUMMARY',
          'DESCRIPTION',
          'DTSTART',
          'DTEND',
          'DTSTART;VALUE=DATE',
          'DTEND;VALUE=DATE',
        ].includes(key)
      )
        warnings.add('Se omiten propiedades adicionales de iCalendar.');
      fields.set(key, unescapeText(line.slice(colon + 1)));
      continue;
    }
    const all = fields.has('DTSTART;VALUE=DATE');
    const suffix = all ? ';VALUE=DATE' : '';
    const start = fields.get('DTSTART' + suffix) ?? '';
    const end = fields.get('DTEND' + suffix) ?? '';
    if (
      fields.has('DTSTART') === all ||
      fields.has('DTEND') === all ||
      (!all && ![start, end].every((v) => /^\d{8}T(?:[01]\d|2[0-3])[0-5]\d00Z$/.test(v)))
    )
      throw new Error('Usa días completos o instantes UTC con precisión de minutos.');
    const date = parseDate(start.slice(0, 8)),
      last = parseDate(end.slice(0, 8));
    if (
      end <= start ||
      (all && (start.length !== 8 || end.length !== 8)) ||
      (!all &&
        date !== last &&
        (last !== afCalendarAddDays(date, 1) || end.slice(9) >= start.slice(9)))
    )
      throw new Error('Duración de evento no compatible.');
    const clock = (s: string) => s.slice(9, 11) + ':' + s.slice(11, 13);
    const event: AfCalendarEvent = {
      id: fields.get('UID') ?? '',
      title: fields.get('SUMMARY') ?? '',
      subtitle: fields.get('DESCRIPTION'),
      kind: all ? 'all-day' : 'timed',
      date,
      colorToken: 'neutral',
      start: all ? '00:00' : clock(start),
      end: all ? '00:00' : clock(end),
      ...(all ? { endDate: last } : {}),
    };
    const projected = afCalendarProjectEvent(event, 'UTC', zone);
    if (!all) {
      const span = afCalendarBookingWindow(projected);
      for (const [wall, original] of [
        [span.start, start],
        [span.end, end],
      ]) {
        const times = afCalendarInstants(wall, zone);
        if (times.length !== 1 || utc(times[0]) !== original)
          throw new Error('Horario no representable de forma inequívoca en ' + zone + '.');
      }
    }
    events.push(projected);
    fields = undefined;
  }
  if (fields || !events.length) throw new Error('Falta un evento iCalendar completo.');
  return events;
}
