import type { LoadedModule, TemplateContext, TimelineItem } from '../../src/modules/types';
import { formatGBP, formatUKDate } from '../../src/engine/format';

/**
 * A fictional marketplace module used only by tests.
 * If the core engine, PDF renderers or fee calculator ever start depending on
 * Vinted-specific code, these tests stop compiling or fail.
 */
export const dummyModule: LoadedModule = {
  id: 'dummy-market',
  version: '0.1.0',
  status: 'active',
  platformName: 'Dummy Market',
  currency: 'GBP',
  jurisdictions: [{ id: 'dummy-land', name: 'Dummy Land', courtRoute: 'Dummy court' }],
  defendant: {
    legalName: 'Dummy Market Ltd',
    address: '1 Test Street, Testville TS1 1AA',
    companyNumber: '00000000',
    sourceUrl: 'https://example.com/company',
  },
  outcomes: [
    { id: 'other', label: 'Other' },
    { id: 'refunded-buyer-kept', label: 'Refunded buyer — item kept' },
  ],
  evidenceTypes: [
    { id: 'decision-message', label: 'Decision message' },
    { id: 'dropoff-receipt', label: 'Drop-off receipt' },
    { id: 'chat', label: 'Chat' },
    { id: 'other', label: 'Other evidence' },
  ],
  wantedOptions: [
    { id: 'refund', label: 'Refund' },
    { id: 'return', label: 'Return' },
    { id: 'both', label: 'Both' },
  ],
  verifiedAt: '2026-12-20',
  reviewBy: '2027-03-20',
  sourceUrl: 'https://example.com/terms',
  ruleSetPath: 'rules.json',
  filingPath: 'filing.json',
  partiesPath: 'parties.json',
  templates: {
    letter: 'letter.ts',
    evidencePack: 'pack.ts',
    supportMessage: 'support.ts',
    timelineLabels: 'labels.ts',
  },
  ruleSet: {
    moduleId: 'dummy-market',
    version: '0.1.0',
    verifiedAt: '2026-12-20',
    reviewBy: '2027-03-20',
    rules: [
      {
        id: 'dummy.decision',
        title: 'Decision message',
        severity: 'essential',
        weight: 3,
        matches: { type: ['decision-message'] },
        why: 'Anchors the timeline.',
        howToGet: 'Screenshot the decision.',
      },
      {
        id: 'dummy.receipt',
        title: 'Drop-off receipt',
        severity: 'essential',
        weight: 3,
        matches: { type: ['dropoff-receipt'] },
        why: 'Shows the parcel left.',
        howToGet: 'Use the carrier receipt.',
      },
      {
        id: 'dummy.chat',
        title: 'Chat',
        severity: 'recommended',
        weight: 1,
        matches: { type: ['chat'] },
        why: 'Shows what was said.',
        howToGet: 'Screenshot the chat.',
      },
      {
        id: 'dummy.return',
        title: 'Return proof',
        severity: 'recommended',
        weight: 1,
        matches: { type: ['other'] },
        why: 'Only for damaged returns.',
        howToGet: 'Photos of the parcel.',
        appliesTo: { outcomes: ['refunded-buyer-kept'] },
      },
    ],
  },
  filing: {
    id: 'dummy-land',
    jurisdiction: 'dummy-land',
    routeName: 'Dummy small claims route',
    officialUrl: 'https://example.com/court',
    officialLabel: 'example.com/court',
    paperRoute: { form: 'X1', address: 'Dummy Court, Testville' },
    eligibility: ['Under £1,000'],
    issueFeeBands: [
      { max: 100, fee: 10 },
      { max: 500, fee: 25 },
      { max: 200000, feePercent: 10 },
    ],
    hearingFeeBands: [
      { max: 100, fee: 5 },
      { max: null, fee: 15 },
    ],
    interest: {
      ratePercent: 5,
      from: 'the due date',
      optionalDefault: false,
      note: 'Optional sentence only.',
      reference: 'Dummy Act 2000 s.1',
    },
    preAction: { letterBeforeClaimDays: 7 },
    smallClaimsTrackLimit: 1000,
    verifiedAt: '2026-12-20',
    reviewBy: '2027-03-20',
    sourceUrl: 'https://example.com/fees',
    verifiedLabel: 'Fees checked 2026-12-20 on example.com',
    notes: ['Dummy note.'],
  },
  parties: {
    jurisdiction: 'dummy-land',
    verifiedAt: '2026-12-20',
    reviewBy: '2027-03-20',
    decisionDisclaimer: 'Dummy disclaimer.',
    paths: [
      {
        id: 'platform',
        title: 'Claim against Dummy Market Ltd',
        whenToUse: 'Always in this test module.',
        recipient: { name: 'Dummy Market Ltd', address: '1 Test Street, Testville TS1 1AA', companyNumber: '00000000' },
        mcolEligibilityNote: 'Address is in Dummy Land.',
        limitations: 'Dummy limitation.',
        officialSources: ['https://example.com/company'],
      },
    ],
  },
};

export function dummyTemplates() {
  const labels = {
    title: 'Dummy Evidence Pack',
    subtitle: 'A dummy pack',
    metaHeading: 'Summary',
    scoreHeading: 'Completeness',
    timelineHeading: 'Timeline',
    indexHeading: 'Index',
    highlightHeading: 'Quote',
    appendixHeading: 'Not provided',
    notProvided: 'Not provided',
    footer: 'Prepared with ResaleJustice — an evidence pack formatter. Not legal advice. Review and edit before sending.',
    pageLabel: 'Page',
    generatedLabel: 'Generated',
    rows: {
      orderRef: 'Order',
      item: 'Item',
      salePrice: 'Sale price',
      postage: 'Postage',
      amountReceived: 'Amount received',
      netLoss: 'Net loss',
      outcome: 'Outcome',
      decisionDate: 'Decision date',
      defendantPath: 'Defendant path',
      claimAmount: 'Claim amount',
      preparedFor: 'Prepared for',
      preparedOn: 'Prepared on',
    },
  };
  return {
    buildSupportMessage: (ctx: TemplateContext) => {
      const text = `Hello Support, please review order ${ctx.orderRef}. Thank you, ${ctx.sender.name}`;
      return { text, wordCount: text.split(/\s+/).length };
    },
    buildLetter: (ctx: TemplateContext) => ({
      title: 'LETTER BEFORE ACTION',
      heading: `Re: Order ${ctx.orderRef} — ${ctx.itemTitle} — Claim amount ${formatGBP(ctx.claimAmount)}`,
      paragraphs: [
        `I sold ${ctx.itemTitle} on ${ctx.platformName}.`,
        `Please reply by ${formatUKDate(ctx.deadlineDate)}.`,
      ],
      timelineHeading: 'Facts and evidence',
      enclosuresHeading: 'Enclosures',
      signature: 'Yours faithfully,',
      footer: 'Prepared with ResaleJustice — an evidence pack formatter. Not legal advice. Review and edit before sending.',
    }),
    evidencePackLabels: () => labels,
    typeLabel: (t: TimelineItem['type']) => String(t),
    eventSummary: (item: TimelineItem) => `${item.type}: ${item.label}`,
  };
}
