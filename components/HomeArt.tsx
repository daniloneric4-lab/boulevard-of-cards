'use client';

import { useEffect, useState } from 'react';

// Pocetna: crteži u prskanoj boji levo i desno od logoa.
// Prvo se vidi skica olovkom, pa se crtež oboji (kao u prodavnici).
// Sportista uvek gleda ka sredini: originali gledaju levo, pa se levi okreće u ogledalu.
const SIDES = [
  { img: 'football-1', side: 'L', flip: true },
  { img: 'nba-1', side: 'R', flip: false },
];

export default function HomeArt() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(true), 700);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className={'home-art' + (on ? ' on' : '')} aria-hidden="true">
      {SIDES.map((s) => (
        <div key={s.img} className={`ha ha-${s.side}${s.flip ? ' ha-flip' : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ha-sk" src={`/vizuali/art/${s.img}-s.webp`} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ha-cv" src={`/vizuali/art/${s.img}.webp`} alt="" />
        </div>
      ))}
    </div>
  );
}
