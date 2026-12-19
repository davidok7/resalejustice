import { isValidISODate } from '../format';

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Reads the first recognisable date from plain text (e.g. a pasted note or a .txt file).
 * Supported: "16 October 2026" · "16 Oct 2026" · "October 16, 2026" ·
 *            16/10/2026 · 16-10-2026 · 2026-10-16
 */
export function dateFromText(text: string): string | null {
  if (!text) return null;
  const sample = text.slice(0, 8000);

  // 16 October 2026
  let m = sample.match(/(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(20\d{2})/);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month) {
      const iso = `${m[3]}-${pad(month)}-${pad(Number(m[1]))}`;
      if (isValidISODate(iso)) return iso;
    }
  }

  // October 16, 2026
  m = sample.match(/([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(20\d{2})/);
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month) {
      const iso = `${m[3]}-${pad(month)}-${pad(Number(m[2]))}`;
      if (isValidISODate(iso)) return iso;
    }
  }

  // 2026-10-16
  m = sample.match(/(20\d{2})[-/.](1[0-2]|0?[1-9])[-/.](3[01]|[12]\d|0?[1-9])(?![0-9])/);
  if (m) {
    const iso = `${m[1]}-${pad(Number(m[2]))}-${pad(Number(m[3]))}`;
    if (isValidISODate(iso)) return iso;
  }

  // 16/10/2026 or 16-10-2026 (UK day-first)
  m = sample.match(/(3[01]|[12]\d|0?[1-9])[/.-](1[0-2]|0?[1-9])[/.-](20\d{2})(?![0-9])/);
  if (m) {
    const iso = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
    if (isValidISODate(iso)) return iso;
  }

  return null;
}
