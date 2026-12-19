import { PDFDocument } from 'pdf-lib';
import type { TemplateContext } from '../modules/types';
import { formatGBP, formatUKDate } from '../engine/format';
import { COLORS, PdfWriter, createFonts } from './writer';

function drawBrandStrip(w: PdfWriter, rightLabel: string): void {
  const top = w.H - 30;
  // Brand mark: rounded-looking teal tile with RJ
  w.page.drawRectangle({ x: w.MX, y: top - 16, width: 18, height: 18, color: COLORS.teal });
  const markFont = w.font('bold');
  const rjW = markFont.widthOfTextAtSize('RJ', 7.5);
  w.line('RJ', w.MX + (18 - rjW) / 2, top - 11.5, { font: 'bold', size: 7.5, color: COLORS.white });
  w.line('ResaleJustice', w.MX + 24, top - 12, { font: 'bold', size: 10, color: COLORS.ink });
  const sub = 'Evidence pack formatter';
  w.line(sub, w.MX + 24 + w.font('bold').widthOfTextAtSize('ResaleJustice', 10) + 6, top - 12, {
    font: 'regular',
    size: 8,
    color: COLORS.ink3,
  });
  const rw = w.font('bold').widthOfTextAtSize(rightLabel, 7.5);
  w.line(rightLabel, w.W - w.MX - rw, top - 11.5, { font: 'bold', size: 7.5, color: COLORS.ink3 });
  w.page.drawLine({
    start: { x: w.MX, y: top - 22 },
    end: { x: w.W - w.MX, y: top - 22 },
    thickness: 1.6,
    color: COLORS.teal,
  });
  w.y = top - 44;
}

function statBox(w: PdfWriter, x: number, y: number, width: number, label: string, value: string): void {
  w.page.drawRectangle({
    x,
    y: y - 36,
    width,
    height: 36,
    color: COLORS.soft,
    borderColor: COLORS.line,
    borderWidth: 0.7,
  });
  w.line(label.toUpperCase(), x + 10, y - 13, { font: 'bold', size: 6.8, color: COLORS.ink3 });
  w.line(value, x + 10, y - 28, { font: 'bold', size: 10, color: COLORS.ink });
}

