#!/usr/bin/env node
/**
 * ResaleJustice QA gate orchestrator — `npm run qa`.
 *
 *   lint-copy → readability → freshness → single-source → vitest → build
 *   → Playwright E2E → extract PDF text → verify artifacts
 *
 * Writes docs/qa/gate-v1-{YYYYMMDD}.json and .md, exits non-zero on any failure.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const QA_OUT = path.join(ROOT, 'docs', 'qa');
fs.mkdirSync(QA_OUT, { recursive: true });

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const steps = [];

function run(name, cmd, args = [], extraEnv = {}) {
  const started = Date.now();
  process.stdout.write(`\n── ${name} ─────────────────────────────────────────────\n`);
  const res = spawnSync(cmd, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
    shell: process.platform === 'win32',
  });
  const ms = Date.now() - started;
  const ok = res.status === 0;
  steps.push({ name, ok, ms, exit: res.status });
  console.log(`${ok ? '✔' : '✘'} ${name} (${ms} ms)`);
  return ok;
}

const stepDefs = [
  ['lint-copy', process.execPath, ['tools/qa/lint-copy.mjs', '--out', 'docs/qa/lint-copy.json']],
  ['readability', process.execPath, ['tools/qa/readability.mjs', '--out', 'docs/qa/readability.json']],
  ['check-freshness', process.execPath, ['tools/qa/check-freshness.mjs']],
  ['check-single-source', process.execPath, ['tools/qa/check-single-source.mjs']],
  ['vitest', npx, ['vitest', 'run', '--reporter=json', '--outputFile=docs/qa/vitest-results.json']],
  ['tsc', npx, ['tsc', '--noEmit']],
  ['build', npx, ['vite', 'build']],
  ['playwright', npx, ['playwright', 'test', '-c', 'tests/qa/playwright.config.ts']],
  ['extract-pdf-text', 'python3', ['tools/qa/extract_pdf_text.py']],
  ['verify-artifacts', process.execPath, ['tools/qa/verify-artifacts.mjs']],
];

let allOk = true;
for (const [name, cmd, args] of stepDefs) {
  const ok = run(name, cmd, args);
  if (!ok) allOk = false;
  // keep going after a failure so the gate report shows every failing check
}

// ---------------------------------------------------------------- gate report
const readJson = (p) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(QA_OUT, p), 'utf8'));
  } catch {
    return null;
  }
};
const lint = readJson('lint-copy.json');
const readability = readJson('readability.json');
const vitest = readJson('vitest-results.json');
const metrics = readJson('e2e-metrics.json');
const verify = readJson('verify-artifacts.json');

let pwPassed = 0;
let pwTotal = 0;
let pwFailed = 0;
const pw = readJson('playwright-results.json');
if (pw) {
  const visit = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        pwTotal += 1;
        if (t.results?.[t.results.length - 1]?.status === 'passed') pwPassed += 1;
        else pwFailed += 1;
      }
    }
    for (const s of suite.suites ?? []) visit(s);
  };
  for (const s of pw.suites ?? []) visit(s);
}

const dateLabel = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
const stamp = dateLabel.replace(/-/g, '');

const blockers =
  (lint?.blockers ?? 1) +
  (readability?.pass ? 0 : 1) +
  (pwFailed ?? 0) +
  (verify?.failures?.length ?? 1) +
  steps.filter((s) => !s.ok).length;
const majors = 0;

const gate = {
  milestone: 'v1',
  date: dateLabel,
  generatedAt: new Date().toISOString(),
  summary: {
    pass: allOk,
    blockers,
    majors,
    lintCopy: { filesScanned: lint?.filesScanned ?? 0, blockers: lint?.blockers ?? null },
    readability: readability
      ? { pass: readability.pass, avgWords: readability.avgWords, flesch: readability.flesch, longestSentence: readability.longest?.words ?? null }
      : null,
    vitest: vitest ? { passed: vitest.numPassedTests, total: vitest.numTotalTests, failed: vitest.numFailedTests } : null,
    playwright: { passed: pwPassed, total: pwTotal, failed: pwFailed },
    consoleErrors: metrics?.consoleErrors ?? null,
    pageErrors: metrics?.pageErrors ?? null,
    requestFailures: metrics?.requestFailures ?? null,
    badResponses: metrics?.badResponses ?? null,
    externalRequests: metrics?.externalRequests ?? null,
    layout: metrics?.layout ?? null,
    deliverables: metrics?.deliverables ?? [],
    verifyFailures: verify?.failures ?? [],
  },
  steps,
};

fs.writeFileSync(path.join(QA_OUT, `gate-v1-${stamp}.json`), JSON.stringify(gate, null, 2));

const md = `# ResaleJustice QA gate — v1 (${dateLabel})

**Result: ${allOk ? 'PASS' : 'FAIL'}** · blockers ${blockers} · majors ${majors}

| Check | Result |
|---|---|
| lint-copy (banned phrases, legal-advice context, LLM/payment/secrets, GBP, single price source) | ${lint?.blockers === 0 ? 'PASS' : 'FAIL'} — ${lint?.filesScanned ?? 0} files, ${lint?.blockers ?? '?'} blockers |
| readability (UK lexicon + sentence length) | ${readability?.pass ? 'PASS' : 'FAIL'} — avg ${readability?.avgWords} words, Flesch ${readability?.flesch}, longest ${readability?.longest?.words} words |
| vitest (unit + module contract) | ${vitest ? `${vitest.numPassedTests}/${vitest.numTotalTests}` : 'n/a'} |
| build (tsc + vite) | ${steps.find((s) => s.name === 'build')?.ok ? 'PASS' : 'FAIL'} |
| Playwright E2E | ${pwPassed}/${pwTotal} passed |
| Console / page errors | ${metrics?.consoleErrors ?? '?'} / ${metrics?.pageErrors ?? '?'} |
| Request failures / HTTP ≥ 400 / external requests | ${metrics?.requestFailures ?? '?'} / ${metrics?.badResponses ?? '?'} / ${metrics?.externalRequests ?? '?'} |
| Layout matrix (5 routes × 360·390·412·1280) | ${metrics?.layout?.checks ?? '?'} checks · overflow ${metrics?.layout?.overflow ?? '?'} · clipped ${metrics?.layout?.clipped ?? '?'} · small targets ${metrics?.layout?.smallTargets ?? '?'} · duplicate controls ${metrics?.layout?.duplicateControls ?? '?'} · bottom-bar overlap ${metrics?.layout?.bottomBarCovered ?? '?'} |
| verify-artifacts | ${verify?.pass ? 'PASS' : 'FAIL'} — ${verify?.failures?.length ?? '?'} failures |

Deliverable screenshots:
${(metrics?.deliverables ?? []).map((d) => `- ${d}`).join('\n') || '- (none recorded)'}

Steps:
${steps.map((s) => `- ${s.ok ? '✔' : '✘'} ${s.name} (${s.ms} ms)`).join('\n')}
`;
fs.writeFileSync(path.join(QA_OUT, `gate-v1-${stamp}.md`), md);

console.log(`\nQA gate: ${allOk ? 'PASS' : 'FAIL'} — blockers ${blockers}, majors ${majors}`);
console.log(`report: docs/qa/gate-v1-${stamp}.json / .md`);
process.exit(allOk ? 0 : 1);
