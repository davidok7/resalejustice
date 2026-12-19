import type { EvidenceItem, EvidenceType } from '../modules/types';
import { dateFromFilename } from '../engine/parse/filenameDate';
import { dateFromText } from '../engine/parse/textDate';
import { dateFromExif } from '../engine/parse/exif';
import { guessEvidenceType } from '../engine/match';
import { createThumbs } from '../engine/thumbs';
import { putStoredFile } from '../store/fileStore';

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const FILE_ERROR = "We couldn't read that file. Try a JPG, PNG, PDF or TXT under 15 MB.";
export const ACCEPT_ATTR = '.jpg,.jpeg,.png,.webp,.pdf,.txt,image/jpeg,image/png,image/webp,application/pdf,text/plain';

const MIME_ALLOWED = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf', 'text/plain']);
const EXT_RE = /\.(jpe?g|png|webp|pdf|txt)$/i;

function randomId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID().slice(0, 13)}`;
    }
  } catch {
    // fall through
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 12)}`;
}

function mimeFor(file: File): string | null {
  const t = (file.type || '').toLowerCase();
  if (t && MIME_ALLOWED.has(t)) return t === 'image/jpg' ? 'image/jpeg' : t;
  if (!EXT_RE.test(file.name)) return t ? null : null;
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'txt') return 'text/plain';
  return null;
}

export interface ProcessedBatch {
  items: EvidenceItem[];
  error: string | null;
}

/**
 * Reads files on the user's device only: date (EXIF → file name → text),
 * suggested evidence type, thumbnails, and stores the blob in IndexedDB.
 * Nothing is uploaded.
 */
export async function processFiles(files: File[], forcedType?: EvidenceType): Promise<ProcessedBatch> {
  const items: EvidenceItem[] = [];
  let hadError = false;

  for (const file of files) {
    if (!file || file.size === 0 || file.size > MAX_FILE_BYTES) {
      hadError = true;
      continue;
    }
    const mime = mimeFor(file);
    if (!mime) {
      hadError = true;
      continue;
    }

    let textSample = '';
    if (mime === 'text/plain') {
      try {
        textSample = (await file.text()).slice(0, 4000);
      } catch {
        hadError = true;
        continue;
      }
    }

    let date: string | null = null;
    let dateSource: EvidenceItem['dateSource'] = 'unknown';
    if (mime.startsWith('image/')) {
      const exifDate = await dateFromExif(file);
      if (exifDate) {
        date = exifDate;
        dateSource = 'exif';
      }
    }
    if (!date) {
      const fnDate = dateFromFilename(file.name);
      if (fnDate) {
        date = fnDate;
        dateSource = 'filename';
      }
    }
    if (!date && textSample) {
      const txDate = dateFromText(textSample);
      if (txDate) {
        date = txDate;
        dateSource = 'text';
      }
    }

    const type: EvidenceType = forcedType ?? guessEvidenceType(file.name, textSample) ?? 'other';

    let thumbDataUrl: string | undefined;
    let pdfImageDataUrl: string | undefined;
    try {
      const thumbs = await createThumbs(file, mime);
      thumbDataUrl = thumbs.thumbDataUrl;
      pdfImageDataUrl = thumbs.pdfImageDataUrl;
    } catch {
      // thumbnails are optional
    }

    const fileId = randomId('f');
    const stored = await putStoredFile({
      id: fileId,
      name: file.name,
      mime,
      size: file.size,
      blob: file,
      thumbDataUrl,
      pdfImageDataUrl,
    });

    items.push({
      id: randomId('ev'),
      type,
      label: file.name,
      date: date ?? undefined,
      dateSource: date ? dateSource : 'unknown',
      note: '',
      file: {
        id: stored ? fileId : undefined,
        name: file.name,
        size: file.size,
        mime,
        thumbDataUrl,
      },
    });
  }

  return { items, error: hadError ? FILE_ERROR : null };
}

export function makeManualItem(moduleTypeLabel: (t: EvidenceType) => string): EvidenceItem {
  return {
    id: randomId('ev'),
    type: 'other',
    label: `${moduleTypeLabel('other')}`,
    dateSource: 'unknown',
    note: '',
  };
}
