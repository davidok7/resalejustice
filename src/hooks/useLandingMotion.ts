import { useEffect, useRef, useState } from 'react';

/**
 * Small, dependency-free motion helpers for the landing page (v1.2.1).
 * Everything here is restrained on purpose: ResaleJustice is a legal-boundary
 * tool, so motion is soft parallax, fade reveals and cards settling into
 * order — no spinning, no splashes. Every effect is skipped when the user
 * prefers reduced motion.
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Live `prefers-reduced-motion` flag (updates if the setting changes). */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

/**
 * Turns true the first time the element is on screen (IntersectionObserver).
 * Used to start the Before → After settle once the card is actually visible.
 */
export function useReveal<T extends HTMLElement>(threshold = 0.3) {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);
  return { ref, seen };
}

/**
 * Soft pointer + scroll parallax for the full-bleed hero key visual.
 * Writes --hero-par-x, --hero-par-y and --hero-scroll (px) on the hero
 * section. Only the <img> inside the clipped backdrop reads them, so nothing
 * in the page layout shifts and the bounding boxes stay put.
 */
export function useHeroAmbient<T extends HTMLElement>(ref: { current: T | null }, enabled: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;

    const apply = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      el.style.setProperty('--hero-par-x', `${cx.toFixed(2)}px`);
      el.style.setProperty('--hero-par-y', `${cy.toFixed(2)}px`);
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) raf = requestAnimationFrame(apply);
      else raf = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      tx = px * -16;
      ty = py * -10;
      kick();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      kick();
    };
    const onScroll = () => {
      const y = Math.min(Math.max(window.scrollY, 0), el.offsetHeight);
      el.style.setProperty('--hero-scroll', `${(y * 0.05).toFixed(2)}px`);
    };

    el.addEventListener('pointermove', onPointer);
    el.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      el.removeEventListener('pointermove', onPointer);
      el.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref, enabled]);
}
