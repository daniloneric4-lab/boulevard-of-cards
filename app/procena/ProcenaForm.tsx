'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import AiEstimate from '@/app/prodaj/AiEstimate';

// smanji sliku pre slanja (najviše 1600 px, JPEG)
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86));
    return out ?? file;
  } catch {
    return file;
  }
}

type Side = { path: string; state: '' | 'busy' | 'ok' | 'err'; preview: string | null };
const EMPTY: Side = { path: '', state: '', preview: null };

export default function ProcenaForm({ userId }: { userId: string }) {
  const [front, setFront] = useState<Side>(EMPTY);
  const [back, setBack] = useState<Side>(EMPTY);
  const [grader, setGrader] = useState('raw');
  const [grade, setGrade] = useState('10');

  const send = async (f: File, set: (s: Side) => void) => {
    const preview = URL.createObjectURL(f);
    set({ path: '', state: 'busy', preview });
    const path = `${userId}/procena-${crypto.randomUUID()}.jpg`;
    const { error } = await createClient().storage.from('listing-images').upload(path, await shrink(f), { contentType: 'image/jpeg' });
    set(error ? { path: '', state: 'err', preview } : { path, state: 'ok', preview });
  };

  return (
    <section className="card stack">
      <div className="procena-pics">
        {[
          ['Prednja strana (obavezno)', front, setFront],
          ['Poleđina (opciono, pomaže za godinu i broj)', back, setBack],
        ].map(([label, side, set], i) => {
          const s = side as Side;
          return (
            <label key={i} className="procena-pic">
              {s.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.preview} alt="" />
              ) : (
                <span className="procena-plus">+</span>
              )}
              <span style={{ fontSize: 13, fontWeight: 600 }}>{label as string}</span>
              {s.state === 'busy' ? <span className="muted" style={{ fontSize: 12 }}>Šaljem…</span> : null}
              {s.state === 'err' ? <span style={{ fontSize: 12, color: '#8a1c13' }}>Nije poslato, probaj ponovo</span> : null}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) send(f, set as (s: Side) => void);
                  e.target.value = '';
                }}
              />
            </label>
          );
        })}
      </div>
      <div className="row" style={{ gap: 12 }}>
        <label className="fld" style={{ flex: '1 1 160px' }}>
          Ocena
          <select className="inp" value={grader} onChange={(e) => setGrader(e.target.value)}>
            <option value="raw">Bez ocene (raw)</option>
            <option value="psa">PSA</option>
            <option value="bgs">BGS</option>
            <option value="sgc">SGC</option>
            <option value="pca">PCA</option>
          </select>
        </label>
        {grader !== 'raw' ? (
          <label className="fld" style={{ flex: '1 1 120px' }}>
            Ocena (broj)
            <input className="inp" value={grade} onChange={(e) => setGrade(e.target.value)} inputMode="decimal" />
          </label>
        ) : null}
      </div>
      {front.state === 'ok' ? (
        <AiEstimate key={front.path + back.path} path={front.path} back={back.state === 'ok' ? back.path : ''} grader={grader} grade={grade} autoOpen />
      ) : (
        <div className="ai-est ai-est-wait">
          <div>
            <b>✦ Prvo dodaj sliku prednje strane</b>
            <span className="muted"> Slikaj ravno, bez odsjaja, da se vidi cela kartica.</span>
          </div>
        </div>
      )}
    </section>
  );
}
