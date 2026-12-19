import type { EvidencePackLabels, TemplateContext } from '../../types';

/** Static labels for the Evidence Timeline Pack PDF and its on-screen preview. */
export function buildEvidencePackLabels(_ctx: TemplateContext): EvidencePackLabels {
  return {
    title: 'Evidence Timeline Pack',
    subtitle: 'Numbered evidence pack for your filing, made from your own files.',
    metaHeading: 'Case summary',
    scoreHeading: 'Evidence completeness',
    timelineHeading: 'Date-ordered timeline',
    indexHeading: 'Exhibit list',
    highlightHeading: 'Decision message quoted in this pack',
    appendixHeading: 'Not provided',
    notProvided: 'Not provided',
    footer: 'Prepared with ResaleJustice — an evidence pack formatter. Not legal advice. Review and edit before sending.',
    pageLabel: 'Page',
    generatedLabel: 'Generated',
    rows: {
      orderRef: 'Order reference',
      item: 'Item',
      salePrice: 'Sale price',
      postage: 'Postage',
      amountReceived: 'Amount received',
      netLoss: 'Net loss',
      outcome: 'Outcome',
      decisionDate: 'Decision date',
      defendantPath: 'Claiming against',
      claimAmount: 'Claim amount',
      preparedFor: 'Prepared for',
      preparedOn: 'Prepared on',
    },
  };
}
