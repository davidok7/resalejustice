import type { EvidenceType, TimelineItem } from '../../types';

const LABELS: Record<EvidenceType, string> = {
  'decision-message': 'Vinted decision message',
  payout: 'Order / payout statement',
  'listing-photo': 'Listing photo',
  'dropoff-receipt': 'Drop-off receipt',
  weight: 'Weight record',
  tracking: 'Courier tracking',
  packing: 'Packed parcel photo',
  'support-thread': 'Vinted Support thread',
  'email-to-platform': 'Email to Vinted',
  chat: 'Buyer chat',
  'return-proof': 'Return proof',
  other: 'Other evidence',
};

export function typeLabel(type: EvidenceType): string {
  return LABELS[type] ?? LABELS.other;
}

export function eventSummary(item: TimelineItem): string {
  const base = typeLabel(item.type);
  const detail = (item.note || '').trim();
  return detail ? `${base} — ${detail}` : base;
}
