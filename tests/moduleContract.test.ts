import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { dummyModule, dummyTemplates } from './fixtures/dummy-module';
import { computeScore, scoreLabel } from '../src/engine/score';
import { buildTimeline } from '../src/engine/timeline';
import { issueFee, hearingFee } from '../src/engine/fee';
import { buildTemplateContext } from '../src/engine/merge';
import { renderLetterPdf } from '../src/pdf/renderLetter';
import { renderEvidencePackPdf } from '../src/pdf/renderEvidencePack';
import { createZip } from '../src/pdf/zip';
import { ACTIVE_MODULE_ID, MODULE_PLACEHOLDER, getModule, listActiveModules, ROADMAP_MODULES } from './helpers/registryAccess';
import type { EvidenceItem, LoadedModule } from '../src/modules/types';
import { createEmptyCase } from '../src/store/types';

const srcRoot = path.resolve(__dirname, '..', 'src');

function bytesStartWith(bytes: Uint8Array, prefix: string): boolean {
  return Buffer.from(bytes.slice(0, prefix.length)).toString('latin1') === prefix;
}

describe('RJ-7 module contract — dummy module runs through the core with no core changes', () => {
  const dummy: LoadedModule = { ...dummyModule, templates: dummyTemplates() };
  const items: EvidenceItem[] = [
    { id: 'a', type: 'decision-message', label: 'decision.png', date: '2026-10-16', dateSource: 'filename' },
    { id: 'b', type: 'chat', label: 'chat.png', date: '2026-10-12', dateSource: 'filename' },
    { id: 'c', type: 'dropoff-receipt', label: 'receipt.png' },
  ];

  it('scores with the dummy rule set', () => {
    const score = computeScore(dummy.ruleSet, items, [], 'other');
    // applicable: decision (3) + receipt (3) + chat (1) = 7 weight, all satisfied
    expect(score.total).toBe(3);
    expect(score.score).toBe(100);
    expect(score.label).toBe('Complete — 3 of 3');
  });

  it('respects appliesTo for the dummy outcome', () => {
    const score = computeScore(dummy.ruleSet, items, [], 'refunded-buyer-kept');
    expect(score.total).toBe(4);
    expect(score.missingRecommended).toEqual(['dummy.return']);
    expect(score.score).toBe(88);
  });

  it('builds a timeline from dummy items', () => {
    const timeline = buildTimeline(items, { summary: dummy.templates.eventSummary });
    expect(timeline.map((t) => t.exhibit)).toEqual(['E1', 'E2', 'E3']);
    expect(timeline[0].evidenceId).toBe('c'); // undated first
    expect(timeline[1].date).toBe('2026-10-12');
    expect(timeline[2].date).toBe('2026-10-16');
  });

  it('calculates dummy fees from the dummy bands', () => {
    expect(issueFee(80, dummy.filing.issueFeeBands)?.fee).toBe(10);
    expect(issueFee(300, dummy.filing.issueFeeBands)?.fee).toBe(25);
    expect(issueFee(1000, dummy.filing.issueFeeBands)?.fee).toBe(100);
    expect(hearingFee(50, dummy.filing.hearingFeeBands)?.fee).toBe(5);
    expect(hearingFee(500, dummy.filing.hearingFeeBands)?.fee).toBe(15);
  });

  it('merges a dummy context and renders both PDFs', async () => {
    const caseState = createEmptyCase('dummy01', '2026-12-20T09:00:00.000Z');
    caseState.moduleId = dummy.id;
    caseState.intake.orderRef = 'DM-001';
    caseState.intake.itemTitle = 'Dummy item';
    caseState.intake.salePrice = 120;
    caseState.intake.lossDate = '2026-10-16';
    caseState.intake.decisionDate = '2026-10-16';
    caseState.intake.decisionQuote = 'Our decision is final.';
    caseState.intake.outcome = 'other';
    caseState.evidence = items;
    caseState.sender = { name: 'Test Seller', address: '1 Road, Town', email: 'test@example.com' };

    const timeline = buildTimeline(caseState.evidence, { summary: dummy.templates.eventSummary });
    const score = computeScore(dummy.ruleSet, caseState.evidence, [], 'other');
    const ctx = buildTemplateContext({ caseState, module: dummy, timeline, score, today: '2026-12-20' });

    expect(ctx.recipient.name).toBe('Dummy Market Ltd');
    expect(ctx.deadlineDate).toBe('2026-12-27'); // 7 days in the dummy filing guide
    expect(ctx.sender.name).toBe('Test Seller');
    expect(dummy.templates.buildSupportMessage(ctx).text).toContain('DM-001');

    const letter = await renderLetterPdf(ctx);
    expect(bytesStartWith(letter, '%PDF-')).toBe(true);
    expect(letter.length).toBeGreaterThan(1000);

    const pack = await renderEvidencePackPdf({ ctx, images: [], generatedAt: '2026-12-20' });
    expect(bytesStartWith(pack, '%PDF-')).toBe(true);
    expect(pack.length).toBeGreaterThan(1000);

    const zip = createZip([
      { name: 'letter.pdf', data: letter },
      { name: 'pack.pdf', data: pack },
    ]);
    expect(bytesStartWith(zip, 'PK')).toBe(true);
  });
});

