import Link from 'next/link';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import SubmitButton from '@/components/SubmitButton';
import TrashIcon from '@/components/TrashIcon';
import { clearNotifications, deleteNotification, markAllRead, markRead } from '@/app/_act/market';
import { NOTIF, date, money, notifKind, toppsCount } from '@/lib/format';

export const metadata: Metadata = { title: 'Obaveštenja' };
export const dynamic = 'force-dynamic';

type N = { id: string; type: string; payload: unknown; priority: number; read_at: string | null; created_at: string };

export default async function Notifications({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = 'sve' } = await searchParams;
  const { supabase, user } = await requireUser('/obavestenja');
  const { data } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(150);
  const all = (data ?? []) as N[];
  const unread = all.filter((n) => !n.read_at).length;
  const admin = all.filter((n) => notifKind(n.type) === 'admin');
  const mine = all.filter((n) => notifKind(n.type) === 'me');
  const news = all.filter((n) => notifKind(n.type) === 'news');
  const pick = (l: N[]) => (f === 'neprocitano' ? l.filter((n) => !n.read_at) : l);
  const showMe = f === 'sve' || f === 'neprocitano' || f === 'za-tebe';
  const showNews = f === 'sve' || f === 'neprocitano' || f === 'novosti';
  const task = admin.find((n) => !n.read_at) ?? null;
  const list = all;

  const sub = (n: N) => {
    const p = (n.payload ?? {}) as Record<string, string>;
    if (n.type === 'topps_news') return [toppsCount(p, true), p.name ? 'poslednja: ' + p.name : null].filter(Boolean).join(' · ');
    return [p.username ? '@' + p.username : null, p.title, p.name, p.amount_cents ? money(Number(p.amount_cents)) : null, p.price_cents ? money(Number(p.price_cents), p.currency) : null, p.position ? `mesto ${p.position}` : null, p.tracking ? `praćenje ${p.tracking}` : null].filter(Boolean).join(' · ');
  };

  const Row = ({ n, kind }: { n: N; kind: 'me' | 'news' }) => {
    const def = NOTIF[n.type] ?? { title: n.type };
    const p = (n.payload ?? {}) as Record<string, string>;
    const href = def.href?.(p);
    const title = n.type === 'topps_news' ? (Number(p.cards) && !Number(p.boxes) ? 'Topps je izbacio nove kartice' : !Number(p.cards) ? 'Nove kutije na Topps kalendaru' : 'Topps je izbacio nove kartice i kutije') : def.title;
    return (
      <div className={'list-row notif-row' + (kind === 'news' ? ' notif-news' : '') + (!n.read_at ? ' unread' : '')}>
        {kind === 'news' ? (
          <span className="notif-ico news" aria-hidden="true">✦</span>
        ) : (
          <span className={'notif-ico' + (n.priority >= 2 ? ' hot' : '')} aria-hidden="true">{n.priority >= 2 ? '!' : '•'}</span>
        )}
        <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
          <b>{title}</b>
          <span className="muted" style={{ fontSize: 13 }}>{sub(n)}</span>
          <span className="mono muted" style={{ fontSize: 12 }}>{date(n.created_at, true)}</span>
        </div>
        {href ? (
          <Link href={href} className={'btn btn-sm ' + (kind === 'news' ? 'btn-ghost' : 'btn-dark')}>
            {kind === 'news' ? 'Pogledaj' : 'Otvori'}
          </Link>
        ) : null}
        {n.read_at ? (
          <span className="read-box on" role="img" aria-label="Pročitano" title="Pročitano">✓</span>
        ) : (
          <form action={markRead}>
            <input type="hidden" name="id" value={n.id} />
            <button className="read-box" aria-label={`Označi kao pročitano: ${title}`} title="Označi kao pročitano" />
          </form>
        )}
        <form action={deleteNotification}>
          <input type="hidden" name="id" value={n.id} />
          <button className="btn btn-sm btn-ghost" aria-label={`Obriši obaveštenje: ${title}`} title="Obriši">
            <TrashIcon />
          </button>
        </form>
      </div>
    );
  };

  const meList = pick(mine);
  const newsList = pick(news);
  const nothing = (!showMe || !meList.length) && (!showNews || !newsList.length);

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <div className="row between">
        <div className="stack" style={{ gap: 6 }}>
          <span className="kicker">{unread ? `${unread} nepročitanih` : 'Sve je pročitano'}</span>
          <h1 style={{ fontSize: 'clamp(30px,4vw,48px)' }}>Obaveštenja</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {unread ? (
            <form action={markAllRead}>
              <SubmitButton className="btn btn-dark" pendingText="…">Pročitaj sve</SubmitButton>
            </form>
          ) : null}
          {list.some((n) => n.read_at) ? (
            <form action={clearNotifications}>
              <input type="hidden" name="mode" value="read" />
              <SubmitButton className="btn btn-ghost" pendingText="Brišem…">
                Obriši pročitana
              </SubmitButton>
            </form>
          ) : null}
          {list.length ? (
            <details className="del-confirm">
              <summary className="btn btn-ghost">Obriši sva</summary>
              <form action={clearNotifications}>
                <input type="hidden" name="mode" value="all" />
                <SubmitButton className="btn btn-red btn-sm" pendingText="Brišem…">
                  Da, obriši sva obaveštenja
                </SubmitButton>
              </form>
            </details>
          ) : null}
        </div>
      </div>
      <div className="chips">
        {[
          ['sve', 'Sve'],
          ['za-tebe', 'Za tebe'],
          ['novosti', 'Novosti'],
          ['neprocitano', 'Nepročitano'],
        ].map(([k, l]) => (
          <Link key={k} href={`/obavestenja?f=${k}`} className={'chip' + (f === k ? ' on' : '')}>
            {l}
          </Link>
        ))}
      </div>

      {task && f !== 'novosti' ? (
        <div className="notif-task">
          <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
            <span className="kicker" style={{ color: '#ffb4ab' }}>Samo za vlasnike</span>
            <b>{toppsCount((task.payload ?? {}) as Record<string, unknown>, false) || 'Nove Topps stavke'} čeka sliku</b>
            <span style={{ fontSize: 13, opacity: 0.7 }}>Baza je našla nove stvari na Topps-u. Dodaj im slike da bi se lepo videle na sajtu.</span>
          </div>
          <Link href="/admin/topps" className="btn btn-sm btn-red">Dodaj slike</Link>
          <form action={markRead}>
            <input type="hidden" name="id" value={task.id} />
            <button className="btn btn-sm btn-ghost" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.3)' }}>Kasnije</button>
          </form>
        </div>
      ) : null}

      {showMe && meList.length ? (
        <section className="stack" style={{ gap: 4 }}>
          <div className="notif-head">
            <h3>Za tebe</h3>
            <span className="muted">ponude, poruke, aukcije i porudžbine</span>
          </div>
          <div className="list">
            {meList.map((n) => (
              <Row key={n.id} n={n} kind="me" />
            ))}
          </div>
        </section>
      ) : null}

      {showNews && newsList.length ? (
        <section className="stack notif-news-box" style={{ gap: 4 }}>
          <div className="notif-head">
            <h3>Novosti sa Bulevara</h3>
            <span className="muted">šta je novo na Topps-u i sa tvoje liste želja</span>
          </div>
          <div className="list">
            {newsList.map((n) => (
              <Row key={n.id} n={n} kind="news" />
            ))}
          </div>
        </section>
      ) : null}

      {nothing ? (
        <div className="empty">
          <span className="empty-t">{f === 'neprocitano' ? 'Sve je pročitano' : 'Nema obaveštenja'}</span>
          <span className="muted">Nova obaveštenja stižu ovde i na e-poštu, kako podesiš.</span>
        </div>
      ) : null}
      <div className="card stack">
        <span className="muted" style={{ fontSize: 14 }}>
          Obaveštenja o ponudama, nadlicitiranju i izvlačenju stižu odmah. Novosti sa Topps-a skupljamo u jedno obaveštenje dnevno, da te ne zatrpavamo.
        </span>
        <Link href="/podesavanja#obavestenja" className="lnk">
          Sva podešavanja obaveštenja →
        </Link>
      </div>
    </div>
  );
}
