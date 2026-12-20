#!/usr/bin/env node
/**
 * RJ-9 / RJ-10 artifact verifier.
 * Fails (exit 1) unless the real outputs exist and the numbers agree.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const QA_OUT = path.join(ROOT, 'docs', 'qa');
const PDF_OUT = path.join(QA_OUT, 'pdf-output');
const PDF_TEXT = path.join(QA_OUT, 'pdf-text');
const SHOTS = path.join(QA_OUT, 'screenshots', 'M01');
const DOWNLOADS = path.resolve(ROOT, '..', '..', '..', 'downloads');

const banned = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'qa', 'banned-phrases.json'), 'utf8'));
const viewports = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'qa', 'viewports.json'), 'utf8'));

const failures = [];
const report = { checkedAt: new Date().toISOString(), checks: {} };

function fail(msg) {
  failures.push(msg);
  console.log('FAIL', msg);
}
function pass(msg) {
  console.log('PASS', msg);
}

function readJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

// --- 1. Playwright results --------------------------------------------------
const pw = readJson(path.join(QA_OUT, 'playwright-results.json'));
let pwPassed = 0;
let pwTotal = 0;
let pwFailed = 0;
if (!pw) {
  fail('playwright-results.json missing');
} else {
  const visit = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        pwTotal += 1;
        const status = t.results?.[t.results.length - 1]?.status;
        if (status === 'passed') pwPassed += 1;
        else pwFailed += 1;
      }
    }
    for (const s of suite.suites ?? []) visit(s);
  };
  for (const s of pw.suites ?? []) visit(s);
  report.checks.playwright = { passed: pwPassed, total: pwTotal, failed: pwFailed };
  if (pwTotal < 20) fail(`playwright ran only ${pwTotal} tests`);
  if (pwFailed !== 0 || pwPassed !== pwTotal) fail(`playwright ${pwPassed}/${pwTotal} passed`);
  else pass(`playwright ${pwPassed}/${pwTotal} passed`);
}

// --- 2. E2E observation metrics -------------------------------------------
const metrics = readJson(path.join(QA_OUT, 'e2e-metrics.json'));
if (!metrics) {
  fail('e2e-metrics.json missing');
} else {
  report.checks.metrics = metrics;
  for (const key of ['consoleErrors', 'pageErrors', 'requestFailures', 'badResponses', 'externalRequests']) {
    if (metrics[key] !== 0) fail(`${key} = ${metrics[key]}`);
  }
  const L = metrics.layout ?? {};
  if (L.checks !== 20) fail(`layout checks = ${L.checks} (expected 20: 5 routes x 4 viewports)`);
  for (const key of ['overflow', 'clipped', 'smallTargets', 'duplicateControls', 'longUrls', 'badText', 'bottomBarCovered', 'primaryCtaViolations']) {
    if (L[key] !== 0) fail(`layout.${key} = ${L[key]}`);
  }
  if (failures.length === 0) pass('console/network errors 0 · layout overflow 0 · clipped 0 · duplicates 0');
}

// --- 3. Static copy gate + readability --------------------------------------
const lint = readJson(path.join(QA_OUT, 'lint-copy.json'));
if (!lint || lint.blockers !== 0) fail(`lint-copy blockers = ${lint?.blockers}`);
else pass(`lint-copy: ${lint.filesScanned} files, 0 blockers`);

const read = readJson(path.join(QA_OUT, 'readability.json'));
if (!read || !read.pass) fail('readability gate failed');
else pass(`readability: avgWords ${read.avgWords}, Flesch ${read.flesch}, longest ${read.longest?.words}`);

// --- 4. Vitest results --------------------------------------------------------
const vt = readJson(path.join(QA_OUT, 'vitest-results.json'));
if (!vt) fail('vitest-results.json missing');
else {
  report.checks.vitest = { passed: vt.numPassedTests, total: vt.numTotalTests, failed: vt.numFailedTests };
  if (vt.numFailedTests !== 0 || vt.numPassedTests !== vt.numTotalTests) fail(`vitest ${vt.numPassedTests}/${vt.numTotalTests}`);
  else pass(`vitest ${vt.numPassedTests}/${vt.numTotalTests} passed`);
}

// --- 5. Screenshots -------------------------------------------------------------
const requiredShots = [];
for (const vp of [...viewports.mobile, viewports.desktop]) {
  for (const r of ['home', 'intake', 'score', 'pack', 'filing']) requiredShots.push(`${vp.width}x${vp.height}-${r}.png`);
}
const missingShots = requiredShots.filter((f) => !fs.existsSync(path.join(SHOTS, f)) || fs.statSync(path.join(SHOTS, f)).size < 5000);
if (missingShots.length) fail(`missing layout screenshots: ${missingShots.join(', ')}`);
else pass(`layout screenshots: ${requiredShots.length}/${requiredShots.length}`);

// --- 6. Deliverable screenshots (downloads/) --------------------------------------
const deliverables = [
  'resalejustice_v12_home_desktop.png',
  'resalejustice_v12_home_390.png',
  'resalejustice_v12_score_390.png',
  'resalejustice_v12_filing_390.png',
  'resalejustice_v12_pack_desktop.png',
];
for (const f of deliverables) {
  const p = path.join(DOWNLOADS, f);
  if (!fs.existsSync(p) || fs.statSync(p).size < 20000) fail(`deliverable screenshot missing/small: ${p}`);
}
report.checks.deliverables = deliverables.map((f) => path.join(DOWNLOADS, f));
if (deliverables.every((f) => fs.existsSync(path.join(DOWNLOADS, f)))) pass(`deliverable screenshots ${deliverables.length}/${deliverables.length}`);

// --- 7. PDFs, zip, ics and extracted text ------------------------------------------
for (const f of ['letter.pdf', 'timeline.pdf', 'pack.zip', 'resalejustice-deadlines.ics']) {
  const p = path.join(PDF_OUT, f);
  if (!fs.existsSync(p) || fs.statSync(p).size < 500) fail(`output missing: ${p}`);
}
const icsText = fs.existsSync(path.join(PDF_OUT, 'resalejustice-deadlines.ics'))
  ? fs.readFileSync(path.join(PDF_OUT, 'resalejustice-deadlines.ics'), 'utf8')
  : '';
if ((icsText.match(/BEGIN:VEVENT/g) ?? []).length !== 3) fail('ics does not contain 3 events');
else pass('ics: 3 events with alarms');

const texts = {};
for (const name of ['letter', 'timeline']) {
  const p = path.join(PDF_TEXT, `${name}.txt`);
  if (!fs.existsSync(p) || fs.statSync(p).size < 400) {
    fail(`pdf text missing/small: ${p}`);
    continue;
  }
  texts[name] = fs.readFileSync(p, 'utf8');
}
if (texts.letter) {
  if (!texts.letter.includes('LETTER BEFORE ACTION')) fail('letter pdf text missing title');
  if (!/Not legal advice/i.test(texts.letter)) fail('letter pdf text missing Not legal advice footer');
  if (!texts.letter.includes('Review and edit before sending')) fail('letter pdf text missing review footer');
}
if (texts.timeline) {
  if (!texts.timeline.includes('Evidence Timeline Pack')) fail('timeline pdf text missing title');
  if (!texts.timeline.includes('Evidence completeness — not a prediction of outcome.')) fail('timeline pdf text missing score caption');
  if (!/Not legal advice/i.test(texts.timeline)) fail('timeline pdf text missing Not legal advice');
  if (!/Page 1 of \d+/.test(texts.timeline)) fail('timeline pdf text missing page numbers');
}
// banned phrase scan over both PDFs (normalised)
for (const [name, text] of Object.entries(texts)) {
  const norm = text.replace(/\s+/g, ' ');
  for (const rule of banned.blockers) {
    const re = new RegExp(rule.re, 'gi');
    let m;
    while ((m = re.exec(norm)) !== null) {
      const before = norm.slice(Math.max(0, m.index - 8), m.index + 12);
      if (rule.id === 'guarantee' && /not\s+guarantee/i.test(before)) continue;
      fail(`pdf ${name}.txt banned phrase [${rule.id}]: ${m[0]}`);
    }
  }
}
if (Object.keys(texts).length === 2) pass('pdf text: titles, score caption, footers, page numbers, banned phrases 0');

// --- 8. Files and repo hygiene -------------------------------------------------------
for (const f of ['LICENSE', 'THIRD-PARTY.md', 'README.md', 'package.json']) {
  if (!fs.existsSync(path.join(ROOT, f))) fail(`missing ${f}`);
}
const license = fs.existsSync(path.join(ROOT, 'LICENSE')) ? fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8') : '';
if (!license.includes('MIT License')) fail('LICENSE is not MIT');
const gi = [path.resolve(ROOT, '..', '.gitignore'), path.join(ROOT, '.gitignore')]
  .filter((p) => fs.existsSync(p))
  .map((p) => fs.readFileSync(p, 'utf8'))
  .join('\n');
if (!/^docs\/$/m.test(gi)) fail('.gitignore does not exclude docs/');
else pass('LICENSE MIT · THIRD-PARTY · README · .gitignore excludes docs/');

report.failures = failures;
report.pass = failures.length === 0;
fs.writeFileSync(path.join(QA_OUT, 'verify-artifacts.json'), JSON.stringify(report, null, 2));
console.log(`verify-artifacts: ${failures.length === 0 ? 'PASS' : 'FAIL'} (${failures.length} failures)`);
process.exit(failures.length === 0 ? 0 : 1);
