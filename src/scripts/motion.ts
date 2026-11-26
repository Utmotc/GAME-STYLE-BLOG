import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

type Cleanup = () => void;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

let lenis: Lenis | null = null;

/* --------------------------------------------------------------------------
   Theme
   -------------------------------------------------------------------------- */

function initTheme(): void {
  const root = document.documentElement;
  const toggles = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]'));
  const labels = Array.from(document.querySelectorAll<HTMLElement>('[data-theme-label]'));
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

  const paint = (theme: 'light' | 'dark') => {
    root.dataset.theme = theme;
    const isDark = theme === 'dark';
    labels.forEach((label) => {
      label.textContent = isDark ? '日读' : '夜读';
    });
    toggles.forEach((button) => {
      button.setAttribute('aria-pressed', String(isDark));
      button.setAttribute('aria-label', isDark ? '切换到日读模式' : '切换到夜读模式');
    });
    if (meta) meta.setAttribute('content', isDark ? '#16130F' : '#F4EEE1');
  };

  paint(root.dataset.theme === 'dark' ? 'dark' : 'light');

  toggles.forEach((button) => {
    button.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      const apply = () => {
        try {
          localStorage.setItem('yanbian-theme', next);
        } catch (error) {
          /* storage may be unavailable */
        }
        paint(next);
      };

      if (!reducedMotion && 'startViewTransition' in document) {
        (document as Document & { startViewTransition: (cb: () => void) => void }).startViewTransition(
          apply,
        );
      } else {
        apply();
      }
    });
  });
}

/* --------------------------------------------------------------------------
   Mobile menu
   -------------------------------------------------------------------------- */

function initMenu(): Cleanup {
  const menu = document.querySelector<HTMLElement>('[data-menu]');
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  if (!menu || !toggle) return () => {};

  const setOpen = (open: boolean) => {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    menu.inert = !open;
    document.body.classList.toggle('menu-open', open);
    if (open) {
      lenis?.stop();
      const firstLink = menu.querySelector<HTMLElement>('[data-menu-link]');
      firstLink?.focus({ preventScroll: true });
    } else {
      lenis?.start();
      toggle.focus({ preventScroll: true });
    }
  };

  const onToggle = () => setOpen(!menu.classList.contains('is-open'));
  const onLink = () => setOpen(false);
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') setOpen(false);
  };

  toggle.addEventListener('click', onToggle);
  menu.querySelectorAll<HTMLElement>('[data-menu-link]').forEach((link) => {
    link.addEventListener('click', onLink);
  });
  document.addEventListener('keydown', onKey);

  const desktop = window.matchMedia('(min-width: 861px)');
  const onChange = () => {
    if (desktop.matches) setOpen(false);
  };
  desktop.addEventListener('change', onChange);

  return () => {
    toggle.removeEventListener('click', onToggle);
    document.removeEventListener('keydown', onKey);
    desktop.removeEventListener('change', onChange);
  };
}

/* --------------------------------------------------------------------------
   Cursor
   -------------------------------------------------------------------------- */

