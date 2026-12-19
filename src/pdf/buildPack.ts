import type { LoadedModule } from '../modules/types';
import type { CaseState } from '../store/types';
import { buildTimeline } from '../engine/timeline';
import { computeScore } from '../engine/score';
import { buildTemplateContext } from '../engine/merge';
import { todayISO } from '../engine/format';
import { getStoredFile } from '../store/fileStore';
import { renderLetterPdf } from './renderLetter';
import { renderEvidencePackPdf, type PackImage } from './renderEvidencePack';
import { createZip } from './zip';

export interface PackFiles {
  letter: Uint8Array;
  timelinePack: Uint8Array;
  zip: Uint8Array;
  letterName: string;
  timelineName: string;
  zipName: string;
  pageTitle: string;
}

export async function loadPackImages(caseState: CaseState): Promise<PackImage[]> {
  const images: PackImage[] = [];
  for (const item of caseState.evidence) {
    const fileId = item.file?.id;
    if (!fileId) continue;
    const stored = await getStoredFile(fileId);
    if (stored?.pdfImageDataUrl) {
      images.push({ evidenceId: item.id, dataUrl: stored.pdfImageDataUrl });
    }
  }
  return images;
}

export async function buildEvidencePack(
  caseState: CaseState,
  module: LoadedModule,
  today: string = todayISO(),
): Promise<PackFiles> {
  const timeline = buildTimeline(caseState.evidence, {
    customOrder: caseState.customOrder,
    summary: (item) => module.templates.eventSummary(item as never),
  });
  const score = computeScore(module.ruleSet, caseState.evidence, caseState.waived, caseState.intake.outcome);
  const ctx = buildTemplateContext({ caseState, module, timeline, score, today });

  const [letter, images] = await Promise.all([renderLetterPdf(ctx), loadPackImages(caseState)]);
  const timelinePack = await renderEvidencePackPdf({ ctx, images, generatedAt: today });

  const safeRef = (caseState.intake.orderRef || caseState.id).replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '') || caseState.id;
  const letterName = `Letter-Before-Action-${safeRef}.pdf`;
  const timelineName = `Evidence-Timeline-Pack-${safeRef}.pdf`;
  const zipName = `ResaleJustice-Evidence-Pack-${safeRef}.zip`;

  const zip = createZip(
    [
      { name: letterName, data: letter },
      { name: timelineName, data: timelinePack },
    ],
    new Date(`${today}T09:00:00`),
  );

  return {
    letter,
    timelinePack,
    zip,
    letterName,
    timelineName,
    zipName,
    pageTitle: `Order ${caseState.intake.orderRef || caseState.id}`,
  };
}
