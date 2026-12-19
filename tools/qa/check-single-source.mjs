#!/usr/bin/env node
/** RJ-7 single-source gate: volatile facts live only in module JSON or pricing.ts. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const forbidden = [
  { label: 'defendant address', re: /EC4A\s?3TW|New Street Square/ },
  { label: 'company number', re: /15015234/ },
  { label: 'defendant legal name literal', re: /Vinted Platform Limited/ },
  { label: 'price literal', re: /£\s?(?:19|12)(?![0-9])/ },
  { label: 'court fee literal', re: /£\s?(?:35|50|70|80|115|205|455)(?![0-9])/ },
  { label: 'verified date literal', re: /2026-12-20|20 December 2026/ },
];

const files = walk(path.join(ROOT, 'src')).filter((f) => /\.(ts|tsx|json)$/.test(f));
let failures = 0;
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (rel.startsWith('src/modules/') || rel.startsWith('src/config/')) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const rule of forbidden) {
    const m = text.match(rule.re);
    if (m) {
      console.log(`FAIL ${rel}: ${rule.label} literal "${m[0]}"`);
      failures += 1;
    }
  }
}
console.log(`check-single-source: scanned ${files.length} files, failures=${failures}`);
process.exit(failures === 0 ? 0 : 1);
