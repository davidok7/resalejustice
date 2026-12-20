import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const QA_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(QA_DIR, '..', '..');
const SHOTS = path.join(ROOT, 'docs', 'qa', 'screenshots', 'M01');
const PDF_OUT = path.join(ROOT, 'docs', 'qa', 'pdf-output');
const DELIVERABLES = path.resolve(ROOT, '..', '..', '..', 'downloads');

const banned = JSON.parse(fs.readFileSync(path.join(QA_DIR, 'banned-phrases.json'), 'utf8'));
const requiredCopy = JSON.parse(fs.readFileSync(path.join(QA_DIR, 'required-copy.json'), 'utf8'));
const viewports = JSON.parse(fs.readFileSync(path.join(QA_DIR, 'viewports.json'), 'utf8'));

const FIXTURE_PAYOUT = path.join(ROOT, 'tests', 'fixtures', '2026-10-18-payout-statement.png');
const ROUTES_LAYOUT = ['/', '/case/new', 'score', 'pack', 'filing'];

for (const d of [SHOTS, PDF_OUT, DELIVERABLES]) fs.mkdirSync(d, { recursive: true });

function safeName(s: string): string {
  return s.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'home';
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* U-6 runtime copy guards: developer jargon + repeated phrases on rendered screens */
interface JargonRule {
  id: string;
  re: string;
  flags?: string;
  why: string;
}
const JARGON_RULES = (banned.uiJargon?.rules ?? []) as JargonRule[];
const DUP_CFG = banned.duplicateCopy as { ngramWords: number; minWords: number; minChars: number; allowPhrases: string[] };
const dupWords = (s: string) => s.toLowerCase().replace(/[^a-z0-9£%]+/g, ' ').trim().split(/\s+/).filter(Boolean);
const dupNgrams = (words: string[]) => {
  const out: string[] = [];
  for (let i = 0; i + DUP_CFG.ngramWords <= words.length; i += 1) out.push(words.slice(i, i + DUP_CFG.ngramWords).join(' '));
  return out;
};
const ALLOWED_NGRAMS = new Set<string>();
for (const phrase of DUP_CFG.allowPhrases ?? []) for (const ng of dupNgrams(dupWords(phrase))) ALLOWED_NGRAMS.add(ng);

function findJargon(text: string): string[] {
  const hits: string[] = [];
  for (const rule of JARGON_RULES) {
    const re = new RegExp(rule.re, rule.flags ?? 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      hits.push(`${rule.id}: "${m[0]}"`);
      if (m.index === re.lastIndex) re.lastIndex += 1;
    }
  }
  return hits;
}

function findRepeatedCopy(text: string): string[] {
  const sentences = text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => {
      if (!/[.!?]$/.test(s)) return false;
      const words = s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
      return words.length >= DUP_CFG.minWords && s.length >= DUP_CFG.minChars && !/^https?:/i.test(s);
    });
  const seen = new Map<string, number>();
  const hits: string[] = [];
  sentences.forEach((sent, idx) => {
    for (const ng of new Set(dupNgrams(dupWords(sent)))) {
      if (/\d/.test(ng) || ALLOWED_NGRAMS.has(ng)) continue; // dates/amounts repeat on purpose
      if (!seen.has(ng)) {
        seen.set(ng, idx);
        continue;
      }
      if (seen.get(ng) !== idx) hits.push(`"${ng}" in: ${sentences[seen.get(ng)!].slice(0, 90)} || ${sent.slice(0, 90)}`);
    }
  });
  return hits;
}

interface Observed {
  consoleErrors: string[];
  pageErrors: string[];
  requestFailures: string[];
  badResponses: string[];
  externalRequests: string[];
}

const TOTALS = {
  consoleErrors: 0,
  pageErrors: 0,
  requestFailures: 0,
  badResponses: 0,
  externalRequests: 0,
  layout: { checks: 0, overflow: 0, clipped: 0, smallTargets: 0, duplicateControls: 0, longUrls: 0, badText: 0, bottomBarCovered: 0, primaryCtaViolations: 0 },
  deliverables: [] as string[],
};

test.afterAll(() => {
  const out = path.join(ROOT, 'docs', 'qa', 'e2e-metrics.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ writtenAt: new Date().toISOString(), ...TOTALS }, null, 2));
});

function observe(page: Page): Observed {
  const o: Observed = { consoleErrors: [], pageErrors: [], requestFailures: [], badResponses: [], externalRequests: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') {
      o.consoleErrors.push(m.text());
      TOTALS.consoleErrors += 1;
    }
  });
  page.on('pageerror', (e) => {
    o.pageErrors.push(String(e));
    TOTALS.pageErrors += 1;
  });
  page.on('requestfailed', (r) => {
    o.requestFailures.push(`${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`);
    TOTALS.requestFailures += 1;
  });
  page.on('response', (r) => {
    if (r.status() >= 400) {
      o.badResponses.push(`${r.status()} ${r.url()}`);
      TOTALS.badResponses += 1;
    }
  });
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://127.0.0.1:4173') && !u.startsWith('data:') && !u.startsWith('blob:')) {
      o.externalRequests.push(u);
      TOTALS.externalRequests += 1;
    }
  });
  return o;
}

function expectClean(o: Observed): void {
  expect(o.consoleErrors, 'console errors').toEqual([]);
  expect(o.pageErrors, 'page errors').toEqual([]);
  expect(o.requestFailures, 'request failures').toEqual([]);
  expect(o.badResponses, 'HTTP >= 400 responses').toEqual([]);
  expect(o.externalRequests, 'external requests').toEqual([]);
}

async function loadSample(page: Page): Promise<string> {
  await page.goto('/');
  await page.locator('[data-qa="load-sample"]').click();
  await page.waitForURL(/\/case\/[a-z0-9]+\/score$/, { timeout: 30000 });
  await expect(page.locator('[data-qa="score-ring"]')).toBeVisible();
  const m = page.url().match(/\/case\/([a-z0-9]+)\/score/);
  if (!m) throw new Error('case id not found in ' + page.url());
  return m[1];
}

function timelineRowByDate(page: Page, date: string) {
  return page.locator(`[data-qa="timeline-row"][data-date="${date}"]`).first();
}

/* ====================================================================== */
/* RJ-1 — one-second understanding                                         */
/* ====================================================================== */

test.describe('RJ-1 first-viewport understanding (390x844)', () => {
  test('shows every boundary token above the fold with one primary CTA', async ({ page }) => {
    const o = observe(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('They said it was final');

    for (const token of requiredCopy.firstViewport as string[]) {
      const loc = page.locator(`text=/${escapeRe(token)}/i`).first();
      await expect(loc, `token: ${token}`).toBeVisible();
      const box = await loc.boundingBox();
      expect(box, `box for ${token}`).not.toBeNull();
      expect(box!.y + box!.height, `${token} inside first viewport`).toBeLessThanOrEqual(844);
    }

    await expect(page.locator('[data-qa="cta-primary"]:visible')).toHaveCount(1);
    await expect(page.locator('[data-qa="legal-badge"]')).toBeVisible();
    const badgeBox = await page.locator('[data-qa="legal-badge"]').boundingBox();
    expect(badgeBox!.y + badgeBox!.height).toBeLessThanOrEqual(844);

    // price format from the single pricing source — free during beta, no discount anchor in the hero
    await expect(page.locator('.hero-price')).toContainText('Free evidence check');
    await expect(page.locator('.hero-price')).toContainText('Full pack included');
    await expect(page.locator('.hero-note')).toContainText('Free during beta — no payment is taken on this page.');
    await expect(page.locator('.hero')).not.toContainText('Standard £19');
    // full-bleed hero backdrop: the key visual is a background layer, not a boxed figure
    const backdrop = page.locator('[data-qa="hero-backdrop"] .hero-bg-img');
    await expect(backdrop).toHaveAttribute('src', /hero-keyvisual\.webp$/);
    await expect(page.locator('.hero-keyvisual')).toHaveCount(0);
    expectClean(o);
  });

  test('legal badge opens a short disclaimer sheet; ESC, X and backdrop close it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const badge = page.locator('[data-qa="legal-badge"]');
    await badge.click();
    const modal = page.locator('[data-qa="disclaimer-modal"]');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Not legal advice');
    await expect(modal).toContainText('does not replace a solicitor');
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    await badge.click();
    await expect(modal).toBeVisible();
    await page.locator('[data-qa="disclaimer-modal"] button[aria-label="Close disclaimer"]').click();
    await expect(modal).toBeHidden();

    await badge.click();
    await expect(modal).toBeVisible();
    await page.mouse.click(8, 8);
    await expect(modal).toBeHidden();
  });
});

