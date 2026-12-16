import Link from 'next/link';
import PaintArt from '@/components/PaintArt';

export default function NotFound() {
  return (
    <div className="wrap section nf">
      <PaintArt img="other-3" size={260} />
      <div className="stack" style={{ gap: 14 }}>
        <span className="kicker">Greška 404</span>
        <h1 style={{ fontSize: 'clamp(32px,5vw,56px)' }}>Ova stranica je pobegla sa bulevara.</h1>
        <p className="muted" style={{ fontSize: 17, maxWidth: 460 }}>Možda je oglas skinut ili je link pogrešan. Kartice te čekaju u prodavnici.</p>
        <div className="row">
          <Link href="/prodavnica" className="btn btn-red">U prodavnicu</Link>
          <Link href="/" className="btn btn-ghost">Početna</Link>
        </div>
      </div>
    </div>
  );
}
