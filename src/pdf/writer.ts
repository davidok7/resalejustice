import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';

export type RGBColor = ReturnType<typeof rgb>;

/** A4 in points */
export const A4 = { width: 595.28, height: 841.89 } as const;

export type FontKey = 'regular' | 'bold' | 'italic' | 'serif' | 'serifBold' | 'serifItalic';

export interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  serif: PDFFont;
  serifBold: PDFFont;
  serifItalic: PDFFont;
}

export const COLORS = {
  ink: rgb(0.043, 0.106, 0.169),
  ink2: rgb(0.302, 0.376, 0.447),
  ink3: rgb(0.545, 0.604, 0.667),
  line: rgb(0.89, 0.918, 0.941),
  lineStrong: rgb(0.8, 0.843, 0.878),
  soft: rgb(0.953, 0.965, 0.976),
  teal: rgb(0.055, 0.624, 0.557),
  tealDark: rgb(0.039, 0.435, 0.4),
  tealSoft: rgb(0.894, 0.965, 0.953),
  green: rgb(0.071, 0.718, 0.416),
  greenSoft: rgb(0.914, 0.98, 0.949),
  amber: rgb(0.937, 0.58, 0.043),
  amberSoft: rgb(1, 0.961, 0.89),
  red: rgb(0.898, 0.282, 0.302),
  redSoft: rgb(0.996, 0.925, 0.925),
  navy: rgb(0.043, 0.086, 0.133),
  white: rgb(1, 1, 1),
};

const WINANSI_EXTRA = new Set(
  '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'.split(''),
);

/** pdf-lib standard fonts use WinAnsi; map or drop anything outside it so PDF generation never throws. */
export function pdfSafe(text: string): string {
  let out = '';
  for (const ch of text ?? '') {
    const code = ch.codePointAt(0) ?? 63;
    if (ch === '\n' || ch === '\r' || ch === '\t') {
      out += ch;
      continue;
    }
    if (code >= 32 && code <= 126) {
      out += ch;
      continue;
    }
    if (code >= 160 && code <= 255) {
      out += ch;
      continue;
    }
    if (WINANSI_EXTRA.has(ch)) {
      out += ch;
      continue;
    }
    if (ch === '→') out += ' -> ';
    else if (ch === '←') out += ' <- ';
    else if (ch === '✓') out += 'v';
    else if (ch === '•') out += '-';
    else if (ch === '’' || ch === '‘') out += "'";
    else out += ' ';
  }
  return out.replace(/\r\n?/g, '\n');
}

export async function createFonts(doc: PDFDocument): Promise<Fonts> {
  return {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
    serif: await doc.embedFont(StandardFonts.TimesRoman),
    serifBold: await doc.embedFont(StandardFonts.TimesRomanBold),
    serifItalic: await doc.embedFont(StandardFonts.TimesRomanItalic),
  };
}

export interface TextOpts {
  font?: FontKey;
  size?: number;
  color?: RGBColor;
  opacity?: number;
  lineHeight?: number;
}

export interface ParagraphOpts extends TextOpts {
  x?: number;
  width?: number;
  spaceAfter?: number;
  align?: 'left' | 'right' | 'center';
}

export class PdfWriter {
  readonly W = A4.width;
  readonly H = A4.height;
  readonly MX = 48;
  readonly contentW = A4.width - 48 * 2;
  /** Top of the writable area */
  readonly topY = A4.height - 54;
  /** Writable content may not drop below this y (footer zone) */
  readonly bottomY = 66;

  pages: PDFPage[] = [];
  page!: PDFPage;
  y = 0;
  private footerText = '';
  private runningTitle = '';

  constructor(
    public doc: PDFDocument,
    public fonts: Fonts,
  ) {}

  setFooter(footerText: string): void {
    this.footerText = footerText;
  }

  setRunningTitle(title: string): void {
    this.runningTitle = title;
  }

  addPage(opts: { runningHeader?: boolean } = {}): PDFPage {
    this.page = this.doc.addPage([this.W, this.H]);
    this.pages.push(this.page);
    this.y = this.topY;
    if (opts.runningHeader && this.runningTitle) {
      this.drawRunningHeader(this.page);
    }
    return this.page;
  }

  private drawRunningHeader(page: PDFPage): void {
    page.drawText(pdfSafe(`ResaleJustice — ${this.runningTitle}`), {
      x: this.MX,
      y: this.H - 32,
      size: 7.5,
      font: this.fonts.bold,
      color: COLORS.ink3,
    });
    const right = 'Not legal advice';
    const w = this.fonts.bold.widthOfTextAtSize(right, 7.5);
    page.drawText(right, { x: this.W - this.MX - w, y: this.H - 32, size: 7.5, font: this.fonts.bold, color: COLORS.ink3 });
    page.drawLine({
      start: { x: this.MX, y: this.H - 40 },
      end: { x: this.W - this.MX, y: this.H - 40 },
      thickness: 0.6,
      color: COLORS.line,
    });
    // Slightly lower the cursor to sit under the running header
    if (this.y > this.H - 66) this.y = this.H - 66;
  }

