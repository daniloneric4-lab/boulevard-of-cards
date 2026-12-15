'use client';

import { useEffect, useRef, useState } from 'react';
import { findSources, startDrips } from '@/lib/drips';

// Pocetna: dve slikane kartice (fudbaler i košarkaš) levo i desno od logoa.
// Prvo se vidi skica olovkom, pa se kartica oboji, a onda boja polako kaplje.
const SIDES = [
  { img: 'home-1', side: 'L' },
  { img: 'home-2', side: 'R' },
];

export default function HomeArt() {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(true), 700);
    const stops: (() => void)[] = [];
    let ready = false;
    const t2 = window.setTimeout(() => { ready = true; }, 3200);
    root.current?.querySelectorAll<HTMLElement>('.ha').forEach((el) => {
      const img = el.querySelector<HTMLImageElement>('.ha-cv')!;
      const cv = el.querySelector<HTMLCanvasElement>('.ha-dr')!;
      const go = () => {
        const r = el.getBoundingClientRect();
        if (!r.width) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.round(r.width * dpr);
        cv.height = Math.round(r.height * dpr);
        stops.push(startDrips(cv, findSources(img), () => ready && window.scrollY < window.innerHeight));
      };
      if (img.complete && img.naturalWidth) go();
      else img.addEventListener('load', go, { once: true });
    });
    return () => { window.clearTimeout(t); window.clearTimeout(t2); stops.forEach((f) => f()); };
  }, []);
  return (
    <div ref={root} className={'home-art' + (on ? ' on' : '')} aria-hidden="true">
      {SIDES.map((s) => (
        <div key={s.img} className={`ha ha-${s.side}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ha-sk" src={`/vizuali/art/${s.img}-s.webp`} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ha-cv" src={`/vizuali/art/${s.img}.webp`} alt="" />
          <canvas className="ha-dr" />
        </div>
      ))}
    </div>
  );
}
