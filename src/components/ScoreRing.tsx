import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ScoreResult } from '../modules/types';

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Evidence completeness ring. The arc and the number glide to the new score
 * when it changes (74 → 89), and the arc colour follows the tier
 * (amber → emerald). v1.3.0: on first paint the ring fills and the number
 * counts up from 0 to the score. With prefers-reduced-motion the value is set
 * at once. `data-score` always carries the final score straight away for tests
 * and copy.
 */
export function ScoreRing({
  score,
  tier,
  size = 136,
  stroke = 13,
}: {
  score: number;
  tier: ScoreResult['tier'];
  size?: number;
  stroke?: number;
}) {
  const [shown, setShown] = useState<number>(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return score;
    }
    return 0;
  });
  const shownRef = useRef(shown);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, shown));
  const offset = c * (1 - clamped / 100);

  useEffect(() => {
    const from = shownRef.current;
    const to = score;
    if (from === to) return;
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      shownRef.current = to;
      setShown(to);
      return;
    }
    let raf = 0;
    const started = performance.now();
    const duration = 750;
    const step = (now: number) => {
      // rAF timestamps can predate `started` by a few ms — keep p in [0, 1].
      const p = Math.max(0, Math.min(1, (now - started) / duration));
      const v = from + (to - from) * easeOut(p);
      shownRef.current = p >= 1 ? to : v;
      setShown(p >= 1 ? to : Math.round(v));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  return (
    <div
      className={`score-ring tier-${tier}`}
      style={{ width: size, height: size }}
      data-qa="score-ring"
      data-score={score}
      data-tier={tier}
      role="img"
      aria-label={`Evidence completeness ${score} out of 100`}
    >
      <span className="score-ring-halo" aria-hidden="true" />
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--tier)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="score-ring-fill"
          style={{ '--ring-c': `${c}px` } as CSSProperties}
        />
      </svg>
      <div className="score-ring-center">
        <span className="score-ring-num" data-qa="score-ring-num">{shown}</span>
        <span className="score-ring-den">/ 100</span>
      </div>
    </div>
  );
}
