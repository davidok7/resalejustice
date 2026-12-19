import type { DefendantPath, EvidenceItem, OutcomeType, WantType } from '../modules/types';

export interface CaseIntake {
  orderRef: string;
  itemTitle: string;
  salePrice: number;
  postage: number;
  amountReceived: number;
  lossDate: string;
  buyerAddressKnown: boolean;
  buyerName: string;
  buyerAddress: string;
  saleDate: string;
  dispatchDate: string;
  deliveryDate: string;
  disputeDate: string;
  decisionDate: string;
  outcome: OutcomeType;
  decisionQuote: string;
  want: WantType;
}

export interface SenderDetails {
  name: string;
  address: string;
  email: string;
}

export interface CaseState {
  id: string;
  moduleId: string;
  jurisdiction: string;
  createdAt: string;
  updatedAt: string;
  intake: CaseIntake;
  evidence: EvidenceItem[];
  /** Rule ids the user marked as "I don't have this" */
  waived: string[];
  /** Manual drag order of evidence ids. Null = automatic chronological order. */
  customOrder: string[] | null;
  defendantPath: DefendantPath;
  sender: SenderDetails;
  pack: {
    deadlineDate?: string;
    includeInterest: boolean;
    generatedAt?: string;
  };
  filing: {
    claimAmount?: number;
    steps: Record<string, boolean>;
  };
  disclaimers: {
    acceptedAt?: string;
  };
  isSample?: boolean;
}

export function netLossOf(intake: Pick<CaseIntake, 'salePrice' | 'postage' | 'amountReceived'>): number {
  const sale = Number.isFinite(intake.salePrice) ? intake.salePrice : 0;
  const post = Number.isFinite(intake.postage) ? intake.postage : 0;
  const got = Number.isFinite(intake.amountReceived) ? intake.amountReceived : 0;
  return Math.max(0, Math.round((sale + post - got) * 100) / 100);
}

export function createEmptyCase(id: string, nowISO: string): CaseState {
  return {
    id,
    moduleId: 'vinted-uk',
    jurisdiction: 'england-wales',
    createdAt: nowISO,
    updatedAt: nowISO,
    intake: {
      orderRef: '',
      itemTitle: '',
      salePrice: 0,
      postage: 0,
      amountReceived: 0,
      lossDate: '',
      buyerAddressKnown: false,
      buyerName: '',
      buyerAddress: '',
      saleDate: '',
      dispatchDate: '',
      deliveryDate: '',
      disputeDate: '',
      decisionDate: '',
      outcome: 'refunded-buyer-kept',
      decisionQuote: '',
      want: 'refund',
    },
    evidence: [],
    waived: [],
    customOrder: null,
    defendantPath: 'platform',
    sender: { name: '', address: '', email: '' },
    pack: { includeInterest: false },
    filing: { steps: {} },
    disclaimers: {},
  };
}