/* ====================================================================== */
/* RJ-2 — no overstated claims                                             */
/* ====================================================================== */

test.describe('RJ-2 no overstated or bait wording', () => {
  for (const route of ['/', '/terms', '/privacy']) {
    test(`public page ${route} passes the banned-phrase list`, async ({ page }) => {
      await page.goto(route);
      const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      for (const rule of banned.blockers) {
        const re = new RegExp(rule.re, 'gi');
        const hits: string[] = [];
        let m: RegExpExecArray | null;
        while ((m = re.exec(text)) !== null) {
          const before = text.slice(Math.max(0, m.index - 8), m.index + 12);
          if (rule.id === 'guarantee' && /not\s+guarantee/i.test(before)) continue;
          hits.push(m[0]);
        }
        expect(hits, `${route} :: ${rule.id}`).toEqual([]);
      }
      // every "legal advice" is preceded by "not"
      const re = /legal advice/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
        expect(before, `"legal advice" context in ${route}`).toContain('not');
      }
    });
  }

  test('landing shows the calm price line and launch-free note', async ({ page }) => {
    await page.goto('/');
    const body = await page.locator('body').innerText();
    expect(body).toContain('Free during beta — no payment is taken on this page.');
    expect(body).toContain('Planned after beta');
    expect(body).toContain('Standard £19 → Early £12');
    expect(body).not.toMatch(/Save £|% OFF|Hurry|Only \d+ spots|Today only/i);
    await expect(page.locator('.hero-trust')).toContainText('No AI-invented legal claims');
    // the planned price lives only in the pricing section, clearly separated from the hero
    await expect(page.locator('#pricing')).toContainText('Free during beta');
    await expect(page.locator('#pricing')).toContainText('Planned after beta');
  });

  test('public pages: no developer jargon and no repeated copy on screen', async ({ page }) => {
    for (const route of ['/', '/terms', '/privacy', '/case/new']) {
      await page.goto(route);
      const raw = await page.locator('body').innerText();
      expect(findJargon(raw.replace(/\s+/g, ' ')), `${route} developer jargon`).toEqual([]);
      expect(findRepeatedCopy(raw), `${route} repeated copy`).toEqual([]);
    }
  });

  test('sample flow screens: no developer jargon and no repeated copy on screen', async ({ page }) => {
    const caseId = await loadSample(page);
    const check = async (label: string, generatedPreviewSelector?: string) => {
      const raw = await page.locator('body').innerText();
      expect(findJargon(raw.replace(/\s+/g, ' ')), `${label} developer jargon`).toEqual([]);
      // Generated document previews repeat evidence names by design (timeline table + exhibit list);
      // the duplicate-copy rule applies to the page's own copy.
      let copyText = raw;
      if (generatedPreviewSelector) copyText = raw.replace(await page.locator(generatedPreviewSelector).innerText(), ' ');
      expect(findRepeatedCopy(copyText), `${label} repeated copy`).toEqual([]);
    };
    await check('score');
    await page.locator('[data-qa="cta-primary"]').click();
    await page.waitForURL(`**/case/${caseId}/pack`);
    await expect(page.locator('[data-qa="paper-letter"]')).toBeVisible();
    await check('pack · letter', '.paper-pane');
    await page.locator('[data-qa="tab-timeline"]').click();
    await expect(page.locator('[data-qa="paper-pack"]')).toBeVisible();
    await check('pack · timeline', '.paper-pane');
    await page.locator('[data-qa="goto-filing"]').click();
    await page.waitForURL(`**/case/${caseId}/filing`);
    await expect(page.locator('[data-qa="verified-at"]')).toBeVisible();
    await check('filing');
  });
});

/* ====================================================================== */
/* RJ-5 — the whole journey with the sample case                           */
/* ====================================================================== */

