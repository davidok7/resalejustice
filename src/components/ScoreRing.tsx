import type { ScoreResult } from '../modules/types';

export function ScoreRing({
  score,
  tier,
  size = 132,
  stroke = 12,
}: {
  score: number;
  tier: ScoreResult['tier'];
  size?: number;
  stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = c * (1 - clamped / 100);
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
        />
      </svg>
      <div className="score-ring-center">
        <span className="score-ring-num">{score}</span>
        <span className="score-ring-den">/ 100</span>
      </div>
    </div>
  );
}
