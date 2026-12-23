import Link from 'next/link';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import ProductCard, { type Product } from '@/components/ProductCard';
import RotatingVideo from '@/components/RotatingVideo';
import AutoForm from '@/components/AutoForm';
import { SPORTS } from '@/lib/format';
import ListingTile from '@/components/ListingTile';
import DemoTiles from '@/components/DemoTiles';
import { hasHero } from '@/lib/heroes';
import SportFigures from '@/components/SportFigures';
import SportArt, { SportArtTop } from '@/components/SportArt';
import { hasArt } from '@/lib/art';
import { LISTING_SELECT, type ListingRow } from '@/lib/listings';
import { correctQuery } from '@/lib/spell';

export const metadata: Metadata = { title: 'Prodavnica' };
export const dynamic = 'force-dynamic';

type SP = { sport?: string; q?: string; tacno?: string; vrsta?: string; nacin?: string; od?: string; do?: string; ocena?: string; sort?: string };

export default async function Shop({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { nacin, ocena, sort = 'new' } = sp;
  // jedan sport odjednom (?sport=football)
  const sports = (sp.sport ?? '').split(',').filter((k) => SPORTS.some((s) => s.key === k)).slice(0, 1);
  const sport = sports.length ? sports.join(',') : undefined;
  const vrsta = ['kartice', 'kutije', 'oprema'].includes(sp.vrsta ?? '') ? sp.vrsta! : '';
  // link koji zadržava sve ostale izabrane filtere
  const href = (over: Partial<SP>) => {
    const u = new URLSearchParams();
    const all: SP = { ...sp, sport, ...over };
    for (const [k, v] of Object.entries(all)) if (v) u.set(k, String(v));
    const t = u.toString();
    return '/prodavnica' + (t ? '?' + t : '');
  };
  const CARD_KINDS = ['card', 'graded_card', 'lot'];
  const typed = sp.q?.trim() || '';
  const fix = correctQuery(typed);
  const q = sp.tacno ? typed : fix.q;
  const corrected = !sp.tacno && fix.changed;
  const od = sp.od ? Math.round(Number(sp.od) * 100) : null;
  const dO = sp.do ? Math.round(Number(sp.do) * 100) : null;
  const supabase = await createClient();
  let query = supabase
    .from('products')
    .select('id, name, kind, sport, mode, price_cents, currency, stock, low_stock_at, image_path, description, created_at, view_count')
    .eq('is_visible', true)
    .order('mode', { ascending: true });
  query = sort === 'popular' ? query.order('view_count', { ascending: false }) : sort === 'price_asc' ? query.order('price_cents', { ascending: true }) : sort === 'price_desc' ? query.order('price_cents', { ascending: false }) : query.order('created_at', { ascending: false });
  if (od) query = query.gte('price_cents', od);
  if (dO) query = query.lte('price_cents', dO);
  if (sports.length) query = query.in('sport', sports);
  if (q) query = query.ilike('name', `%${q.replace(/[%_]/g, '')}%`);
  if (vrsta === 'kutije') query = query.eq('kind', 'sealed_box');
  if (vrsta === 'kartice') query = query.in('kind', CARD_KINDS);
  // oprema (folije, top loaderi, albumi) stoji samo pod „Oprema”
  if (vrsta === 'oprema') query = query.eq('kind', 'supply');
  else query = query.neq('kind', 'supply');
  let lq = supabase.from('listings').select(LISTING_SELECT + ', view_count').eq('status', 'active').neq('mode', 'showcase').limit(60);
  if (vrsta === 'kutije') lq = lq.eq('kind', 'sealed_box');
  if (vrsta === 'kartice') lq = lq.in('kind', CARD_KINDS);
  if (vrsta === 'oprema') lq = lq.eq('kind', 'supply');
  else lq = lq.neq('kind', 'supply');
  lq = sort === 'popular' ? lq.order('view_count', { ascending: false }).order('created_at', { ascending: false }) : sort === 'price_asc' ? lq.order('price_cents', { ascending: true, nullsFirst: false }) : sort === 'price_desc' ? lq.order('price_cents', { ascending: false, nullsFirst: false }) : lq.order('created_at', { ascending: false });
  if (nacin && ['fixed', 'auction', 'offers', 'trade'].includes(nacin)) lq = lq.eq('mode', nacin);
  if (od) lq = lq.gte('price_cents', od);
  if (dO) lq = lq.lte('price_cents', dO);
  if (sports.length) lq = lq.in('sport', sports);
  if (q) lq = lq.ilike('title', `%${q.replace(/[%_]/g, '')}%`);
  const [{ data: products, error }, { data: rawListings }] = await Promise.all([query, lq]);
  const listings = ((rawListings ?? []) as unknown as ListingRow[]).filter((l) => {
    const ci = Array.isArray(l.collection_items) ? l.collection_items[0] : l.collection_items;
    if (ocena === 'raw') return !ci?.grader || ci.grader === 'raw';
    if (ocena === 'graded') return !!ci?.grader && ci.grader !== 'raw';
    if (ocena === '10') return Number(ci?.grade) === 10;
    return true;
  });
  const filtered = !!(nacin || od || dO || ocena || vrsta);
  // zvanični proizvodi i oglasi kolekcionara u jednoj mreži, sortirani zajedno
  type Item = { key: string; price: number | null; created: string; views: number; el: React.ReactNode };
  const items: Item[] = [
    ...(nacin || ocena ? [] : ((products ?? []) as (Product & { created_at: string; view_count: number })[])).map((p) => ({
      key: 'p' + p.id,
      price: p.price_cents,
      created: p.created_at,
      views: p.view_count ?? 0,
      el: <ProductCard key={'p' + p.id} p={p} />,
    })),
    ...(listings as (ListingRow & { view_count?: number })[]).map((l) => ({
      key: 'l' + l.id,
      price: l.price_cents,
      created: l.created_at,
      views: l.view_count ?? 0,
      el: <ListingTile key={'l' + l.id} l={l} />,
    })),
  ];
  const big = Number.MAX_SAFE_INTEGER;
  items.sort((a, b) =>
    sort === 'popular' ? b.views - a.views : sort === 'price_asc' ? (a.price ?? big) - (b.price ?? big) : sort === 'price_desc' ? (b.price ?? -1) - (a.price ?? -1) : b.created.localeCompare(a.created),
  );
  const changedView = filtered || sort !== 'new';

  const hero = vrsta === 'oprema' ? HERO.oprema : sports.length === 1 ? HERO[sports[0]] ?? HERO[''] : HERO[''];

  const one = sports.length === 1 && vrsta !== 'oprema' ? sports[0] : '';
  // crteži u prskanoj boji gde postoje, inače stari videi sa strane
  // „Sve” (bez izabranog sporta) ima svoje likove, koji se ne mešaju sa onima iz pojedinačnih sportova
  const art = one && hasArt(one) ? one : !sports.length && vrsta !== 'oprema' && hasArt('all') ? 'all' : '';
  const figs = art || (one && hasHero(one) ? one : '');

  return (
    <div className={figs ? 'has-figs' : undefined}>
    {art ? <SportArt sport={art} /> : figs ? <SportFigures sport={figs} /> : null}
    <section className="hero hero-shop" aria-label="Prodavnica">
      <RotatingVideo key={sport ?? 'all'} category={sports.length === 1 && ['football', 'f1', 'nba', 'nfl', 'other'].includes(sports[0]) ? sports[0] : 'kartice'} />
      <div className="hero-in">
        <span className="kicker">Zvanična prodavnica</span>
        <h1>{hero.title}</h1>
        <p className="lead">{hero.tag}</p>
      </div>
    </section>
    <div className="wrap section stack" style={{ gap: 24 }}>

      <form className="row" action="/prodavnica" role="search">
        {sport ? <input type="hidden" name="sport" value={sport} /> : null}
        <label className="fld" style={{ flex: '1 1 260px' }}>
          <span className="sr" style={{ position: 'absolute', left: -9999 }}>
            Pretraga
          </span>
          <input className="inp" name="q" defaultValue={q} placeholder="Traži kutiju, set, igrača…" />
        </label>
        <button className="btn btn-dark">Traži</button>
      </form>
      {corrected ? (
        <p className="muted" style={{ fontSize: 14, marginTop: -12 }} role="status">
          Prikazujem rezultate za <b style={{ color: 'var(--bc-carbon)' }}>{q}</b>.{' '}
          <Link className="lnk" href={`/prodavnica?q=${encodeURIComponent(typed)}&tacno=1${sport ? '&sport=' + sport : ''}`}>
            Traži tačno „{typed}”
          </Link>
        </p>
      ) : null}

      <div className="chips" aria-label="Sport">
        <Link href={href({ sport: undefined, vrsta: vrsta === 'oprema' ? undefined : vrsta || undefined })} className={'chip' + (!sports.length && vrsta !== 'oprema' ? ' on' : '')}>
          Sve
        </Link>
        {SPORTS.map((s) => {
          const on = sports.length === 1 && sports[0] === s.key && vrsta !== 'oprema';
          return (
            <Link key={s.key} href={href({ sport: s.key, vrsta: vrsta === 'oprema' ? undefined : vrsta || undefined })} className={'chip' + (on ? ' on' : '')} aria-current={on ? 'true' : undefined}>
              {s.label}
            </Link>
          );
        })}
        <Link href={href({ sport: undefined, vrsta: 'oprema' })} className={'chip' + (vrsta === 'oprema' ? ' on' : '')} aria-current={vrsta === 'oprema' ? 'true' : undefined}>
          Oprema
        </Link>
      </div>

      <AutoForm action="/prodavnica" className="filters" aria-label="Filteri">
        {sport ? <input type="hidden" name="sport" value={sport} /> : null}
        {q ? <input type="hidden" name="q" value={q} /> : null}
        <label className="fld">
          Vrsta
          <select className="inp" name="vrsta" defaultValue={vrsta}>
            <option value="">Sve</option>
            <option value="kartice">Kartice</option>
            <option value="kutije">Kutije</option>
            <option value="oprema">Oprema</option>
          </select>
        </label>
        <label className="fld">
          Način prodaje
          <select className="inp" name="nacin" defaultValue={nacin ?? ''}>
            <option value="">Sve</option>
            <option value="fixed">Kupi odmah</option>
            <option value="auction">Aukcija</option>
            <option value="offers">Primam ponude</option>
            <option value="trade">Za razmenu</option>
          </select>
        </label>
        <label className="fld">
          Ocena
          <select className="inp" name="ocena" defaultValue={ocena ?? ''}>
            <option value="">Sve</option>
            <option value="graded">Samo gradirane</option>
            <option value="10">Ocena 10</option>
            <option value="raw">Bez ocene (RAW)</option>
          </select>
        </label>
        <label className="fld">
          Cena od (RSD)
          <input className="inp" name="od" inputMode="numeric" defaultValue={sp.od ?? ''} placeholder="0" />
        </label>
        <label className="fld">
          do (RSD)
          <input className="inp" name="do" inputMode="numeric" defaultValue={sp.do ?? ''} placeholder="bez limita" />
        </label>
        <label className="fld">
          Sortiraj
          <select className="inp" name="sort" defaultValue={sort}>
            <option value="new">Najnovije</option>
            <option value="popular">Najpopularnije</option>
            <option value="price_asc">Cena: od najniže</option>
            <option value="price_desc">Cena: od najviše</option>
          </select>
        </label>
        <button className="btn btn-dark">Primeni</button>
        {changedView ? (
          <Link href={`/prodavnica${sport ? '?sport=' + sport : ''}`} className="btn btn-ghost">
            Poništi
          </Link>
        ) : null}
      </AutoForm>

      {error ? <div className="alert alert-err">Prodavnica trenutno ne može da se učita.</div> : null}
      <div className="row between">
        <span className="mono muted" style={{ fontSize: 13 }}>
          {items.length} {items.length === 1 ? 'artikal' : 'artikala'}
        </span>
        <Link href="/aukcije" className="btn btn-ghost btn-sm">
          Aukcije
        </Link>
      </div>
      {art ? <SportArtTop sport={art} /> : null}
      {items.length ? (
        <div className="grid-tiles">{items.map((x) => x.el)}</div>
      ) : filtered || q ? (
        <div className="alert alert-info">Nema ničega za ovaj izbor.</div>
      ) : (
        <DemoTiles sport={sports[0]} kind={vrsta === 'kutije' ? 'boxes' : vrsta === 'kartice' ? 'cards' : 'all'} repeat={figs ? 6 : 1} />
      )}
      {figs && items.length > 0 && items.length < 24 ? (
        <DemoTiles sport={sports[0]} kind={vrsta === 'kutije' ? 'boxes' : vrsta === 'kartice' ? 'cards' : 'all'} repeat={5} label="Primeri kako će izgledati ostali oglasi. Nisu na prodaju." />
      ) : null}

      <div className="two" style={{ marginTop: 8 }}>
        <div className="card-dark stack">
          <h3>Novac je zaštićen.</h3>
          <p style={{ color: 'var(--bc-line)' }}>Prodavac dobija novac tek kad potvrdiš da je stiglo ono što si kupio.</p>
          <Link href="/pomoc#zastita" className="btn btn-ghost" style={{ alignSelf: 'flex-start', color: '#fff', borderColor: 'var(--bc-line-dk)' }}>
            Kako radi
          </Link>
        </div>
        <div className="card stack">
          <h3>Imaš kartice?</h3>
          <p className="muted">Slikaj ih, popuni podatke i izaberi cenu. Oglas za 30 sekundi.</p>
          <Link href="/prodaj" className="btn btn-red" style={{ alignSelf: 'flex-start' }}>
            Postavi oglas
          </Link>
        </div>
      </div>
    </div>
    </div>
  );
}

const HERO: Record<string, { title: string; tag: string; video: string; poster: string }> = {
  '': { title: 'Prodavnica', tag: 'Fudbal, F1, NBA, NFL i oprema. Dostava Poštom, plaćanje pouzećem.', video: '/hero-kartice.mp4', poster: '/hero-kartice.jpg' },
  football: { title: 'Fudbal', tag: 'Liga šampiona, Premijer liga i Bundesliga. Chrome, Merlin i Stadium Club.', video: '/kat-fudbal.mp4', poster: '/kat-fudbal.jpg' },
  f1: { title: 'F1', tag: 'Topps Chrome F1, Sapphire i Turbo Attax.', video: '/kat-f1.mp4', poster: '/kat-f1.jpg' },
  nba: { title: 'NBA', tag: 'Jokić, Dončić i nova rookie klasa. Chrome, Flagship i Finest.', video: '/kat-nba.mp4', poster: '/kat-nba.jpg' },
  nfl: { title: 'NFL', tag: 'Rookie klasa, Chrome i Midnight. Quarterbackovi i autogrami.', video: '/kat-nfl.mp4', poster: '/kat-nfl.jpg' },
  other: { title: 'Ostali sportovi', tag: 'Tenis, UFC, bejzbol i ostali Topps sportovi.', video: '/hero-kartice.mp4', poster: '/hero-kartice.jpg' },
  oprema: { title: 'Oprema', tag: 'Zaštitne folije, top loaderi, magnetni držači i sve za čuvanje kartica.', video: '/hero-kartice.mp4', poster: '/hero-kartice.jpg' },
};
