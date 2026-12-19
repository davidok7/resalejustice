/**
 * Single source of truth for ResaleJustice pricing.
 * Every screen, document and test reads these values. Do not hard-code
 * price strings anywhere else in src/.
 */
export const PRICING = {
  standard: 19,
  early: 12,
  currency: 'GBP',
} as const;

/** During launch the full pack is free: no payment SDK, no checkout. */
export const LAUNCH_MODE = 'free' as const;

export const DISCOUNT_PCT = Math.round((1 - PRICING.early / PRICING.standard) * 100);

export const PRICE_LABEL = `Standard £${PRICING.standard} → Early £${PRICING.early}`;

export const PRICE_LABEL_WITH_PCT = `${PRICE_LABEL} (-${DISCOUNT_PCT}%)`;

export const PRICE_NOTES = {
  earlyApplies: 'Early price applies when payments open (may change).',
  launchFree: 'During launch the full pack is free — no payment is taken on this page.',
  launchPricingNote: 'Free during launch — nothing to pay today.',
  courtFeesSeparate: 'Court fees are official fees paid to the court, not to ResaleJustice.',
} as const;
