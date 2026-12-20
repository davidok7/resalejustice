import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { HERO_KEYVISUAL_SRC, HeroBackdrop } from '../components/HeroVisualSlot';
import { HeroPreview } from '../components/HeroPreview';
import { Icon } from '../components/icons';
import { PRICE_LABEL, PRICE_NOTES, PRICING } from '../config/pricing';
import { loadSampleCase } from '../lib/sampleLoader';
import { useToast } from '../store/useToast';
import { formatGBP, formatUKDate } from '../engine/format';
import { issueFee } from '../engine/fee';
import { ACTIVE_MODULE_ID, getModule } from '../modules/registry';
import { useHeroAmbient, useReveal, useReducedMotion } from '../hooks/useLandingMotion';

type Tone = 'navy' | 'soft' | 'emerald';

const MODULE = getModule(ACTIVE_MODULE_ID);
const PLATFORM_PATH = MODULE.parties.paths.find((p) => p.id === 'platform') ?? MODULE.parties.paths[0];
const ISSUE_FEE_500 = issueFee(500, MODULE.filing.issueFeeBands)?.fee ?? 0;

const FLOW_STEPS = [
  { n: '1', title: 'Final decision', sub: "Paste Vinted's message" },
  { n: '2', title: '60s gap check', sub: 'See what is missing' },
  { n: '3', title: 'A4 pack ready', sub: 'Download and send' },
];

const BEFORE_ITEMS = [
  'Screenshots scattered across your camera roll',
  'Dates worked out by hand, oldest first',
  'Often 2–3 hours of sorting and numbering',
  'Easy to miss the receipt that settles it',
];

const AFTER_ITEMS = [
  'Files read on your device, nothing uploaded',
  'Timeline sorted for you, with E numbers added',
  'Missing items flagged before you download',
  'Letter, timeline pack and deadlines in one go',
];

const FILE_CARDS = [
  {
    icon: 'file',
    name: 'letter',
    ext: 'pdf',
    title: 'Letter Before Action',
    body: 'Your order number, claim amount and reply date in a fixed template. Read it, sign it and send it yourself.',
    tags: ['A4 · 1 page', 'To send'],
    tone: 'teal',
  },
  {
    icon: 'layers',
    name: 'timeline',
    ext: 'pdf',
    title: 'Evidence Timeline Pack',
    body: 'A cover page, your evidence score, a dated timeline and a numbered exhibit list with your images.',
    tags: ['A4 · 3+ pages', 'To enclose'],
    tone: 'navy',
  },
  {
    icon: 'archive',
    name: 'pack',
    ext: 'zip',
    title: 'Complete pack archive',
    body: 'Both PDFs and your attached images in one download, ready to keep or forward.',
    tags: ['ZIP archive', 'Easiest to attach'],
    tone: 'amber',
  },
  {
    icon: 'calendar',
    name: 'deadlines',
    ext: 'ics',
    title: 'Calendar reminders',
    body: 'Three key dates with two reminders each, saved to your phone or computer calendar.',
    tags: ['Calendar file', 'Your dates'],
    tone: 'green',
  },
];

const ALSO_INCLUDED = [
  { icon: 'spark', title: 'Completeness score', body: 'A score out of 100 for how complete your files are.' },
  { icon: 'alert', title: 'Missing-item badges', body: 'Each gap says why it matters and where to find it.' },
  { icon: 'copy', title: 'Support message', body: 'A short factual note for Vinted Support, copied in one click.' },
];