  ensure(height: number): void {
    if (this.y - height < this.bottomY) {
      this.addPage({ runningHeader: true });
    }
  }

  gap(height: number): void {
    this.y -= height;
  }

  font(key: FontKey): PDFFont {
    return this.fonts[key];
  }

  wrap(text: string, fontKey: FontKey, size: number, maxWidth: number): string[] {
    const font = this.fonts[fontKey];
    const safe = pdfSafe(text);
    const lines: string[] = [];
    for (const para of safe.split('\n')) {
      const words = para.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push('');
        continue;
      }
      let line = '';
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          line = candidate;
        } else if (line === '') {
          // single word wider than the column: break by character
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, size) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
        } else {
          lines.push(line);
          line = word;
        }
      }
      if (line) lines.push(line);
    }
    return lines;
  }

  /** Draws wrapped text at the current cursor and advances y. */
  paragraph(text: string, opts: ParagraphOpts = {}): number {
    const fontKey = opts.font ?? 'regular';
    const size = opts.size ?? 10;
    const lineHeight = (opts.lineHeight ?? 1.45) * size;
    const x = opts.x ?? this.MX;
    const width = opts.width ?? this.contentW;
    const font = this.fonts[fontKey];
    const color = opts.color ?? COLORS.ink;
    const lines = this.wrap(text, fontKey, size, width);
    if (this.y - lineHeight < this.bottomY) this.addPage({ runningHeader: true });
    for (const line of lines) {
      if (this.y - lineHeight < this.bottomY) this.addPage({ runningHeader: true });
      let drawX = x;
      if (opts.align === 'right') drawX = x + width - font.widthOfTextAtSize(line, size);
      else if (opts.align === 'center') drawX = x + (width - font.widthOfTextAtSize(line, size)) / 2;
      this.page.drawText(line, {
        x: drawX,
        y: this.y - size,
        size,
        font,
        color,
        opacity: opts.opacity ?? 1,
      });
      this.y -= lineHeight;
    }
    if (opts.spaceAfter) this.y -= opts.spaceAfter;
    return lines.length;
  }

  /** Single line at an absolute position (no cursor change). */
  line(text: string, x: number, y: number, opts: TextOpts = {}): void {
    this.page.drawText(pdfSafe(text), {
      x,
      y,
      size: opts.size ?? 9,
      font: this.fonts[opts.font ?? 'regular'],
      color: opts.color ?? COLORS.ink,
      opacity: opts.opacity ?? 1,
    });
  }

  rect(
    x: number,
    y: number,
    width: number,
    height: number,
    opts: { fill?: RGBColor; border?: RGBColor; borderWidth?: number; opacity?: number; borderOpacity?: number } = {},
  ): void {
    this.page.drawRectangle({
      x,
      y,
      width,
      height,
      color: opts.fill,
      opacity: opts.fill ? (opts.opacity ?? 1) : undefined,
      borderColor: opts.border,
      borderWidth: opts.border ? (opts.borderWidth ?? 0.8) : undefined,
      borderOpacity: opts.border ? (opts.borderOpacity ?? 1) : undefined,
    });
  }

  hr(opts: { color?: RGBColor; thickness?: number; y?: number; space?: number } = {}): void {
    if (opts.y !== undefined) {
      this.page.drawLine({
        start: { x: this.MX, y: opts.y },
        end: { x: this.W - this.MX, y: opts.y },
        thickness: opts.thickness ?? 0.8,
        color: opts.color ?? COLORS.line,
      });
      return;
    }
    this.ensure(6 + (opts.space ?? 10));
    this.y -= opts.space ? opts.space / 2 : 4;
    this.page.drawLine({
      start: { x: this.MX, y: this.y },
      end: { x: this.W - this.MX, y: this.y },
      thickness: opts.thickness ?? 0.8,
      color: opts.color ?? COLORS.line,
    });
    this.y -= opts.space ? opts.space / 2 : 6;
  }

  /** Draws the footer on every page. Call once at the end. */
  finalize(): void {
    const total = this.pages.length;
    this.pages.forEach((p, i) => {
      p.drawLine({
        start: { x: this.MX, y: 46 },
        end: { x: this.W - this.MX, y: 46 },
        thickness: 0.6,
        color: COLORS.line,
      });
      if (this.footerText) {
        const words = this.wrap(this.footerText, 'regular', 7.3, this.contentW - 70);
        p.drawText(words[0] ?? '', { x: this.MX, y: 32, size: 7.3, font: this.fonts.regular, color: COLORS.ink3 });
      }
      const label = `Page ${i + 1} of ${total}`;
      const w = this.fonts.bold.widthOfTextAtSize(label, 7.3);
      p.drawText(label, { x: this.W - this.MX - w, y: 32, size: 7.3, font: this.fonts.bold, color: COLORS.ink3 });
    });
  }
}

/** Decodes a data URL into bytes + mime. */
export function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } | null {
  const match = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return { bytes, mime };
}
