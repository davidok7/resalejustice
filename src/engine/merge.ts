import type { LoadedModule, ScoreResult, TemplateContext, TimelineItem } from '../modules/types';
import type { CaseState } from '../store/types';
import { netLossOf } from '../store/types';
import { addDaysISO, formatUKDate, isValidISODate, todayISO } from './format';
import { estimateInterest } from './fee';

export interface MergeInput {
  caseState: CaseState;
  module: LoadedModule;
  timeline: TimelineItem[];
  score: ScoreResult;
  /** Override for deterministic tests; defaults to today. */
  today?: string;
}

export const TO_BE_COMPLETED = '[TO BE COMPLETED]';

/** Turns a case, its module and derived data into the merge fields used by static templates. */
export function buildTemplateContext(input: MergeInput): TemplateContext {
  const { caseState, module, timeline, score } = input;
  const today = input.today ?? todayISO();
  const intake = caseState.intake;
  const netLoss = netLossOf(intake);
  const claimAmount = netLoss;

  const path = module.parties.paths.find((p) => p.id === caseState.defendantPath) ?? module.parties.paths[0];
  let recipientName = path.recipient.name;
  let recipientAddress = path.recipient.address;
  if (path.id === 'buyer') {
    recipientName = intake.buyerName.trim() || TO_BE_COMPLETED;
    recipientAddress = intake.buyerAddress.trim() || TO_BE_COMPLETED;
  }

  const letterDays = module.filing.preAction.letterBeforeClaimDays;
  const deadlineDate = isValidISODate(caseState.pack.deadlineDate)
    ? (caseState.pack.deadlineDate as string)
    : addDaysISO(today, letterDays);

  const outcomeLabel = module.outcomes.find((o) => o.id === intake.outcome)?.label ?? intake.outcome;

  const typeLabel = (type: TimelineItem['type']) => module.templates.typeLabel(type);
  const enclosures = timeline.map((t) => {
    const date = t.date ? formatUKDate(t.date) : 'date needed';
    return `${t.exhibit}: ${typeLabel(t.type)} (${date})`;
  });

  const ruleTitle = (id: string) => module.ruleSet.rules.find((r) => r.id === id)?.title ?? id;
  const notProvided = [
    ...score.waived,
    ...score.missingEssential,
    ...score.missingRecommended,
  ].map(ruleTitle);

  const includeInterest = Boolean(caseState.pack.includeInterest);
  const interestFrom = isValidISODate(intake.lossDate) ? intake.lossDate : intake.decisionDate || today;
  const interestAmount = includeInterest
    ? estimateInterest(claimAmount, interestFrom, today, module.filing.interest.ratePercent)
    : 0;

  return {
    sender: {
      name: caseState.sender.name.trim() || TO_BE_COMPLETED,
      address: caseState.sender.address.trim() || TO_BE_COMPLETED,
      email: caseState.sender.email.trim() || TO_BE_COMPLETED,
    },
    recipient: { name: recipientName, address: recipientAddress, companyNumber: path.recipient.companyNumber },
    letterDate: today,
    deadlineDate,
    orderRef: intake.orderRef.trim() || TO_BE_COMPLETED,
    itemTitle: intake.itemTitle.trim() || TO_BE_COMPLETED,
    salePrice: intake.salePrice,
    postage: intake.postage,
    amountReceived: intake.amountReceived,
    netLoss,
    claimAmount,
    interestAmount,
    includeInterest,
    outcome: intake.outcome,
    outcomeLabel,
    decisionDate: intake.decisionDate,
    decisionQuote: intake.decisionQuote.trim(),
    want: intake.want,
    timeline,
    enclosures,
    notProvided,
    score,
    platformName: module.platformName,
    defendantPath: caseState.defendantPath,
    module,
  };
}
