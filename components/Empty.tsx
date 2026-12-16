import Link from 'next/link';
import PaintArt, { pickArt } from './PaintArt';

export default function Empty({ title, text, href, cta, art }: { title: string; text?: string; href?: string; cta?: string; art?: string | false }) {
  return (
    <div className="empty">
      {art === false ? null : <PaintArt img={art || pickArt(title)} size={170} />}
      <span className="empty-t">{title}</span>
      {text ? <span className="muted">{text}</span> : null}
      {href && cta ? (
        <Link href={href} className="btn btn-dark">
          {cta}
        </Link>
      ) : null}
    </div>
  );
}
