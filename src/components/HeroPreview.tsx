import { useEffect, useState } from 'react';
import { Icon } from './icons';

const FRAME_MS = 3200;
const RING_SIZE = 106;
const RING_STROKE = 10;
const RING_R = (RING_SIZE - RING_STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;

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
  { label: 'Order statement added', note: '+15' },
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

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Auto-advance every 3.2 seconds unless reduced motion is requested.
  useEffect(() => {
    if (reduced) return;
    const t = window.setTimeout(() => setFrame((f) => (f + 1) % FRAMES.length), FRAME_MS);
    return () => window.clearTimeout(t);
  }, [frame, tick, reduced]);

  // Frame 2: the score gauge counts up from 74 to 89 while it is on screen.
  useEffect(() => {
    if (frame !== 1) {
      setProgress(0);
      return;
    }
    if (reduced) {
      setProgress(1);
      return;
    }
    let raf = 0;
    const started = performance.now();
    const duration = 1400;
    const step = (now: number) => {
      const p = Math.min(1, (now - started) / duration);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [frame, tick, reduced]);

  const go = (i: number) => {
    setFrame(i);
    setTick((t) => t + 1);
  };

  const eased = easeOut(progress);
  const score = Math.round(74 + 15 * eased);
  const ready = progress >= 1;
  const ringOffset = RING_C * (1 - score / 100);

  return (
    <div className="hero-card hp-card" role="group" aria-roledescription="carousel" aria-label="Sample case preview">
      <div className="hero-card-top">
        <span className="hero-card-kicker">Sample case preview</span>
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

        {/* Frame 2 — Check completeness */}
        <div className={`hp-frame ${frame === 1 ? 'is-active' : ''}`} aria-hidden={frame !== 1}>
          <div className="hp-step-row">
            <span className="hp-step-chip"><b>2</b>Check completeness</span>
            <span className="hp-step-count">{ready ? 'Complete' : '+15 to go'}</span>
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
                  stroke={ready ? '#10b981' : '#f59e0b'}
                  strokeWidth={RING_STROKE}
                  strokeLinecap="round"
                  strokeDasharray={RING_C}
                  strokeDashoffset={ringOffset}
                  transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                />
              </svg>
              <div className="hp-ring-center">
                <span className="hp-ring-num">{score}</span>
                <span className="hp-ring-den">/ 100</span>
              </div>
            </div>
            <div className="hp-score-copy">
              <div className={`hp-score-label ${ready ? 'is-ready' : ''}`}>{ready ? 'Ready to format' : 'Almost there'}</div>
              <div className="hp-score-caption">Evidence completeness — not a prediction of outcome.</div>
              <div className="hp-score-count">{ready ? '7 of 9 key items on file' : '6 of 9 key items on file'}</div>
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
          </ul>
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
