/** Minimal RFC 5545 calendar builder for the filing deadlines. */

export interface IcsEvent {
  /** ISO date YYYY-MM-DD — all-day event */
  date: string;
  summary: string;
  description?: string;
}

export interface IcsOptions {
  calendarName: string;
  uidBase: string;
  events: IcsEvent[];
  /** Fixed clock for reproducible tests */
  now?: Date;
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function compact(iso: string): string {
  return iso.replace(/-/g, '');
}

function nextDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + 1);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function utcStamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(
    d.getUTCMinutes(),
  )}${pad(d.getUTCSeconds())}Z`;
}

/** Fold lines longer than 75 octets (RFC 5545 §3.1). */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  let out = '';
  let current = '';
  let currentLen = 0;
  for (const ch of line) {
    const chLen = new TextEncoder().encode(ch).length;
    const limit = out === '' ? 75 : 74; // continuation lines start with a space
    if (currentLen + chLen > limit) {
      out += (out === '' ? '' : '\r\n ') + current;
      current = ch;
      currentLen = chLen;
    } else {
      current += ch;
      currentLen += chLen;
    }
  }
  return out + (out === '' ? '' : '\r\n ') + current;
}

export function buildIcs(opts: IcsOptions): string {
  const stamp = utcStamp(opts.now ?? new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ResaleJustice//Filing deadlines//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(opts.calendarName)}`,
  ];

  opts.events.forEach((ev, i) => {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${opts.uidBase}-${i + 1}@resalejustice.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${compact(ev.date)}`);
    lines.push(`DTEND;VALUE=DATE:${nextDay(ev.date)}`);
    lines.push(`SUMMARY:${escapeText(ev.summary)}`);
    if (ev.description) lines.push(`DESCRIPTION:${escapeText(ev.description)}`);
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeText(ev.summary)}`);
    lines.push('TRIGGER:-P2D');
    lines.push('END:VALARM');
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeText(ev.summary)}`);
    lines.push('TRIGGER:-P1D');
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export interface DeadlineSet {
  sendLetter: string;
  deadline: string;
  fileClaim: string;
}

export function buildDeadlineSet(today: string, letterDays: number): DeadlineSet {
  const addDays = (iso: string, days: number): string => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };
  return {
    sendLetter: today,
    deadline: addDays(today, letterDays),
    fileClaim: addDays(today, letterDays + 1),
  };
}