export default function Landing() {
  const navigate = useNavigate();
  const toast = useToast((s) => s.show);
  const [loadingSample, setLoadingSample] = useState(false);
  const reducedMotion = useReducedMotion();

  /* Hero ambience: soft pointer + scroll parallax on the full-bleed key visual. */
  const heroRef = useRef<HTMLElement | null>(null);
  useHeroAmbient(heroRef, !reducedMotion);

  /* Before → After: the scattered rows settle into E1–E3 once the card is in view. */
  const { ref: baRef, seen: baSeen } = useReveal<HTMLDivElement>(0.3);
  const [sorted, setSorted] = useState(false);
  useEffect(() => {
    if (baSeen) setSorted(true);
  }, [baSeen]);
  const replaySort = useCallback(() => {
    if (reducedMotion) return;
    setSorted(false);
    window.setTimeout(() => setSorted(true), 350);
  }, [reducedMotion]);

  /* Subtle section tone: navy → soft → emerald tint as the page scrolls. */
  const [tone, setTone] = useState<Tone>('navy');
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-tone-section]'));
    if (sections.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const next = (e.target as HTMLElement).dataset.toneSection;
          if (next === 'navy' || next === 'soft' || next === 'emerald') setTone(next);
        }
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);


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
    <AppShell variant="dark" tone={tone}>
      {/* ------------------------------------------------------------ HERO */}
      <section className="hero hero-v121" ref={heroRef} data-tone-section="navy">
        {/* Full-bleed key visual: absolute, inset 0, z-index 0, behind the scrim and copy */}
        <HeroBackdrop />
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-glow" aria-hidden="true" />
        <i className="hero-orb hero-orb-a" aria-hidden="true" />
        <i className="hero-orb hero-orb-b" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Evidence pack formatter &amp; timeline builder · for Vinted UK sellers</p>
            <h1 className="hero-h1">
              They said it was final. Your evidence, in order — <span className="accent">in 60 seconds.</span>
            </h1>
            <p className="hero-sub">
              Drop in your chats, receipts and parcel photos. It builds a date-ordered timeline, flags what&apos;s
              missing, and turns your evidence into a numbered PDF pack you can attach to your claim.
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
              <span className="hero-price-paid">Full pack included</span>
            </div>
            <p className="hero-note">{PRICE_NOTES.launchFree}</p>
            <ul className="hero-trust">
              <li><Icon name="shield" size={15} /> Not legal advice</li>
              <li><Icon name="file" size={15} /> No AI-invented legal claims</li>
              <li><Icon name="lock" size={15} /> Files stay in your browser — nothing is uploaded</li>
            </ul>
          </div>

          {/* 3-step visual flow: compact strip under the copy on mobile, across the hero on desktop */}
          <ol className="hero-flow" aria-label="How it works">
            {FLOW_STEPS.map((s, i) => (
              <li key={s.n} className={`flow-step ${i === 1 ? 'is-mid' : ''}`}>
                <span className="flow-num">{s.n}</span>
                <span className="flow-text">
                  <strong>{s.title}</strong>
                  <em>{s.sub}</em>
                </span>
                {i < FLOW_STEPS.length - 1 ? (
                  <span className="flow-arrow" aria-hidden="true"><Icon name="chevronRight" size={16} strokeWidth={2.6} /></span>
                ) : null}
              </li>
            ))}
          </ol>

          {HERO_KEYVISUAL_SRC ? null : (
            <div className="hero-visual">
              <HeroPreview />
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------- BEFORE / AFTER */}
      <section className="section section-white ba-section" id="before-after" data-tone-section="soft">
        <div className="container">
          <div className="section-head">
            <p className="kicker">Before and after</p>
            <h2 className="section-title">Same files. Far less sorting.</h2>
            <p className="section-sub">
              Both sides start with the same phone full of screenshots. The difference is how much of the paperwork
              you do yourself.
            </p>
          </div>
          <div
            className={`ba-grid ${reducedMotion ? '' : 'ba-motion'} ${sorted ? 'is-sorted' : ''}`}
            ref={baRef}
            data-qa="ba-grid"
          >
            <article className="ba-card ba-before">
              <div className="ba-head">
                <span className="ba-chip ba-chip-before">By hand</span>
                <h3>A messy evening at the table</h3>
              </div>
              <div className="ba-visual ba-visual-before" aria-hidden="true">
                <span className="ba-mini ba-mini-1">screenshot (3).png</span>
                <span className="ba-mini ba-mini-2">receipt-0218.jpg</span>
                <span className="ba-mini ba-mini-3">chat 2.png</span>
                <span className="ba-mini ba-mini-4">IMG_4471.jpg</span>
              </div>
              <ul className="ba-list ba-list-before">
                {BEFORE_ITEMS.map((t) => (
                  <li key={t}>
                    <span className="ba-mark ba-mark-x" aria-hidden="true"><Icon name="close" size={13} strokeWidth={3} /></span>
                    {t}
                  </li>
                ))}
              </ul>
            </article>

            <article className="ba-card ba-after">
              <div className="ba-head ba-head-after">
                <div className="ba-head-text">
                  <span className="ba-chip ba-chip-after">With ResaleJustice</span>
                  <h3>Numbered and dated in about a minute</h3>
                </div>
                {reducedMotion ? null : (
                  <button
                    type="button"
                    className="ba-replay"
                    onClick={replaySort}
                    data-qa="ba-replay"
                    aria-label="Replay the sorting motion"
                  >
                    <Icon name="refresh" size={14} /> Replay
                  </button>
                )}
              </div>
              <div className="ba-visual ba-visual-after" aria-hidden="true">
                <span className="ba-row" style={{ '--row': 0 } as CSSProperties}>
                  <b className="ba-num">E1</b>
                  <i className="ba-label">Listing photos</i>
                  <em>3 Oct</em>
                  <span className="ba-raw">screenshot (3).png</span>
                  <span className="ba-tick"><Icon name="check" size={11} strokeWidth={3.2} /></span>
                </span>
                <span className="ba-row" style={{ '--row': 1 } as CSSProperties}>
                  <b className="ba-num">E2</b>
                  <i className="ba-label">Drop-off receipt</i>
                  <em>5 Oct</em>
                  <span className="ba-raw">receipt-0218.jpg</span>
                  <span className="ba-tick"><Icon name="check" size={11} strokeWidth={3.2} /></span>
                </span>
                <span className="ba-row" style={{ '--row': 2 } as CSSProperties}>
                  <b className="ba-num">E3</b>
                  <i className="ba-label">Delivered</i>
                  <em>8 Oct</em>
                  <span className="ba-raw">chat 2.png</span>
                  <span className="ba-tick"><Icon name="check" size={11} strokeWidth={3.2} /></span>
                </span>
                <span className="ba-score">
                  <svg className="ba-ring" viewBox="0 0 64 64">
                    <circle className="ba-ring-track" cx="32" cy="32" r="27" />
                    <circle className="ba-ring-fill" cx="32" cy="32" r="27" />
                  </svg>
                  <b>89</b>
                  <i>/ 100</i>
                </span>
              </div>
              <ul className="ba-list ba-list-after">
                {AFTER_ITEMS.map((t) => (
                  <li key={t}>
                    <span className="ba-mark ba-mark-check" aria-hidden="true"><Icon name="check" size={13} strokeWidth={3} /></span>
                    {t}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ WHAT YOU GET */}
      <section className="section section-soft" id="what-you-get" data-tone-section="emerald">
        <div className="container">
          <div className="section-head">
            <p className="kicker">What you get</p>
            <h2 className="section-title">Four files, ready to attach.</h2>
            <p className="section-sub">
              Every download runs on fixed templates. Your own facts fill the gaps — and nothing is written by an AI
              chatbot.
            </p>
          </div>
          <ul className="file-grid">
            {FILE_CARDS.map((f) => (
              <li key={f.name} className={`file-card file-${f.tone}`}>
                <div className="file-top">
                  <span className="file-icon"><Icon name={f.icon} size={22} /></span>
                  <span className="file-name">
                    {f.name}
                    <span className="fn-ext">{f.ext}</span>
                  </span>
                </div>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
                <div className="file-tags">
                  {f.tags.map((t) => (
                    <span key={t} className="file-tag">{t}</span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <p className="file-note">
            <Icon name="info" size={15} /> Page counts are for the sample case. Your pack grows with the evidence you
            add.
          </p>
          <div className="also-grid">
            {ALSO_INCLUDED.map((a) => (
              <div key={a.title} className="also-item">
                <span className="also-icon"><Icon name={a.icon} size={18} /></span>
                <div>
                  <strong>{a.title}</strong>
                  <span>{a.body}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- WHY / HOW */}
      <section className="section section-white" id="how-it-works" data-tone-section="soft">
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
              <h3>Who it is for</h3>
              <p>
                Vinted UK sellers who lost money after a refund decision and want a calm, organised record before
                their next step.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- PRICING */}
      <section className="section section-soft" id="pricing" data-tone-section="emerald">
        <div className="container">
          <div className="section-head">
            <p className="kicker">Free during beta</p>
            <h2 className="section-title">Free evidence check. One Evidence Pack.</h2>
            <p className="section-sub">
              Everything is free while we are in beta, and nothing is charged on this site. The planned price for after
              beta is shown separately below.
            </p>
          </div>
          <div className="price-grid">
            <article className="card price-card price-free">
              <div className="price-head">
                <span className="price-badge">Free</span>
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
                <span className="price-badge price-badge-paid">One pack</span>
                <h3>Evidence Pack</h3>
                <div className="price-amount price-amount-free">Free during beta</div>
                <p className="price-planned">
                  <span className="price-planned-label">{PRICE_NOTES.plannedLabel}</span>{' '}
                  {PRICE_LABEL} — may change
                </p>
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
      <section className="section section-white">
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

          <div className="boundary-card" data-qa="boundary-card">
            <div className="boundary-top">
              <span className="boundary-badge"><Icon name="shield" size={16} /> Boundary</span>
              <strong>Not legal advice. A self-help formatting tool.</strong>
            </div>
            <div className="boundary-grid">
              <div className="boundary-col boundary-yes">
                <h3><span className="boundary-ico"><Icon name="check" size={14} strokeWidth={3} /></span> What it does</h3>
                <ul>
                  <li>Formats your own files into fixed templates</li>
                  <li>Sorts your timeline and numbers each exhibit</li>
                  <li>Shows which key items are missing</li>
                </ul>
              </div>
              <div className="boundary-col boundary-no">
                <h3><span className="boundary-ico"><Icon name="close" size={14} strokeWidth={3} /></span> What it never does</h3>
                <ul>
                  <li>It is not legal advice and never predicts an outcome</li>
                  <li>Does not write legal arguments with AI</li>
                  <li>Does not send or file anything for you</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- FINAL CTA */}
      <section className="final-cta" data-tone-section="navy">
        <i className="final-orb" aria-hidden="true" />
        <div className="container final-cta-inner">
          <div>
            <p className="kicker kicker-light">No account · nothing uploaded</p>
            <h2>Try it with the sample case.</h2>
            <p>See the score, timeline and both documents without adding your own files.</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost-light btn-lg"
            data-qa="open-sample-footer"
            onClick={onLoadSample}
            disabled={loadingSample}
          >
            {loadingSample ? 'Loading sample…' : 'Open the sample case'}
          </button>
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
              Planned prices after beta: {PRICE_LABEL}. Currency: {PRICING.currency}. Roadmap: eBay US, Scotland and
              Korean marketplaces — not yet available. Runs in your browser with no server.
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