test.describe('RJ-5 sample journey: score, timeline, copy, PDF, filing, .ics', () => {
  test('completes the full flow and writes the PDFs / zip / ics for artifact checks', async ({ page }) => {
    test.setTimeout(150_000);
    const o = observe(page);
    const caseId = await loadSample(page);

    // --- Score state after the sample loads ---------------------------------
    const ring = page.locator('[data-qa="score-ring"]');
    await expect(ring).toHaveAttribute('data-score', '74');
    await expect(ring).toHaveAttribute('data-tier', 'almost');
    await expect(page.locator('[data-qa="score-label"]')).toHaveText('Almost there');
    await expect(page.locator('[data-qa="score-caption"]')).toHaveText('Evidence completeness — not a prediction of outcome.');
    await expect(page.locator('[data-qa="score-onfile"]')).toHaveText('6');
    await expect(page.locator('[data-qa="count-missing-essential"]')).toHaveText('1');
    await expect(page.locator('[data-qa="count-missing-recommended"]')).toHaveText('2');
    await expect(page.locator('[data-qa="missing-banner"]')).toContainText('Order or payout statement showing the amount');
    await expect(page.locator('[data-qa="rule-card-vinted.payout"]')).toHaveAttribute('data-status', 'missing-essential');
    await expect(page.locator('[data-qa="rule-card-vinted.dropoff_receipt"]')).toHaveAttribute('data-status', 'on-file');
    await expect(page.locator('[data-qa="rule-card-vinted.packing"]')).toHaveAttribute('data-status', 'on-file');

    // --- Timeline is chronological with E1..E6 -------------------------------
    const rows = page.locator('[data-qa="timeline-row"]');
    await expect(rows).toHaveCount(6);
    const dates = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-date')));
    expect(dates).toEqual(['2026-10-03', '2026-10-05', '2026-10-05', '2026-10-08', '2026-10-12', '2026-10-16']);
    const exhibits = await page.locator('[data-qa="exhibit"]').allInnerTexts();
    expect(exhibits).toEqual(['E1', 'E2', 'E3', 'E4', 'E5', 'E6']);
    await expect(page.locator('[data-qa="timeline-list"]')).not.toContainText('Date needed');

    // --- Waiving a missing essential shows the amber warning banner ----------
    await page.locator('[data-qa="waive-vinted.payout"]').click();
    await expect(page.locator('[data-qa="rule-card-vinted.payout"]')).toHaveAttribute('data-status', 'not-provided');
    await expect(page.locator('[data-qa="count-missing-essential"]')).toHaveText('0');
    await expect(page.locator('[data-qa="waived-banner"]')).toContainText('an evidence pack without these items is weaker');
    await page.locator('[data-qa="rule-card-vinted.payout"] button', { hasText: 'Undo' }).click();
    await expect(page.locator('[data-qa="rule-card-vinted.payout"]')).toHaveAttribute('data-status', 'missing-essential');
    await expect(page.locator('[data-qa="count-missing-essential"]')).toHaveText('1');
    await expect(page.locator('[data-qa="waived-banner"]')).toHaveCount(0);

    // --- Adding the missing essential raises the score 74 -> 89 -------------
    await page.setInputFiles('[data-qa="file-input-vinted.payout"]', FIXTURE_PAYOUT);
    await expect(ring).toHaveAttribute('data-score', '89');
    await expect(page.locator('[data-qa="score-label"]')).toHaveText('Ready to format');
    await expect(page.locator('[data-qa="count-missing-essential"]')).toHaveText('0');
    await expect(page.locator('[data-qa="rule-card-vinted.payout"]')).toHaveAttribute('data-status', 'on-file');
    await expect(page.locator('[data-qa="missing-banner"]')).toHaveCount(0);
    await expect(page.locator('[data-qa="toast"]')).toContainText('File added');
    await expect(rows).toHaveCount(7);
    // the dated payout fixture (2026-10-18) lands at the end of the chronological timeline
    expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-date')))).toEqual([
      '2026-10-03', '2026-10-05', '2026-10-05', '2026-10-08', '2026-10-12', '2026-10-16', '2026-10-18',
    ]);

    // --- Waive / undo on a missing recommended item --------------------------
    await page.locator('[data-qa="waive-vinted.support_thread"]').click();
    await expect(page.locator('[data-qa="rule-card-vinted.support_thread"]')).toHaveAttribute('data-status', 'not-provided');
    await expect(page.locator('[data-qa="count-waived"]')).toHaveText('1');
    await expect(page.locator('[data-qa="count-missing-recommended"]')).toHaveText('1');
    await expect(page.locator('[data-qa="rule-card-vinted.support_thread"]')).toContainText('Marked as not provided');
    await page.locator('[data-qa="rule-card-vinted.support_thread"] button', { hasText: 'Undo' }).click();
    await expect(page.locator('[data-qa="rule-card-vinted.support_thread"]')).toHaveAttribute('data-status', 'missing-recommended');
    await expect(page.locator('[data-qa="count-waived"]')).toHaveText('0');
    await expect(page.locator('[data-qa="count-missing-recommended"]')).toHaveText('2');

    // Waiving an essential shows the amber warning banner
    await page.locator('[data-qa="waive-vinted.email_legal"]').click();
    await expect(page.locator('[data-qa="rule-card-vinted.email_legal"]')).toHaveAttribute('data-status', 'not-provided');
    await page.locator('[data-qa="rule-card-vinted.email_legal"] button', { hasText: 'Undo' }).click();
    await expect(page.locator('[data-qa="count-waived"]')).toHaveText('0');

    // --- Add a note without a file -> "Date needed" bucket, edit, delete ----
    await page.locator('[data-qa="timeline-add-note"]').click();
    await expect(rows).toHaveCount(8);
    const firstRow = rows.first();
    await expect(firstRow).toContainText('Date needed');
    await expect(firstRow.locator('.badge-red')).toBeVisible();
    // the new note opens in edit mode: give it a date and a note
    await firstRow.locator('input[type="date"]').fill('2026-09-01');
    await expect(firstRow).toHaveAttribute('data-date', '2026-09-01');
    await firstRow.locator('input[placeholder="One line about this item"]').fill('Emailed Vinted before filing');
    await firstRow.locator('button', { hasText: 'Done editing' }).click();
    await expect(rows.first()).toContainText('Emailed Vinted before filing');
    await expect(rows.first().locator('[data-qa="exhibit"]')).toHaveText('E1');
    // delete the note again
    await rows.first().locator('button[aria-label="Delete E1"]').click();
    await expect(rows).toHaveCount(7);
    await expect(page.locator('[data-qa="timeline-list"]')).not.toContainText('Emailed Vinted before filing');

    // --- Edit an existing row (buyer chat note) ------------------------------
    const chatRow = timelineRowByDate(page, '2026-10-12');
    await chatRow.locator('button[aria-label^="Edit E"]').click();
    await chatRow.locator('input[placeholder="One line about this item"]').fill('Buyer reports a broken valve on arrival.');
    await chatRow.locator('button', { hasText: 'Done editing' }).click();
    await expect(timelineRowByDate(page, '2026-10-12')).toContainText('Buyer reports a broken valve on arrival.');

    // --- Manual reorder with arrows, then re-sort by date --------------------
    await page.locator('button[aria-label="Move E1 down"]').click();
    await expect(page.locator('[data-qa="resort"]')).toBeVisible();
    expect(await rows.first().getAttribute('data-date')).toBe('2026-10-05');
    await page.locator('[data-qa="resort"]').click();
    await expect(page.locator('[data-qa="resort"]')).toHaveCount(0);
    expect(await rows.first().getAttribute('data-date')).toBe('2026-10-03');

    // --- Copy the Vinted Support message -------------------------------------
    await page.locator('[data-qa="copy-message"]').click();
    await expect(page.locator('[data-qa="toast"]')).toContainText('Copied!');
    await expect(page.locator('[data-qa="copy-message"]')).toContainText('Copied!');
    const supportText = (await page.locator('[data-qa="support-text"]').innerText()).replace(/\s+/g, ' ').trim();
    expect(supportText).toContain('VNT-4821-7730');
    expect(supportText).toContain('16 October 2026');
    expect(supportText.split(/\s+/).length).toBeLessThanOrEqual(120);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip.replace(/\s+/g, ' ').trim()).toBe(supportText);

    // --- Pack preview ---------------------------------------------------------
    await page.locator('[data-qa="cta-primary"]').click();
    await page.waitForURL(`**/case/${caseId}/pack`);
    const letterPaper = page.locator('[data-qa="paper-letter"]');
    await expect(letterPaper).toBeVisible();
    await expect(letterPaper).toContainText('LETTER BEFORE ACTION');
    await expect(letterPaper).toContainText('Alex Morgan');
    await expect(letterPaper).toContainText('Vinted Platform Limited');
    await expect(letterPaper).toContainText('our decision is final');
    await expect(letterPaper).toContainText('Not legal advice');
    await expect(page.locator('[data-qa="cta-primary"]')).toContainText('Download evidence pack (.zip)');
    await expect(page.locator('.download-card')).toContainText('Free during beta — no payment is taken on this page.');

    await page.locator('[data-qa="tab-timeline"]').click();
    const packPaper = page.locator('[data-qa="paper-pack"]');
    await expect(packPaper).toBeVisible();
    await expect(packPaper).toContainText('Evidence Timeline Pack');
    await expect(packPaper).toContainText('89');
    await expect(packPaper).toContainText('Evidence completeness — not a prediction of outcome.');

    // Recipient A/B switch
    await page.locator('[data-qa="tab-letter"]').click();
    await page.locator('[data-qa="seg-recipient-path-buyer"]').click();
    await expect(letterPaper).toContainText('[TO BE COMPLETED]');
    await expect(page.locator('[data-qa="buyer-name"]')).toBeVisible();
    await page.locator('[data-qa="seg-recipient-path-platform"]').click();
    await expect(letterPaper).toContainText('Vinted Platform Limited');

    // Optional statutory interest toggle
    await page.locator('[data-qa="interest-toggle"]').click();
    await expect(page.locator('[data-qa="interest-note"]')).toContainText('8%');
    await expect(letterPaper).toContainText('interest at 8% a year');
    await page.locator('[data-qa="interest-toggle"]').click();
    await expect(page.locator('[data-qa="interest-note"]')).toHaveCount(0);
    await expect(letterPaper).not.toContainText('interest at 8% a year');

    // Sender edit flows into the preview
    await page.locator('[data-qa="sender-name"]').fill('Jordan Lee');
    await expect(letterPaper).toContainText('Jordan Lee');
    await page.locator('[data-qa="sender-name"]').fill('Alex Morgan');

    // --- Downloads -------------------------------------------------------------
    const zipDl = page.waitForEvent('download');
    await page.locator('[data-qa="cta-primary"]').click();
    const zip = await zipDl;
    expect(zip.suggestedFilename()).toMatch(/^ResaleJustice-Evidence-Pack-VNT-4821-7730\.zip$/);
    await zip.saveAs(path.join(PDF_OUT, 'pack.zip'));
    expect(fs.statSync(path.join(PDF_OUT, 'pack.zip')).size).toBeGreaterThan(10000);
    await expect(page.locator('[data-qa="download-status"]')).toContainText('Evidence pack downloaded');

    const letterDl = page.waitForEvent('download');
    await page.locator('[data-qa="download-letter"]').click();
    const letter = await letterDl;
    expect(letter.suggestedFilename()).toMatch(/Letter-Before-Action.*\.pdf$/);
    await letter.saveAs(path.join(PDF_OUT, 'letter.pdf'));

    const timelineDl = page.waitForEvent('download');
    await page.locator('[data-qa="download-timeline"]').click();
    const timelinePdf = await timelineDl;
    expect(timelinePdf.suggestedFilename()).toMatch(/Evidence-Timeline-Pack.*\.pdf$/);
    await timelinePdf.saveAs(path.join(PDF_OUT, 'timeline.pdf'));

    expect(fs.statSync(path.join(PDF_OUT, 'letter.pdf')).size).toBeGreaterThan(1000);
    expect(fs.statSync(path.join(PDF_OUT, 'timeline.pdf')).size).toBeGreaterThan(1000);
    for (const f of ['letter.pdf', 'timeline.pdf']) {
      expect(fs.readFileSync(path.join(PDF_OUT, f)).subarray(0, 5).toString('latin1')).toBe('%PDF-');
    }

    // --- Filing guide ------------------------------------------------------------
    await page.locator('[data-qa="goto-filing"]').click();
    await page.waitForURL(`**/case/${caseId}/filing`);
    await expect(page.locator('[data-qa="verified-at"]')).toHaveText(requiredCopy.official.verifiedLabel);
    expect(await page.locator('a[href^="https://www.gov.uk/"]').count()).toBeGreaterThanOrEqual(1);
    await expect(page.locator('[data-qa="path-platform"]')).toHaveAttribute('data-checked', 'true');
    await expect(page.locator('[data-qa="path-platform"]')).toContainText('5 New Street Square, London EC4A 3TW');
    await expect(page.locator('[data-qa="path-platform"]')).toContainText('Company No. 15015234');
    await expect(page.locator('[data-qa="decision-disclaimer"]')).toContainText('This is general information, not legal advice');

    // Legal boundary: fixed banner + Path B caution + neutral record note
    await expect(page.locator('[data-qa="legal-boundary-banner"]')).toContainText('You decide whether to send a claim and who to name.');
    await expect(page.locator('[data-qa="legal-boundary-banner"]')).toContainText('not legal advice');
    await expect(page.locator('[data-qa="path-platform-caution"]')).toContainText('Message Vinted first and ask your bank about a card chargeback');
    await expect(page.locator('[data-qa="path-platform"]')).toContainText('Public Companies House record — listed as filed.');

    // A/B switch (click the card header, not the centre, so the source link is never hit)
    await page.locator('[data-qa="path-buyer"] .path-head').click();
    await expect(page.locator('[data-qa="path-buyer"]')).toHaveAttribute('data-checked', 'true');
    await expect(page.locator('[data-qa="path-platform"]')).toHaveAttribute('data-checked', 'false');
    await page.locator('[data-qa="path-platform"] .path-head').click();
    await expect(page.locator('[data-qa="path-platform"]')).toHaveAttribute('data-checked', 'true');

    // Fee calculator boundaries
    const feeInput = page.locator('[data-qa="fee-amount"]');
    await feeInput.fill('320');
    await expect(page.locator('[data-qa="issue-fee"]')).toHaveText('£50');
    await feeInput.fill('300');
    await expect(page.locator('[data-qa="issue-fee"]')).toHaveText('£35');
    await feeInput.fill('300.01');
    await expect(page.locator('[data-qa="issue-fee"]')).toHaveText('£50');
    await feeInput.fill('1000');
    await expect(page.locator('[data-qa="issue-fee"]')).toHaveText('£70');
    await feeInput.fill('20000');
    await expect(page.locator('[data-qa="issue-fee"]')).toHaveText('£1,000');
    await feeInput.fill('320');
    await expect(page.locator('[data-qa="issue-fee"]')).toHaveText('£50');
    await page.locator('[data-qa="hearing-toggle"]').click();
    await expect(page.locator('[data-qa="hearing-fee"]')).toHaveText('£59');
    await page.locator('[data-qa="hearing-toggle"]').click();
    await expect(page.locator('[data-qa="hearing-fee-row"]')).toHaveCount(0);

    // Steps persist across a deep-link reload
    await page.locator('[data-qa="step-send-letter"]').check();
    await page.reload();
    await expect(page.locator('[data-qa="verified-at"]')).toHaveText(requiredCopy.official.verifiedLabel);
    await expect(page.locator('[data-qa="step-send-letter"]')).toBeChecked();
    await expect(page.locator('[data-qa="path-platform"]')).toHaveAttribute('data-checked', 'true');

    // .ics download
    const icsDl = page.waitForEvent('download');
    await page.locator('[data-qa="cta-primary"]').click();
    const ics = await icsDl;
    expect(ics.suggestedFilename()).toMatch(/^resalejustice-deadlines-.*\.ics$/);
    const icsPath = path.join(PDF_OUT, 'resalejustice-deadlines.ics');
    await ics.saveAs(icsPath);
    const icsText = fs.readFileSync(icsPath, 'utf8');
    expect(icsText).toContain('BEGIN:VCALENDAR');
    expect((icsText.match(/BEGIN:VEVENT/g) ?? []).length).toBe(3);
    expect((icsText.match(/BEGIN:VALARM/g) ?? []).length).toBe(6);
    // The dates follow the day the file is built (Asia/Seoul), so compute them from today.
    const kstToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
    const compactDay = (iso: string, addDays: number): string => {
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      dt.setUTCDate(dt.getUTCDate() + addDays);
      return dt.toISOString().slice(0, 10).replace(/-/g, '');
    };
    expect(icsText).toContain(`DTSTART;VALUE=DATE:${compactDay(kstToday, 0)}`);
    expect(icsText).toContain(`DTSTART;VALUE=DATE:${compactDay(kstToday, 14)}`);
    expect(icsText).toContain(`DTSTART;VALUE=DATE:${compactDay(kstToday, 15)}`);

    expectClean(o);
  });

  test('timeline rows can be reordered by drag and drop, then re-sorted', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1100 });
    await loadSample(page);
    const rows = page.locator('[data-qa="timeline-row"]');
    await expect(rows).toHaveCount(6);
    const before = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-evidence-id')));
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      const card = document.querySelector('.timeline-card') as HTMLElement;
      window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 120);
    });
    await page.waitForTimeout(250);
    // both rows are fully in view, so the browser drag needs no auto-scroll
    const srcBox = await rows.nth(1).locator('.tl-main').boundingBox();
    const dstBox = await rows.nth(4).locator('.tl-main').boundingBox();
    expect(srcBox!.y).toBeGreaterThan(120);
    expect(dstBox!.y + dstBox!.height).toBeLessThan(1100);
    await rows.nth(1).locator('.tl-main').dragTo(rows.nth(4).locator('.tl-main'));
    await expect(page.locator('[data-qa="resort"]')).toBeVisible();
    const after = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-evidence-id')));
    expect(after).not.toEqual(before);
    expect([...after].sort()).toEqual([...before].sort());
    await page.locator('[data-qa="resort"]').click();
    await expect(page.locator('[data-qa="resort"]')).toHaveCount(0);
    const resorted = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-evidence-id')));
    expect(resorted).toEqual(before);
  });
});

