/**
 * Module registry — the single place where marketplace plugins are listed.
 *
 * Adding a new marketplace means adding its JSON + templates here and a
 * LoadedModule entry. Core code (engine, PDF, pages) only talks to the
 * LoadedModule contract.
 */
import type { LoadedModule, ModuleManifest, PartiesGuide, RuleSet, FilingGuide, TemplatePack } from './types';
import { buildSupportMessage } from './vinted-uk/templates/support-first-message.en';
import { buildLetter } from './vinted-uk/templates/letter-before-action.en';
import { buildEvidencePackLabels } from './vinted-uk/templates/evidence-pack.en';
import { typeLabel, eventSummary } from './vinted-uk/templates/timeline-labels.en';

import vintedManifest from './vinted-uk/module.json';
import vintedRules from './vinted-uk/rules.json';
import vintedFiling from './vinted-uk/filing.england-wales.json';
import vintedParties from './vinted-uk/parties.england-wales.json';
import ebayManifest from './ebay-us/module.json';
import krManifest from './danggeun-bunjang/module.json';

export const ACTIVE_MODULE_ID = 'vinted-uk';

const vintedTemplates: TemplatePack = {
  buildSupportMessage,
  buildLetter,
  evidencePackLabels: buildEvidencePackLabels,
  typeLabel,
  eventSummary,
};

const vintedModule: LoadedModule = {
  ...(vintedManifest as unknown as ModuleManifest),
  ruleSet: vintedRules as unknown as RuleSet,
  filing: vintedFiling as unknown as FilingGuide,
  parties: vintedParties as unknown as PartiesGuide,
  templates: vintedTemplates,
};

export const MODULES: Record<string, LoadedModule> = {
  'vinted-uk': vintedModule,
};

/** Roadmap placeholders — schema only. Not implemented, not deployed. */
export const ROADMAP_MODULES = [
  {
    id: ebayManifest.id,
    platformName: ebayManifest.platformName,
    jurisdiction: ebayManifest.jurisdictions[0].name,
    status: ebayManifest.status,
    note: ebayManifest.note,
  },
  {
    id: krManifest.id,
    platformName: krManifest.platformName,
    jurisdiction: krManifest.jurisdictions[0].name,
    status: krManifest.status,
    note: krManifest.note,
  },
];

export function getModule(id: string): LoadedModule {
  const mod = MODULES[id];
  if (!mod) {
    throw new Error(`Unknown module: ${id}`);
  }
  return mod;
}

export function listActiveModules(): LoadedModule[] {
  return Object.values(MODULES);
}
