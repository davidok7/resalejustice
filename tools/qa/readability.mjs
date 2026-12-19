#!/usr/bin/env node
/**
 * RJ-6 plain-English gate.
 * Extracts user-facing strings from pages, components and module templates and
 * checks British English, plain-language lexicon and sentence length.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const QA = path.join(ROOT, 'tests', 'qa');
const lex = JSON.parse(fs.readFileSync(path.join(QA, 'lexicon-uk.json'), 'utf8'));

const outArgIndex = process.argv.indexOf('--out');
const OUT_FILE = outArgIndex > -1 ? process.argv[outArgIndex + 1] : null;

function walk(dir, exts, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, exts, acc);
    else if (exts.some((e) => entry.name.endsWith(e))) acc.push(full);
  }
  return acc;
}

function collectStrings(file) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];

  // JSX text nodes: >text<  (pages and components)
  const jsxRe = />([^<>{}]+)</g;
  let m;
  while ((m = jsxRe.exec(src)) !== null) {
    const t = m[1].replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]{2}/.test(t) && t.length > 8) out.push(t);
  }
  if (file.endsWith('.tsx')) return out;

  // Template modules (.ts): backtick template literals first (placeholders removed),
  // then blank them out so apostrophes inside them are not mistaken for quotes.
  const tplRe = /`((?:[^`\\]|\\.){10,}?)`/g;
  while ((m = tplRe.exec(src)) !== null) {
    const t = m[1]
      .replace(/\$\{[^}]*\}/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (/[A-Za-z]{3}/.test(t) && /\s/.test(t)) out.push(t);
  }
  const withoutTemplates = src.replace(tplRe, ' ');

  // Single/double-quoted string literals
  const strRe = /(['"])((?:(?!\1)[^\\\n]|\\.){10,}?)\1/g;
  while ((m = strRe.exec(withoutTemplates)) !== null) {
    const t = m[2].replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]{3}/.test(t) && /\s/.test(t)) out.push(t);
  }
  return out;
}

function looksLikeCode(s) {
  if (/https?:\/\//.test(s)) return true;
  if (/className=|data-qa|aria-|^[a-z]+(-[a-z0-9]+)+$/.test(s)) return true;
  if (/^[a-z][a-zA-Z0-9]*(\.[a-z0-9]+)+$/.test(s)) return true;
  return false;
}

const stringFiles = [
  ...walk(path.join(ROOT, 'src', 'pages'), ['.tsx']),
  ...walk(path.join(ROOT, 'src', 'components'), ['.tsx']),
  ...walk(path.join(ROOT, 'src', 'modules', 'vinted-uk', 'templates'), ['.ts']),
];

const strings = [];
for (const f of stringFiles) {
  for (const s of collectStrings(f)) {
    if (!looksLikeCode(s)) strings.push({ file: path.relative(ROOT, f), text: s });
  }
}

const violations = [];
const corpus = strings.map((s) => s.text).join(' \n ');

function testPatterns(list, label) {
  for (const item of list) {
    const re = new RegExp(item.re ?? item, 'i');
    const m = corpus.match(re);
    if (m) violations.push({ label, match: m[0] });
  }
}
testPatterns(lex.americanisms, 'americanism');
testPatterns(lex.jargon, 'jargon');
testPatterns(lex.translationese, 'translationese');
testPatterns([lex.uiShallRe], 'ui-shall');
testPatterns(lex.bannedJargonInUi, 'banned-jargon');

function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

const sentenceRecords = [];
for (const s of strings) {
  const parts = s.text
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter((x) => /[A-Za-z]{2}/.test(x));
  for (const p of parts) {
    const words = p.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
    if (words.length < 3) continue;
    sentenceRecords.push({
      text: p,
      words: words.length,
      syllables: words.reduce((a, w) => a + syllables(w), 0),
      source: s.file,
    });
  }
}

const totalSentences = sentenceRecords.length;
const totalWords = sentenceRecords.reduce((a, r) => a + r.words, 0);
const totalSyll = sentenceRecords.reduce((a, r) => a + r.syllables, 0);
const avgWords = totalWords / Math.max(1, totalSentences);
const flesch = 206.835 - 1.015 * avgWords - 84.6 * (totalSyll / Math.max(1, totalWords));
const sorted = [...sentenceRecords].sort((a, b) => b.words - a.words);
const longest = sorted[0];
const over25 = sorted.filter((r) => r.words > 25);

const thresholds = { avgMax: 17, fleschMin: 50, maxWordsSoft: 30 };
const metricFailures = [];
if (avgWords > thresholds.avgMax) metricFailures.push(`average sentence ${avgWords.toFixed(1)} words > ${thresholds.avgMax}`);
if (flesch < thresholds.fleschMin) metricFailures.push(`Flesch ${flesch.toFixed(1)} < ${thresholds.fleschMin}`);
if (longest && longest.words > thresholds.maxWordsSoft) metricFailures.push(`longest sentence ${longest.words} words > ${thresholds.maxWordsSoft}`);

const result = {
  checkedAt: new Date().toISOString(),
  strings: strings.length,
  sentences: totalSentences,
  words: totalWords,
  avgWords: Number(avgWords.toFixed(2)),
  flesch: Number(flesch.toFixed(1)),
  longest: longest ? { words: longest.words, text: longest.text.slice(0, 160), source: longest.source } : null,
  over25: over25.slice(0, 10).map((r) => ({ words: r.words, text: r.text.slice(0, 140), source: r.source })),
  lexiconViolations: violations,
  metricFailures,
  pass: violations.length === 0 && metricFailures.length === 0,
};

if (OUT_FILE) {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(result, null, 2));
}
console.log(
  `readability: strings=${result.strings} sentences=${result.sentences} avgWords=${result.avgWords} flesch=${result.flesch} longest=${longest?.words ?? 0} over25=${over25.length}`,
);
for (const v of violations.slice(0, 15)) console.log(`  [${v.label}] ${v.match}`);
for (const f of metricFailures) console.log(`  [metric] ${f}`);
if (longest) console.log(`  longest: "${longest.text.slice(0, 130)}" (${longest.source})`);
for (const r of over25.slice(0, 8)) console.log(`  >25w (${r.words}): "${r.text.slice(0, 110)}" (${r.source})`);
process.exit(result.pass ? 0 : 1);