/* ====================================================================== */
/* RJ-4 — layout matrix: 360 / 390 / 412 / 1280                            */
/* ====================================================================== */

test.describe('RJ-4 layout matrix (overflow, clipping, CTA, touch targets, duplicates)', () => {
  const allViewports = [...viewports.mobile, viewports.desktop] as { width: number; height: number }[];

  for (const vp of allViewports) {
    test(`no overflow, clipping, overlap or duplicate controls at ${vp.width}x${vp.height}`, async ({ page }) => {
      test.setTimeout(150_000);
      const o = observe(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const caseId = await loadSample(page);

      for (const rawRoute of ROUTES_LAYOUT) {
        const route = rawRoute === 'score' ? `/case/${caseId}/score` : rawRoute === 'pack' ? `/case/${caseId}/pack` : rawRoute === 'filing' ? `/case/${caseId}/filing` : rawRoute;
        await page.goto(route, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);

        const label = safeName(rawRoute === '/' ? 'home' : rawRoute === '/case/new' ? 'intake' : rawRoute);
        await page.screenshot({ path: path.join(SHOTS, `${vp.width}x${vp.height}-${label}.png`) });

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const visible = (el: Element) => {
            const r = (el as HTMLElement).getBoundingClientRect();
            const style = getComputedStyle(el as HTMLElement);
            return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
          };
          // 1. horizontal overflow
          const overflowX = doc.scrollWidth - window.innerWidth;

          // 2. clipped buttons / links
          const clipped: string[] = [];
          document.querySelectorAll('button, a, [data-qa="clip"]').forEach((el) => {
            const htmlEl = el as HTMLElement;
            if (!htmlEl.offsetParent || !visible(el)) return;
            if (htmlEl.scrollHeight > htmlEl.clientHeight + 1 || htmlEl.scrollWidth > htmlEl.clientWidth + 1) {
              clipped.push(`${el.tagName}:${(htmlEl.textContent || '').trim().slice(0, 40)} (${htmlEl.scrollWidth}x${htmlEl.scrollHeight} vs ${htmlEl.clientWidth}x${htmlEl.clientHeight})`);
            }
          });

          // 3. touch targets
          const small: string[] = [];
          document.querySelectorAll('button, a[role="button"]').forEach((el) => {
            const htmlEl = el as HTMLElement;
            if (!htmlEl.offsetParent || !visible(el)) return;
            const r = htmlEl.getBoundingClientRect();
            if (r.height < 44 - 0.5) small.push(`${(htmlEl.textContent || htmlEl.getAttribute('aria-label') || '').trim().slice(0, 30)}:${Math.round(r.height)}px`);
          });

          // 4. primary CTA count
          const primaries = Array.from(document.querySelectorAll('.btn-primary')).filter((el) => visible(el)).length;

          // 5. duplicate visible links/buttons (same href + same label)
          const seen = new Map<string, number>();
          const dupes: string[] = [];
          document.querySelectorAll('a, button').forEach((el) => {
            const htmlEl = el as HTMLElement;
            if (!visible(el)) return;
            const text = (htmlEl.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
            if (!text) return;
            const key = (htmlEl.getAttribute('href') || '') + '|' + text;
            const n = (seen.get(key) ?? 0) + 1;
            seen.set(key, n);
            if (n === 2) dupes.push(key.slice(0, 80));
          });

          // 6. long raw URLs shown as text
          const longUrls: string[] = [];
          document.querySelectorAll('a, p, span, code').forEach((el) => {
            const t = (el.textContent || '').trim();
            if (/https?:\/\/[^\s]{61,}/.test(t)) longUrls.push(t.slice(0, 80));
          });

          // 7. text clipping through hidden overflow on buttons is covered above; check paragraph overflow too
          const badText: string[] = [];
          document.querySelectorAll('h1,h2,h3,p,li,span,strong,div').forEach((el) => {
            const htmlEl = el as HTMLElement;
            if (!htmlEl.offsetParent || !visible(el)) return;
            const r = htmlEl.getBoundingClientRect();
            if (r.right > window.innerWidth + 1 || r.left < -1) {
              badText.push(`${el.tagName}:${(htmlEl.textContent || '').trim().slice(0, 30)}@${Math.round(r.left)}..${Math.round(r.right)}`);
            }
          });

          return { overflowX, clipped, small, primaries, dupes, longUrls, badText };
        });

        TOTALS.layout.checks += 1;
        TOTALS.layout.overflow += Math.max(0, metrics.overflowX);
        TOTALS.layout.clipped += metrics.clipped.length;
        TOTALS.layout.smallTargets += metrics.small.length;
        TOTALS.layout.duplicateControls += metrics.dupes.length;
        TOTALS.layout.longUrls += metrics.longUrls.length;
        TOTALS.layout.badText += metrics.badText.length;
        TOTALS.layout.primaryCtaViolations += metrics.primaries === 1 ? 0 : 1;

        expect(metrics.overflowX, `${vp.width} ${route} overflowX`).toBeLessThanOrEqual(0);
        expect(metrics.clipped, `${vp.width} ${route} clipped`).toEqual([]);
        expect(metrics.small, `${vp.width} ${route} small touch targets`).toEqual([]);
        expect(metrics.primaries, `${vp.width} ${route} primary CTA count`).toBe(1);
        expect(metrics.dupes, `${vp.width} ${route} duplicate controls`).toEqual([]);
        expect(metrics.longUrls, `${vp.width} ${route} long URL text`).toEqual([]);
        expect(metrics.badText, `${vp.width} ${route} text outside viewport`).toEqual([]);

        // 8. fixed bottom bar must not cover the last content block when scrolled to the end
        const hasBar = await page.locator('.bottombar').count();
        if (hasBar > 0) {
          await page.evaluate(() => {
            document.documentElement.style.scrollBehavior = 'auto';
            window.scrollTo(0, document.documentElement.scrollHeight);
          });
          await page.waitForTimeout(200);
          const covered = await page.evaluate(() => {
            const bar = document.querySelector('.bottombar') as HTMLElement;
            const blocks = Array.from(document.querySelectorAll('.page > *')).filter(
              (el) => getComputedStyle(el as HTMLElement).position !== 'fixed',
            );
            const last = blocks[blocks.length - 1] as HTMLElement;
            if (!bar || !last) return false;
            return last.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1;
          });
          if (covered) TOTALS.layout.bottomBarCovered += 1;
          expect(covered, `${vp.width} ${route} bottom bar covers content`).toBe(false);
        }
      }
      expectClean(o);
    });
  }
});

