#!/usr/bin/env node
/** RJ-7 freshness gate: verifiedAt <= today <= reviewBy for every module data file. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const today = process.env.RJ_TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

const files = [
  'src/modules/vinted-uk/module.json',
  'src/modules/vinted-uk/rules.json',
  'src/modules/vinted-uk/filing.england-wales.json',
  'src/modules/vinted-uk/parties.england-wales.json',
  'src/modules/ebay-us/module.json',
  'src/modules/danggeun-bunjang/module.json',
];

let failures = 0;
for (const rel of files) {
  const full = path.join(ROOT, rel);
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  const ok = typeof data.verifiedAt === 'string' && typeof data.reviewBy === 'string' && data.verifiedAt <= today && today <= data.reviewBy;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${rel} verifiedAt=${data.verifiedAt} reviewBy=${data.reviewBy} today=${today}`);
  if (!ok) failures += 1;
}
process.exit(failures === 0 ? 0 : 1);
