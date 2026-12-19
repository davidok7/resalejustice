import { toISODate } from '../format';

/**
 * Reads the photo's EXIF "DateTimeOriginal" on the user's device.
 * exifr is loaded lazily and any failure simply returns null, so the app
 * continues with file-name dates or a manual date.
 */
export async function dateFromExif(blob: Blob): Promise<string | null> {
  if (!blob || !/^image\/(jpeg|jpg|tiff?|heic|heif|webp|png)$/i.test(blob.type)) return null;
  try {
    const exifr = await import('exifr');
    const parsed = await exifr.parse(blob, { pick: ['DateTimeOriginal', 'CreateDate', 'ModifyDate'] });
    const candidate: unknown = parsed?.DateTimeOriginal ?? parsed?.CreateDate ?? parsed?.ModifyDate;
    if (candidate instanceof Date && !Number.isNaN(candidate.getTime())) {
      return toISODate(candidate);
    }
    return null;
  } catch {
    return null;
  }
}