/* ====================================================================== */
/* Deliverable screenshots (downloads/resalejustice_v1_*.png)              */
/* ====================================================================== */

test.describe('deliverable screenshots', () => {
  test('captures the v1.2.1 requested screenshots', async ({ browser }) => {
    test.setTimeout(120_000);

    // desktop home
    const ctxD = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Asia/Seoul' });
    const d = await ctxD.newPage();
    await d.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
    await d.waitForTimeout(900);
    await d.screenshot({ path: path.join(DELIVERABLES, 'resalejustice_v121_bg_home_desktop.png') });

    // desktop export screen (pack preview)
    await d.locator('[data-qa="load-sample"]').click();
    await d.waitForURL(/\/score$/, { timeout: 30000 });
    await expect(d.locator('[data-qa="score-ring"]')).toHaveAttribute('data-score', '74');
    await d.locator('[data-qa="cta-primary"]').click();
    await d.waitForURL(/\/pack$/);
    await d.waitForTimeout(600);
    await d.screenshot({ path: path.join(DELIVERABLES, 'resalejustice_v121_pack_desktop.png') });
    await ctxD.close();

    // mobile home + score + filing
    const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Asia/Seoul', isMobile: true, hasTouch: true });
    const m = await ctxM.newPage();
    await m.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
    await m.waitForTimeout(900);
    await m.screenshot({ path: path.join(DELIVERABLES, 'resalejustice_v121_bg_home_390.png') });
    await m.locator('[data-qa="load-sample"]').click();
    await m.waitForURL(/\/score$/, { timeout: 30000 });
    await expect(m.locator('[data-qa="score-ring"]')).toHaveAttribute('data-score', '74');
    await m.waitForTimeout(500);
    await m.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      const el = document.querySelector('[data-qa="score-hero"]') as HTMLElement;
      const top = el.getBoundingClientRect().top + window.scrollY - 128;
      window.scrollTo(0, Math.max(0, top));
    });
    await m.waitForTimeout(400);
    await m.screenshot({ path: path.join(DELIVERABLES, 'resalejustice_v121_score_390.png') });
    await m.locator('[data-qa="cta-primary"]').click();
    await m.waitForURL(/\/pack$/);
    await m.waitForTimeout(400);
    await m.locator('[data-qa="goto-filing"]').click();
    await m.waitForURL(/\/filing$/);
    await expect(m.locator('[data-qa="legal-boundary-banner"]')).toBeVisible();
    await m.evaluate(() => window.scrollTo(0, 0));
    await m.waitForTimeout(500);
    await m.screenshot({ path: path.join(DELIVERABLES, 'resalejustice_v121_filing_390.png') });
    await ctxM.close();

    for (const f of ['resalejustice_v121_bg_home_desktop.png', 'resalejustice_v121_bg_home_390.png', 'resalejustice_v121_score_390.png', 'resalejustice_v121_filing_390.png', 'resalejustice_v121_pack_desktop.png']) {
      expect(fs.statSync(path.join(DELIVERABLES, f)).size).toBeGreaterThan(20000);
      TOTALS.deliverables.push(path.join(DELIVERABLES, f));
    }
  });
});

