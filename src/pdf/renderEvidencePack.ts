import { PDFDocument } from 'pdf-lib';
import type { DateSource, TemplateContext } from '../modules/types';
import { formatGBP, formatShortDate, formatUKDate } from '../engine/format';
import { COLORS, PdfWriter, createFonts, dataUrlToBytes } from './writer';

export interface PackImage {
  evidenceId: string;
  dataUrl: string;
}

export interface RenderPackArgs {
  ctx: TemplateContext;
  images: PackImage[];
  /** ISO date the pack was generated */
  generatedAt: string;
}

const SOURCE_LABEL: Record<DateSource, string> = {
  exif: 'from photo',
  filename: 'from filename',
  text: 'from text',
  manual: 'you set',
  unknown: 'date needed',
};

function tierColor(tier: TemplateContext['score']['tier']) {
  if (tier === 'complete' || tier === 'ready') return COLORS.green;
  if (tier === 'almost') return COLORS.amber;
  return COLORS.red;
}

function sectionTitle(w: PdfWriter, num: string, title: string): void {
  w.ensure(42);
  w.page.drawRectangle({ x: w.MX, y: w.y - 18, width: 24, height: 18, color: COLORS.tealSoft });
  w.line(num, w.MX + 7, w.y - 12.5, { font: 'bold', size: 8, color: COLORS.tealDark });
  w.line(title, w.MX + 32, w.y - 13.5, { font: 'bold', size: 13.5, color: COLORS.ink });
  w.y -= 26;
}

function drawCoverHeader(w: PdfWriter, ctx: TemplateContext, title: string, subtitle: string): void {
  const page = w.page;
  const bandH = 152;
  page.drawRectangle({ x: 0, y: w.H - bandH, width: w.W, height: bandH, color: COLORS.navy });
  page.drawRectangle({ x: 0, y: w.H - bandH - 3, width: w.W, height: 3, color: COLORS.teal });

  // subtle geometric accent lines in the band
  for (let i = 0; i < 5; i += 1) {
    page.drawLine({
      start: { x: w.W - 150 + i * 26, y: w.H - bandH + 16 },
      end: { x: w.W - 90 + i * 26, y: w.H - 18 },
      thickness: 0.7,
      color: COLORS.teal,
      opacity: 0.18,
    });
  }

  // brand mark
  page.drawRectangle({ x: w.MX, y: w.H - 62, width: 26, height: 26, color: COLORS.teal });
  const rjW = w.font('bold').widthOfTextAtSize('RJ', 10);
  w.line('RJ', w.MX + (26 - rjW) / 2, w.H - 53, { font: 'bold', size: 10, color: COLORS.white });
  w.line('ResaleJustice', w.MX + 34, w.H - 46, { font: 'bold', size: 14, color: COLORS.white });
  w.line('Evidence pack formatter · Not legal advice', w.MX + 34, w.H - 58, {
    font: 'regular',
    size: 8,
    color: COLORS.white,
    opacity: 0.68,
  });

  w.line(title, w.MX, w.H - 104, { font: 'bold', size: 27, color: COLORS.white });
  w.line(subtitle, w.MX, w.H - 122, { font: 'regular', size: 9, color: COLORS.white, opacity: 0.78 });

  w.y = w.H - bandH - 26;
}

