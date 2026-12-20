/**
 * Single source of truth for ResaleJustice pricing.
 * Every screen, document and test reads these values. Do not hard-code
 * price strings anywhere else in src/.
 *
 * v1.2.1 — one consistent story: everything is free during beta and no
 * payment is taken anywhere on the site. Planned prices are only ever shown
 * next to the "Planned after beta" label, never as a discount anchor.
 */
export const PRICING = {
  standard: 19,
  early: 12,
  currency: 'GBP',
} as const;

/** During beta the full pack is free: no payment SDK, no checkout. */
export const LAUNCH_MODE = 'free' as const;

export const DISCOUNT_PCT = Math.round((1 - PRICING.early / PRICING.standard) * 100);

/** Planned price line — always shown with the "Planned after beta" label. */
export const PRICE_LABEL = `Standard £${PRICING.standard} → Early £${PRICING.early}`;

export const PRICE_LABEL_WITH_PCT = `${PRICE_LABEL} (-${DISCOUNT_PCT}%)`;

export const PRICE_NOTES = {
  launchFree: 'Free during beta — no payment is taken on this page.',
  launchPricingNote: 'Free during beta — nothing to pay today.',
  plannedLabel: 'Planned after beta',
  plannedNote: 'Planned after beta: {price}. Prices may change when payments open.',
  earlyApplies: 'Planned prices apply only after beta, when payments open, and may change.',
  courtFeesSeparate: 'Court fees are official fees paid to the court, not to ResaleJustice.',
} as const;
