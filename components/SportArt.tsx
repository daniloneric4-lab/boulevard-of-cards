'use client';

import { useEffect, useRef } from 'react';
import { ART, hasArt, type ArtScene } from '@/lib/art';
import { findSources, startDrips } from '@/lib/drips';
import { makeBreather, type Breather } from '@/lib/breath';

// Crteži u prskanoj boji sa strane liste kartica. Svaki crtež je prvo skica olovkom,
// a kad se do njega dođe skrolovanjem boja se razliva od sportiste ka ivicama.
// Na širokom ekranu stoje uz ivice ekrana, a boja ide iza kartica.
// Na telefonu ide samo prvi crtež, iznad liste.

const MW = 150;
const SKETCH_HOLD = 1.8; // sekundi samo skica
const COLOR_TIME = 2.4; // sekundi za razlivanje boje
const MH = 200;

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}
// mapa razlivanja: koji deo slike se kad oboji (0 = prvo, 1 = poslednje); kreće od sportiste
let MAP: Float32Array | null = null;
function revealMap() {
  if (MAP) return MAP;
  const R = new Float32Array(MW * MH);
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const nx = x / MW, ny = y / MH, dx = (nx - 0.66) * 1.2, dy = (ny - 0.32) * 0.9;
      const n = noise(nx * 5, ny * 5) * 0.55 + noise(nx * 13, ny * 13) * 0.3 + noise(nx * 31, ny * 31) * 0.15;
      R[y * MW + x] = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 1.1 + n * 0.42 - 0.1);
    }
  return (MAP = R);
}

type Slot = {
  el: HTMLElement;
  sk: HTMLCanvasElement;
  cv: HTMLCanvasElement;
  dr: HTMLCanvasElement;
  color: HTMLImageElement;
  sketch: HTMLImageElement;
  crop: number; // koliko visine slike se prikazuje (1 = cela, 0.75 = gornji deo)
  shown: number;
  seen: number; // kada je skica prvi put bila na ekranu (sekunde), -1 = još nije
  name: string;
  b: Breather | null | undefined; // WebGL crtanje sa disanjem lika (null = nema WebGL-a)
  m: HTMLCanvasElement | null; // maska razlivanja ovog crteža
};

function makeSlot(el: HTMLElement): Slot {
  const name = el.dataset.img!;
  const color = new Image();
  const sketch = new Image();
  color.decoding = 'async';
  sketch.decoding = 'async';
  sketch.src = `/vizuali/art/${name}-s.webp`;
  color.src = `/vizuali/art/${name}.webp`;
  return {
    el,
    sk: el.querySelector('canvas.sa-sk')!,
    cv: el.querySelector('canvas.sa-cv')!,
    dr: el.querySelector('canvas.sa-dr')!,
    color,
    sketch,
    crop: Number(el.dataset.crop || 1),
    shown: -1,
    seen: -1,
    name,
    b: undefined,
    m: null,
  };
}

const mask = typeof document !== 'undefined' ? document.createElement('canvas') : null;

// maska razlivanja za dati napredak p (alfa kanal)
function buildMask(target: HTMLCanvasElement, crop: number, p: number) {
  const R = revealMap();
  const mh = Math.round(MH * crop);
  if (target.width !== MW || target.height !== mh) { target.width = MW; target.height = mh; }
  const mx = target.getContext('2d')!;
  const md = mx.createImageData(MW, mh);
  const e = 0.07;
  for (let i = 0; i < MW * mh; i++) {
    const t = (p * 1.25 - R[i]) / e;
    md.data[i * 4 + 3] = t <= 0 ? 0 : t >= 1 ? 255 : Math.round(t * t * (3 - 2 * t) * 255);
  }
  mx.putImageData(md, 0, 0);
}

const now = () => performance.now() / 1000;

