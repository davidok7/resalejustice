/**
 * ResaleJustice module contract.
 *
 * A module is a JSON-driven plugin (Vinted UK today; eBay US and Korean
 * marketplaces are roadmap placeholders). The core engine, PDF renderer and
 * pages read everything from a LoadedModule — no marketplace-specific
 * branching lives in core code.
 */

export type EvidenceType =
  | 'decision-message'
  | 'payout'
  | 'listing-photo'
  | 'dropoff-receipt'
  | 'weight'
  | 'tracking'
  | 'packing'
  | 'support-thread'
  | 'email-to-platform'
  | 'chat'
  | 'return-proof'
  | 'other';

export type OutcomeType =
  | 'refunded-buyer-kept'
  | 'refunded-returned-damaged'
  | 'account-blocked'
  | 'other';

export type DateSource = 'exif' | 'filename' | 'text' | 'manual' | 'unknown';
export type Severity = 'essential' | 'recommended';
export type DefendantPath = 'buyer' | 'platform';
export type WantType = 'refund' | 'return' | 'both';

export interface EvidenceItem {
  id: string;
  type: EvidenceType;
  label: string;
  /** ISO date 'YYYY-MM-DD' */
  date?: string;
  dateSource?: DateSource;
  note?: string;
  file?: {
    /** IndexedDB key for the stored blob */
    id?: string;
    name: string;
    size: number;
    mime: string;
    /** small data URL for on-screen cards */
    thumbDataUrl?: string;
  };
}

export interface GapRule {
  id: string;
  title: string;
  /** Short label used inside compact badges */
  shortTitle?: string;
  severity: Severity;
  weight: number;
  matches: {
    type?: EvidenceType[];
    textIncludes?: string[];
  };
  why: string;
  howToGet: string;
  appliesTo?: { outcomes?: OutcomeType[] };
  quoteInLetter?: boolean;
}

export interface RuleSet {
  moduleId: string;
  version: string;
  verifiedAt: string;
  reviewBy: string;
  rules: GapRule[];
}

export interface TimelineItem {
  order: number;
  exhibit: string;
  date: string | null;
  dateSource: DateSource;
  evidenceId: string;
  summary: string;
  type: EvidenceType;
  label: string;
  note?: string;
  file?: EvidenceItem['file'];
}

export interface ScoreResult {
  score: number;
  /** 'Missing essentials' | 'Almost there' | 'Ready to format' | 'Complete — N of N' */
  label: string;
  /** Machine-readable tier for colour and tests */
  tier: 'missing' | 'almost' | 'ready' | 'complete';
  satisfied: string[];
  missingEssential: string[];
  missingRecommended: string[];
  waived: string[];
  applicable: string[];
  onFile: number;
  total: number;
  caption: 'Evidence completeness — not a prediction of outcome.';
}

export interface FeeBand {
  max: number | null;
  fee?: number;
  feePercent?: number;
}

export interface FilingGuide {
  id: string;
  jurisdiction: string;
  routeName: string;
  officialUrl: string;
  officialLabel: string;
  paperRoute: { form: string; address: string };
  eligibility: string[];
  issueFeeBands: FeeBand[];
  hearingFeeBands: FeeBand[];
  interest: {
    ratePercent: number;
    from: string;
    optionalDefault: boolean;
    note: string;
    reference: string;
  };
  preAction: { letterBeforeClaimDays: number };
  smallClaimsTrackLimit: number;
  verifiedAt: string;
  reviewBy: string;
  sourceUrl: string;
  verifiedLabel: string;
  notes: string[];
}

export interface DefendantPathGuide {
  id: DefendantPath;
  title: string;
  whenToUse: string;
  recipient: { name: string; address: string; companyNumber?: string };
  mcolEligibilityNote: string;
  limitations: string;
  officialSources: string[];
}

export interface PartiesGuide {
  jurisdiction: string;
  verifiedAt: string;
  reviewBy: string;
  decisionDisclaimer: string;
  paths: DefendantPathGuide[];
}

/** Raw module.json shape */
export interface ModuleManifest {
  id: string;
  version: string;
  status: 'active' | 'roadmap';
  platformName: string;
  currency: 'GBP' | 'USD' | 'KRW';
  jurisdictions: { id: string; name: string; courtRoute: string }[];
  defendant: { legalName: string; address: string; companyNumber?: string; sourceUrl: string };
  outcomes: { id: OutcomeType; label: string }[];
  evidenceTypes: { id: EvidenceType; label: string }[];
  wantedOptions: { id: WantType; label: string }[];
  verifiedAt: string;
  reviewBy: string;
  sourceUrl: string;
  ruleSetPath: string;
  filingPath: string;
  partiesPath: string;
  templates: { letter: string; evidencePack: string; supportMessage: string; timelineLabels: string };
}

export interface LetterContent {
  title: string;
  heading: string;
  paragraphs: string[];
  interestSentence?: string;
  timelineHeading: string;
  enclosuresHeading: string;
  signature: string;
  footer: string;
}

export interface EvidencePackLabels {
  title: string;
  subtitle: string;
  metaHeading: string;
  scoreHeading: string;
  timelineHeading: string;
  indexHeading: string;
  highlightHeading: string;
  appendixHeading: string;
  notProvided: string;
  footer: string;
  pageLabel: string;
  generatedLabel: string;
  rows: Record<string, string>;
}

export interface SupportMessageResult {
  text: string;
  wordCount: number;
}

/** Merge fields available to static templates (all values are user facts or fixed labels). */
export interface TemplateContext {
  sender: { name: string; address: string; email: string };
  recipient: { name: string; address: string; companyNumber?: string };
  letterDate: string; // ISO
  deadlineDate: string; // ISO
  orderRef: string;
  itemTitle: string;
  salePrice: number;
  postage: number;
  amountReceived: number;
  netLoss: number;
  claimAmount: number;
  interestAmount?: number;
  includeInterest: boolean;
  outcome: OutcomeType;
  outcomeLabel: string;
  decisionDate: string;
  decisionQuote: string;
  want: WantType;
  timeline: TimelineItem[];
  enclosures: string[];
  notProvided: string[];
  score: ScoreResult;
  platformName: string;
  defendantPath: DefendantPath;
  module: LoadedModule;
}

export interface TemplatePack {
  buildSupportMessage: (ctx: TemplateContext) => SupportMessageResult;
  buildLetter: (ctx: TemplateContext) => LetterContent;
  evidencePackLabels: (ctx: TemplateContext) => EvidencePackLabels;
  typeLabel: (type: EvidenceType) => string;
  eventSummary: (item: TimelineItem) => string;
}

export interface LoadedModule extends Omit<ModuleManifest, 'templates'> {
  templates: TemplatePack;
  ruleSet: RuleSet;
  filing: FilingGuide;
  parties: PartiesGuide;
}
