import { isValidISODate } from '../format';

/**
 * Reads a date from a file name on the user's device.
 * Supported: 2026-10-16 · 2026_10_16 · 2026.10.16 · 20261016 ·
 *            16-10-2026 · 16_10_2026 · 16.10.2026 · 16-10-26
 */
export function dateFromFilename(name: string): string | null {
  const base = name.replace(/\.[a-z0-9]{1,5}$/i, '');

  // 1) YYYY-MM-DD / YYYY_MM_DD / YYYY.MM.DD
  let m = base.match(/(20\d{2})[-_.](1[0-2]|0?[1-9])[-_.](3[01]|[12]\d|0?[1-9])(?![0-9])/);
  if (m) {
    const iso = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    if (isValidISODate(iso)) return iso;
  }

  // 2) YYYYMMDD
  m = base.match(/(?:^|[^0-9])(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:[^0-9]|$)/);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    if (isValidISODate(iso)) return iso;
  }

  // 3) DD-MM-YYYY / DD_MM_YYYY / DD.MM.YYYY
  m = base.match(/(3[01]|[12]\d|0?[1-9])[-_.](1[0-2]|0?[1-9])[-_.](20\d{2})(?![0-9])/);
  if (m) {
    const iso = `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    if (isValidISODate(iso)) return iso;
  }

  // 4) DD-MM-YY
  m = base.match(/(?:^|[^0-9])(3[01]|[12]\d|0?[1-9])[-_.](1[0-2]|0?[1-9])[-_.](\d{2})(?:[^0-9]|$)/);
  if (m) {
    const iso = `20${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    if (isValidISODate(iso)) return iso;
  }

  return null;
}

function pad(v: string): string {
  return v.padStart(2, '0');
}
