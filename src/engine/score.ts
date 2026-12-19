import type { EvidenceItem, GapRule, OutcomeType, RuleSet, ScoreResult } from '../modules/types';

export const SCORE_CAPTION = 'Evidence completeness — not a prediction of outcome.' as const;

export function rulesForOutcome(ruleSet: RuleSet, outcome: OutcomeType | undefined): GapRule[] {
  return ruleSet.rules.filter((rule) => {
    const allowed = rule.appliesTo?.outcomes;
    if (!allowed || allowed.length === 0) return true;
    return outcome ? allowed.includes(outcome) : false;
  });
}

/** A rule is satisfied by an evidence item whose type is listed, or by a generic 'other' item whose text hits a keyword. */
export function itemMatchesRule(item: EvidenceItem, rule: GapRule): boolean {
  const types = rule.matches.type ?? [];
  if (types.includes(item.type)) return true;
  if (item.type === 'other' && (rule.matches.textIncludes?.length ?? 0) > 0) {
    const haystack = `${item.label} ${item.note ?? ''} ${item.file?.name ?? ''}`.toLowerCase();
    return (rule.matches.textIncludes ?? []).some((needle) => haystack.includes(needle.toLowerCase()));
  }
  return false;
}

export interface ScoreLabelResult {
  label: string;
  tier: ScoreResult['tier'];
}

/** The single function that maps a score to its label. */
export function scoreLabel(score: number, onFile: number, totalRules: number): ScoreLabelResult {
  if (score >= 100) return { label: `Complete — ${onFile} of ${totalRules}`, tier: 'complete' };
  if (score >= 80) return { label: 'Ready to format', tier: 'ready' };
  if (score >= 50) return { label: 'Almost there', tier: 'almost' };
  return { label: 'Missing essentials', tier: 'missing' };
}

export function computeScore(
  ruleSet: RuleSet,
  items: EvidenceItem[],
  waived: string[],
  outcome: OutcomeType | undefined,
): ScoreResult {
  const rules = rulesForOutcome(ruleSet, outcome);
  const applicable = rules.map((r) => r.id);
  const satisfied: string[] = [];
  const missingEssential: string[] = [];
  const missingRecommended: string[] = [];
  const waivedHit: string[] = [];

  let totalWeight = 0;
  let earnedWeight = 0;

  for (const rule of rules) {
    totalWeight += rule.weight;
    if (waived.includes(rule.id)) {
      waivedHit.push(rule.id);
      continue;
    }
    const hit = items.some((item) => itemMatchesRule(item, rule));
    if (hit) {
      earnedWeight += rule.weight;
      satisfied.push(rule.id);
    } else if (rule.severity === 'essential') {
      missingEssential.push(rule.id);
    } else {
      missingRecommended.push(rule.id);
    }
  }

  const score = totalWeight === 0 ? 0 : Math.round((100 * earnedWeight) / totalWeight);
  const { label, tier } = scoreLabel(score, satisfied.length, rules.length);

  return {
    score,
    label,
    tier,
    satisfied,
    missingEssential,
    missingRecommended,
    waived: waivedHit,
    applicable,
    onFile: satisfied.length,
    total: rules.length,
    caption: SCORE_CAPTION,
  };
}

export type RuleStatus = 'on-file' | 'missing-essential' | 'missing-recommended' | 'not-provided';

export function ruleStatus(rule: GapRule, score: ScoreResult): RuleStatus {
  if (score.satisfied.includes(rule.id)) return 'on-file';
  if (score.waived.includes(rule.id)) return 'not-provided';
  return rule.severity === 'essential' ? 'missing-essential' : 'missing-recommended';
}