export async function renderEvidencePackPdf(args: RenderPackArgs): Promise<Uint8Array> {
  const { ctx, images, generatedAt } = args;
  const doc = await PDFDocument.create();
  const fonts = await createFonts(doc);
  const w = new PdfWriter(doc, fonts);
  const labels = ctx.module.templates.evidencePackLabels(ctx);

  w.setFooter(labels.footer);
  w.setRunningTitle(labels.title);
  w.addPage();

  // ------------------------------------------------------------------ COVER
  drawCoverHeader(w, ctx, labels.title, labels.subtitle);

  // Case summary card
  sectionTitle(w, '01', labels.metaHeading);
  const entries: [string, string][] = [
    [labels.rows.orderRef, ctx.orderRef],
    [labels.rows.item, ctx.itemTitle],
    [labels.rows.salePrice, formatGBP(ctx.salePrice)],
    [labels.rows.postage, formatGBP(ctx.postage)],
    [labels.rows.amountReceived, formatGBP(ctx.amountReceived)],
    [labels.rows.netLoss, formatGBP(ctx.netLoss)],
    [labels.rows.outcome, ctx.outcomeLabel],
    [labels.rows.decisionDate, ctx.decisionDate ? formatUKDate(ctx.decisionDate) : 'Date needed'],
    [labels.rows.defendantPath, ctx.defendantPath === 'platform' ? ctx.recipient.name : 'Buyer (address provided by you)'],
    [labels.rows.claimAmount, formatGBP(ctx.claimAmount)],
    [labels.rows.preparedFor, ctx.sender.name],
    [labels.rows.preparedOn, formatUKDate(generatedAt)],
  ];
  const cols2 = 2;
  const cellW = (w.contentW - 24) / cols2;
  const rows = Math.ceil(entries.length / cols2);
  const rowH = 34;
  const cardH = rows * rowH + 16;
  w.ensure(cardH + 8);
  const cardTop = w.y;
  w.rect(w.MX, cardTop - cardH, w.contentW, cardH, { fill: COLORS.soft, border: COLORS.line, borderWidth: 0.7 });
  entries.forEach(([label, value], i) => {
    const col = i % cols2;
    const row = Math.floor(i / cols2);
    const x = w.MX + 12 + col * (cellW + 8);
    const yTop = cardTop - 10 - row * rowH;
    w.line(label.toUpperCase(), x, yTop - 8, { font: 'bold', size: 6.6, color: COLORS.ink3 });
    const valueLines = w.wrap(value || '—', 'bold', 9.2, cellW - 12).slice(0, 2);
    valueLines.forEach((lineText, li) => {
      w.line(lineText, x, yTop - 20 - li * 10.5, { font: 'bold', size: 9.2, color: COLORS.ink });
    });
  });
  w.y = cardTop - cardH - 20;

  // Score block
  sectionTitle(w, '02', labels.scoreHeading);
  const scoreH = 96;
  w.ensure(scoreH + 8);
  const scoreTop = w.y;
  w.rect(w.MX, scoreTop - scoreH, w.contentW, scoreH, { fill: COLORS.white, border: COLORS.lineStrong, borderWidth: 0.8 });
  // accent bar
  w.page.drawRectangle({ x: w.MX, y: scoreTop - scoreH, width: 4, height: scoreH, color: tierColor(ctx.score.tier) });
  // big score
  w.line(String(ctx.score.score), w.MX + 20, scoreTop - 56, { font: 'bold', size: 40, color: tierColor(ctx.score.tier) });
  const scoreDigitsW = w.font('bold').widthOfTextAtSize(String(ctx.score.score), 40);
  w.line('/ 100', w.MX + 20 + scoreDigitsW + 6, scoreTop - 56, { font: 'bold', size: 10, color: COLORS.ink3 });
  w.line(ctx.score.label, w.MX + 20, scoreTop - 74, { font: 'bold', size: 10.5, color: COLORS.ink });
  w.line(ctx.score.caption, w.MX + 20, scoreTop - 88, { font: 'regular', size: 7.8, color: COLORS.ink2 });

  // progress bar on the right
  const barX = w.MX + 250;
  const barW = w.contentW - 250 - 22;
  const barY = scoreTop - 46;
  w.page.drawRectangle({ x: barX, y: barY, width: barW, height: 10, color: COLORS.line });
  const fillW = Math.max(0.001, (barW * ctx.score.score) / 100);
  w.page.drawRectangle({ x: barX, y: barY, width: fillW, height: 10, color: tierColor(ctx.score.tier) });
  w.line(`${ctx.score.onFile} of ${ctx.score.total} key items on file`, barX, scoreTop - 66, {
    font: 'bold',
    size: 8.8,
    color: COLORS.ink,
  });
  const noteLines = w.wrap(
    'Essential items count 3x. Recommended items count 1x. "I don\'t have this" counts as 0.',
    'regular',
    7.4,
    barW,
  );
  noteLines.slice(0, 2).forEach((lineText, li) => {
    w.line(lineText, barX, scoreTop - 79 - li * 9, { font: 'regular', size: 7.4, color: COLORS.ink3 });
  });
  w.y = scoreTop - scoreH - 22;

  // Decision message quote (cover highlight)
  if (ctx.decisionQuote) {
    w.ensure(130);
    sectionTitle(w, '03', labels.highlightHeading);
    const quoteLines = w.wrap(`“${ctx.decisionQuote}”`, 'serifItalic', 12.5, w.contentW - 44);
    const boxH = quoteLines.length * 17 + 60;
    const top = w.y;
    w.rect(w.MX, top - boxH, w.contentW, boxH, { fill: COLORS.tealSoft, border: COLORS.teal, borderWidth: 0.7 });
    w.page.drawRectangle({ x: w.MX, y: top - boxH, width: 4, height: boxH, color: COLORS.teal });
    quoteLines.forEach((lineText, li) => {
      w.line(lineText, w.MX + 20, top - 26 - li * 17, { font: 'serifItalic', size: 12.5, color: COLORS.ink });
    });
    const meta = `Vinted decision message${ctx.decisionDate ? ` · ${formatUKDate(ctx.decisionDate)}` : ''} · Order ${ctx.orderRef} · Claim ${formatGBP(ctx.claimAmount)}`;
    w.line(w.wrap(meta, 'bold', 7.8, w.contentW - 40)[0] ?? meta, w.MX + 20, top - boxH + 14, {
      font: 'bold',
      size: 7.8,
      color: COLORS.ink2,
    });
    w.y = top - boxH - 20;
  }

  // ------------------------------------------------------- TIMELINE PAGE(S)
  w.addPage({ runningHeader: true });
  sectionTitle(w, '04', labels.timelineHeading);

  const tCols = [44, 82, w.contentW - 44 - 82 - 84, 84];
  const tHeaders = ['EXHIBIT', 'DATE', 'EVENT', 'DATE SOURCE'];
  const drawTimelineHeader = () => {
    w.page.drawRectangle({ x: w.MX, y: w.y - 18, width: w.contentW, height: 18, color: COLORS.navy });
    let cx = w.MX;
    tHeaders.forEach((h, i) => {
      w.line(h, cx + 6, w.y - 12.5, { font: 'bold', size: 6.8, color: COLORS.white });
      cx += tCols[i];
    });
    w.y -= 18;
  };
  drawTimelineHeader();
  ctx.timeline.forEach((item, index) => {
    const eventText = ctx.module.templates.eventSummary(item);
    const eventLines = w.wrap(eventText, 'regular', 8.4, tCols[2] - 12);
    const rowH = Math.max(21, eventLines.length * 10.6 + 9);
    if (w.y - rowH < w.bottomY) {
      w.addPage({ runningHeader: true });
      drawTimelineHeader();
    }
    if (index % 2 === 1) {
      w.page.drawRectangle({ x: w.MX, y: w.y - rowH, width: w.contentW, height: rowH, color: COLORS.soft });
    }
    w.page.drawLine({
      start: { x: w.MX, y: w.y - rowH },
      end: { x: w.W - w.MX, y: w.y - rowH },
      thickness: 0.5,
      color: COLORS.line,
    });
    w.line(item.exhibit, w.MX + 6, w.y - 13.5, { font: 'bold', size: 8.4, color: COLORS.teal });
    w.line(item.date ? formatShortDate(item.date) : 'Date needed', w.MX + tCols[0] + 6, w.y - 13.5, {
      font: item.date ? 'regular' : 'bold',
      size: 8.4,
      color: item.date ? COLORS.ink : COLORS.red,
    });
    eventLines.forEach((lineText, li) => {
      w.line(lineText, w.MX + tCols[0] + tCols[1] + 6, w.y - 13.5 - li * 10.6, { font: 'regular', size: 8.4, color: COLORS.ink });
    });
    const source = item.date ? SOURCE_LABEL[item.dateSource] ?? item.dateSource : 'date needed';
    w.line(source, w.MX + tCols[0] + tCols[1] + tCols[2] + 6, w.y - 13.5, {
      font: 'regular',
      size: 7.8,
      color: item.date ? COLORS.ink2 : COLORS.red,
    });
    w.y -= rowH;
  });
  if (ctx.timeline.length === 0) {
    w.paragraph('No evidence items were added. Add files on the Evidence score screen to build the timeline.', {
      size: 9,
      color: COLORS.ink3,
      spaceAfter: 4,
    });
  }
  w.gap(8);
  if (ctx.timeline.some((t) => !t.date)) {
    w.paragraph('Items marked "Date needed" are listed first. Add a date on the Evidence score screen to place them in order.', {
      size: 7.8,
      color: COLORS.ink3,
      lineHeight: 1.4,
    });
  }
  w.gap(14);

  // ------------------------------------------------------------ EVIDENCE INDEX
  sectionTitle(w, '05', labels.indexHeading);
  ctx.timeline.forEach((item) => {
    w.ensure(42);
    const top = w.y;
    // exhibit chip
    w.page.drawRectangle({ x: w.MX, y: top - 16, width: 28, height: 16, color: COLORS.tealSoft });
    w.line(item.exhibit, w.MX + 6, top - 12, { font: 'bold', size: 8, color: COLORS.tealDark });
    const titleText = ctx.module.templates.typeLabel(item.type);
    w.line(titleText, w.MX + 36, top - 11.5, {
      font: 'bold',
      size: 9.2,
      color: COLORS.ink,
    });
    const metaParts = [
      item.date ? formatUKDate(item.date) : 'Date needed',
      SOURCE_LABEL[item.dateSource] ?? item.dateSource,
    ];
    if (item.file?.name) metaParts.push(item.file.name);
    const metaLines = w.wrap(metaParts.join('  ·  '), 'regular', 7.8, w.contentW - 36).slice(0, 1);
    w.line(metaLines[0] ?? '', w.MX + 36, top - 24, { font: 'regular', size: 7.8, color: COLORS.ink2 });
    const sub = item.note ? w.wrap(item.note, 'regular', 8, w.contentW - 36).slice(0, 2) : [];
    sub.forEach((lineText, li) => {
      w.line(lineText, w.MX + 36, top - 35 - li * 9.6, { font: 'regular', size: 8, color: COLORS.ink2 });
    });
    const blockH = 38 + sub.length * 9.6;
    w.page.drawLine({
      start: { x: w.MX, y: top - blockH },
      end: { x: w.W - w.MX, y: top - blockH },
      thickness: 0.5,
      color: COLORS.line,
    });
    w.y = top - blockH - 2;
  });
  w.gap(14);

  // --------------------------------------------------------------- APPENDIX
  const rules = ctx.module.ruleSet.rules.filter((r) => ctx.score.applicable.includes(r.id));
  const notProvided = rules
    .filter((r) => !ctx.score.satisfied.includes(r.id))
    .map((r) => ({
      title: r.title,
      status: ctx.score.waived.includes(r.id) ? 'Not provided' : r.severity === 'essential' ? 'Missing — essential' : 'Missing — recommended',
      color: ctx.score.waived.includes(r.id) ? COLORS.ink3 : r.severity === 'essential' ? COLORS.red : COLORS.amber,
    }));
  if (notProvided.length > 0) {
    const appendixH = 34 + notProvided.length * 17 + 8;
    if (w.y - appendixH < w.bottomY) w.addPage({ runningHeader: true });
    sectionTitle(w, '06', labels.appendixHeading);
    for (const row of notProvided) {
      w.ensure(18);
      const top = w.y;
      w.page.drawRectangle({ x: w.MX, y: top - 9, width: 5, height: 5, color: row.color });
      w.line(row.title, w.MX + 12, top - 10, { font: 'regular', size: 8.8, color: COLORS.ink });
      const sw = w.font('bold').widthOfTextAtSize(row.status, 7.6);
      w.line(row.status, w.W - w.MX - sw, top - 10, { font: 'bold', size: 7.6, color: row.color });
      w.y = top - 17;
    }
    w.gap(12);
  }

  // ------------------------------------------------------- ATTACHED EVIDENCE
  const imageByEvidence = new Map(images.map((im) => [im.evidenceId, im]));
  const withImages = ctx.timeline.filter((t) => imageByEvidence.has(t.evidenceId));
  const imgH = 110;
  const cellH = imgH + 29;
  if (withImages.length > 0) {
    if (w.y - (34 + cellH + 8) < w.bottomY) w.addPage({ runningHeader: true });
  } else {
    w.ensure(60);
  }
  sectionTitle(w, '07', 'Attached evidence');

  if (withImages.length === 0) {
    w.paragraph('No image evidence is attached to this pack.', { size: 9, color: COLORS.ink3 });
    w.gap(8);
  } else {
    const gridCols = 2;
    const gap = 14;
    const cellW = (w.contentW - gap) / gridCols;
    let col = 0;
    for (const item of withImages) {
      const im = imageByEvidence.get(item.evidenceId)!;
      if (col === 0) w.ensure(cellH + 6);
      const cellX = w.MX + col * (cellW + gap);
      const cellTop = w.y;
      w.page.drawRectangle({
        x: cellX,
        y: cellTop - imgH,
        width: cellW,
        height: imgH,
        color: COLORS.soft,
        borderColor: COLORS.line,
        borderWidth: 0.7,
      });
      const decoded = dataUrlToBytes(im.dataUrl);
      if (decoded) {
        try {
          const embedded = decoded.mime.includes('png')
            ? await doc.embedPng(decoded.bytes)
            : await doc.embedJpg(decoded.bytes);
          const scale = Math.min((cellW - 10) / embedded.width, (imgH - 10) / embedded.height);
          const dw = embedded.width * scale;
          const dh = embedded.height * scale;
          w.page.drawImage(embedded, {
            x: cellX + (cellW - dw) / 2,
            y: cellTop - imgH + (imgH - dh) / 2,
            width: dw,
            height: dh,
          });
        } catch {
          w.line('Image could not be embedded', cellX + 8, cellTop - imgH / 2, { size: 7.5, color: COLORS.ink3 });
        }
      }
      const cap = `${item.exhibit} — ${item.file?.name ?? ctx.module.templates.typeLabel(item.type)}`;
      w.line(w.wrap(cap, 'bold', 7.6, cellW)[0] ?? cap, cellX, cellTop - imgH - 12, {
        font: 'bold',
        size: 7.6,
        color: COLORS.ink,
      });
      w.line(item.date ? formatUKDate(item.date) : 'Date needed', cellX, cellTop - imgH - 22, {
        font: 'regular',
        size: 7.4,
        color: item.date ? COLORS.ink2 : COLORS.red,
      });
      col += 1;
      if (col >= gridCols) {
        col = 0;
        w.y = cellTop - cellH - 6;
      }
    }
    if (col !== 0) w.y = w.y - cellH - 6;
  }
  w.gap(8);

  // Closing note
  w.ensure(52);
  w.rect(w.MX, w.y - 40, w.contentW, 40, { fill: COLORS.soft, border: COLORS.line, borderWidth: 0.6 });
  w.paragraph(
    'This pack was formatted from files you provided on your own device. It is not legal advice, and it does not predict the outcome of any claim. Review every page before you send or file it.',
    { x: w.MX + 12, width: w.contentW - 24, size: 7.8, color: COLORS.ink2, lineHeight: 1.4 },
  );

  w.finalize();

  doc.setTitle('Evidence Timeline Pack — ResaleJustice');
  doc.setAuthor('ResaleJustice');
  doc.setSubject('Evidence Timeline Pack. Not legal advice. Review and edit before sending.');
  doc.setCreator('ResaleJustice — evidence pack formatter');
  doc.setProducer('pdf-lib');

  return doc.save();
}