/* ====================================================================== */
/* RJ-5 edge cases: empty input, errors, fallbacks, XSS, offline, storage   */
/* ====================================================================== */

test.describe('RJ-5 empty input, validation and fallbacks', () => {
  test('empty intake blocks progress with inline, human-worded errors', async ({ page }) => {
    const o = observe(page);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/case/new');
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('.field-error', { hasText: 'Please tick the box to continue.' })).toBeVisible();
    await expect(page.locator('.field-error', { hasText: 'Add the Vinted order number.' })).toBeVisible();
    await expect(page.locator('.field-error', { hasText: 'Add the item name.' })).toBeVisible();
    await expect(page.locator('.field-error', { hasText: 'Add the sale price in pounds.' })).toBeVisible();
    await expect(page.locator('.field-error', { hasText: 'Pick the date you lost the money.' })).toBeVisible();
    // still on step 1
    await expect(page.locator('h1')).toHaveText('Order & loss');
    expectClean(o);
  });

  test('step 1 validation, back navigation and draft restore across reload', async ({ page }) => {
    await page.goto('/case/new');
    await page.locator('[data-qa="intake-accept"]').check();
    await page.locator('[data-qa="order-ref"]').fill('VNT-9000-1111');
    await page.locator('[data-qa="item-title"]').fill('Winter coat');
    await page.locator('[data-qa="sale-price"]').fill('-5');
    await page.locator('[data-qa="loss-date"]').fill('2026-11-02');
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('.field-error', { hasText: 'Add the sale price in pounds.' })).toBeVisible();

    // amount received larger than sale -> net loss error
    await page.locator('[data-qa="sale-price"]').fill('120');
    await page.locator('[data-qa="amount-received"]').fill('200');
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('.field-error', { hasText: 'Net loss must be more than £0 to continue.' })).toBeVisible();
    await expect(page.locator('[data-qa="net-loss-value"]')).toHaveText('£0');

    await page.locator('[data-qa="amount-received"]').fill('0');
    await expect(page.locator('[data-qa="net-loss-value"]')).toHaveText('£120');

    // buyer address path: choosing "yes" requires name and address
    await page.locator('[data-qa="seg-buyer-address-yes"]').click();
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('.field-error', { hasText: "Add the buyer's full name." })).toBeVisible();
    await expect(page.locator('.field-error', { hasText: "Add the buyer's postal address in England or Wales." })).toBeVisible();
    await page.locator('[data-qa="seg-buyer-address-no"]').click();

    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('h1')).toHaveText('What happened');

    // step 2: empty decision date + quote
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('.field-error', { hasText: "Pick the date of Vinted's decision." })).toBeVisible();
    await expect(page.locator('.field-error', { hasText: 'Paste the decision message from Vinted.' })).toBeVisible();

    await page.locator('[data-qa="decision-date"]').fill('2026-11-01'); // before loss date -> error
    await page.locator('[data-qa="decision-quote"]').fill("We've reviewed this order and our decision is final.");
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('.field-error', { hasText: 'The decision date cannot be before the date you lost the money.' })).toBeVisible();
    await expect(page.locator('[data-qa="anchor-hint"]')).toBeVisible();

    await page.locator('[data-qa="decision-date"]').fill('2026-11-10');
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('h1')).toHaveText('Drop your evidence');

    // back to step 2 and step 1: values are kept
    await page.locator('[data-qa="intake-back"]').click();
    await expect(page.locator('h1')).toHaveText('What happened');
    await expect(page.locator('[data-qa="decision-quote"]')).toHaveValue(/decision is final/);
    await page.locator('[data-qa="intake-back"]').click();
    await expect(page.locator('h1')).toHaveText('Order & loss');
    await expect(page.locator('[data-qa="order-ref"]')).toHaveValue('VNT-9000-1111');

    // draft restore across a reload (step 1 -> 2 -> reload)
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('h1')).toHaveText('What happened');
    await page.reload();
    await expect(page.locator('h1')).toHaveText('What happened');
    await expect(page.locator('[data-qa="decision-date"]')).toHaveValue('2026-11-10');
  });

  test('step 3 rejects oversized / unsupported files, accepts a valid text note, and finishes with zero evidence', async ({ page }) => {
    test.setTimeout(90_000);
    const o = observe(page);
    await page.goto('/case/new');
    await page.locator('[data-qa="intake-accept"]').check();
    await page.locator('[data-qa="order-ref"]').fill('VNT-7777-0000');
    await page.locator('[data-qa="item-title"]').fill('Running shoes');
    await page.locator('[data-qa="sale-price"]').fill('85');
    await page.locator('[data-qa="loss-date"]').fill('2026-11-20');
    await page.locator('[data-qa="intake-next"]').click();
    await page.locator('[data-qa="decision-date"]').fill('2026-11-20');
    await page.locator('[data-qa="decision-quote"]').fill('The decision is final.');
    await page.locator('[data-qa="intake-next"]').click();
    await expect(page.locator('h1')).toHaveText('Drop your evidence');

    // oversized file (> 15 MB)
    await page.setInputFiles('[data-qa="intake-file-input"]', {
      name: 'huge-photo.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(15 * 1024 * 1024 + 10, 1),
    });
    await expect(page.locator('[data-qa="file-error"]')).toContainText("We couldn't read that file. Try a JPG, PNG, PDF or TXT under 15 MB.");
    await expect(page.locator('[data-qa="intake-evidence-item"]')).toHaveCount(0);

    // unsupported type
    await page.setInputFiles('[data-qa="intake-file-input"]', {
      name: 'installer.exe',
      mimeType: 'application/x-msdownload',
      buffer: Buffer.from('MZ nope'),
    });
    await expect(page.locator('[data-qa="file-error"]')).toBeVisible();
    await expect(page.locator('[data-qa="intake-evidence-item"]')).toHaveCount(0);

    // valid text file: date from file name, type guessed from the name/text
    await page.setInputFiles('[data-qa="intake-file-input"]', {
      name: '2026-11-18-email-to-vinted.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('On 18 November 2026 I emailed Vinted about order VNT-7777-0000.'),
    });
    await expect(page.locator('[data-qa="intake-evidence-item"]')).toHaveCount(1);
    await expect(page.locator('[data-qa="intake-evidence-item"]')).toContainText('email-to-vinted.txt');
    // remove it again so the case has zero evidence
    await page.locator('[data-qa="intake-evidence-item"] button[aria-label^="Remove"]').click();
    await expect(page.locator('[data-qa="intake-evidence-item"]')).toHaveCount(0);

    await page.locator('[data-qa="intake-next"]').click();
    await page.waitForURL(/\/score$/);
    await expect(page.locator('[data-qa="score-ring"]')).toHaveAttribute('data-score', '0');
    await expect(page.locator('[data-qa="score-label"]')).toHaveText('Missing essentials');
    await expect(page.locator('[data-qa="timeline-empty"]')).toBeVisible();
    await expect(page.locator('[data-qa="count-missing-essential"]')).toHaveText('5');

    // a pack can still be built from an empty case without crashing
    await page.locator('[data-qa="cta-primary"]').click();
    await page.waitForURL(/\/pack$/);
    const dl = page.waitForEvent('download');
    await page.locator('[data-qa="download-letter"]').click();
    const letter = await dl;
    await letter.saveAs(path.join(PDF_OUT, 'letter-empty-case.pdf'));
    expect(fs.statSync(path.join(PDF_OUT, 'letter-empty-case.pdf')).size).toBeGreaterThan(1000);
    expectClean(o);
  });

  test('unknown case shows a recovery card and unknown routes show Page not found', async ({ page }) => {
    const o = observe(page);
    await page.goto('/case/doesnotexist/score');
    await expect(page.locator('[data-qa="missing-case"]')).toContainText("This draft isn't on this device.");
    await page.locator('[data-qa="missing-case"] button', { hasText: 'Start a new check' }).click();
    await page.waitForURL('**/case/new');
    await expect(page.locator('h1')).toHaveText('Order & loss');

    await page.goto('/no-such-page');
    await expect(page.locator('[data-qa="not-found"]')).toContainText('Page not found');
    expectClean(o);
  });

  test('XSS payloads in user fields render as plain text only', async ({ page }) => {
    const o = observe(page);
    await page.goto('/case/new');
    const payload = '<img src=x onerror="window.__xssFired=true">';
    await page.locator('[data-qa="intake-accept"]').check();
    await page.locator('[data-qa="order-ref"]').fill('VNT-XSS-0001');
    await page.locator('[data-qa="item-title"]').fill(payload);
    await page.locator('[data-qa="sale-price"]').fill('50');
    await page.locator('[data-qa="loss-date"]').fill('2026-11-20');
    await page.locator('[data-qa="intake-next"]').click();
    await page.locator('[data-qa="decision-date"]').fill('2026-11-20');
    await page.locator('[data-qa="decision-quote"]').fill('<script>window.__xssFired=true</script> final');
    await page.locator('[data-qa="intake-next"]').click();
    await page.locator('[data-qa="intake-next"]').click();
    await page.waitForURL(/\/score$/);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __xssFired?: boolean }).__xssFired)).toBeUndefined();
    await expect(page.locator('[data-qa="case-strip"]')).toContainText(payload);
    await page.locator('[data-qa="cta-primary"]').click();
    await page.waitForURL(/\/pack$/);
    await expect(page.locator('[data-qa="paper-letter"]')).toContainText('onerror=');
    expect(await page.evaluate(() => (window as unknown as { __xssFired?: boolean }).__xssFired)).toBeUndefined();
    expectClean(o);
  });
});

