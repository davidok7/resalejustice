import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';

const FRAME_MS = 3600;
const RING_SIZE = 108;
const RING_STROKE = 10;
const RING_R = (RING_SIZE - RING_STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;

const BASE_SCORE = 74;
const ADDED_SCORE = 89;

const FRAMES = [
  { key: 'drop', aria: 'Show frame 1: Drop evidence' },
  { key: 'score', aria: 'Show frame 2: Check completeness' },
  { key: 'pack', aria: 'Show frame 3: Numbered PDF pack' },
];

const DROP_ITEMS = [
  { tag: 'E1', label: 'Listing photo', note: '3 Oct' },
  { tag: 'E2', label: 'Drop-off receipt (4.2 kg)', note: '5 Oct' },
  { tag: 'E4', label: 'Delivered', note: '8 Oct' },
];

const CHECK_ITEMS = [
  { label: 'Listing photos', note: 'E1' },
  { label: 'Drop-off receipt', note: 'E2' },
  { label: 'Tracking showing delivery', note: 'E4' },
];

const PACK_ITEMS = [
  { label: 'Letter Before Action', note: 'A4 · fixed template' },
  { label: 'Date-ordered timeline', note: 'E1 – E6' },
  { label: '3 deadlines', note: 'Calendar ready' },
];

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function HeroPreview() {
  const [frame, setFrame] = useState(0);
  const [tick, setTick] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  /** Frame 2 mini-interaction: the missing order statement can be ticked on and off. */
  const [added, setAdded] = useState(false);
  /** Once the visitor touches the card, the auto-advance stops so they can play. */
  const [manual, setManual] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Auto-advance unless reduced motion is requested or the visitor has taken over.
  useEffect(() => {
    if (reduced || manual) return;
    const t = window.setTimeout(() => setFrame((f) => (f + 1) % FRAMES.length), FRAME_MS);
    return () => window.clearTimeout(t);
  }, [frame, tick, reduced, manual]);

  function setP(v: number) {
    progressRef.current = v;
    setProgress(v);
  }

  // Frame 2: the gauge glides between 74 (missing item) and 89 (item added).
  useEffect(() => {
    if (frame !== 1) {
      setP(0);
      return;
    }
    const to = added ? 1 : 0;
    if (reduced) {
      setP(to);
      return;
    }
    const from = progressRef.current;
    if (from === to) return;
    let raf = 0;
    const started = performance.now();
    const duration = 900;
    const step = (now: number) => {
      const p = Math.min(1, (now - started) / duration);
      setP(from + (to - from) * easeOut(p));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame, added, reduced]);

  // Auto demo: when the loop lands on frame 2, tick the missing item after a beat.
  useEffect(() => {
    if (frame !== 1 || manual) return;
    setAdded(false);
    const t = window.setTimeout(() => setAdded(true), 600);
    return () => window.clearTimeout(t);
  }, [frame, tick, manual]);

  function go(i: number) {
    setManual(true);
    if (i === 1 && frame !== 1) setAdded(false);
    setFrame(i);
    setTick((t) => t + 1);
  }

  function toggleStatement() {
    setManual(true);
    setAdded((a) => !a);
  }

  const eased = progress;
  const score = Math.round(BASE_SCORE + (ADDED_SCORE - BASE_SCORE) * eased);
  const ready = eased >= 0.995;
  const showReady = added && ready;
  const ringOffset = RING_C * (1 - score / 100);

  return (
    <div className="hero-card hp-card" role="group" aria-roledescription="carousel" aria-label="Sample case preview">
      <div className="hero-card-top">
        <span className="hero-card-kicker">
          <i className="live-dot" aria-hidden="true" /> Sample case preview
        </span>
        <span className="hero-card-ref">VNT-4821-7730</span>
      </div>

      <div className="hp-stage">
        {/* Frame 1 — Drop evidence */}
        <div className={`hp-frame hp-frame-drop ${frame === 0 ? 'is-active' : ''}`} aria-hidden={frame !== 0}>
          <div className="hp-step-row">
            <span className="hp-step-chip"><b>1</b>Drop evidence</span>
            <span className="hp-step-count">3 files matched</span>
          </div>
          <div className="hp-shot">
            <img src="/images/parcel-prep.jpg" alt="" width={964} height={723} loading="lazy" decoding="async" />
            <span className="hp-shot-tag">E2 · drop-off receipt</span>
          </div>
          <ul className="hp-drop-list">
            {DROP_ITEMS.map((it) => (
              <li key={it.tag}>
                <span className="hp-tick"><Icon name="check" size={12} /></span>
                <b>{it.tag}</b>
                <span className="hp-drop-label">{it.label}</span>
                <em>{it.note}</em>
              </li>
            ))}
          </ul>
        </div>

        {/* Frame 2 — Check completeness (interactive: tick the missing item) */}
        <div className={`hp-frame ${frame === 1 ? 'is-active' : ''}`} aria-hidden={frame !== 1}>
          <div className="hp-step-row">
            <span className="hp-step-chip"><b>2</b>Check completeness</span>
            <span className="hp-step-count">{showReady ? 'Complete' : '+15 to go'}</span>
          </div>
          <div className="hp-score">
            <div className="hp-ring-wrap">
              <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} aria-hidden="true">
                <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_R} fill="none" stroke="var(--ring-track)" strokeWidth={RING_STROKE} />
                <circle
                  className="hp-ring-fill"
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_R}
                  fill="none"
                  stroke={added ? '#10b981' : '#f59e0b'}
                  strokeWidth={RING_STROKE}
                  strokeLinecap="round"
                  strokeDasharray={RING_C}
                  strokeDashoffset={ringOffset}
                  transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                />
              </svg>
              <div className="hp-ring-center">
                <span className="hp-ring-num" data-qa="hp-score-num">{score}</span>
                <span className="hp-ring-den">/ 100</span>
              </div>
            </div>
            <div className="hp-score-copy">
              <div className={`hp-score-label ${showReady ? 'is-ready' : ''}`} data-qa="hp-score-label">
                {showReady ? 'Ready to format' : 'Almost there'}
              </div>
              <div className="hp-score-caption">Evidence completeness — not a prediction of outcome.</div>
              <div className="hp-score-count">{showReady ? '7 of 9 key items on file' : '6 of 9 key items on file'}</div>
            </div>
          </div>
          <ul className="hp-check-list">
            {CHECK_ITEMS.map((it) => (
              <li key={it.label}>
                <span className="hp-tick"><Icon name="check" size={12} /></span>
                <span className="hp-check-label">{it.label}</span>
                <em>{it.note}</em>
              </li>
            ))}
            <li className="hp-check-interactive">
              <button
                type="button"
                className={`hp-toggle ${added ? 'is-on' : ''}`}
                aria-pressed={added}
                onClick={toggleStatement}
                data-qa="hp-toggle-statement"
              >
                <span className={`hp-check-circle ${added ? 'is-on' : ''}`} aria-hidden="true">
                  <Icon name={added ? 'check' : 'plus'} size={12} strokeWidth={3} />
                </span>
                <span className="hp-check-label">Order statement</span>
                <em>+15</em>
              </button>
            </li>
          </ul>
          <p className="hp-hint">Tap the last row to see the score move</p>
        </div>

        {/* Frame 3 — Numbered PDF pack */}
        <div className={`hp-frame ${frame === 2 ? 'is-active' : ''}`} aria-hidden={frame !== 2}>
          <div className="hp-step-row">
            <span className="hp-step-chip"><b>3</b>Numbered PDF pack</span>
            <span className="hp-step-count">Ready</span>
          </div>
          <div className="hp-pack">
            <div className="hp-paper" aria-hidden="true">
              <div className="hp-paper-head">LETTER BEFORE ACTION</div>
              <span className="hp-paper-line l1" />
              <span className="hp-paper-line l2" />
              <span className="hp-paper-line l3" />
              <span className="hp-paper-line l1" />
              <span className="hp-paper-line l4" />
              <span className="hp-paper-line l2" />
              <span className="hp-paper-line l3" />
              <div className="hp-paper-tabs">
                <i><b>1</b></i>
                <i><b>2</b></i>
                <i><b>3</b></i>
              </div>
            </div>
            <ul className="hp-pack-list">
              {PACK_ITEMS.map((it) => (
                <li key={it.label}>
                  <span className="hp-tick"><Icon name="check" size={12} /></span>
                  <div>
                    <b>{it.label}</b>
                    <em>{it.note}</em>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="hp-dots" role="group" aria-label="Preview frames">
        {FRAMES.map((f, i) => (
          <button
            key={f.key}
            type="button"
            className={`hp-dot ${frame === i ? 'is-active' : ''}`}
            aria-label={f.aria}
            aria-pressed={frame === i}
            onClick={() => go(i)}
          >
            <span className="hp-dot-pip" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
