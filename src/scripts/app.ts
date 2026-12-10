/**
 * Global client behaviour — survives Astro ClientRouter navigations.
 *  - Theme persistence across swaps + animated toggle
 *  - Lenis smooth scrolling
 *  - Scroll-driven parallax ([data-parallax])
 *  - Scroll reveal ([data-reveal])
 */
import Lenis from 'lenis';

type Theme = 'dark' | 'light';
const root = () => document.documentElement;
const currentTheme = (): Theme => (root().dataset.theme === 'light' ? 'light' : 'dark');

/* ---------------- Theme ---------------- */
function applyTheme(t: Theme, doc: Document = document) {
  doc.documentElement.dataset.theme = t;
  doc.documentElement.classList.add('js');
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#F8FCF3' : '#07140D');
}

// Keep the theme on the incoming document so there is no flash during navigation.
document.addEventListener('astro:before-swap', (e) => {
  applyTheme(currentTheme(), (e as unknown as { newDocument: Document }).newDocument);
});

function toggleTheme(origin?: HTMLElement) {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('theme', next);
  } catch {}
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };

  if (!doc.startViewTransition || reduce) {
    root().classList.add('theme-anim');
    applyTheme(next);
    setTimeout(() => root().classList.remove('theme-anim'), 600);
    return;
  }
  const r = origin?.getBoundingClientRect();
  const x = r ? r.left + r.width / 2 : innerWidth - 40;
  const y = r ? r.top + r.height / 2 : 40;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root().classList.add('theme-vt');
  const vt = doc.startViewTransition(() => applyTheme(next));
  vt.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {});
  (vt as unknown as { finished: Promise<void> }).finished?.finally(() => root().classList.remove('theme-vt'));
}

/* ---------------- Lenis ---------------- */
let lenis: Lenis | null = null;
function startLenis() {
  if (root().dataset.lenis === 'off') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  lenis = new Lenis({ autoRaf: true, lerp: 0.09, smoothWheel: true });
  (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
}
function stopLenis() {
  lenis?.destroy();
  lenis = null;
}

/* ---------------- Parallax ---------------- */
let parallaxEls: HTMLElement[] = [];
let ticking = false;
function updateParallax() {
  ticking = false;
  const vh = innerHeight;
  for (const el of parallaxEls) {
    const speed = parseFloat(el.dataset.parallax || '0');
    const host = (el.closest('[data-parallax-root]') as HTMLElement) || el.parentElement!;
    const rect = host.getBoundingClientRect();
    if (rect.bottom < -200 || rect.top > vh + 200) continue;
    // progress: 0 when the host's center is at viewport center
    const offset = rect.top + rect.height / 2 - vh / 2;
    el.style.transform = `translate3d(0, ${(-offset * speed).toFixed(2)}px, 0)`;
  }
}
function onScroll() {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(() => {
      updateParallax();
      revealVisible();
    });
  }
}

/* ---------------- Reveal ---------------- */
let io: IntersectionObserver | null = null;
/** Fallback for deep links (#albums) / programmatic jumps: reveal anything already on screen. */
function revealVisible() {
  const vh = innerHeight;
  document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < vh * 0.95 && r.bottom > 0) el.classList.add('is-in');
  });
}
function startReveal() {
  io?.disconnect();
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io?.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  document.querySelectorAll('[data-reveal]').forEach((el) => io!.observe(el));
}

/* ---------------- Section links ---------------- */
/**
 * Same-page anchors (#contact, /#about while on /) → smooth scroll to the exact section.
 * Cross-page anchors (/#about while on /albums) → left to Astro's ClientRouter, then
 * we land precisely on the section after the new page loads.
 * Runs in the capture phase and marks the event handled, so the router skips it.
 */
function scrollToTarget(hash: string, smooth = true) {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  const el = id && id !== 'top' && id !== 'home' ? document.getElementById(id) : null;
  const top = el ? el.getBoundingClientRect().top + scrollY : 0;
  if (lenis) lenis.scrollTo(top, { immediate: !smooth, duration: smooth ? 1.2 : 0, force: true });
  else scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' });
}

document.addEventListener(
  'click',
  (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href*="#"]') as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== '_self')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
    e.preventDefault();
    scrollToTarget(url.hash);
    history.replaceState(history.state, '', url.hash === '#top' ? location.pathname : url.hash);
  },
  true,
);

/* ---------------- Lifecycle ---------------- */
document.addEventListener('astro:page-load', () => {
  startLenis();
  startReveal();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  parallaxEls = reduce ? [] : Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]'));
  updateParallax();
  revealVisible();
  // Arrived with a #section (e.g. /#about from the albums page): land exactly on it,
  // and again once late layout (images, fonts) has settled.
  if (location.hash && location.hash !== '#home') {
    requestAnimationFrame(() => scrollToTarget(location.hash, false));
    setTimeout(() => scrollToTarget(location.hash, false), 450);
  }
  setTimeout(revealVisible, 500); // after hash-scroll on deep links
  document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => toggleTheme(btn));
  });
});
document.addEventListener('astro:before-swap', () => {
  stopLenis();
  io?.disconnect();
});
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll, { passive: true });