function initCursor(): Cleanup {
  const cursor = document.querySelector<HTMLElement>('[data-cursor]');
  if (!cursor || !finePointer || reducedMotion) return () => {};

  document.documentElement.classList.add('has-custom-cursor');
  const dot = cursor.querySelector<HTMLElement>('.cursor__dot');
  const ring = cursor.querySelector<HTMLElement>('.cursor__ring');
  const label = cursor.querySelector<HTMLElement>('[data-cursor-label]');
  if (!dot || !ring) return () => {};

  gsap.set(cursor, { x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const moveX = gsap.quickTo(cursor, 'x', { duration: 0.16, ease: 'power2.out' });
  const moveY = gsap.quickTo(cursor, 'y', { duration: 0.16, ease: 'power2.out' });

  let shown = false;

  const move = (event: PointerEvent) => {
    if (!shown) {
      shown = true;
      cursor.classList.add('is-visible');
    }
    moveX(event.clientX);
    moveY(event.clientY);
  };

  const over = (event: Event) => {
    const target = event.target as HTMLElement;
    const hot = target.closest<HTMLElement>('a, button, [data-cursor]');
    if (!hot) {
      cursor.classList.remove('is-hover', 'has-label');
      if (label) label.textContent = '读';
      return;
    }
    cursor.classList.add('is-hover');
    const text = hot.getAttribute('data-cursor-label');
    if (text) {
      cursor.classList.add('has-label');
      if (label) label.textContent = text;
    } else {
      cursor.classList.remove('has-label');
    }
  };

  const leave = () => {
    shown = false;
    cursor.classList.remove('is-visible');
  };
  const enter = () => {
    shown = true;
    cursor.classList.add('is-visible');
  };

  window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerover', over);
  document.addEventListener('pointerout', over);
  window.addEventListener('mouseleave', leave);
  window.addEventListener('mouseenter', enter);

  return () => {
    document.documentElement.classList.remove('has-custom-cursor');
    window.removeEventListener('pointermove', move);
    document.removeEventListener('pointerover', over);
    document.removeEventListener('pointerout', over);
    window.removeEventListener('mouseleave', leave);
    window.removeEventListener('mouseenter', enter);
  };
}

/* --------------------------------------------------------------------------
   Ink canvas (only the home hero)
   -------------------------------------------------------------------------- */

function initInk(): Cleanup {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-ink-canvas]');
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (!canvas || !hero || !finePointer || reducedMotion) return () => {};

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let width = 0;
  let height = 0;
  let dpr = 1;
  let frame = 0;
  let last = { x: 0, y: 0 };
  const particles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    life: number;
    decay: number;
    color: string;
  }> = [];

  const resize = () => {
    const rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const spawn = (x: number, y: number) => {
    const dark = Math.random() > 0.12;
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 18 + Math.random() * 42,
      life: 1,
      decay: 0.008 + Math.random() * 0.012,
      color: dark ? '26, 24, 21' : '201, 63, 44',
    });
    if (particles.length > 34) particles.shift();
  };

  const move = (event: PointerEvent) => {
    const rect = hero.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (y < 0 || y > height) return;
    const dx = x - last.x;
    const dy = y - last.y;
    if (dx * dx + dy * dy > 90) {
      spawn(x, y);
      last = { x, y };
    }
  };

  const tick = () => {
    ctx.clearRect(0, 0, width, height);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]!;
      p.life -= p.decay;
      p.x += p.vx;
      p.y += p.vy;
      p.r *= 1.003;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      gradient.addColorStop(0, `rgba(${p.color}, ${p.life * 0.085})`);
      gradient.addColorStop(0.55, `rgba(${p.color}, ${p.life * 0.035})`);
      gradient.addColorStop(1, `rgba(${p.color}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    frame = requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener('resize', resize);
  hero.addEventListener('pointermove', move, { passive: true });
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    hero.removeEventListener('pointermove', move);
  };
}

/* --------------------------------------------------------------------------
   Smooth scroll + anchors
   -------------------------------------------------------------------------- */

function initScroll(): Cleanup {
  const header = document.querySelector<HTMLElement>('[data-header]');
  const onHeader = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  onHeader();
  window.addEventListener('scroll', onHeader, { passive: true });

  if (!reducedMotion) {
    lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.4,
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis?.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const scrollTo = (target: Element | number, offset = 0) => {
    if (lenis) {
      lenis.scrollTo(target, { offset, duration: 1.1 });
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'smooth' });
    } else {
      const top = target.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const anchor = target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!anchor) return;
    const raw = anchor.getAttribute('href');
    if (!raw || raw === '#') return;
    const id = decodeURIComponent(raw.slice(1));
    const element = document.getElementById(id);
    if (!element) return;
    event.preventDefault();
    scrollTo(element, -92);
    history.pushState(null, '', raw);
  };

  const onTop = (event: Event) => {
    const target = event.target as HTMLElement;
    if (!target.closest('[data-to-top]')) return;
    event.preventDefault();
    scrollTo(0);
  };

  document.addEventListener('click', onClick);
  document.addEventListener('click', onTop);

  return () => {
    window.removeEventListener('scroll', onHeader);
    document.removeEventListener('click', onClick);
    document.removeEventListener('click', onTop);
    lenis?.destroy();
    lenis = null;
  };
}

/* --------------------------------------------------------------------------
   Hero + reveals
   -------------------------------------------------------------------------- */

function initMotion(): void {
  const hero = document.querySelector<HTMLElement>('[data-hero]');

  if (hero && !reducedMotion) {
    const title = hero.querySelectorAll('.hero__line > span');
    const eyebrow = hero.querySelector('.hero__eyebrow');
    const lede = hero.querySelector('.hero__lede');
    const meta = hero.querySelector('.hero__meta');
    const scroll = hero.querySelector('.hero__scroll');
    const visual = hero.querySelector('.hero__visual');
    const seal = hero.querySelector('.hero__seal');
    const enso = hero.querySelector('.hero__enso');
    const ensoStroke = hero.querySelector('.hero__enso .enso__main');

    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

    tl.to(visual, { opacity: 1, duration: 0.8 }, 0)
      .fromTo(title, { yPercent: 112, y: 0 }, { yPercent: 0, y: 0, duration: 1.45, stagger: 0.13 }, 0.14)
      .fromTo(eyebrow, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.8 }, 0.3)
      .fromTo(lede, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1 }, 0.55)
      .fromTo(meta, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.8 }, 0.75)
      .fromTo(scroll, { opacity: 0 }, { opacity: 1, duration: 0.8 }, 0.9)
      .fromTo(seal, { opacity: 0, scale: 1.5, rotation: 12 }, { opacity: 1, scale: 1, rotation: 6, duration: 1.1, ease: 'back.out(1.6)' }, 1)
      .fromTo(enso, { rotation: -9, scale: 1.02 }, { rotation: 0, scale: 1, duration: 2.1, ease: 'power3.out' }, 0.1)
      .to(ensoStroke, { strokeDashoffset: 0, duration: 2.3, ease: 'power2.inOut' }, 0.1);

    gsap.to('.hero__title', {
      yPercent: -9,
      ease: 'none',
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom top',
        scrub: 1,
      },
    });

    gsap.to('.hero__enso', {
      rotation: 14,
      ease: 'none',
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom top',
        scrub: 1.4,
      },
    });
  }

  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
    if (reducedMotion) {
      gsap.set(element, { opacity: 1, y: 0 });
      return;
    }
    gsap.to(element, {
      opacity: 1,
      y: 0,
      duration: 1.05,
      ease: 'expo.out',
      scrollTrigger: {
        trigger: element,
        start: 'top 88%',
        once: true,
      },
    });
  });

  gsap.utils.toArray<HTMLElement>('.post-hero__seal, .about-card__seal').forEach((seal) => {
    if (reducedMotion) {
      gsap.set(seal, { opacity: 1, scale: 1, rotation: -3 });
      return;
    }
    gsap.fromTo(
      seal,
      { opacity: 0, scale: 1.4, rotation: 12 },
      {
        opacity: 1,
        scale: 1,
        rotation: -3,
        duration: 1.1,
        ease: 'back.out(1.6)',
        scrollTrigger: { trigger: seal, start: 'top 96%', once: true },
      },
    );
  });

  gsap.utils.toArray<HTMLElement>('.section-head__line').forEach((line) => {
    if (reducedMotion) return;
    gsap.from(line, {
      scaleX: 0,
      transformOrigin: 'left center',
      duration: 1.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: line, start: 'top 92%', once: true },
    });
  });

  gsap.utils.toArray<HTMLElement>('.post-row').forEach((row) => {
    if (reducedMotion) return;
    gsap.from(row, {
      opacity: 0,
      y: 18,
      duration: 0.9,
      ease: 'expo.out',
      scrollTrigger: { trigger: row, start: 'top 94%', once: true },
    });
  });
}

/* --------------------------------------------------------------------------
   Article: progress + toc
   -------------------------------------------------------------------------- */

function initArticle(): void {
  const progress = document.querySelector<HTMLElement>('[data-progress]');
  const prose = document.querySelector<HTMLElement>('[data-prose]');

  if (progress && prose) {
    const update = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const value = total > 0 ? Math.min(window.scrollY / total, 1) : 0;
      progress.style.transform = `scaleX(${value})`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
  }

  const toc = document.querySelector<HTMLElement>('[data-toc]');
  if (!toc) return;

  const links = Array.from(toc.querySelectorAll<HTMLAnchorElement>('[data-toc-link]'));
  const map = new Map<string, HTMLAnchorElement>();
  links.forEach((link) => {
    const raw = link.getAttribute('href');
    if (raw) map.set(decodeURIComponent(raw.slice(1)), link);
  });

  const headings = Array.from(prose?.querySelectorAll<HTMLElement>('h2') ?? []).filter((heading) =>
    map.has(heading.id),
  );
  if (!headings.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => link.classList.remove('is-active'));
        map.get((entry.target as HTMLElement).id)?.classList.add('is-active');
      });
    },
    { rootMargin: '-18% 0px -68% 0px', threshold: 0 },
  );
  headings.forEach((heading) => observer.observe(heading));

  if (headings[0]) {
    map.get(headings[0].id)?.classList.add('is-active');
  }
}

/* --------------------------------------------------------------------------
   Archive hover preview
   -------------------------------------------------------------------------- */

function initArchivePreview(): Cleanup {
  const preview = document.querySelector<HTMLElement>('[data-row-preview]');
  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-post-row]'));
  if (!preview || !rows.length || !finePointer || reducedMotion) return () => {};

  const cat = preview.querySelector<HTMLElement>('[data-preview-cat]');
  const date = preview.querySelector<HTMLElement>('[data-preview-date]');
  const title = preview.querySelector<HTMLElement>('[data-preview-title]');
  const desc = preview.querySelector<HTMLElement>('[data-preview-desc]');

  const fill = (row: HTMLElement) => {
    if (cat) cat.textContent = row.dataset.cat ?? '';
    if (date) date.textContent = row.dataset.date ?? '';
    if (title) title.textContent = row.dataset.title ?? '';
    if (desc) desc.textContent = row.dataset.desc ?? '';
  };

  const position = (event: MouseEvent) => {
    const pad = 18;
    const width = preview.offsetWidth;
    const height = preview.offsetHeight;
    let x = event.clientX + 28;
    let y = event.clientY - height / 2;
    if (x + width > window.innerWidth - pad) x = event.clientX - width - 28;
    y = Math.max(pad, Math.min(y, window.innerHeight - height - pad));
    preview.style.left = `${x}px`;
    preview.style.top = `${y}px`;
  };

  const enter = (event: Event) => {
    const row = event.currentTarget as HTMLElement;
    fill(row);
    preview.classList.add('is-visible');
  };
  const move = (event: Event) => position(event as MouseEvent);
  const leave = () => preview.classList.remove('is-visible');
  const scroll = () => preview.classList.remove('is-visible');

  rows.forEach((row) => {
    row.addEventListener('mouseenter', enter);
    row.addEventListener('mousemove', move);
    row.addEventListener('mouseleave', leave);
  });
  window.addEventListener('scroll', scroll, { passive: true });

  return () => {
    rows.forEach((row) => {
      row.removeEventListener('mouseenter', enter);
      row.removeEventListener('mousemove', move);
      row.removeEventListener('mouseleave', leave);
    });
    window.removeEventListener('scroll', scroll);
  };
}

/* --------------------------------------------------------------------------
   Random post
   -------------------------------------------------------------------------- */

function initRandom(): Cleanup {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-random]'));
  const onClick = (event: Event) => {
    const link = event.currentTarget as HTMLAnchorElement;
    const hrefs = (link.dataset.hrefs ?? '').split('|').filter(Boolean);
    if (!hrefs.length) return;
    event.preventDefault();
    const current = window.location.pathname;
    const pool = hrefs.length > 1 ? hrefs.filter((href) => href !== current) : hrefs;
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? hrefs[0]!;
    window.location.href = pick;
  };
  links.forEach((link) => link.addEventListener('click', onClick));
  return () => links.forEach((link) => link.removeEventListener('click', onClick));
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

function boot(): void {
  const cleanups: Cleanup[] = [];
  try {
    initTheme();
    cleanups.push(initMenu(), initCursor(), initInk(), initScroll(), initArchivePreview(), initRandom());
    initMotion();
    initArticle();
    ScrollTrigger.refresh();
    window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  } catch (error) {
    console.error('Motion initialisation failed:', error);
    document.documentElement.classList.remove('js');
    cleanups.forEach((cleanup) => cleanup());
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}