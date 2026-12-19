import { describe, expect, it } from 'vitest';
import { computeScore, itemMatchesRule, rulesForOutcome, ruleStatus, SCORE_CAPTION, scoreLabel } from '../src/engine/score';
import { getModule } from '../src/modules/registry';
import type { EvidenceItem } from '../src/modules/types';

const mod = getModule('vinted-uk');
const rs = mod.ruleSet;

const sampleItems: EvidenceItem[] = [
  { id: '1', type: 'listing-photo', label: 'listing.png', date: '2026-10-03', dateSource: 'filename' },
  { id: '2', type: 'dropoff-receipt', label: 'receipt.png', date: '2026-10-05', dateSource: 'filename' },
  { id: '3', type: 'packing', label: 'packed.png', date: '2026-10-05', dateSource: 'filename' },
  { id: '4', type: 'tracking', label: 'tracking.png', date: '2026-10-08', dateSource: 'filename' },
  { id: '5', type: 'chat', label: 'chat.png', date: '2026-10-12', dateSource: 'filename' },
  { id: '6', type: 'decision-message', label: 'decision.png', date: '2026-10-16', dateSource: 'filename' },
];

describe('RJ-5 score engine', () => {
  it('excludes outcome-specific rules that do not apply', () => {
    expect(rulesForOutcome(rs, 'refunded-buyer-kept').map((r) => r.id)).not.toContain('vinted.return_proof');
    expect(rulesForOutcome(rs, 'refunded-returned-damaged').map((r) => r.id)).toContain('vinted.return_proof');
    expect(rulesForOutcome(rs, 'other')).toHaveLength(9);
  });

  it('scores the sample case at 74 — Almost there', () => {
    const s = computeScore(rs, sampleItems, [], 'refunded-buyer-kept');
    expect(s.score).toBe(74);
    expect(s.label).toBe('Almost there');
    expect(s.tier).toBe('almost');
    expect(s.onFile).toBe(6);
    expect(s.total).toBe(9);
    expect(s.missingEssential).toEqual(['vinted.payout']);
    expect(s.missingRecommended).toEqual(['vinted.support_thread', 'vinted.email_legal']);
    expect(s.caption).toBe('Evidence completeness — not a prediction of outcome.');
    expect(s.caption).toBe(SCORE_CAPTION);
  });

  it('rises to 89 — Ready to format when the payout statement is added', () => {
    const withPayout: EvidenceItem[] = [...sampleItems, { id: '7', type: 'payout', label: 'payout.png' }];
    const s = computeScore(rs, withPayout, [], 'refunded-buyer-kept');
    expect(s.score).toBe(89);
    expect(s.label).toBe('Ready to format');
    expect(s.missingEssential).toEqual([]);
  });

  it('reaches 100 — Complete when every applicable rule is satisfied', () => {
    const all: EvidenceItem[] = [
      ...sampleItems,
      { id: '7', type: 'payout', label: 'payout.png' },
      { id: '8', type: 'support-thread', label: 'support.png' },
      { id: '9', type: 'email-to-platform', label: 'sent-email.png' },
    ];
    const s = computeScore(rs, all, [], 'refunded-buyer-kept');
    expect(s.score).toBe(100);
    expect(s.label).toBe('Complete — 9 of 9');
    expect(s.tier).toBe('complete');
  });

  it('counts a waived rule as 0 and lists it under waived', () => {
    const withPayout: EvidenceItem[] = [...sampleItems, { id: '7', type: 'payout', label: 'payout.png' }];
    const s = computeScore(rs, withPayout, ['vinted.packing'], 'refunded-buyer-kept');
    // 16 / 19 = 84.2 -> 84
    expect(s.score).toBe(84);
    expect(s.waived).toEqual(['vinted.packing']);
    expect(s.satisfied).not.toContain('vinted.packing');
    expect(s.missingEssential).toEqual([]);
  });

  it('keeps a waived essential out of the missing-essential list', () => {
    const s = computeScore(rs, sampleItems, ['vinted.payout'], 'refunded-buyer-kept');
    expect(s.waived).toEqual(['vinted.payout']);
    expect(s.missingEssential).toEqual([]);
    expect(s.score).toBe(74);
  });

  it('scores zero with no evidence and lists all essentials', () => {
    const s = computeScore(rs, [], [], 'refunded-buyer-kept');
    expect(s.score).toBe(0);
    expect(s.label).toBe('Missing essentials');
    expect(s.missingEssential).toHaveLength(5);
    expect(s.missingRecommended).toHaveLength(4);
  });

  it('applies the return-proof rule only for the damaged-return outcome', () => {
    const kept = computeScore(rs, sampleItems, [], 'refunded-buyer-kept');
    const damaged = computeScore(rs, sampleItems, [], 'refunded-returned-damaged');
    expect(kept.applicable).not.toContain('vinted.return_proof');
    expect(damaged.applicable).toContain('vinted.return_proof');
    const withReturn = computeScore(rs, [...sampleItems, { id: 'r', type: 'return-proof', label: 'return.png' }], [], 'refunded-returned-damaged');
    expect(withReturn.satisfied).toContain('vinted.return_proof');
  });

  it('matches by type, and by text only for generic "other" items', () => {
    const decisionRule = rs.rules.find((r) => r.id === 'vinted.decision_message')!;
    expect(itemMatchesRule({ id: 'a', type: 'decision-message', label: 'x' }, decisionRule)).toBe(true);
    expect(itemMatchesRule({ id: 'b', type: 'other', label: 'note', note: 'decision is final' }, decisionRule)).toBe(true);
    expect(itemMatchesRule({ id: 'c', type: 'chat', label: 'chat', note: 'decision is final' }, decisionRule)).toBe(false);
    expect(itemMatchesRule({ id: 'd', type: 'payout', label: 'x' }, decisionRule)).toBe(false);
  });

  it('derives rule status from one function', () => {
    const s = computeScore(rs, sampleItems, ['vinted.email_legal'], 'refunded-buyer-kept');
    const byId = (id: string) => rs.rules.find((r) => r.id === id)!;
    expect(ruleStatus(byId('vinted.listing_photos'), s)).toBe('on-file');
    expect(ruleStatus(byId('vinted.payout'), s)).toBe('missing-essential');
    expect(ruleStatus(byId('vinted.support_thread'), s)).toBe('missing-recommended');
    expect(ruleStatus(byId('vinted.email_legal'), s)).toBe('not-provided');
  });

  it('scoreLabel thresholds are single-source boundaries', () => {
    expect(scoreLabel(49, 4, 9).label).toBe('Missing essentials');
    expect(scoreLabel(50, 5, 9).label).toBe('Almost there');
    expect(scoreLabel(79, 7, 9).label).toBe('Almost there');
    expect(scoreLabel(80, 7, 9).label).toBe('Ready to format');
    expect(scoreLabel(99, 8, 9).label).toBe('Ready to format');
    expect(scoreLabel(100, 9, 9).label).toBe('Complete — 9 of 9');
  });
});
