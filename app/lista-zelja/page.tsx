import Link from 'next/link';
import type { Metadata } from 'next';
import { getSessionInfo } from '@/lib/supabase/server';
import PageHero from '@/components/PageHero';
import WishForm from '@/components/WishForm';
import SubmitButton from '@/components/SubmitButton';
import { removeWish } from '@/app/_act/market';
import { quickWish } from '@/app/_act/wish';
import { SALE_TYPE, SPORTS, date, money, productImage, sportLabel } from '@/lib/format';
import CardArt from '@/components/CardArt';
import { cardNorm, correctQuery, wishMatches } from '@/lib/spell';

export const metadata: Metadata = { title: 'Lista želja' };
export const dynamic = 'force-dynamic';

type Cat = { id: string; sport: string; title: string | null; player: string | null; set_name: string | null; year: string | null; parallel: string | null };
const label = (c: Cat) => c.title || [c.year, c.set_name, c.player, c.parallel].filter(Boolean).join(' · ');

export default async function WishList({ searchParams }: { searchParams: Promise<{ q?: string; sport?: string; tacno?: string; tab?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab === 'kutije' ? 'kutije' : 'kartice';
  // može više sportova odjednom: ?sport=football,f1
  const sports = (sp.sport ?? '').split(',').filter((k) => SPORTS.some((s) => s.key === k));
  const sport = sports.length ? sports.join(',') : undefined;
  const typed = sp.q?.trim() || '';
  const fix = correctQuery(typed);
  const q = sp.tacno ? typed : fix.q;
  const corrected = !!typed && !sp.tacno && fix.changed;
  const { supabase, user } = await getSessionInfo();

  let cq = supabase.from('card_catalog').select('id, sport, title, player, set_name, year, parallel').limit(300);
  if (sports.length) cq = cq.in('sport', sports);
  for (const tok of cardNorm(q).split(' ').filter((t) => t.length >= 2).slice(0, 6)) cq = cq.ilike('norm', `%${tok}%`);

  const today = new Date().toISOString().slice(0, 10);
  let bq = supabase.from('releases').select('id, name, sport, box_format, release_date, sale_type, image_url, source_url').eq('is_visible', true).gte('release_date', today).order('release_date').limit(60);
  let nq = supabase.from('topps_now').select('id, title, sport, league, price_usd_cents, product_url, available_until, image_path').eq('status', 'active').eq('is_visible', true).order('first_seen_at', { ascending: false }).limit(60);
  if (sports.length) {
    bq = bq.in('sport', sports);
    nq = nq.in('sport', sports);
  }
  const [{ data: cats }, { data: active }, { data: mine }, { data: boxes }, { data: nows }] = await Promise.all([
    cq,
    supabase.from('listings').select('id, title, catalog_id, price_cents, currency').eq('status', 'active').neq('mode', 'showcase').limit(1000),
    user ? supabase.from('wishlist').select('id, query, catalog_id, release_id, topps_now_id, max_price_cents, created_at, card_catalog(title, player, set_name, year, parallel, sport), releases(name, release_date, sale_type), topps_now(title, status)').eq('user_id', user.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    bq,
    nq,
  ]);

  const live = active ?? [];
  const onSite = (catId: string) => live.filter((l) => l.catalog_id === catId).length;
  const cards = ((cats ?? []) as Cat[])
    .map((c) => ({ ...c, n: onSite(c.id) }))
    .sort((a, b) => b.n - a.n || label(a).localeCompare(label(b), 'sr'));
  type Rel = { name: string; release_date: string | null; sale_type: string };
  type Now = { title: string; status: string };
  type Wish = { id: string; query: string | null; catalog_id: string | null; release_id: string | null; topps_now_id: string | null; max_price_cents: number | null; card_catalog: Cat | Cat[] | null; releases: Rel | Rel[] | null; topps_now: Now | Now[] | null };
  const first = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? x[0] ?? null : x);
  const wishes = ((mine ?? []) as unknown as Wish[]).map((w) => {
    const c = first(w.card_catalog);
    const rel = first(w.releases);
    const nw = first(w.topps_now);
    const name = rel ? rel.name : nw ? nw.title : c ? label(c) : w.query ?? '';
    const topps = rel ? `Kutija · ${SALE_TYPE[rel.sale_type] ?? ''}${rel.release_date ? ' · ' + date(rel.release_date) : ''}` : nw ? (nw.status === 'active' ? 'Topps NOW · u prodaji na Topps-u' : 'Topps NOW · više nije u prodaji') : null;
    const hits = live.filter((l) => (w.catalog_id && l.catalog_id === w.catalog_id) || (w.query && wishMatches(w.query, l.title)));
    const cheap = w.max_price_cents ? hits.filter((h) => h.price_cents != null && h.price_cents <= w.max_price_cents!) : hits;
    return { ...w, name, topps, hits: cheap };
  });
  const wishedRel = new Set(wishes.map((w) => w.release_id).filter(Boolean));
  const wishedNow = new Set(wishes.map((w) => w.topps_now_id).filter(Boolean));
  const tabHref = (t: string) => '/lista-zelja?tab=' + t + (sport ? '&sport=' + sport : '');
  const usd = (c: number | null) => (c ? `${money(c, 'USD')} · ≈ ${money(Math.round((c * 117) / 1000) * 1000)}` : '');
  const wishedCat = new Set(wishes.map((w) => w.catalog_id).filter(Boolean));
  const exact = q && cards.some((c) => cardNorm(label(c)) === cardNorm(q));
  const suggestions = cards.slice(0, 200).map(label);
  const qs = (s?: string) => {
    const u = new URLSearchParams();
    u.set('tab', 'kartice');
    if (q) u.set('q', q);
    if (s) u.set('sport', s);
    const t = u.toString();
    return '/lista-zelja' + (t ? '?' + t : '');
  };

  return (
    <>
      <PageHero
        kicker="Lista želja"
        title="Traži karticu. Javljamo kad stigne."
        lead="Upiši karticu ili kutiju koju tražiš, ili izaberi nešto što Topps upravo izbacuje. Čim stigne na sajt, stiže ti obaveštenje."
      />
      <div className="page">
        <div className="chips wish-tabs" role="tablist" aria-label="Kartice ili kutije">
          <Link href={tabHref('kartice')} role="tab" aria-selected={tab === 'kartice'} className={'chip' + (tab === 'kartice' ? ' on' : '')}>
            Kartice
          </Link>
          <Link href={tabHref('kutije')} role="tab" aria-selected={tab === 'kutije'} className={'chip' + (tab === 'kutije' ? ' on' : '')}>
            Kutije
          </Link>
        </div>
        <div className="two" style={{ alignItems: 'start' }}>
          <section className="card stack">
            <h2 style={{ fontSize: 22 }}>Dodaj na listu</h2>
            {user ? (
              <WishForm suggestions={suggestions} />
            ) : (
              <div className="stack">
                <p className="muted">Prijavi se da bi pravio listu želja i dobijao obaveštenja.</p>
                <Link href="/prijava?next=/lista-zelja" className="btn btn-red" style={{ alignSelf: 'flex-start' }}>
                  Log in
                </Link>
              </div>
            )}
            <ol className="ticks muted" style={{ fontSize: 13, margin: 0 }}>
              <li>Ime se samo ispravi: „saphire” postaje „Sapphire”.</li>
              <li>Može i kartica koje još nema na sajtu, npr. „Kimi Antonelli”. Čim je neko postavi, stiže ti obaveštenje.</li>
              <li>Ne mora tačan naziv: dovoljno je ime igrača, a reči kao Chrome ili /99 suze izbor.</li>
              <li>Obaveštenje stiže i kad oglas pojeftini ispod tvoje cene.</li>
            </ol>
          </section>

          <section className="card stack">
            <h2 style={{ fontSize: 22 }}>Moja lista{wishes.length ? ` · ${wishes.length}` : ''}</h2>
            {!user ? (
              <span className="muted">Ovde će stajati kartice koje tražiš.</span>
            ) : wishes.length ? (
              <div className="list">
                {wishes.map((w) => (
                  <div key={w.id} className="list-row" style={{ padding: '10px 0', alignItems: 'center' }}>
                    <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                      <b style={{ fontSize: 14 }}>{w.name}</b>
                      <span className="muted" style={{ fontSize: 12 }}>
                        {w.topps ?? (w.max_price_cents ? `Javi kad je ispod ${money(w.max_price_cents)}` : 'Javi kad se pojavi')}
                      </span>
                    </div>
                    {w.topps ? (
                      <span className="pill">Pratimo</span>
                    ) : w.hits.length ? (
                      w.hits.length === 1 ? (
                        <Link href={`/oglas/${w.hits[0].id}`} className="pill pill-green">
                          Na sajtu · {money(w.hits[0].price_cents, w.hits[0].currency)}
                        </Link>
                      ) : (
                        <Link href={`/prodavnica?q=${encodeURIComponent(w.name)}`} className="pill pill-green">
                          {w.hits.length} na sajtu
                        </Link>
                      )
                    ) : (
                      <span className="pill">Čekamo</span>
                    )}
                    <form action={removeWish}>
                      <input type="hidden" name="id" value={w.id} />
                      <SubmitButton className="btn btn-sm btn-ghost" pendingText="…">
                        <span aria-hidden="true">×</span>
                        <span className="sr-only">Ukloni {w.name}</span>
                      </SubmitButton>
                    </form>
                  </div>
                ))}
              </div>
            ) : (
              <span className="muted" style={{ fontSize: 14 }}>
                Još ništa ne tražiš. Upiši karticu levo ili izaberi iz spiska ispod.
              </span>
            )}
          </section>
        </div>

        {tab === 'kutije' ? (
          <section className="stack">
            <div className="stack" style={{ gap: 4 }}>
              <span className="kicker">Topps kalendar</span>
              <h2>Tek izlaze</h2>
              <p className="muted" style={{ fontSize: 14, margin: 0 }}>
                Kutije koje Topps izbacuje sledeće. Spisak se sam osvežava sa Topps kalendara. Klikni „Želim” i javljamo ti kad se otvori preorder ili izvlačenje i kad kutija stigne kod nas.
              </p>
            </div>
            <SportChips sports={sports} href={(s) => '/lista-zelja?tab=kutije' + (s ? '&sport=' + s : '')} />
            {(boxes ?? []).length ? (
              <div className="grid-tiles">
                {(boxes ?? []).map((r) => {
                  const img = productImage(r.image_url);
                  return (
                    <div key={r.id} className="tile">
                      <div className="tile-media">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#f6f6f8' }} />
                        ) : (
                          <CardArt seed={r.id} grade="SEALED" />
                        )}
                        <span className="tile-tag">{sportLabel(r.sport)}</span>
                        <span className="tile-time">{SALE_TYPE[r.sale_type] ?? 'Uskoro'}</span>
                      </div>
                      <div className="tile-body">
                        <span className="tile-title">{r.name}</span>
                        <span className="muted" style={{ fontSize: 13 }}>
                          {[r.box_format, r.release_date ? 'izlazi ' + date(r.release_date) : null].filter(Boolean).join(' · ')}
                        </span>
                        <div className="tile-foot">
                          {r.sale_type === 'draw' ? (
                            <Link href="/izvlacenja" className="lnk" style={{ fontSize: 13 }}>
                              Izvlačenje →
                            </Link>
                          ) : (
                            <span />
                          )}
                          {wishedRel.has(r.id) ? (
                            <span className="pill pill-green">✓ Na listi</span>
                          ) : (
                            <form action={quickWish}>
                              <input type="hidden" name="release_id" value={r.id} />
                              <input type="hidden" name="name" value={r.name} />
                              <input type="hidden" name="back" value={tabHref('kutije')} />
                              <SubmitButton className="btn btn-sm btn-dark" pendingText="…">
                                Želim
                              </SubmitButton>
                            </form>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="alert alert-info">Trenutno nema najavljenih kutija za ovaj izbor.</div>
            )}
          </section>
        ) : null}

        {tab === 'kartice' && (nows ?? []).length ? (
          <section className="stack">
            <div className="stack" style={{ gap: 4 }}>
              <span className="kicker">Topps NOW · sada u Topps shopu</span>
              <h2>Kartice koje se upravo prodaju</h2>
              <p className="muted" style={{ fontSize: 14, margin: 0 }}>
                Topps NOW kartice se štampaju samo dok traje prodaja, obično 1–3 dana. Klikni „Želim” i javljamo ti se dok je još u prodaji.
              </p>
            </div>
            <div className="grid-tiles">
              {(nows ?? []).map((n) => {
                const img = productImage(n.image_path);
                return (
                  <div key={n.id} className="tile">
                    <div className="tile-media">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#f6f6f8' }} />
                      ) : (
                        <CardArt seed={n.id} grade="NOW" />
                      )}
                      <span className="tile-tag">{sportLabel(n.sport)}</span>
                      {n.available_until ? <span className="tile-time">do {date(n.available_until)}</span> : null}
                    </div>
                    <div className="tile-body">
                      <span className="tile-title">{n.title}</span>
                      <span className="muted" style={{ fontSize: 13 }}>{usd(n.price_usd_cents)}</span>
                      <div className="tile-foot">
                        <span className="muted" style={{ fontSize: 12 }}>{n.league ?? ''}</span>
                        {wishedNow.has(n.id) ? (
                          <span className="pill pill-green">✓ Na listi</span>
                        ) : (
                          <form action={quickWish}>
                            <input type="hidden" name="topps_now_id" value={n.id} />
                            <input type="hidden" name="name" value={n.title} />
                            <input type="hidden" name="back" value={tabHref('kartice')} />
                            <SubmitButton className="btn btn-sm btn-dark" pendingText="…">
                              Želim
                            </SubmitButton>
                          </form>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {tab === 'kartice' ? (
        <section className="stack">
          <div className="row between">
            <div className="stack" style={{ gap: 4 }}>
              <span className="kicker">Sve kartice</span>
              <h2>Izaberi iz spiska</h2>
            </div>
            <form action="/lista-zelja" role="search" className="row" style={{ flexWrap: 'nowrap', minWidth: 'min(460px, 100%)' }}>
              {sport ? <input type="hidden" name="sport" value={sport} /> : null}
              <label className="sr-only" htmlFor="wq">
                Pretraga
              </label>
              <input id="wq" className="inp" name="q" defaultValue={q} placeholder="Igrač, set, paralela…" />
              <button className="btn btn-dark">Traži</button>
              {q ? (
                <Link href={sport ? `/lista-zelja?sport=${sport}` : '/lista-zelja'} className="btn btn-ghost" aria-label="Obriši pretragu">
                  ×
                </Link>
              ) : null}
            </form>
          </div>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            Spisak se sam puni: svaka kartica koju neko postavi na sajt ili doda u javnu kolekciju, i svako novo izdanje, ulazi ovde.
          </p>
          <div className="chips" aria-label="Sport">
            {SPORTS.map((s) => (
              <Link key={s.key} href={qs((sports.includes(s.key) ? sports.filter((x) => x !== s.key) : [...sports, s.key]).join(',') || undefined)} className={'chip' + (sports.includes(s.key) ? ' on' : '')} aria-pressed={sports.includes(s.key)}>
                {s.label}
                {sports.includes(s.key) ? ' ×' : ''}
              </Link>
            ))}
            {q || sport ? (
              <Link href="/lista-zelja" className="chip" style={{ borderStyle: 'dashed' }}>
                Poništi pretragu ×
              </Link>
            ) : null}
          </div>
          {corrected ? (
            <p className="muted" style={{ fontSize: 14 }} role="status">
              Prikazujem rezultate za <b style={{ color: 'var(--bc-carbon)' }}>{q}</b>.{' '}
              <Link className="lnk" href={`/lista-zelja?q=${encodeURIComponent(typed)}&tacno=1${sport ? '&sport=' + sport : ''}`}>
                Traži tačno „{typed}”
              </Link>
            </p>
          ) : null}
          {q && !exact ? (
            <form action={quickWish} className="card row between" style={{ alignItems: 'center' }}>
              <input type="hidden" name="query" value={q} />
              <input type="hidden" name="back" value={qs(sport)} />
              <span>
                Nema tačno „<b>{q}</b>” u spisku? Dodaj ga na listu, javljamo kad se pojavi.
              </span>
              <SubmitButton className="btn btn-red btn-sm" pendingText="Dodajem…">
                Dodaj „{q}”
              </SubmitButton>
            </form>
          ) : null}
          {cards.length ? (
            <div className="list">
              {cards.map((c) => (
                <div key={c.id} className="list-row" style={{ alignItems: 'center' }}>
                  <span className="pill" style={{ minWidth: 64, justifyContent: 'center' }}>
                    {sportLabel(c.sport)}
                  </span>
                  <Link href={`/katalog/${c.id}`} style={{ flex: 1, minWidth: 0, textDecoration: 'none', fontWeight: 600 }}>
                    {label(c)}
                  </Link>
                  <span className="mono muted" style={{ fontSize: 12, minWidth: 110, textAlign: 'right' }}>
                    {c.n ? <span style={{ color: 'var(--bc-green)' }}>{c.n} na sajtu</span> : 'nije na sajtu'}
                  </span>
                  {wishedCat.has(c.id) ? (
                    <span className="pill pill-green">✓ Na listi</span>
                  ) : (
                    <form action={quickWish}>
                      <input type="hidden" name="catalog_id" value={c.id} />
                      <input type="hidden" name="back" value={qs(sport)} />
                      <SubmitButton className="btn btn-sm btn-dark" pendingText="…">
                        Želim
                      </SubmitButton>
                    </form>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="alert alert-info">Nema rezultata za ovaj izbor.</div>
          )}
        </section>
        ) : null}
      </div>
    </>
  );
}

function SportChips({ sports, href }: { sports: string[]; href: (s?: string) => string }) {
  return (
    <div className="chips" aria-label="Sport">
      {SPORTS.map((s) => {
        const on = sports.includes(s.key);
        const next = (on ? sports.filter((x) => x !== s.key) : [...sports, s.key]).join(',') || undefined;
        return (
          <Link key={s.key} href={href(next)} className={'chip' + (on ? ' on' : '')} aria-pressed={on}>
            {s.label}
            {on ? ' ×' : ''}
          </Link>
        );
      })}
    </div>
  );
}
