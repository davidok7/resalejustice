import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { HeroPreview } from '../components/HeroPreview';
import { Icon } from '../components/icons';
import { PRICE_LABEL, PRICE_NOTES, PRICING } from '../config/pricing';
import { loadSampleCase } from '../lib/sampleLoader';
import { useToast } from '../store/useToast';
import { formatGBP, formatUKDate } from '../engine/format';
import { issueFee } from '../engine/fee';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';

const MODULE = getModule(ACTIVE_MODULE_ID);
const PLATFORM_PATH = MODULE.parties.paths.find((p) => p.id === 'platform') ?? MODULE.parties.paths[0];
const ISSUE_FEE_500 = issueFee(500, MODULE.filing.issueFeeBands)?.fee ?? 0;

const FEATURES = [
  {
    icon: 'spark',
    title: 'Evidence completeness score',
    body: 'A score out of 100 that shows how complete your evidence is. Essential items count three times, recommended items once. It is not a prediction of outcome.',
  },
  {
    icon: 'clock',
    title: 'Automatic timeline',
    body: 'Dates are read on your device from photo data, file names and text. Everything lines up in date order, with a Date needed group for anything undated.',
  },
  {
    icon: 'alert',
    title: 'Missing-evidence badges',
    body: 'Each missing item says why it matters and where to find it. Add a file and the score updates straight away.',
  },
  {
    icon: 'copy',
    title: 'First message for Vinted Support',
    body: 'One click copies a short, factual message with your order number, amount and what is attached. No legal citations.',
  },
  {
    icon: 'file',
    title: 'Evidence Timeline Pack PDF',
    body: 'A cover page, case summary, evidence score, date-ordered timeline, numbered exhibit list, your attached images and the decision message quoted in full.',
  },
  {
    icon: 'scale',
    title: 'Letter and filing guide',
    body: 'A Letter Before Action from a fixed template with your facts, plus an England & Wales MCOL guide, fee calculator and calendar deadlines.',
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const toast = useToast((s) => s.show);
  const [loadingSample, setLoadingSample] = useState(false);

  async function onLoadSample() {
    if (loadingSample) return;
    setLoadingSample(true);
    try {
      const id = await loadSampleCase();
      navigate(`/case/${id}/score`);
    } catch {
      toast("We couldn't load the sample case. Please try again.", 'error');
      setLoadingSample(false);
    }
  }

  return (
    <AppShell variant="dark">
      {/* ------------------------------------------------------------ HERO */}
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Evidence pack formatter &amp; timeline builder · for Vinted UK sellers</p>
            <h1 className="hero-h1">
              They said it was final. Your evidence, in order — <span className="accent">in 60 seconds.</span>
            </h1>
            <p className="hero-sub">
              Drop in your chats, receipts and parcel photos. ResaleJustice builds a date-ordered timeline, flags
              what&apos;s missing, and turns your evidence into a numbered PDF pack you can attach to your claim.
            </p>
            <div className="hero-ctas">
              <button type="button" className="btn btn-primary btn-lg" data-qa="cta-primary" onClick={() => navigate('/case/new')}>
                Check my evidence — free
              </button>
              <button
                type="button"
                className="btn btn-ghost-light btn-lg"
                data-qa="load-sample"
                onClick={onLoadSample}
                disabled={loadingSample}
              >
                {loadingSample ? 'Loading sample…' : 'Load sample Vinted UK dispute'}
              </button>
            </div>
            <div className="hero-price">
              <span className="hero-price-free">Free evidence check</span>
              <span className="hero-price-dot" aria-hidden="true">·</span>
              <span className="hero-price-paid">
                Evidence Pack — <strong>{PRICE_LABEL}</strong>
              </span>
            </div>
            <p className="hero-note">
              {PRICE_NOTES.launchFree}
            </p>
            <ul className="hero-trust">
              <li><Icon name="shield" size={15} /> Not legal advice</li>
              <li><Icon name="file" size={15} /> No AI-invented legal claims</li>
              <li><Icon name="lock" size={15} /> Files stay in your browser — nothing is uploaded</li>
            </ul>
          </div>

          <div className="hero-visual">
            <HeroPreview />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- WHY / HOW */}
      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-head">
            <p className="kicker">Why this exists</p>
            <h2 className="section-title">A &ldquo;final decision&rdquo; is not the end of the paperwork.</h2>
            <p className="section-sub">
              In October 2026, sellers on r/vinted and r/vintedUK described taking Vinted to the small claims court
              after a refund they disagreed with. Both said they got their money back (public posts, 480 and 405
              upvotes). Most sellers never get that far — not because they are wrong, but because sorting screenshots,
              receipts and dates is tedious.
            </p>
          </div>
          <div className="story-strip">
            <figure className="story-shot">
              <div className="story-img-wrap">
                <img
                  src="/images/evidence-desk.jpg"
                  alt="A torn-open parcel box, packing paper and receipts on a home table, with a hand held in frustration"
                  width={964}
                  height={723}
                  loading="lazy"
                  decoding="async"
                />
                <span className="story-step" aria-hidden="true">1</span>
              </div>
              <figcaption>
                <strong>The dispute lands</strong>
                <span>Receipts, packaging and messages, all over the table</span>
              </figcaption>
            </figure>
            <figure className="story-shot">
              <div className="story-img-wrap">
                <img
                  src="/images/parcel-prep.jpg"
                  alt="A hand photographing a receipt with a phone beside a taped parcel box and a folded wool coat"
                  width={964}
                  height={723}
                  loading="lazy"
                  decoding="async"
                />
                <span className="story-step" aria-hidden="true">2</span>
              </div>
              <figcaption>
                <strong>Photograph what you have</strong>
                <span>Snap the receipt and the parcel as you go</span>
              </figcaption>
            </figure>
            <figure className="story-shot">
              <div className="story-img-wrap">
                <img
                  src="/images/dropoff-receipt.jpg"
                  alt="A tidy stack of printed pages with coloured index tabs, a laptop, a phone and a drop-off receipt lined up on a cleared table"
                  width={964}
                  height={723}
                  loading="lazy"
                  decoding="async"
                />
                <span className="story-step" aria-hidden="true">3</span>
              </div>
              <figcaption>
                <strong>Your pack, in order</strong>
                <span>Numbered pages, dates and deadlines, ready to attach</span>
              </figcaption>
            </figure>
          </div>
          <div className="why-grid">
            <article className="card why-quote">
              <div className="quote-mark" aria-hidden="true">&ldquo;</div>
              <p className="why-quote-text">our decision is final and there is nothing further we can do</p>
              <p className="why-quote-src">What sellers report Vinted Support saying after a refund.</p>
            </article>
            <article className="card why-card">
              <h3>The gap</h3>
              <p>
                Appeal-letter tools write text. Guides tell you what to do. Neither turns your own files into an
                indexed, dated evidence pack. That is the part ResaleJustice does — with no AI-written legal arguments.
              </p>
            </article>
            <article className="card why-card">
              <h3>Three steps, about a minute</h3>
              <ol className="mini-steps">
                <li><span>1</span>Drop in your files — they stay on your device</li>
                <li><span>2</span>Check your timeline and see what&apos;s missing</li>
                <li><span>3</span>Download the pack, letter and filing guide</li>
              </ol>
            </article>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- FEATURES */}
      <section className="section section-soft">
        <div className="container">
          <div className="section-head">
            <p className="kicker">What you get</p>
            <h2 className="section-title">Your facts, filled into fixed templates.</h2>
            <p className="section-sub">
              No chatbot, no invented citations. Fixed templates and your own evidence, laid out the way a court
              filing expects.
            </p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((f) => (
              <article className="card feature-card" key={f.title}>
                <span className="feature-icon"><Icon name={f.icon} size={20} /></span>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- PRICING */}
      <section className="section" id="pricing">
        <div className="container">
          <div className="section-head">
            <p className="kicker">Free and paid, clearly separated</p>
            <h2 className="section-title">Free evidence check. One Evidence Pack.</h2>
          </div>
          <div className="price-grid">
            <article className="card price-card price-free">
              <div className="price-head">
                <h3>Free evidence check</h3>
                <div className="price-amount">£0</div>
              </div>
              <ul className="tick-list">
                <li><Icon name="check" size={16} /> Drag-and-drop files, read on your device</li>
                <li><Icon name="check" size={16} /> Automatic timeline and date sorting</li>
                <li><Icon name="check" size={16} /> Evidence completeness score and missing badges</li>
                <li><Icon name="check" size={16} /> Vinted Support first message, ready to copy</li>
                <li><Icon name="check" size={16} /> Preview of both documents, watermarked</li>
              </ul>
            </article>
            <article className="card price-card price-paid">
              <div className="price-head">
                <h3>Evidence Pack</h3>
                <div className="price-amount price-amount-label">{PRICE_LABEL}</div>
              </div>
              <ul className="tick-list">
                <li><Icon name="check" size={16} /> Formatted Evidence Timeline Pack PDF</li>
                <li><Icon name="check" size={16} /> Letter Before Action from a fixed template with your facts</li>
                <li><Icon name="check" size={16} /> Numbered exhibit list and attached images</li>
                <li><Icon name="check" size={16} /> England &amp; Wales filing guide and court fee calculator</li>
                <li><Icon name="check" size={16} /> Calendar reminders for your deadlines</li>
              </ul>
            </article>
          </div>
          <div className="price-notes">
            <p><strong>{PRICE_NOTES.launchPricingNote}</strong></p>
            <p>{PRICE_NOTES.earlyApplies}</p>
            <p className="price-court-note">
              <Icon name="info" size={15} /> {PRICE_NOTES.courtFeesSeparate} A {formatGBP(ISSUE_FEE_500)} issue fee is an
              example for a claim up to {formatGBP(500)}. Fees are checked against GOV.UK EX50 on{' '}
              {formatUKDate(MODULE.filing.verifiedAt)} — confirm on gov.uk before paying.
            </p>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- FAQ */}
      <section className="section section-soft">
        <div className="container">
          <div className="section-head">
            <p className="kicker">Questions</p>
            <h2 className="section-title">Straight answers</h2>
          </div>
          <div className="faq">
            <details className="faq-item card">
              <summary>What kind of tool is this?</summary>
              <p>
                It is a self-help evidence-organising tool — not legal advice. It formats your files, flags what is missing
                and fills your facts into fixed templates. It does not judge your case, predict an outcome or replace a
                solicitor. Consider Citizens Advice or a solicitor for advice on your situation.
              </p>
            </details>
            <details className="faq-item card">
              <summary>Where do my files go?</summary>
              <p>
                Nowhere. Files are read and stored in your browser on this device. Nothing is uploaded to a server, and
                there is no account to create.
              </p>
            </details>
            <details className="faq-item card">
              <summary>Who do I name as the defendant?</summary>
              <p>
                The filing guide shows two paths side by side. Path A is the buyer — only if you have their full name
                and an address in England or Wales. Path B is {PLATFORM_PATH.recipient.name},{' '}
                {PLATFORM_PATH.recipient.address} (Company No. {PLATFORM_PATH.recipient.companyNumber}), checked{' '}
                {formatUKDate(MODULE.parties.verifiedAt)}. Which one fits your situation depends on your contract and
                the facts; the tool does not decide that for you.
              </p>
            </details>
            <details className="faq-item card">
              <summary>Does it cover Scotland, Northern Ireland or the US?</summary>
              <p>
                Not yet. This version covers England &amp; Wales (Money Claim Online) only. Scotland, eBay US and
                Korean marketplaces (Daangn, Bunjang) are roadmap modules — not implemented and not available today.
              </p>
            </details>
            <details className="faq-item card">
              <summary>What happens after the 14-day letter?</summary>
              <p>
                The filing guide lists the steps. Send the letter, keep proof of postage, wait 14 days, then file at
                Money Claim Online if there is no reply. Court fees are official fees paid to the court, not to us.
              </p>
            </details>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- FOOTER */}
      <footer className="footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <div className="footer-name">ResaleJustice</div>
            <p>
              An evidence pack formatter and timeline builder for Vinted UK sellers. Not legal advice. Self-help
              documents you review, sign and send yourself.
            </p>
            <p className="footer-small">
              Prices: {PRICE_LABEL}. Currency: {PRICING.currency}. Roadmap: eBay US, Scotland and Korean marketplaces —
              not yet available. Runs in your browser with no server.
            </p>
          </div>
          <nav className="footer-links" aria-label="Footer">
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </nav>
        </div>
      </footer>
    </AppShell>
  );
}
