import type { LetterContent, TemplateContext } from '../../types';
import { formatGBP, formatUKDate } from '../../../engine/format';

/**
 * Fixed Letter Before Action template. No AI-generated wording and no
 * AI-invented legal citations: every sentence below is a static constant
 * with the user's own facts merged in. The user reviews, edits, signs and
 * sends it themselves.
 */
export function buildLetter(ctx: TemplateContext): LetterContent {
  const orderRef = ctx.orderRef.trim() || '[TO BE COMPLETED]';
  const itemTitle = ctx.itemTitle.trim() || '[TO BE COMPLETED]';
  const decisionDate = ctx.decisionDate ? formatUKDate(ctx.decisionDate) : '[TO BE COMPLETED]';
  const claim = ctx.claimAmount > 0 ? formatGBP(ctx.claimAmount) : '[TO BE COMPLETED]';
  const deadline = ctx.deadlineDate ? formatUKDate(ctx.deadlineDate) : '[TO BE COMPLETED]';
  const quote = ctx.decisionQuote.trim() || '[TO BE COMPLETED]';

  const paragraphs: string[] = [];

  paragraphs.push(
    `I am writing about order ${orderRef} for ${itemTitle}, which I sold on ${ctx.platformName}. ` +
      `On ${decisionDate}, Vinted's decision message said: “${quote}”`,
  );

  let outcomeSentence: string;
  switch (ctx.outcome) {
    case 'refunded-buyer-kept':
      outcomeSentence = 'The buyer was refunded and kept the item. I was left without the item and without payment.';
      break;
    case 'refunded-returned-damaged':
      outcomeSentence = 'The buyer was refunded, and the item came back damaged or lost. I was left out of pocket.';
      break;
    case 'account-blocked':
      outcomeSentence = 'My account was blocked and the money for this order was withheld.';
      break;
    default:
      outcomeSentence = 'I was left without payment for this order.';
  }
  paragraphs.push(outcomeSentence);

  const breakdown =
    ctx.salePrice > 0
      ? `Sale price ${formatGBP(ctx.salePrice)} plus postage ${formatGBP(ctx.postage)}, less ${formatGBP(ctx.amountReceived)} received. `
      : '';
  const demandText =
    ctx.want === 'return'
      ? `I am asking for the return of the item. ${breakdown}The amount I lost is ${claim}.`
      : ctx.want === 'both'
        ? `I am asking for the return of the item or payment of ${claim}. ${breakdown}`
        : `I am asking you to pay me ${claim}. ${breakdown}`;
  paragraphs.push(demandText.trim());

  paragraphs.push(
    `I want to resolve this without going to court. Please reply by ${deadline}, which is ${ctx.module.filing.preAction.letterBeforeClaimDays} days after the date of this letter.`,
  );

  paragraphs.push(
    `If I do not receive a reply or payment by ${deadline}, I intend to issue a claim in the County Court.`,
  );

  let interestSentence: string | undefined;
  if (ctx.includeInterest) {
    const rate = ctx.module.filing.interest.ratePercent;
    interestSentence =
      `I also intend to claim interest at ${rate}% a year from the date the money became due under section 69 of the County Courts Act 1984. ` +
      `Please check this point with the court before relying on it.`;
  }

  return {
    title: 'LETTER BEFORE ACTION',
    heading: `Re: Order ${orderRef} — ${itemTitle} — Claim amount ${claim}`,
    paragraphs,
    interestSentence,
    timelineHeading: 'Facts and evidence',
    enclosuresHeading: 'Enclosures',
    signature: 'Yours faithfully,',
    footer: 'Prepared with ResaleJustice — an evidence pack formatter. Not legal advice. Review and edit before sending.',
  };
}
