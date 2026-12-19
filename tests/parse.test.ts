import { describe, expect, it } from 'vitest';
import { dateFromFilename } from '../src/engine/parse/filenameDate';
import { dateFromText } from '../src/engine/parse/textDate';
import { guessEvidenceType } from '../src/engine/match';
import { addDaysISO, daysBetweenISO, formatGBP, formatShortDate, formatUKDate, isValidISODate, parseISODate, toISODate, todayISO } from '../src/engine/format';
import { buildSupportMessage } from '../src/modules/vinted-uk/templates/support-first-message.en';
import { buildLetter } from '../src/modules/vinted-uk/templates/letter-before-action.en';
import { buildTimeline } from '../src/engine/timeline';
import { computeScore } from '../src/engine/score';
import { buildTemplateContext } from '../src/engine/merge';
import { getModule } from '../src/modules/registry';
import { createEmptyCase } from '../src/store/types';
import { netLossOf } from '../src/store/types';
import { SAMPLE_FILES, SAMPLE_DECISION_QUOTE } from '../src/modules/vinted-uk/sample';

const mod = getModule('vinted-uk');

describe('on-device date parsing', () => {
  it('reads dates from file names', () => {
    expect(dateFromFilename('2026-10-16-vinted-decision.png')).toBe('2026-10-16');
    expect(dateFromFilename('2026_10_05-receipt.jpg')).toBe('2026-10-05');
    expect(dateFromFilename('16.10.2026 chat.png')).toBe('2026-10-16');
    expect(dateFromFilename('dropoff-05-10-26.png')).toBe('2026-10-05');
    expect(dateFromFilename('20261016_photo.png')).toBe('2026-10-16');
    expect(dateFromFilename('IMG_2043.png')).toBeNull();
    expect(dateFromFilename('2026-02-31-photo.png')).toBeNull();
  });

  it('reads dates from text', () => {
    expect(dateFromText('Delivered on 8 October 2026 at 14:22')).toBe('2026-10-08');
    expect(dateFromText('Delivered 8 Oct 2026')).toBe('2026-10-08');
    expect(dateFromText('October 16, 2026: decision')).toBe('2026-10-16');
    expect(dateFromText('Decision date: 2026-10-16')).toBe('2026-10-16');
    expect(dateFromText('Receipt 05/10/2026 14:06')).toBe('2026-10-05');
    expect(dateFromText('no date here')).toBeNull();
  });

  it('guesses evidence type from sample file names', () => {
    for (const def of SAMPLE_FILES) {
      expect(guessEvidenceType(def.file)).toBe(def.type);
    }
    expect(guessEvidenceType('2026-10-18-payout-statement.png')).toBe('payout');
    expect(guessEvidenceType('random.png')).toBeNull();
  });
});

describe('formatting helpers', () => {
  it('formats UK dates and GBP', () => {
    expect(formatUKDate('2026-12-20')).toBe('20 December 2026');
    expect(formatShortDate('2026-10-03')).toBe('3 Oct 2026');
    expect(formatGBP(320)).toBe('£320');
    expect(formatGBP(4.49)).toBe('£4.49');
    expect(formatGBP(1250)).toBe('£1,250');
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('')).toBe(false);
  });

  it('adds days across month, year and leap boundaries without timezone drift', () => {
    expect(addDaysISO('2026-12-20', 14)).toBe('2027-01-03');
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysISO('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetweenISO('2026-10-16', '2027-01-03')).toBe(79);
    expect(toISODate(parseISODate('2026-10-05'))).toBe('2026-10-05');
    expect(todayISO(new Date(2026, 11, 20, 23, 30))).toBe('2026-12-20');
  });

  it('computes net loss from sale price, postage and amount received', () => {
    expect(netLossOf({ salePrice: 320, postage: 0, amountReceived: 0 })).toBe(320);
    expect(netLossOf({ salePrice: 320, postage: 4.5, amountReceived: 100 })).toBe(224.5);
    expect(netLossOf({ salePrice: 320, postage: 0, amountReceived: 400 })).toBe(0);
  });
});

