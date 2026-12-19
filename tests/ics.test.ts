import { describe, expect, it } from 'vitest';
import { buildDeadlineSet, buildIcs } from '../src/ics/buildIcs';

describe('RJ-5 .ics builder', () => {
  it('computes the three deadlines from today and the 14-day pre-action period', () => {
    const set = buildDeadlineSet('2026-12-20', 14);
    expect(set.sendLetter).toBe('2026-12-20');
    expect(set.deadline).toBe('2027-01-03');
    expect(set.fileClaim).toBe('2027-01-04');
  });

  it('builds a valid all-day VCALENDAR with three events and two alarms each', () => {
    const set = buildDeadlineSet('2026-12-20', 14);
    const ics = buildIcs({
      calendarName: 'ResaleJustice deadlines — VNT-4821-7730',
      uidBase: 'rj-test',
      events: [
        { date: set.sendLetter, summary: 'Send your Letter Before Action', description: 'Order VNT-4821-7730.' },
        { date: set.deadline, summary: 'Letter Before Action deadline — check for a reply' },
        { date: set.fileClaim, summary: 'File with MCOL today' },
      ],
      now: new Date(Date.UTC(2026, 11, 20, 9, 0, 0)),
    });
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(3);
    expect((ics.match(/BEGIN:VALARM/g) ?? []).length).toBe(6);
    expect(ics).toContain('DTSTAMP:20261220T090000Z');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261220');
    expect(ics).toContain('DTEND;VALUE=DATE:20261221');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270103');
    expect(ics).toContain('DTEND;VALUE=DATE:20270104');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270104');
    expect(ics).toContain('DTEND;VALUE=DATE:20270105');
    expect(ics).toContain('UID:rj-test-1@resalejustice.local');
    expect(ics).toContain('UID:rj-test-3@resalejustice.local');
    expect(ics).toContain('TRIGGER:-P2D');
    expect(ics).toContain('TRIGGER:-P1D');
    // CRLF only (no bare LF)
    expect(/\n/.test(ics.replace(/\r\n/g, ''))).toBe(false);
  });

  it('folds long lines to 75 octets or fewer', () => {
    const longSummary = 'A very long event summary '.repeat(8).trim();
    const ics = buildIcs({
      calendarName: 'Test',
      uidBase: 'rj-fold',
      events: [{ date: '2026-12-20', summary: longSummary, description: 'A description that is also quite long '.repeat(6) }],
      now: new Date(Date.UTC(2026, 11, 20, 9, 0, 0)),
    });
    const lines = ics.split('\r\n').filter(Boolean);
    for (const line of lines) {
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
    }
    // unfolded content equals the original summary
    const unfolded = ics.replace(/\r\n[ ]/g, '');
    expect(unfolded).toContain(`SUMMARY:${longSummary}`);
  });

  it('escapes commas, semicolons and newlines in text values', () => {
    const ics = buildIcs({
      calendarName: 'Test, calendar; one',
      uidBase: 'rj-esc',
      events: [{ date: '2026-12-20', summary: 'Send letter; keep copy, today', description: 'Line one\nLine two' }],
      now: new Date(Date.UTC(2026, 11, 20, 9, 0, 0)),
    });
    expect(ics).toContain('X-WR-CALNAME:Test\\, calendar\\; one');
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two');
  });
});
