# ResaleJustice

**Evidence pack formatter & timeline builder for Vinted UK sellers** — England & Wales (Money Claim Online) only.

> Not legal advice. ResaleJustice is a self-help tool that formats your own evidence into a timeline and a PDF pack. It does not predict outcomes, send anything for you, or write legal arguments with AI.

## AWS Amplify Your Ideas — submission checklist

- [x] **Working web app** — static Vite + React build (`npm run build` → `dist/`), ready for AWS Amplify Hosting (free tier).
- [x] **Licence** — [MIT LICENSE](./LICENSE) at the repository root; third-party licences in [THIRD-PARTY.md](./THIRD-PARTY.md).
- [x] **Clear scope** — Vinted UK sellers, England & Wales (Money Claim Online) only. eBay US, Scotland and Korean marketplaces are marked as roadmap, not implemented.
- [x] **Not legal advice** — shown on every screen, in the disclaimer sheet, in the Terms and on both generated PDFs.
- [x] **Private by design** — files, drafts and ticks stay in the browser. No account, no server, no analytics, no third-party requests.
- [x] **No payment is taken** during launch — no checkout, no payment SDK, no card fields.
- [x] **No runtime AI or LLM calls** — both PDFs are filled from fixed templates with the seller's own facts.
- [x] **Reproducible QA** — `npm run qa` runs copy gates (banned claims, developer jargon, repeated copy), readability, unit tests, type-check, production build, Playwright E2E at 360/390/412/1280 px, PDF text extraction and artifact checks.
- [x] **Fictional sample data** — Alex Morgan, order VNT-4821-7730; the images in `public/samples/` were drawn for this project.
- [ ] **Repository visibility** — kept private until submission, then made public.

### AWS Amplify Hosting (deploy notes)

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variables | none |
| Server code / API keys | none |

Suggested free-tier setup: AWS Amplify Hosting → connect this GitHub repository → framework Vite → deploy the `main` branch.

## What it does

Drop in your chats, receipts and parcel photos. Everything is read in your browser — nothing is uploaded.

1. **Case intake** (3 steps) — order, amounts, dates, Vinted's decision message, buyer-address path.
2. **Evidence completeness score** — a weighted 0–100 score of how completely your evidence items are on file, with red **missing essentials** badges, amber recommended items, and a short "where to find it" guide for each gap. The caption always reads **Evidence completeness — not a prediction of outcome.**
3. **Automatic timeline** — dates are read on your device from photo data (EXIF), file names and text, then sorted oldest-first with a **Date needed** bucket for undated items. Exhibits `E1..En` are numbered after sorting. Drag or use the arrows to reorder.
4. **Vinted Support first message** — one-click copy of a short, factual message built from a fixed template (120 words or fewer, no legal citations).
5. **Evidence pack PDFs** — generated client-side with `pdf-lib`:
   - **Evidence Timeline Pack** — cover page, case summary, evidence completeness score, chronological timeline, exhibit index, attached evidence images, the quoted decision message and a "Not provided" list.
   - **Letter Before Action** — a fixed template with your facts merged in, the facts timeline, enclosures and a 14-day deadline. You review, edit, sign and send it yourself.
   - A single `.zip` download contains both PDFs. Each PDF is also available on its own.
6. **Filing guide (England & Wales, MCOL)** — defendant path A (buyer) / B (Vinted Platform Limited, 5 New Street Square, London EC4A 3TW, Company No. 15015234) shown side by side, eligibility, paper route (Form N1), court fee calculator checked against GOV.UK EX50 on 20 December 2026, step checklist and an `.ics` calendar file with two reminders per deadline.

## Privacy

- Files, thumbnails, drafts and ticks stay in this browser (localStorage + IndexedDB).
- No account, no server, no analytics, no third-party requests.
- The only network requests are for this site's own static files (including the fictional sample images used by **Load sample Vinted UK dispute**).

## Pricing (no payment is taken)

| | |
|---|---|
| **Free evidence check** | Files, timeline, evidence completeness score, missing badges, Vinted Support message, watermarked previews |
| **Evidence Pack** | Standard £19 → Early £12 (when payments open; may change) — both PDFs, filing guide, fee calculator, `.ics` |

During launch the full pack is free — no payment is taken on this page. The price strings live in one place: `src/config/pricing.ts`. Court fees are official fees paid to the court, not to ResaleJustice.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build to dist/
npm run preview    # serve dist/ at http://localhost:4173
npm test           # vitest unit + module contract tests
npm run qa         # full gate: lint-copy → readability → vitest → build → Playwright E2E → verify artifacts
```

The QA gate needs a Playwright Chromium build (`npx playwright install chromium`).

## Project structure

```
src/
  config/pricing.ts            single source for prices and launch mode
  modules/
    types.ts                   DisputeModule contract
    registry.ts                plugin registry (vinted-uk active; ebay-us, danggeun-bunjang roadmap)
    vinted-uk/                 module.json · rules.json · filing.england-wales.json · parties.england-wales.json
      templates/              fixed English templates (letter, evidence pack labels, support message, timeline labels)
  engine/                      score · timeline · fee · merge · format · parse/(filenameDate, textDate, exif) · match · thumbs
  pdf/                         pdf-lib writer, Letter renderer, Evidence Pack renderer, zip writer
  ics/buildIcs.ts              RFC 5545 all-day events with two alarms
  store/                       zustand case store · IndexedDB file store · toast
  pages/                       Landing · CaseIntake · EvidenceScore · PackPreview · FilingGuide · Terms · Privacy · NotFound
  components/                  AppShell (header, stepper, disclaimer modal, bottom bar, toast), fields, ScoreRing, PackPaper
tests/                         vitest: score · timeline · fee · ics · parse · moduleContract
tests/qa/                      banned-phrases.json (banned claims + uiJargon + duplicateCopy) · required-copy.json · price-expectations.json · viewports.json · lexicon-uk.json · e2e.qa.spec.ts
tools/qa/                      lint-copy · readability · check-freshness · check-single-source · extract-pdf-text · verify-artifacts · qa-gate
public/samples/                fictional sample evidence used by "Load sample Vinted UK dispute"
```

### Adding another marketplace

A marketplace module is a folder under `src/modules/<id>/` with a `module.json`, a rule set, a filing guide, a parties guide and a template pack. Add it to `src/modules/registry.ts`; the engine, PDF renderer and pages only read the `LoadedModule` contract. `tests/moduleContract.test.ts` proves a dummy module runs through scoring, timeline building, fee calculation, template merge and both PDF renderers with no core changes.

### Data freshness

Every JSON data file carries `verifiedAt` and `reviewBy` (90 days). `npm run check:freshness` fails once the review date passes.

## Roadmap (not implemented)

- eBay US — each state has its own small claims rules, so each state would be a separate module.
- Scotland — Simple Procedure.
- Korea — Daangn and Bunjang (needs a Korean font subset and official fee confirmation).
- B2B **Pre-Dispute Evidence Vault** — take photos at packing time, keep timestamped hashes, then build the same evidence pack in one click if a dispute or chargeback arrives.

## Licence

MIT — see [LICENSE](./LICENSE). Third-party licences are listed in [THIRD-PARTY.md](./THIRD-PARTY.md).
