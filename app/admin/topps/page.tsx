import { createClient } from '@/lib/supabase/server';
import { SALE_TYPE, date, money, productImage, sportLabel } from '@/lib/format';
import { setToppsImage, toggleToppsNow } from './actions';

// Sve što automatsko praćenje nađe na Topps kalendaru i u Topps NOW shopu.
// Baza ne zna kako kutija ili kartica izgleda, pa vlasnici ovde dodaju slike.
export default async function AdminTopps() {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: boxes }, { data: cards }] = await Promise.all([
    supabase.from('releases').select('id, name, sport, box_format, release_date, sale_type, image_url, source_url, is_visible, on_topps').eq('is_visible', true).gte('release_date', today).order('release_date'),
    supabase.from('topps_now').select('*').order('status').order('first_seen_at', { ascending: false }).limit(200),
  ]);
  const b = boxes ?? [];
  const c = cards ?? [];
  const noImgB = b.filter((r) => !r.image_url).length;
  const active = c.filter((x) => x.status === 'active');
  const noImgC = active.filter((x) => !x.image_path).length;

  const Upload = ({ kind, id, has }: { kind: 'box' | 'card'; id: string; has: boolean }) => (
    <form action={setToppsImage} className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input className="inp" name="image" type="file" accept="image/jpeg,image/png,image/webp" required style={{ maxWidth: 210, padding: 6, fontSize: 12 }} />
      <button className={'btn btn-sm ' + (has ? 'btn-ghost' : 'btn-red')}>{has ? 'Zameni' : 'Dodaj sliku'}</button>
    </form>
  );

  return (
    <>
      <h1 style={{ fontSize: 'clamp(28px,4vw,40px)' }}>Topps praćenje</h1>
      <p className="muted">
        Automatsko praćenje redovno čita Topps kalendar i Topps NOW shop. Nova kutija ili kartica se sama pojavi na sajtu, a kad nestane sa Topps-a, nestane i kod nas. Za svaku novu stigne vam obaveštenje: ovde joj dodajte sliku.
      </p>

      <h2>Kutije sa Topps kalendara · {b.length}{noImgB ? ` · ${noImgB} bez slike` : ''}</h2>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Slika</th>
              <th>Kutija</th>
              <th>Izlazi</th>
              <th>Prodaja</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {b.map((r) => {
              const img = productImage(r.image_url);
              return (
                <tr key={r.id}>
                  <td style={{ width: 64 }}>
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" style={{ width: 52, height: 52, objectFit: 'contain', borderRadius: 6, background: '#f4f4f6' }} />
                    ) : (
                      <span className="pill pill-red">nema</span>
                    )}
                  </td>
                  <td>
                    <strong>{r.name}</strong>
                    <div className="muted" style={{ fontSize: 13 }}>
                      {[sportLabel(r.sport), r.box_format].filter(Boolean).join(' · ')}
                      {r.source_url ? (
                        <>
                          {' · '}
                          <a href={r.source_url} target="_blank" rel="noreferrer">
                            Topps
                          </a>
                        </>
                      ) : null}
                    </div>
                  </td>
                  <td className="mono">{date(r.release_date)}</td>
                  <td>{SALE_TYPE[r.sale_type] ?? r.sale_type}</td>
                  <td>
                    <Upload kind="box" id={r.id} has={!!img} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2>Topps NOW kartice · {active.length} u prodaji{noImgC ? ` · ${noImgC} bez slike` : ''}</h2>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Slika</th>
              <th>Kartica</th>
              <th>Cena (SAD)</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {c.map((x) => {
              const img = productImage(x.image_path);
              return (
                <tr key={x.id} style={x.status !== 'active' ? { opacity: 0.5 } : undefined}>
                  <td style={{ width: 64 }}>
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" style={{ width: 52, height: 52, objectFit: 'contain', borderRadius: 6, background: '#f4f4f6' }} />
                    ) : (
                      <span className="pill pill-red">nema</span>
                    )}
                  </td>
                  <td>
                    <strong>{x.title}</strong>
                    <div className="muted" style={{ fontSize: 13 }}>
                      {[sportLabel(x.sport), x.league, x.available_until ? 'do ' + date(x.available_until, true) : null].filter(Boolean).join(' · ')}
                      {x.product_url ? (
                        <>
                          {' · '}
                          <a href={x.product_url} target="_blank" rel="noreferrer">
                            Topps
                          </a>
                        </>
                      ) : null}
                    </div>
                  </td>
                  <td className="mono">{x.price_usd_cents ? money(x.price_usd_cents, 'USD') : '—'}</td>
                  <td>{x.status === 'active' ? (x.is_visible ? 'U prodaji' : 'Sakrivena') : x.status === 'sold_out' ? 'Rasprodata' : 'Skinuta'}</td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                      {x.status === 'active' ? <Upload kind="card" id={x.id} has={!!img} /> : null}
                      {x.status === 'active' ? (
                        <form action={toggleToppsNow}>
                          <input type="hidden" name="id" value={x.id} />
                          <input type="hidden" name="show" value={x.is_visible ? '0' : '1'} />
                          <button className="btn btn-sm btn-ghost">{x.is_visible ? 'Sakrij' : 'Prikaži'}</button>
                        </form>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
