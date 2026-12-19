import { describe, expect, it } from 'vitest';
import { estimateInterest, hearingFee, issueFee } from '../src/engine/fee';
import { getModule } from '../src/modules/registry';

const filing = getModule('vinted-uk').filing;

describe('RJ-5 fee calculator — GOV.UK EX50 bands (checked 2026-12-20)', () => {
  const cases: [number, number][] = [
    [0.01, 35],
    [100, 35],
    [300, 35],
    [300.01, 50],
    [320, 50],
    [500, 50],
    [500.01, 70],
    [1000, 70],
    [1000.01, 80],
    [1500, 80],
    [1500.01, 115],
    [3000, 115],
    [3000.01, 205],
    [5000, 205],
    [5000.01, 455],
    [10000, 455],
    [10000.01, 500],
    [20000, 1000],
    [200000, 10000],
  ];

  for (const [amount, fee] of cases) {
    it(`issue fee for £${amount} is £${fee}`, () => {
      expect(issueFee(amount, filing.issueFeeBands)?.fee).toBe(fee);
    });
  }

  it('returns null for invalid amounts and above the £200,000 limit', () => {
    expect(issueFee(0, filing.issueFeeBands)).toBeNull();
    expect(issueFee(-10, filing.issueFeeBands)).toBeNull();
    expect(issueFee(Number.NaN, filing.issueFeeBands)).toBeNull();
    expect(issueFee(200000.01, filing.issueFeeBands)).toBeNull();
  });

  it('reports the band label', () => {
    expect(issueFee(320, filing.issueFeeBands)?.bandLabel).toBe('£300.01–£500');
    expect(issueFee(50, filing.issueFeeBands)?.bandLabel).toBe('Up to £300');
    expect(issueFee(20000, filing.issueFeeBands)?.bandLabel).toBe('£10,000.01–£200,000');
  });

  it('hearing fee bands', () => {
    expect(hearingFee(300, filing.hearingFeeBands)?.fee).toBe(27);
    expect(hearingFee(300.01, filing.hearingFeeBands)?.fee).toBe(59);
    expect(hearingFee(320, filing.hearingFeeBands)?.fee).toBe(59);
    expect(hearingFee(500, filing.hearingFeeBands)?.fee).toBe(59);
    expect(hearingFee(500.01, filing.hearingFeeBands)?.fee).toBe(85);
    expect(hearingFee(1000, filing.hearingFeeBands)?.fee).toBe(85);
    expect(hearingFee(1000.01, filing.hearingFeeBands)?.fee).toBe(123);
    expect(hearingFee(1500, filing.hearingFeeBands)?.fee).toBe(123);
    expect(hearingFee(1500.01, filing.hearingFeeBands)?.fee).toBe(181);
    expect(hearingFee(3000, filing.hearingFeeBands)?.fee).toBe(181);
    expect(hearingFee(3000.01, filing.hearingFeeBands)?.fee).toBe(346);
    expect(hearingFee(50000, filing.hearingFeeBands)?.fee).toBe(346);
  });

  it('estimates simple interest for the optional sentence', () => {
    expect(estimateInterest(320, '2026-10-16', '2026-12-20', 8)).toBe(4.56);
    expect(estimateInterest(320, '2026-10-16', '2026-10-16', 8)).toBe(0);
  });
});
