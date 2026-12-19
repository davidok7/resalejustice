import type { FeeBand } from '../modules/types';
import { formatGBP } from './format';

export interface FeeResult {
  fee: number;
  bandIndex: number;
  bandLabel: string;
}

function bandLabel(bands: FeeBand[], index: number): string {
  const band = bands[index];
  const prev = index > 0 ? bands[index - 1].max : 0;
  if (index === 0) {
    return band.max === null ? 'Any amount' : `Up to ${formatGBP(band.max)}`;
  }
  if (band.max === null) return `Over ${formatGBP(prev ?? 0)}`;
  const lower = (prev ?? 0) + 0.01;
  return `${formatGBP(lower)}–${formatGBP(band.max)}`;
}

function rawFeeForBand(amount: number, band: FeeBand): number {
  if (band.feePercent != null) {
    return Math.round(((amount * band.feePercent) / 100) * 100) / 100;
  }
  return band.fee ?? 0;
}

/** Official issue fee for a claim amount (England & Wales, EX50). Returns null for invalid amounts. */
export function issueFee(amount: number, bands: FeeBand[]): FeeResult | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  for (let i = 0; i < bands.length; i += 1) {
    const band = bands[i];
    if (band.max === null || amount <= band.max) {
      let fee = rawFeeForBand(amount, band);
      if (band.feePercent != null) fee = Math.min(fee, 10000);
      return { fee, bandIndex: i, bandLabel: bandLabel(bands, i) };
    }
  }
  return null;
}

/** Hearing fee band (only shown when the user opens the "If it goes to a hearing" toggle). */
export function hearingFee(amount: number, bands: FeeBand[]): FeeResult | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  for (let i = 0; i < bands.length; i += 1) {
    const band = bands[i];
    if (band.max === null || amount <= band.max) {
      return { fee: band.fee ?? 0, bandIndex: i, bandLabel: bandLabel(bands, i) };
    }
  }
  return null;
}

/** Simple interest estimate used only for the optional statutory interest line. */
export function estimateInterest(amount: number, fromISO: string, toISO: string, ratePercent: number): number {
  const from = new Date(fromISO + 'T00:00:00');
  const to = new Date(toISO + 'T00:00:00');
  const days = Math.max(0, Math.round((to.getTime() - from.getTime()) / 86400000));
  return Math.round(((amount * (ratePercent / 100) * days) / 365) * 100) / 100;
}