function draw(s: Slot, p: number) {
  const { sk, cv, color, sketch } = s;
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (s.dr.width !== W || s.dr.height !== H) { s.dr.width = W; s.dr.height = H; }
  if (s.b === undefined) {
    s.b = makeBreather(cv, s.name, color, sketch, s.crop);
    if (s.b) sk.style.display = 'none';
  }
  if (s.b) {
    // WebGL: skica, boja i disanje lika u jednom platnu
    if (!s.m) s.m = document.createElement('canvas');
    buildMask(s.m, s.crop, p);
    s.b.draw(s.m, 1 - p * 0.8, now());
    return;
  }
  const sh = 1200 * s.crop;
  if (sketch.complete && sketch.naturalWidth && (sk.width !== W || sk.height !== H || !sk.dataset.done)) {
    sk.width = W; sk.height = H;
    sk.getContext('2d')!.drawImage(sketch, 0, 0, 900, sh, 0, 0, W, H);
    sk.dataset.done = '1';
  }
  sk.style.opacity = (1 - p * 0.8).toFixed(3);
  if (!color.complete || !color.naturalWidth || !mask) return;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  buildMask(mask, s.crop, p);
  const c = cv.getContext('2d')!;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  if (p <= 0) return;
  c.drawImage(color, 0, 0, 900, sh, 0, 0, W, H);
  c.globalCompositeOperation = 'destination-in';
  c.imageSmoothingEnabled = true;
  c.drawImage(mask, 0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
}

function useReveal(root: React.RefObject<HTMLElement | null>, deps: unknown[], layout?: () => void) {
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const slots = Array.from(box.querySelectorAll<HTMLElement>('.sa')).map(makeSlot);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const stops: (() => void)[] = [];
    const tick = () => {
      raf = 0;
      const vh = window.innerHeight;
      for (const s of slots) {
        const r = s.el.getBoundingClientRect();
        if (!r.height || r.bottom < -100 || r.top > vh + 100) continue;
        // skica prvo stoji sama (SKETCH_HOLD s), pa se tek onda boja razliva, najbrže za COLOR_TIME s;
        // skrol i dalje određuje dokle je boja stigla
        const t = now();
        if (s.seen < 0 && s.el.classList.contains('on') && r.top < vh * 0.85) s.seen = t;
        const byScroll = Math.max(0, Math.min(1, (vh * 0.75 - r.top) / (vh * 0.6)));
        const byTime = s.seen < 0 ? 0 : Math.max(0, Math.min(1, (t - s.seen - SKETCH_HOLD) / COLOR_TIME));
        const p = reduce ? 1 : Math.min(byScroll, byTime);
        if (Math.abs(p - s.shown) > 0.003) { s.shown = p; draw(s, p); }
      }
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
    // disanje: ~30 sličica u sekundi, samo za crteže koji su na ekranu i obojeni
    let braf = 0, last = 0;
    const breathe = (ms: number) => {
      braf = requestAnimationFrame(breathe);
      if (ms - last < 33) return;
      last = ms;
      tick();
      const vh = window.innerHeight;
      for (const s of slots) {
        if (!s.b || !s.b.breathes || !s.m || s.shown <= 0) continue;
        const r = s.el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        s.b.draw(s.m, 1 - s.shown * 0.8, now());
      }
    };
    braf = requestAnimationFrame(breathe);
    const redraw = () => { slots.forEach((s) => { s.shown = -1; s.sk.dataset.done = ''; }); layout?.(); req(); };
    slots.forEach((s) => {
      const on = () => { s.el.classList.add('on'); s.shown = -1; req(); };
      s.sketch.addEventListener('load', on);
      const drip = () => {
        const src = findSources(s.color, s.crop);
        stops.push(startDrips(s.dr, src, () => {
          if (s.shown < 0.92) return false;
          const r = s.el.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight;
        }));
      };
      s.color.addEventListener('load', () => { s.shown = -1; req(); drip(); });
      if (s.color.complete && s.color.naturalWidth) drip();
      if (s.sketch.complete) on();
    });
    layout?.();
    req();
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', redraw);
    const ro = new ResizeObserver(redraw);
    ro.observe(document.body);
    return () => {
      window.removeEventListener('scroll', req);
      window.removeEventListener('resize', redraw);
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      cancelAnimationFrame(braf);
      stops.forEach((f) => f());
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

function Art({ sc, crop }: { sc: ArtScene; crop?: number }) {
  return (
    <div className={'sa' + (sc.flip ? ' flip' : '')} data-img={sc.img} data-at={sc.at} data-side={sc.side} data-crop={crop ?? 1}>
      <canvas className="sa-sk" />
      <canvas className="sa-cv" />
      <canvas className="sa-dr" />
    </div>
  );
}

// Široki ekran: crteži uz ivice, na početku, trećini i dve trećine liste
export default function SportArt({ sport }: { sport: string }) {
  const root = useRef<HTMLDivElement>(null);
  const scenes = hasArt(sport) ? ART[sport] : [];

  const layout = () => {
    const box = root.current;
    if (!box) return;
    const host = box.parentElement!;
    const grids = Array.from(document.querySelectorAll<HTMLElement>('.grid-tiles'));
    if (!grids.length) return;
    const hostTop = host.getBoundingClientRect().top + window.scrollY;
    const g = grids[0].getBoundingClientRect();
    const top = g.top + window.scrollY - hostTop;
    const bottom = grids[grids.length - 1].getBoundingClientRect().bottom + window.scrollY - hostTop;
    const vw = document.documentElement.clientWidth;
    const gutter = Math.min(g.left, vw - g.right);
    box.classList.toggle('off', gutter < 120);
    const w = Math.round(Math.max(320, Math.min(620, gutter + 140)));
    const h = Math.round((w * 4) / 3);
    box.querySelectorAll<HTMLElement>('.sa').forEach((s) => {
      const at = Number(s.dataset.at);
      s.style.width = `${w}px`;
      s.style.height = `${h}px`;
      s.style.top = `${top - 40 + at * Math.max(0, bottom - top - h * 0.7)}px`;
      s.style.left = s.dataset.side === 'L' ? '0px' : `${vw - w}px`;
    });
  };

  useReveal(root, [sport], layout);

  if (!scenes.length) return null;
  return (
    <div ref={root} className="sport-art" aria-hidden="true">
      {scenes.map((sc) => <Art key={sc.img} sc={sc} />)}
    </div>
  );
}

// Telefon i uži ekrani: prvi crtež iznad liste, gornji deo slike
export function SportArtTop({ sport }: { sport: string }) {
  const root = useRef<HTMLDivElement>(null);
  const first = hasArt(sport) ? ART[sport][0] : null;
  useReveal(root, [sport]);
  if (!first) return null;
  return (
    <div ref={root} className="sport-art-top" aria-hidden="true">
      <Art sc={{ ...first, side: 'R', flip: false }} crop={0.78} />
    </div>
  );
}
