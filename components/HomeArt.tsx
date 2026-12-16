'use client';

import { useEffect, useRef, useState } from 'react';
import { findSources, startDrips } from '@/lib/drips';
import { makeBreather } from '@/lib/breath';

// Pocetna: dve slikane kartice (fudbaler i košarkaš) levo i desno od logoa.
// Prvo se vidi skica olovkom, pa se kartica oboji, a onda boja polako kaplje i lik na kartici blago diše.
const SIDES = [
  { img: 'home-1', side: 'L' },
  { img: 'home-2', side: 'R' },
];

export default function HomeArt() {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(true), 2400); // skica prvo stoji sama, pa se oboji
    const stops: (() => void)[] = [];
    let ready = false;
    const t2 = window.setTimeout(() => { ready = true; }, 5200);
    const draws: (() => void)[] = [];
    root.current?.querySelectorAll<HTMLElement>('.ha').forEach((el) => {
      const name = el.dataset.img!;
      const cv = el.querySelector<HTMLCanvasElement>('.ha-cv')!;
      const dr = el.querySelector<HTMLCanvasElement>('.ha-dr')!;
      const img = new Image();
      img.decoding = 'async';
      img.src = `/vizuali/art/${name}.webp`;
      const b = makeBreather(cv, name, img, null);
      if (b) {
        b.draw(null, 0, 0);
        if (b.breathes) draws.push(() => b.draw(null, 0, performance.now() / 1000));
      } else {
        // bez WebGL-a: obična slika
        const draw2d = () => {
          const r = cv.getBoundingClientRect();
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          cv.width = Math.round(r.width * dpr);
          cv.height = Math.round(r.height * dpr);
          cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
        };
        if (img.complete && img.naturalWidth) draw2d();
        else img.addEventListener('load', draw2d, { once: true });
      }
      const go = () => {
        const r = el.getBoundingClientRect();
        if (!r.width) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        dr.width = Math.round(r.width * dpr);
        dr.height = Math.round(r.height * dpr);
        stops.push(startDrips(dr, findSources(img), () => ready && window.scrollY < window.innerHeight));
      };
      if (img.complete && img.naturalWidth) go();
      else img.addEventListener('load', go, { once: true });
    });
    let raf = 0, last = 0;
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (ms - last < 42 || window.scrollY > window.innerHeight || document.hidden) return;
      last = ms;
      draws.forEach((f) => f());
    };
    if (draws.length) raf = requestAnimationFrame(loop);
    return () => { window.clearTimeout(t); window.clearTimeout(t2); cancelAnimationFrame(raf); stops.forEach((f) => f()); };
  }, []);
  return (
    <div ref={root} className={'home-art' + (on ? ' on' : '')} aria-hidden="true">
      {SIDES.map((s) => (
        <div key={s.img} className={`ha ha-${s.side}`} data-img={s.img}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ha-sk" src={`/vizuali/art/${s.img}-s.webp`} alt="" />
          <canvas className="ha-cv" />
          <canvas className="ha-dr" />
        </div>
      ))}
    </div>
  );
}
