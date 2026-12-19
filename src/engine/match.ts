import type { EvidenceType } from '../modules/types';

/** Keyword hints used to suggest an evidence type from a file name or short text. Order = priority on ties. */
const KEYWORDS: [EvidenceType, string[]][] = [
  ['decision-message', ['decision', 'final decision', 'case closed', 'resolution', 'outcome message']],
  ['payout', ['payout', 'balance', 'statement', 'transaction', 'bank', 'order summary', 'order receipt']],
  ['dropoff-receipt', ['dropoff', 'drop off', 'drop-off', 'receipt', 'parcel shop', 'post office', 'counter', 'evri']],
  ['weight', ['weight', 'weigh', 'kg', 'grams']],
  ['tracking', ['tracking', 'track', 'delivered', 'delivery', 'in transit', 'courier']],
  ['packing', ['packing', 'packed', 'sealed', 'packaging', 'shipping label']],
  ['listing-photo', ['listing', 'item photo', 'gallery', 'product photo']],
  ['support-thread', ['support', 'ticket', 'thread', 'help centre', 'help center', 'help']],
  ['email-to-platform', ['email', 'sent mail', 'legal mail', 'mail sent']],
  ['return-proof', ['return', 'damaged', 'opened', 'missing parts']],
  ['chat', ['chat', 'message', 'messages', 'conversation', 'inbox']],
];

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Returns the most likely evidence type for a file name (and optional text sample), or null if unsure. */
export function guessEvidenceType(fileName: string, textSample = ''): EvidenceType | null {
  const haystack = `${normalise(fileName)} ${textSample.toLowerCase()}`;
  let best: EvidenceType | null = null;
  let bestScore = 0;
  for (const [type, words] of KEYWORDS) {
    let score = 0;
    for (const word of words) {
      if (haystack.includes(word)) score += 1;
    }
    if (score > bestScore) {
      best = type;
      bestScore = score;
    }
  }
  return best;
}