describe('RJ-7 registry and module data', () => {
  it('exposes vinted-uk as the only active module and lists roadmap placeholders', () => {
    expect(ACTIVE_MODULE_ID).toBe('vinted-uk');
    expect(listActiveModules().map((m) => m.id)).toEqual(['vinted-uk']);
    expect(ROADMAP_MODULES.map((m) => m.status)).toEqual(['roadmap', 'roadmap']);
    expect(MODULE_PLACEHOLDER).toBe('dummy-market');
  });

  it('has 10 rules with weights derived from severity', () => {
    const mod = getModule('vinted-uk');
    expect(mod.ruleSet.rules).toHaveLength(10);
    for (const rule of mod.ruleSet.rules) {
      expect(rule.weight).toBe(rule.severity === 'essential' ? 3 : 1);
      expect(rule.why.length).toBeGreaterThan(10);
      expect(rule.howToGet.length).toBeGreaterThan(10);
      expect(rule.id.startsWith('vinted.')).toBe(true);
    }
    expect(mod.ruleSet.rules.filter((r) => r.severity === 'essential')).toHaveLength(5);
    expect(mod.ruleSet.rules.find((r) => r.id === 'vinted.return_proof')?.appliesTo?.outcomes).toEqual(['refunded-returned-damaged']);
  });

  it('keeps filing fee bands ordered and verified', () => {
    const mod = getModule('vinted-uk');
    const bands = mod.filing.issueFeeBands;
    for (let i = 1; i < bands.length; i += 1) {
      expect(bands[i].max === null || (bands[i - 1].max !== null && bands[i].max! > bands[i - 1].max!)).toBe(true);
    }
    expect(mod.filing.verifiedAt).toBe('2026-12-20');
    expect(mod.filing.reviewBy).toBe('2027-03-20');
    expect(mod.parties.paths.map((p) => p.id)).toEqual(['buyer', 'platform']);
    expect(mod.parties.paths[1].recipient.name).toBe('Vinted Platform Limited');
    expect(mod.parties.paths[1].recipient.address).toContain('EC4A 3TW');
    expect(mod.defendant.companyNumber).toBe('15015234');
  });

  it('has a schema-valid module.json for every module folder', () => {
    const moduleDirs = fs
      .readdirSync(path.join(srcRoot, 'modules'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    expect(moduleDirs).toEqual(expect.arrayContaining(['vinted-uk', 'ebay-us', 'danggeun-bunjang']));
    for (const dir of moduleDirs) {
      const manifest = JSON.parse(fs.readFileSync(path.join(srcRoot, 'modules', dir, 'module.json'), 'utf8'));
      expect(typeof manifest.id).toBe('string');
      expect(typeof manifest.platformName).toBe('string');
      expect(['active', 'roadmap']).toContain(manifest.status);
      expect(typeof manifest.verifiedAt).toBe('string');
      expect(typeof manifest.reviewBy).toBe('string');
      expect(manifest.verifiedAt <= manifest.reviewBy).toBe(true);
      expect(Array.isArray(manifest.jurisdictions)).toBe(true);
    }
  });

  it('contains no runtime LLM or payment code paths in src', () => {
    const banned = /openai|anthropic|generativelanguage|bedrock|stripe|lemonsqueezy|paddle/i;
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          if (banned.test(fs.readFileSync(full, 'utf8'))) offenders.push(path.relative(srcRoot, full));
        }
      }
    };
    walk(srcRoot);
    expect(offenders).toEqual([]);
  });

  it('score labels come from one function', () => {
    expect(scoreLabel(0, 0, 9)).toEqual({ label: 'Missing essentials', tier: 'missing' });
    expect(scoreLabel(49, 4, 9)).toEqual({ label: 'Missing essentials', tier: 'missing' });
    expect(scoreLabel(50, 5, 9)).toEqual({ label: 'Almost there', tier: 'almost' });
    expect(scoreLabel(79, 7, 9)).toEqual({ label: 'Almost there', tier: 'almost' });
    expect(scoreLabel(80, 7, 9)).toEqual({ label: 'Ready to format', tier: 'ready' });
    expect(scoreLabel(99, 8, 9)).toEqual({ label: 'Ready to format', tier: 'ready' });
    expect(scoreLabel(100, 9, 9)).toEqual({ label: 'Complete — 9 of 9', tier: 'complete' });
  });
});
