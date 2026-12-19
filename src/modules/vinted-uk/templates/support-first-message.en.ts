import type { SupportMessageResult, TemplateContext } from '../../types';
import { formatGBP, formatUKDate } from '../../../engine/format';

/**
 * Static template — a short first message for Vinted Support.
 * No AI-written text, no legal citations. The user copies and pastes it.
 */
export function buildSupportMessage(ctx: TemplateContext): SupportMessageResult {
  const orderRef = ctx.orderRef.trim() || '[TO BE COMPLETED]';
  const itemTitle = ctx.itemTitle.trim() || '[TO BE COMPLETED]';
  const claim = ctx.claimAmount > 0 ? formatGBP(ctx.claimAmount) : '[TO BE COMPLETED]';
  const decisionDate = ctx.decisionDate ? formatUKDate(ctx.decisionDate) : '[TO BE COMPLETED]';
  const name = ctx.sender.name.trim() || '[TO BE COMPLETED]';
  const enclosureText =
    ctx.enclosures.length > 0
      ? ctx.enclosures
          .map((e) => e.replace(/^E\d+\s*[—-]\s*/, ''))
          .slice(0, 5)
          .join(', ')
      : 'my evidence';

  let ask: string;
  if (ctx.want === 'return') {
    ask = 'I am asking for the item to be returned.';
  } else if (ctx.want === 'both') {
    ask = 'I am asking for the item to be returned, or for my loss to be covered.';
  } else {
    ask = 'I am asking for my loss to be covered.';
  }

  const text = [
    'Hello Vinted Support,',
    '',
    `I'm asking you to review order ${orderRef} (${itemTitle}, ${claim}).`,
    `On ${decisionDate}, you refunded the buyer and closed the case as final.`,
    ask,
    `I have attached my evidence pack: ${enclosureText}.`,
    '',
    'Please review this and tell me what you can do next.',
    '',
    'Thank you,',
    name,
  ].join('\n');

  return { text, wordCount: countWords(text) };
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