test.describe('RJ-5 storage, offline and privacy fallbacks', () => {
  test('offline banner appears and disappears with connection state', async ({ context, page }) => {
    await page.goto('/');
    await expect(page.locator('[data-qa="offline-banner"]')).toHaveCount(0);
    await context.setOffline(true);
    await expect(page.locator('[data-qa="offline-banner"]')).toContainText("You're offline. Your files are safe on this device");
    await context.setOffline(false);
    await expect(page.locator('[data-qa="offline-banner"]')).toHaveCount(0);
  });

  test('blocked storage shows a banner and the flow still works', async ({ browser }) => {
    const context: BrowserContext = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB', timezoneId: 'Asia/Seoul' });
    await context.addInitScript(() => {
      try {
        Storage.prototype.setItem = function setItem() {
          throw new Error('storage blocked');
        };
      } catch {
        // ignore
      }
      try {
        Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
      } catch {
        // ignore
      }
    });
    const page = await context.newPage();
    const o = observe(page);
    await page.goto('/');
    await page.locator('[data-qa="load-sample"]').click();
    await page.waitForURL(/\/score$/, { timeout: 30000 });
    await expect(page.locator('.banner-warn')).toContainText('blocked saving on this device');
    await expect(page.locator('[data-qa="score-ring"]')).toHaveAttribute('data-score', '74');
    await expect(page.locator('[data-qa="timeline-row"]')).toHaveCount(6);
    await context.close();
  });

  test('page makes no third-party requests during the sample flow', async ({ page }) => {
    const o = observe(page);
    const id = await loadSample(page);
    await page.locator('[data-qa="cta-primary"]').click();
    await page.waitForURL(`**/case/${id}/pack`);
    await page.locator('[data-qa="tab-timeline"]').click();
    await page.waitForTimeout(300);
    expect(o.externalRequests).toEqual([]);
    expect(o.consoleErrors).toEqual([]);
    expect(o.requestFailures).toEqual([]);
  });
});

/* ====================================================================== */
/* v1.2.1 — full-bleed hero backdrop & restrained motion                  */
/* ====================================================================== */

test.describe('v1.2.1 full-bleed hero and restrained motion', () => {
  test('before/after rows settle into E1–E3 when scrolled into view and replay on tap', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const grid = page.locator('[data-qa="ba-grid"]');
    await expect(grid).toHaveClass(/ba-motion/);
    await expect(grid).not.toHaveClass(/is-sorted/);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelector('#before-after')?.scrollIntoView({ block: 'start' });
    });
    await expect(grid).toHaveClass(/is-sorted/);
    const replay = page.locator('[data-qa="ba-replay"]');
    await expect(replay).toBeVisible();
    const box = await replay.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await replay.click();
    await expect(grid).not.toHaveClass(/is-sorted/);
    await expect(grid).toHaveClass(/is-sorted/);
  });

  test('with prefers-reduced-motion the page stays static (no settle motion, no replay button)', async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      locale: 'en-GB',
      timezoneId: 'Asia/Seoul',
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    const o = observe(page);
    await page.goto('/');
    await expect(page.locator('[data-qa="ba-grid"]')).not.toHaveClass(/ba-motion/);
    await expect(page.locator('[data-qa="ba-replay"]')).toHaveCount(0);
    await expect(page.locator('h1')).toContainText('They said it was final');
    expectClean(o);
    await ctx.close();
  });

  test('no auto-scroll replay: ?demo=1 leaves the page at the top and never scrolls on its own', async ({ page }) => {
    const o = observe(page);
    await page.goto('/?demo=1');
    await expect(page.locator('h1')).toContainText('They said it was final');
    await expect(page.locator('[data-qa="hero-backdrop"] .hero-bg-img')).toBeVisible();
    await page.waitForTimeout(2400);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('[data-qa="ba-grid"]')).not.toHaveClass(/is-sorted/);
    expectClean(o);
  });
});

/* ====================================================================== */
/* v1.2.2 — brand scroll-to-top & landscape/tablet hero breakpoint         */
/* ====================================================================== */

/** Maps the key visual's story rects (60s pill, E1–E3, 89/100 ring) into viewport px. */
async function keyVisualStory(page: Page) {
  // measure the settled layout: web font loaded and hero entry animation finished
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForTimeout(900);
  return page.evaluate(() => {
    const img = document.querySelector('[data-qa="hero-backdrop"] .hero-bg-img') as HTMLImageElement | null;
    if (!img) throw new Error('hero backdrop image missing');
    const r = img.getBoundingClientRect();
    const s = getComputedStyle(img);
    const nw = img.naturalWidth || 1440;
    const nh = img.naturalHeight || 810;
    const scale =
      s.objectFit === 'contain'
        ? Math.min(r.width / nw, r.height / nh)
        : Math.max(r.width / nw, r.height / nh);
    const dw = nw * scale;
    const dh = nh * scale;
    const [pxS, pyS = '50%'] = s.objectPosition.split(' ');
    const ox = r.left + (r.width - dw) * (parseFloat(pxS) / 100);
    const oy = r.top + (r.height - dh) * (parseFloat(pyS) / 100);
    // story rectangles in the 1440x810 illustration
    const story: Record<string, [number, number, number, number]> = {
      pill60s: [646, 366, 792, 448],
      e1toe3: [838, 270, 950, 556],
      ring89: [1152, 124, 1321, 297],
    };
    const mapped: Record<string, [number, number, number, number]> = {};
    for (const [k, [x0, y0, x1, y1]] of Object.entries(story)) {
      mapped[k] = [ox + x0 * scale, oy + y0 * scale, ox + x1 * scale, oy + y1 * scale];
    }
    // glyph-level rects of the hero copy text (for overlap checks against the story)
    const glyphs: [number, number, number, number][] = [];
    const walker = document.createTreeWalker(document.querySelector('.hero-copy')!, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      if (!node.textContent || !node.textContent.trim()) continue;
      const rg = document.createRange();
      rg.selectNodeContents(node);
      for (const q of Array.from(rg.getClientRects())) {
        if (q.width > 2 && q.height > 2) glyphs.push([q.left, q.top, q.right, q.bottom]);
      }
    }
    const hero = document.querySelector('.hero')!.getBoundingClientRect();
    const bg = document.querySelector('.hero-bg')!.getBoundingClientRect();
    const flow = document.querySelector('.hero-flow')!.getBoundingClientRect();
    const bgImg = document.querySelector('.hero-bg-img')!.getBoundingClientRect();
    return {
      fit: s.objectFit,
      pos: s.objectPosition,
      bgPosition: getComputedStyle(document.querySelector('.hero-bg')!).position,
      vw: window.innerWidth,
      vh: window.innerHeight,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      hero: { top: hero.top, bottom: hero.bottom, left: hero.left, right: hero.right },
      bg: { top: bg.top, bottom: bg.bottom, left: bg.left, right: bg.right },
      bgImg: { top: bgImg.top, bottom: bgImg.bottom, left: bgImg.left, right: bgImg.right },
      flow: { top: flow.top, bottom: flow.bottom, cols: getComputedStyle(document.querySelector('.hero-flow')!).gridTemplateColumns.split(' ').length },
      mapped,
      glyphs,
      imgVisible: bgImg.width > 0 && bgImg.height > 0,
    };
  });
}

