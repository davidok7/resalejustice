import { useMemo } from 'react';
import type { EvidenceType, LoadedModule } from '../modules/types';
import type { CaseState } from '../store/types';
import { buildTimeline } from '../engine/timeline';
import { computeScore } from '../engine/score';
import { buildTemplateContext } from '../engine/merge';

export function summaryFor(module: LoadedModule, item: { type: EvidenceType; note?: string }): string {
  const base = module.templates.typeLabel(item.type);
  const note = (item.note ?? '').trim();
  return note ? `${base} — ${note}` : base;
}

export function useDerived(caseState: CaseState | null, module: LoadedModule | null) {
  return useMemo(() => {
    if (!caseState || !module) return null;
    const timeline = buildTimeline(caseState.evidence, {
      customOrder: caseState.customOrder,
      summary: (it) => summaryFor(module, it),
    });
    const score = computeScore(module.ruleSet, caseState.evidence, caseState.waived, caseState.intake.outcome);
    const ctx = buildTemplateContext({ caseState, module, timeline, score });
    const support = module.templates.buildSupportMessage(ctx);
    return { timeline, score, ctx, support };
  }, [caseState, module]);
}
