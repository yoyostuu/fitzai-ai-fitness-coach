// Landing page motion. Content is visible by default; everything here is skipped under reduced motion.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  gsap.from('[data-hero-copy] > *', { opacity: 0, y: 18, duration: .7, stagger: .08, ease: 'power3.out', clearProps: 'all' });
  // opacity (not autoAlpha) keeps unrevealed content reachable by keyboard and screen readers
  gsap.set('[data-reveal]', { opacity: 0, y: 24 });
  ScrollTrigger.batch('[data-reveal]', { start: 'top 90%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: .65, stagger: .09, ease: 'power2.out', overwrite: true, clearProps: 'all' }) });
});
gsap.matchMedia().add('(prefers-reduced-motion: no-preference) and (min-width: 1024px)', () => {
  const scrollTrigger = { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: .6 };
  gsap.to('[data-hero-visual]', { y: 48, ease: 'none', scrollTrigger });
  gsap.to('.hero-grid', { y: 110, ease: 'none', scrollTrigger: { ...scrollTrigger } });
});
