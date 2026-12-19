/**
 * Creates on-device thumbnails for image evidence.
 * - thumbDataUrl: small (~260px) JPEG for cards and lists
 * - pdfImageDataUrl: ~1000px JPEG for embedding in the evidence pack PDF
 */

export interface ThumbResult {
  thumbDataUrl?: string;
  pdfImageDataUrl?: string;
  width?: number;
  height?: number;
}

const IMAGE_MIME = /^image\/(jpeg|jpg|png|webp|gif|bmp)$/i;

async function drawScaled(bitmap: ImageBitmap, maxSize: number, quality: number): Promise<string | undefined> {
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function createThumbs(blob: Blob, mime: string): Promise<ThumbResult> {
  if (!IMAGE_MIME.test(mime)) return {};
  try {
    const bitmap = await createImageBitmap(blob);
    const thumbDataUrl = await drawScaled(bitmap, 280, 0.8);
    const pdfImageDataUrl = await drawScaled(bitmap, 1000, 0.84);
    const width = bitmap.width;
    const height = bitmap.height;
    bitmap.close();
    return { thumbDataUrl, pdfImageDataUrl, width, height };
  } catch {
    return {};
  }
}