describe('static templates', () => {
  const state = createEmptyCase('tpl00001', '2026-12-20T09:00:00.000Z');
  state.intake.orderRef = 'VNT-4821-7730';
  state.intake.itemTitle = '2-person inflatable tent';
  state.intake.salePrice = 320;
  state.intake.lossDate = '2026-10-16';
  state.intake.decisionDate = '2026-10-16';
  state.intake.decisionQuote = SAMPLE_DECISION_QUOTE;
  state.intake.outcome = 'refunded-buyer-kept';
  state.sender = { name: 'Alex Morgan', address: '14 Harbour Road, Bristol BS1 4QA', email: 'alex.morgan@example.com' };
  state.evidence = [
    { id: '1', type: 'listing-photo', label: 'listing.png', date: '2026-10-03', dateSource: 'filename' },
    { id: '2', type: 'dropoff-receipt', label: 'receipt.png', date: '2026-10-05', dateSource: 'filename' },
    { id: '3', type: 'decision-message', label: 'decision.png', date: '2026-10-16', dateSource: 'filename' },
  ];
  const timeline = buildTimeline(state.evidence, { summary: (it) => mod.templates.eventSummary(it as never) });
  const score = computeScore(mod.ruleSet, state.evidence, [], state.intake.outcome);
  const ctx = buildTemplateContext({ caseState: state, module: mod, timeline, score, today: '2026-12-20' });

  it('merges the support message with facts and keeps it under 120 words', () => {
    const msg = buildSupportMessage(ctx);
    expect(msg.wordCount).toBeLessThanOrEqual(120);
    expect(msg.wordCount).toBeGreaterThan(20);
    expect(msg.text).toContain('VNT-4821-7730');
    expect(msg.text).toContain('16 October 2026');
    expect(msg.text).toContain('Alex Morgan');
    expect(msg.text).not.toMatch(/section \d|statute|act 1984/i);
  });

  it('fills the fixed Letter Before Action template with user facts', () => {
    const letter = buildLetter(ctx);
    expect(letter.title).toBe('LETTER BEFORE ACTION');
    expect(letter.heading).toContain('VNT-4821-7730');
    expect(letter.heading).toContain('£320');
    expect(letter.paragraphs.join(' ')).toContain(SAMPLE_DECISION_QUOTE);
    expect(letter.paragraphs.join(' ')).toContain('3 January 2027');
    expect(letter.paragraphs.join(' ')).toContain('14 days');
    expect(letter.footer).toBe('Prepared with ResaleJustice — an evidence pack formatter. Not legal advice. Review and edit before sending.');
    expect(letter.interestSentence).toBeUndefined();
  });

  it('adds the optional interest sentence only when the toggle is on', () => {
    const withInterest = {
      ...ctx,
      includeInterest: true,
      interestAmount: 4.56,
      caseState: { ...state, pack: { ...state.pack, includeInterest: true } },
    };
    const letter = buildLetter(withInterest);
    expect(letter.interestSentence).toContain('8% a year');
    expect(letter.interestSentence).toContain('County Courts Act 1984');
  });

  it('addresses the platform defendant by default and the buyer when selected', () => {
    expect(ctx.recipient.name).toBe('Vinted Platform Limited');
    expect(ctx.recipient.address).toContain('5 New Street Square');
    expect(ctx.recipient.companyNumber).toBe('15015234');
    const buyerCtx = {
      ...ctx,
      caseState: { ...state, defendantPath: 'buyer' as const, intake: { ...state.intake, buyerName: 'Sam Buyer', buyerAddress: '2 High Street, Leeds LS1 1AA' } },
    };
    const rebuilt = buildTemplateContext({ caseState: buyerCtx.caseState, module: mod, timeline, score, today: '2026-12-20' });
    expect(rebuilt.recipient.name).toBe('Sam Buyer');
    expect(rebuilt.recipient.address).toBe('2 High Street, Leeds LS1 1AA');
    expect(rebuilt.recipient.companyNumber).toBeUndefined();
  });

  it('shows [TO BE COMPLETED] for missing merge fields', () => {
    const empty = createEmptyCase('empty001', '2026-12-20T09:00:00.000Z');
    const emptyCtx = buildTemplateContext({
      caseState: empty,
      module: mod,
      timeline: [],
      score: computeScore(mod.ruleSet, [], [], empty.intake.outcome),
      today: '2026-12-20',
    });
    expect(emptyCtx.sender.name).toBe('[TO BE COMPLETED]');
    expect(emptyCtx.orderRef).toBe('[TO BE COMPLETED]');
    expect(emptyCtx.claimAmount).toBe(0);
  });
});
