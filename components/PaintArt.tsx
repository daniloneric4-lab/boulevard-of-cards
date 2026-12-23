// Crtež u prskanoj boji koji prvo stoji kao skica olovkom, pa se oboji (samo CSS, radi i bez JavaScripta).
// Koristi se za prazna stanja, 404, izvlačenje, nov oglas, prijavu...
const POOL = ['football-1', 'football-2', 'football-3', 'football-4', 'nba-1', 'nba-2', 'nba-3', 'nfl-1', 'nfl-2', 'nfl-3', 'other-1', 'other-2', 'other-3', 'other-4', 'f1-1', 'f1-2', 'f1-3', 'f1-4', 'nba-4', 'nfl-4'];

// isti tekst uvek daje isti crtež, da se slika ne menja pri svakom osvežavanju
export function pickArt(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return POOL[Math.abs(h) % POOL.length];
}

export default function PaintArt({ img, size = 180, delay = 0.9, flip = false, className = '' }: { img: string; size?: number; delay?: number; flip?: boolean; className?: string }) {
  return (
    <span
      className={'paint ' + (flip ? 'paint-flip ' : '') + className}
      style={{ width: size, ['--paint-delay' as string]: `${delay}s` }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="paint-s" src={`/vizuali/art/${img}-s.webp`} alt="" loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="paint-c" src={`/vizuali/art/${img}.webp`} alt="" loading="lazy" />
    </span>
  );
}