/** Area (px^2) where hero copy glyphs overlap a story rect; tiny tolerance ignores line-box padding. */
function glyphOverlapArea(glyphs: [number, number, number, number][], rect: [number, number, number, number], tol = 3): number {
  const [rx0, ry0, rx1, ry1] = [rect[0] + tol, rect[1] + tol, rect[2] - tol, rect[3] - tol];
  let area = 0;
  for (const [gx0, gy0, gx1, gy1] of glyphs) {
    const w = Math.min(gx1, rx1) - Math.max(gx0, rx0);
    const h = Math.min(gy1, ry1) - Math.max(gy0, ry0);
    if (w > 0 && h > 0) area += w * h;
  }
  return area;
}

test.describe('v1.2.2 brand scroll-to-top and landscape/tablet hero breakpoint', () => {
  test('brand logo on home scrolls back to the top (same-route click) and from another route lands home at the top', async ({ page }) => {
    const o = observe(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, 1600);
    });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1200);
    const brand = page.locator('.brand');
    await expect(brand).toBeVisible();
    await brand.click();
    // same-route Link: the pathname stays '/' and the hero logo click brings the page back to the top
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 6000 }).toBe(0);
    expect(new URL(page.url()).pathname).toBe('/');

    // from another route the brand navigates to '/' and lands at the top
    await page.goto('/terms');
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await page.locator('.brand').click();
    await expect.poll(() => page.evaluate(() => window.location.pathname)).toBe('/');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    expectClean(o);
  });

  test('900x600 landscape foldable/tablet gets the web hero: full-bleed backdrop behind the copy with 60s → E1–E3 · 89/100 in frame', async ({ page }) => {
    const o = observe(page);
    await page.setViewportSize({ width: 900, height: 600 });
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('They said it was final');
    const m = await keyVisualStory(page);

    // no horizontal overflow
    expect(m.overflowX).toBeLessThanOrEqual(0);
    // web composition: the backdrop is the absolute, full-bleed layer (not the stacked mobile band)
    expect(m.bgPosition).toBe('absolute');
    expect(Math.abs(m.bg.top - m.hero.top)).toBeLessThanOrEqual(2);
    expect(Math.abs(m.bg.bottom - m.hero.bottom)).toBeLessThanOrEqual(2);
    expect(m.bg.left).toBeLessThanOrEqual(0);
    expect(m.bg.right).toBeGreaterThanOrEqual(900);
    // the 16:9 illustration is shown whole (contain, anchored right) — nothing is cropped
    expect(m.fit).toBe('contain');
    expect(m.pos).toBe('100% 50%');
    // copy sits on the left, the whole story is inside the viewport and clear of the copy text
    for (const key of ['pill60s', 'e1toe3', 'ring89'] as const) {
      const [x0, y0, x1, y1] = m.mapped[key];
      expect(x0, `${key} left inside viewport`).toBeGreaterThanOrEqual(0);
      expect(y0, `${key} top inside viewport`).toBeGreaterThanOrEqual(0);
      expect(x1, `${key} right inside viewport`).toBeLessThanOrEqual(900 - 8);
      expect(y1, `${key} bottom inside viewport`).toBeLessThanOrEqual(600 - 4);
      expect(glyphOverlapArea(m.glyphs, m.mapped[key]), `${key} overlapped by hero copy text`).toBe(0);
    }
    expect(m.mapped.ring89[2]).toBeLessThanOrEqual(900 - 24);
    // 3-step flow is one row (desktop) and the whole first screen fits without scrolling
    expect(m.flow.cols).toBe(3);
    expect(m.flow.bottom).toBeLessThanOrEqual(600);
    expect(m.hero.bottom).toBeLessThanOrEqual(601);
    expectClean(o);
  });

  test('portrait phones/tablets keep the stacked bottom band (no web backdrop) and zero horizontal overflow', async ({ page }) => {
    const o = observe(page);
    for (const [w, h] of [
      [390, 844],
      [600, 900],
      [768, 1024],
    ] as [number, number][]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      await expect(page.locator('h1')).toContainText('They said it was final');
      const m = await keyVisualStory(page);
      expect(m.overflowX, `${w}x${h} overflowX`).toBeLessThanOrEqual(0);
      // stacked layout: the band is a flow item below the copy, as wide as the viewport
      expect(m.bgPosition, `${w}x${h} band position`).toBe('relative');
      expect(m.bg.top, `${w}x${h} band below copy`).toBeGreaterThan(m.flow.bottom - 1);
      expect(m.bg.bottom, `${w}x${h} band reaches the bottom`).toBeLessThanOrEqual(h + 1);
      // the 89/100 ring and E1–E3 stay in frame on the portrait band too
      const ring = m.mapped.ring89;
      expect(ring[0], `${w}x${h} ring left`).toBeGreaterThanOrEqual(0);
      expect(ring[2], `${w}x${h} ring right`).toBeLessThanOrEqual(w - 1);
      expect(ring[1], `${w}x${h} ring top`).toBeGreaterThanOrEqual(0);
      const e = m.mapped.e1toe3;
      expect(e[0], `${w}x${h} E1–E3 left`).toBeGreaterThanOrEqual(0);
      expect(e[2], `${w}x${h} E1–E3 right`).toBeLessThanOrEqual(w - 1);
      expect(e[3], `${w}x${h} E1–E3 bottom`).toBeLessThanOrEqual(h - 1);
    }
    expectClean(o);
  });

  test('desktop widths 1024–1440 keep the whole illustration in frame (89/100 ring not cropped)', async ({ page }) => {
    const o = observe(page);
    for (const [w, h] of [
      [1024, 768],
      [1280, 800],
      [1440, 900],
    ] as [number, number][]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      await expect(page.locator('h1')).toContainText('They said it was final');
      const m = await keyVisualStory(page);
      expect(m.overflowX, `${w}x${h} overflowX`).toBeLessThanOrEqual(0);
      expect(m.bgPosition, `${w}x${h} backdrop`).toBe('absolute');
      expect(m.fit, `${w}x${h} fit`).toBe('contain');
      const ring = m.mapped.ring89;
      expect(ring[2], `${w}x${h} ring right inside viewport`).toBeLessThanOrEqual(w - 1);
      expect(ring[0], `${w}x${h} ring left`).toBeGreaterThanOrEqual(0);
      expect(ring[3], `${w}x${h} ring bottom inside viewport`).toBeLessThanOrEqual(h - 1);
      expect(m.mapped.e1toe3[2], `${w}x${h} E1–E3 right inside viewport`).toBeLessThanOrEqual(w - 1);
      expect(m.mapped.pill60s[2], `${w}x${h} 60s right inside viewport`).toBeLessThanOrEqual(w - 1);
      expect(glyphOverlapArea(m.glyphs, m.mapped.pill60s, 4), `${w}x${h} 60s under copy text`).toBe(0);
    }
    expectClean(o);
  });
});
