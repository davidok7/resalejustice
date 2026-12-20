import { HeroPreview } from './HeroPreview';

/**
 * Hero visual slot (v1.2.1).
 *
 * The key visual is no longer a framed card inside the hero grid. It is a
 * full-bleed, decorative backdrop behind the whole hero section: absolute,
 * inset 0, z-index 0, pointer-events none. The CSS fades it into the navy with
 * a mask + scrim so the copy stays readable (WCAG AA) and the visual story
 * ("FINAL DECISION → 60s → E1–E3 · 89/100") emerges from the dark.
 * Set HERO_KEYVISUAL_SRC to null to fall back to the live sample-case preview.
 */
export const HERO_KEYVISUAL_SRC: string | null = '/images/hero-keyvisual.webp';

/** Full-bleed hero backdrop layer. Decorative: the same story is in the copy. */
export function HeroBackdrop() {
  if (!HERO_KEYVISUAL_SRC) return null;
  return (
    <div className="hero-bg" aria-hidden="true" data-qa="hero-backdrop">
      <img
        className="hero-bg-img"
        src={HERO_KEYVISUAL_SRC}
        alt=""
        width={1440}
        height={810}
        loading="eager"
        fetchPriority="high"
        decoding="async"
      />
    </div>
  );
}

/** Fallback when no key visual is wired: the live, interactive preview card. */
export function HeroVisualSlot() {
  return <HeroPreview />;
}
