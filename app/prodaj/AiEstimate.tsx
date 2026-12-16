'use client';
import { useState } from 'react';
import { SPORTS } from '@/lib/format';

// Posle dodate slike: dugme "Želiš li AI procenu kartice?".
// Polje za beleške nije obavezno; ako ga popuniš, AI bolje pogađa.
type Card = {
  title: string; sport: string; player: string; year: string; set: string; parallel: string; numbered: string;
  grader: string; grade: string; confidence: string; basis: string; note: string;
};
type Res = { ok: boolean; msg?: string; card?: Card; eur?: [number, number]; rsd?: [number, number] };

export default function AiEstimate({
  path, back, grader, grade, onFill, onPrice, autoOpen = false,
}: {
  path: string;
  back: string;
  grader: string;
  grade: string;
  onFill?: (c: Card) => void;
  onPrice?: (rsd: number) => void;
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [filled, setFilled] = useState(false);

  const run = async () => {
    setBusy(true);
    setRes(null);
    setFilled(false);
    try {
      const r = await fetch('/api/procena', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path, back, hint, grader, grade }),
      });
      setRes((await r.json()) as Res);
    } catch {
      setRes({ ok: false, msg: 'Nema veze sa serverom. Probaj ponovo.' });
    }
    setBusy(false);
  };

  if (!open) {
    return (
      <div className="ai-est">
        <div>
          <b>Želiš li AI procenu kartice?</b>
          <span className="muted"> Prepoznaje karticu sa slike i kaže okvirnu cenu.</span>
        </div>
        <button type="button" className="btn btn-dark btn-sm" onClick={() => setOpen(true)}>
          Proceni karticu
        </button>
      </div>
    );
  }

  const c = res?.card;
  const fmt = (n: number) => n.toLocaleString('sr-Latn-RS');
  return (
    <div className="ai-est ai-est-open stack" style={{ gap: 10 }}>
      <b>AI procena kartice</b>
      <label className="fld">
        Šta znaš o kartici (nije obavezno)
        <textarea
          className="inp"
          rows={2}
          maxLength={500}
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="npr. 2025 Topps Chrome, rookie, Gold Refractor /50. Ostavi prazno i AI će sam prepoznati."
        />
      </label>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-red btn-sm" disabled={busy} onClick={run}>
          {busy ? 'Procenjujem… (do 30 s)' : res ? 'Proceni ponovo' : 'Proceni'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setOpen(false), setRes(null))}>
          Zatvori
        </button>
      </div>

      {res && !res.ok ? <div className="alert alert-err">{res.msg}</div> : null}

      {res?.ok && c && res.rsd && res.eur ? (
        <div className="ai-res stack" style={{ gap: 8 }}>
          <div className="ai-price">
            {fmt(res.rsd[0])}–{fmt(res.rsd[1])} RSD
            <span className="muted"> (≈ {fmt(res.eur[0])}–{fmt(res.eur[1])} €)</span>
          </div>
          <div style={{ fontWeight: 600 }}>{c.title}</div>
          <div className="muted" style={{ fontSize: 13 }}>
            {[SPORTS.find((s) => s.key === c.sport)?.label, c.year, c.set, c.parallel, c.numbered, c.grader !== 'raw' ? `${c.grader.toUpperCase()} ${c.grade}` : 'bez ocene']
              .filter(Boolean)
              .join(' · ')}
          </div>
          {c.basis ? <div style={{ fontSize: 13 }}>Na osnovu: {c.basis}</div> : null}
          {c.note ? <div className="muted" style={{ fontSize: 13 }}>{c.note}</div> : null}
          <div className="muted" style={{ fontSize: 12 }}>
            Sigurnost prepoznavanja: {c.confidence}. Ovo je procena, nije garancija cene.
          </div>
          {onFill && onPrice ? (
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-dark btn-sm" onClick={() => (onFill(c), setFilled(true))}>
                {filled ? '✓ Podaci popunjeni' : 'Popuni podatke oglasa'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onPrice(Math.round((res.rsd![0] + res.rsd![1]) / 2 / 50) * 50)}>
                Stavi cenu {fmt(Math.round((res.rsd[0] + res.rsd[1]) / 2 / 50) * 50)} RSD
              </button>
            </div>
          ) : (
            <div className="row" style={{ gap: 8 }}>
              <a className="btn btn-red btn-sm" href={`/prodaj?title=${encodeURIComponent(c.title || '')}${['football', 'f1', 'nba', 'nfl', 'other'].includes(c.sport) ? '&sport=' + c.sport : ''}`}>
                Prodaj ovu karticu
              </a>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
