#!/usr/bin/env node
/**
 * RJ-2 / RJ-3 / RJ-8 static copy gate.
 * Scans src/, public/, README.md, the built dist/ bundle and extracted PDF text
 * against tests/qa/banned-phrases.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const QA = path.join(ROOT, 'tests', 'qa');
const banned = JSON.parse(fs.readFileSync(path.join(QA, 'banned-phrases.json'), 'utf8'));

const outArgIndex = process.argv.indexOf('--out');
const OUT_FILE = outArgIndex > -1 ? process.argv[outArgIndex + 1] : null;

function walk(dir, exts, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'samples', '.git'].includes(entry.name)) continue;
      walk(full, exts, acc);
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      acc.push(full);
    }
  }
  return acc;
}

function rel(p) {
  return path.relative(ROOT, p);
}

function normalise(text) {
  return text.replace(/\r/g, ' ').replace(/\s+/g, ' ');
}

function scanRegex(text, reSource, flags = 'gi') {
  const re = new RegExp(reSource, flags);
  const hits = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    hits.push({ index: m.index, match: m[0] });
    if (m.index === re.lastIndex) re.lastIndex += 1;
  }
  return hits;
}

const violations = [];
const stats = { filesScanned: 0, blockers: 0, warnings: 0 };

function addViolation(file, ruleId, why, snippet) {
  violations.push({ file, ruleId, why, snippet: snippet.slice(0, 140) });
  stats.blockers += 1;
}

// --- File groups -----------------------------------------------------------
const srcFiles = walk(path.join(ROOT, 'src'), ['.ts', '.tsx', '.json', '.html', '.css']);
const publicFiles = walk(path.join(ROOT, 'public'), ['.svg', '.json', '.txt', '.html', '.js', '.webmanifest']);
const distFiles = walk(path.join(ROOT, 'dist'), ['.html', '.js', '.json']);
const pdfTextFiles = walk(path.join(ROOT, 'docs', 'qa', 'pdf-text'), ['.txt']);
const readmeFiles = ['README.md', 'THIRD-PARTY.md']
  .map((f) => path.join(ROOT, f))
  .filter((f) => fs.existsSync(f));

const textFiles = [...srcFiles, ...publicFiles, ...distFiles, ...pdfTextFiles, ...readmeFiles];
const relFiles = textFiles.map(rel);
stats.filesScanned = textFiles.length;

// --- 1. Banned phrases (all sources + dist + PDF text + README) -----------
for (let i = 0; i < textFiles.length; i += 1) {
  const file = textFiles[i];
  const name = relFiles[i];
  const raw = fs.readFileSync(file, 'utf8');
  const isPdfText = name.endsWith('.txt') && name.includes('pdf-text');
  const text = normalise(raw);
  const flatSrc = normalise(raw.replace(/<[^>]+>/g, ' '));

  for (const rule of banned.blockers) {
    const hits = scanRegex(isPdfText || flatSrc === text ? text : `${text} ${flatSrc}`, rule.re);
    for (const h of hits) {
      // allow the extraction disclaimer wording "does not guarantee"
      if (rule.id === 'guarantee' && /not\s+guarantee/i.test(text.slice(Math.max(0, h.index - 8), h.index + 12))) continue;
      addViolation(name, rule.id, rule.why, text.slice(Math.max(0, h.index - 50), h.index + 70));
    }
  }
}

// --- 2. "legal advice" must be preceded by "not" (src pages/components/dist + PDF text) ----
const adviceRule = banned.rules.legalAdviceNeedsNot;
const adviceScope = [...srcFiles.filter((f) => f.endsWith('.tsx') || f.endsWith('.ts')), ...distFiles.filter((f) => f.endsWith('.js') || f.endsWith('.html')), ...pdfTextFiles];
for (const file of adviceScope) {
  const name = rel(file);
  const text = normalise(fs.readFileSync(file, 'utf8').replace(/<[^>]+>/g, ' '));
  const hits = scanRegex(text, adviceRule.re, 'gi');
  for (const h of hits) {
    const before = text.slice(Math.max(0, h.index - adviceRule.contextBefore), h.index).toLowerCase();
    if (!before.includes(adviceRule.mustContainBefore)) {
      addViolation(name, 'legal-advice-context', adviceRule.why, text.slice(Math.max(0, h.index - 60), h.index + 60));
    }
  }
}

// --- 3. No LLM endpoints / payment SDKs / secrets in src + dist JS ---------
const codeFiles = [...srcFiles, ...distFiles.filter((f) => f.endsWith('.js')), ...publicFiles];
for (const file of codeFiles) {
  const name = rel(file);
  const text = normalise(fs.readFileSync(file, 'utf8'));
  for (const ruleId of ['llmEndpoints', 'paymentSdk', 'secrets']) {
    const rule = banned.rules[ruleId];
    if (name.endsWith('.css')) continue;
    const hits = scanRegex(text, rule.re, 'gi');
    for (const h of hits) addViolation(name, ruleId, rule.why, text.slice(Math.max(0, h.index - 40), h.index + 60));
  }
}

// --- 4. Currency: no dollar amounts in src pages/components ---------------
for (const file of srcFiles.filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) {
  const name = rel(file);
  if (name.includes('src/modules/') && !name.includes('vinted-uk')) continue;
  const text = fs.readFileSync(file, 'utf8');
  const hits = scanRegex(text, '\\$\\s?\\d+(?:\\.\\d+)?', 'g');
  for (const h of hits) addViolation(name, 'currency-gbp-only', 'RJ-3: GBP(£)만 사용', h.match);
}

// --- 5. External links must carry rel="noopener noreferrer" ---------------
for (const file of srcFiles.filter((f) => f.endsWith('.tsx'))) {
  const name = rel(file);
  const text = fs.readFileSync(file, 'utf8');
  const tags = text.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? [];
  for (const tag of tags) {
    if (!/rel="noopener noreferrer"/.test(tag)) {
      addViolation(name, 'external-link-rel', 'target="_blank" 링크에는 rel="noopener noreferrer" 필요', tag);
    }
  }
}

// --- 6. Pricing single source cross-check --------------------------------
const pricingPath = path.join(ROOT, 'src', 'config', 'pricing.ts');
const pricingSrc = fs.readFileSync(pricingPath, 'utf8');
const priceExpect = JSON.parse(fs.readFileSync(path.join(QA, 'price-expectations.json'), 'utf8'));
const stdMatch = pricingSrc.match(/standard:\s*(\d+)/);
const earlyMatch = pricingSrc.match(/early:\s*(\d+)/);
if (!stdMatch || Number(stdMatch[1]) !== priceExpect.standard) addViolation(rel(pricingPath), 'price-standard', 'pricing.ts standard 불일치', String(stdMatch?.[1]));
if (!earlyMatch || Number(earlyMatch[1]) !== priceExpect.early) addViolation(rel(pricingPath), 'price-early', 'pricing.ts early 불일치', String(earlyMatch?.[1]));
if (!/LAUNCH_MODE\s*=\s*'free'/.test(pricingSrc)) addViolation(rel(pricingPath), 'launch-mode', '출시 기간 무료 모드', '');

for (const file of srcFiles.filter((f) => /\.(ts|tsx)$/.test(f))) {
  const name = rel(file);
  if (name === 'src/config/pricing.ts' || name.startsWith('src/modules/')) continue;
  const text = fs.readFileSync(file, 'utf8');
  const hits = scanRegex(text, '£\\s?(?:19|12)(?![0-9])', 'g');
  for (const h of hits) addViolation(name, 'price-literal', '가격 리터럴은 src/config/pricing.ts에서만', h.match);
}

// --- 7. Check README / LICENSE / THIRD-PARTY exist (RJ-8) ------------------
for (const required of ['LICENSE', 'THIRD-PARTY.md', 'README.md']) {
  if (!fs.existsSync(path.join(ROOT, required))) addViolation(required, 'missing-file', '필수 파일 누락', '');
}
const license = fs.existsSync(path.join(ROOT, 'LICENSE')) ? fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8') : '';
if (!/MIT License/.test(license)) addViolation('LICENSE', 'license-mit', 'MIT 라이선스 필요', '');

// --- 8. .gitignore must exclude internal docs (brief) ---------------------
const gitignoreRoot = path.resolve(ROOT, '..', '.gitignore');
const gitignoreApp = path.join(ROOT, '.gitignore');
const gi = [gitignoreRoot, gitignoreApp].filter((p) => fs.existsSync(p)).map((p) => fs.readFileSync(p, 'utf8')).join('\n');
if (!/^docs\/$/m.test(gi) && !/^app\/docs\/$/m.test(gi)) {
  addViolation('.gitignore', 'docs-ignored', 'docs/ 내부 문서는 .gitignore로 공개 제외해야 함', '');
}

// --- 9. U-6 developer / mechanical jargon in user-facing copy --------------
// Only real on-screen copy is scanned (pages, components, templates, module UI
// strings, pricing notes). README / THIRD-PARTY / tests / code comments are excluded.
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
}

function looksLikeCodeFragment(t) {
  if (/[;=]|=>/.test(t)) return true;
  if (/\b(?:const|let|var|useState|useRef|function|return|import|export|interface|type)\b/.test(t)) return true;
  if (/^[a-z0-9_-]+\s*\.[a-z0-9]{2,5}$/i.test(t)) return true; // file-name templates such as report .ics
  return false;
}

function collectUiStringsFromCode(file) {
  const src = stripComments(fs.readFileSync(file, 'utf8'));
  const out = [];
  // JSX text nodes — real page copy
  const jsxRe = />([^<>{}]+)</g;
  let m;
  while ((m = jsxRe.exec(src)) !== null) {
    const t = m[1].replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]{2}/.test(t) && !looksLikeCodeFragment(t)) out.push({ text: t, kind: 'jsx' });
  }
  // Template literals (placeholders removed; file-name templates skipped)
  const tplRe = /`((?:[^`\\]|\\.)*)`/g;
  while ((m = tplRe.exec(src)) !== null) {
    const raw = m[1];
    if (/\$\{/.test(raw) && /\.(?:ics|pdf|zip|json|js|css|html|png|txt)$/i.test(raw.trim())) continue;
    const t = raw.replace(/\$\{[^}]*\}/g, ' ').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]{2}/.test(t) && /\s/.test(t) && !looksLikeCodeFragment(t)) out.push({ text: t, kind: 'literal' });
  }
  const withoutTemplates = src.replace(tplRe, ' ');
  // Quoted string literals (code identifiers such as className have no spaces and drop out)
  const strRe = /(['"])((?:(?!\1)[^\\\n]|\\.)*)\1/g;
  while ((m = strRe.exec(withoutTemplates)) !== null) {
    const t = m[2].replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]{2}/.test(t) && /\s/.test(t) && !/^https?:\/\//.test(t) && !looksLikeCodeFragment(t)) out.push({ text: t, kind: 'literal' });
  }
  return out;
}

function collectStringsFromJson(value, out = []) {
  if (typeof value === 'string') {
    const t = value.replace(/\s+/g, ' ').trim();
    if (!t || /^https?:\/\//.test(t) || /^[a-z0-9._-]+$/.test(t) || /^\{\{/.test(t) || /^\d{4}-\d{2}-\d{2}$/.test(t)) return out;
    out.push(t);
  } else if (Array.isArray(value)) {
    for (const v of value) collectStringsFromJson(v, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectStringsFromJson(v, out);
  }
  return out;
}

const uiGroups = [];
for (const f of [
  ...walk(path.join(ROOT, 'src', 'pages'), ['.tsx']),
  ...walk(path.join(ROOT, 'src', 'components'), ['.tsx']),
  ...walk(path.join(ROOT, 'src', 'modules', 'vinted-uk', 'templates'), ['.ts']),
  ...walk(path.join(ROOT, 'src', 'config'), ['.ts']),
]) {
  uiGroups.push({ name: rel(f), strings: collectUiStringsFromCode(f) });
}
for (const f of [
  path.join(ROOT, 'src', 'modules', 'vinted-uk', 'module.json'),
  path.join(ROOT, 'src', 'modules', 'vinted-uk', 'rules.json'),
  path.join(ROOT, 'src', 'modules', 'vinted-uk', 'filing.england-wales.json'),
  path.join(ROOT, 'src', 'modules', 'vinted-uk', 'parties.england-wales.json'),
]) {
  if (fs.existsSync(f)) {
    uiGroups.push({
      name: rel(f),
      strings: collectStringsFromJson(JSON.parse(fs.readFileSync(f, 'utf8'))).map((text) => ({ text, kind: 'json' })),
    });
  }
}

const jargonRules = banned.uiJargon?.rules ?? [];
let uiStringsScanned = 0;
let duplicateCopyPairs = 0;
for (const g of uiGroups) {
  for (const { text } of g.strings) {
    uiStringsScanned += 1;
    for (const rule of jargonRules) {
      const re = new RegExp(rule.re, rule.flags || 'gi');
      let mm;
      while ((mm = re.exec(text)) !== null) {
        addViolation(g.name, `jargon:${rule.id}`, rule.why, text);
        if (mm.index === re.lastIndex) re.lastIndex += 1;
      }
    }
  }
}

// --- 10. Duplicate / near-duplicate sentences on the same screen (U-6) ------
const dupCfg = banned.duplicateCopy ?? { ngramWords: 4, minWords: 4, minChars: 24, allowPhrases: [] };
const N = dupCfg.ngramWords;
const wordsOf = (s) => s.toLowerCase().replace(/[^a-z0-9£%]+/g, ' ').trim().split(/\s+/).filter(Boolean);
const ngramsOf = (words) => {
  const out = [];
  for (let i = 0; i + N <= words.length; i += 1) out.push(words.slice(i, i + N).join(' '));
  return out;
};
// Dates, amounts and reference numbers repeat on purpose (letter deadline etc.).
const isCopyNgram = (ng) => !/\d/.test(ng);
// Product names and required disclaimers may repeat by design; every other
// 4-word phrase may appear only once on a screen.
const allowedNgrams = new Set();
for (const phrase of dupCfg.allowPhrases ?? []) for (const ng of ngramsOf(wordsOf(phrase))) allowedNgrams.add(ng);

// Only copy that can appear together on one screen is compared: JSX copy, module
// JSON UI strings and the shared pricing notes. Conditional error/help literals
// (only one is ever shown at a time) are left out of the duplicate check.
function sentencesOf(strings) {
  return strings
    .join(' \n ')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => {
      if (!/[.!?]$/.test(s)) return false;
      const words = s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
      return words.length >= dupCfg.minWords && s.length >= dupCfg.minChars && !/^https?:/i.test(s);
    });
}
for (const g of uiGroups) {
  const dupStrings = g.strings
    .filter((s) => s.kind === 'jsx' || s.kind === 'json' || g.name === 'src/config/pricing.ts')
    .map((s) => s.text);
  const sents = sentencesOf(dupStrings);
  const seen = new Map(); // n-gram -> first sentence index
  const reported = new Set();
  sents.forEach((sent, idx) => {
    const ngrams = new Set(ngramsOf(wordsOf(sent)));
    for (const ng of ngrams) {
      if (!isCopyNgram(ng) || allowedNgrams.has(ng)) continue;
      if (!seen.has(ng)) {
        seen.set(ng, idx);
        continue;
      }
      const first = seen.get(ng);
      if (first === idx) continue;
      const key = `${first}|${idx}`;
      if (reported.has(key)) continue;
      reported.add(key);
      duplicateCopyPairs += 1;
      addViolation(
        g.name,
        'duplicate-copy',
        `${dupCfg.why} (repeated: "${ng}")`,
        `${sents[first]} || ${sent}`,
      );
    }
  });
}

// --- Report ----------------------------------------------------------------
const result = {
  checkedAt: new Date().toISOString(),
  filesScanned: stats.filesScanned,
  uiStringsScanned,
  jargonRules: jargonRules.length,
  duplicateCopyPairs,
  blockers: stats.blockers,
  violations: violations.slice(0, 60),
};
if (OUT_FILE) {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(result, null, 2));
}
console.log(
  `lint-copy: scanned ${stats.filesScanned} files (${uiStringsScanned} UI strings), jargon rules=${jargonRules.length}, duplicate pairs=${duplicateCopyPairs}, blockers=${stats.blockers}`,
);
for (const v of violations.slice(0, 25)) {
  console.log(`  [${v.ruleId}] ${v.file} :: ${v.snippet}`);
}
process.exit(stats.blockers === 0 ? 0 : 1);