export async function renderLetterPdf(ctx: TemplateContext): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = await createFonts(doc);
  const w = new PdfWriter(doc, fonts);
  const letter = ctx.module.templates.buildLetter(ctx);

  w.setFooter(letter.footer);
  w.setRunningTitle('Letter Before Action');
  w.addPage();
  drawBrandStrip(w, 'Not legal advice');
  w.y += 6;

  // Sender block (right aligned)
  const senderW = 230;
  const senderX = w.W - w.MX - senderW;
  w.paragraph(ctx.sender.name, { x: senderX, width: senderW, align: 'right', font: 'bold', size: 9.5 });
  w.paragraph(ctx.sender.address, { x: senderX, width: senderW, align: 'right', size: 8.8, color: COLORS.ink2, lineHeight: 1.35 });
  w.paragraph(ctx.sender.email, { x: senderX, width: senderW, align: 'right', size: 8.8, color: COLORS.ink2, spaceAfter: 4 });
  w.paragraph(formatUKDate(ctx.letterDate), { x: senderX, width: senderW, align: 'right', size: 9, color: COLORS.ink2, spaceAfter: 10 });

  // Recipient block
  w.paragraph('To', { size: 7.5, font: 'bold', color: COLORS.ink3, spaceAfter: 2 });
  w.paragraph(ctx.recipient.name, { font: 'bold', size: 10.5, spaceAfter: 1 });
  w.paragraph(ctx.recipient.address, { size: 9.5, color: COLORS.ink2, lineHeight: 1.35, spaceAfter: 1 });
  if (ctx.recipient.companyNumber) {
    w.paragraph(`Company No. ${ctx.recipient.companyNumber}`, { size: 8.5, color: COLORS.ink3, spaceAfter: 2 });
  }
  w.gap(8);

  // Title
  w.paragraph('LETTER BEFORE ACTION', { font: 'bold', size: 18.5, color: COLORS.ink, lineHeight: 1.1, spaceAfter: 5 });
  w.page.drawRectangle({ x: w.MX, y: w.y - 3, width: 54, height: 3, color: COLORS.teal });
  w.gap(9);
  w.paragraph(letter.heading, { font: 'bold', size: 10.5, color: COLORS.ink, spaceAfter: 9 });

  // Summary boxes
  w.ensure(56);
  const boxW = (w.contentW - 16) / 3;
  const boxY = w.y;
  statBox(w, w.MX, boxY, boxW, 'Claim amount', formatGBP(ctx.claimAmount));
  statBox(w, w.MX + boxW + 8, boxY, boxW, 'Reply by', formatUKDate(ctx.deadlineDate));
  statBox(w, w.MX + (boxW + 8) * 2, boxY, boxW, 'Order', ctx.orderRef);
  w.gap(43);

  // Body paragraphs
  for (const para of letter.paragraphs) {
    w.paragraph(para, { size: 9.8, lineHeight: 1.4, spaceAfter: 5 });
  }
  if (letter.interestSentence) {
    w.paragraph(letter.interestSentence, { font: 'italic', size: 9.5, color: COLORS.ink2, lineHeight: 1.45, spaceAfter: 9 });
  }

  // Timeline table
  w.ensure(64);
  w.gap(2);
  w.paragraph(letter.timelineHeading, { font: 'bold', size: 10.5, color: COLORS.ink, spaceAfter: 5 });

  const cols = [46, 84, w.contentW - 46 - 84];
  const headers = ['EXHIBIT', 'DATE', 'EVENT'];
  const drawTableHeader = () => {
    w.page.drawRectangle({ x: w.MX, y: w.y - 18, width: w.contentW, height: 18, color: COLORS.navy });
    let cx = w.MX;
    headers.forEach((h, i) => {
      w.line(h, cx + 6, w.y - 12.5, { font: 'bold', size: 7, color: COLORS.white });
      cx += cols[i];
    });
    w.y -= 18;
  };

  drawTableHeader();
  ctx.timeline.forEach((item, index) => {
    const eventText = ctx.module.templates.eventSummary(item);
    const eventLines = w.wrap(eventText, 'regular', 8.2, cols[2] - 12);
    const rowH = Math.max(17, eventLines.length * 9.8 + 5.5);
    if (w.y - rowH < w.bottomY) {
      w.addPage({ runningHeader: true });
      drawTableHeader();
    }
    if (index % 2 === 1) {
      w.page.drawRectangle({ x: w.MX, y: w.y - rowH, width: w.contentW, height: rowH, color: COLORS.soft });
    }
    // bottom border
    w.page.drawLine({
      start: { x: w.MX, y: w.y - rowH },
      end: { x: w.W - w.MX, y: w.y - rowH },
      thickness: 0.5,
      color: COLORS.line,
    });
    w.line(item.exhibit, w.MX + 6, w.y - 12, { font: 'bold', size: 8.2, color: COLORS.teal });
    w.line(item.date ? formatUKDate(item.date) : 'Date needed', w.MX + cols[0] + 6, w.y - 12, {
      font: item.date ? 'regular' : 'bold',
      size: 8.2,
      color: item.date ? COLORS.ink : COLORS.red,
    });
    eventLines.forEach((lineText, li) => {
      w.line(lineText, w.MX + cols[0] + cols[1] + 6, w.y - 12 - li * 9.8, { font: 'regular', size: 8.2, color: COLORS.ink });
    });
    w.y -= rowH;
  });
  w.gap(9);

  // Enclosures
  w.ensure(36);
  w.paragraph(letter.enclosuresHeading, { font: 'bold', size: 10.5, color: COLORS.ink, spaceAfter: 4 });
  if (ctx.enclosures.length === 0) {
    w.paragraph('No enclosures listed.', { size: 9, color: COLORS.ink3, spaceAfter: 8 });
  } else {
    const encLines: string[] = [];
    for (const enc of ctx.enclosures) {
      encLines.push(...w.wrap(enc, 'regular', 8.2, w.contentW / 2 - 12));
    }
    const rowsEnc = Math.ceil(encLines.length / 2);
    w.ensure(rowsEnc * 10.2 + 4);
    encLines.forEach((lineText, i) => {
      const col = i < rowsEnc ? 0 : 1;
      const row = i < rowsEnc ? i : i - rowsEnc;
      w.line(lineText, w.MX + col * (w.contentW / 2 + 4), w.y - 8.5 - row * 10.2, { font: 'regular', size: 8.2, color: COLORS.ink2 });
    });
    w.y -= rowsEnc * 10.2 + 4;
  }

  // Closing / signature
  w.ensure(66);
  w.paragraph(letter.signature, { size: 10, spaceAfter: 16 });
  w.paragraph('Signature: ______________________________', { size: 9, color: COLORS.ink3, spaceAfter: 4 });
  w.paragraph(ctx.sender.name, { font: 'bold', size: 10, spaceAfter: 2 });

  w.finalize();

  doc.setTitle('Letter Before Action — ResaleJustice');
  doc.setAuthor('ResaleJustice');
  doc.setSubject('Letter Before Action template with your facts. Not legal advice. Review and edit before sending.');
  doc.setCreator('ResaleJustice — evidence pack formatter');
  doc.setProducer('pdf-lib');

  return doc.save();
}
