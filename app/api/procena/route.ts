import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// AI procena kartice: prepozna karticu sa slike (i poleđine) i proceni okvirnu cenu.
// Potreban je ANTHROPIC_API_KEY u Vercel podešavanjima projekta (Environment Variables).
// Model se može promeniti sa ANTHROPIC_MODEL.
export const runtime = 'nodejs';
export const maxDuration = 60;

const EUR_RSD = 117; // okvirni kurs za prikaz u dinarima
const LIMIT_PER_HOUR = 10;
const hits = new Map<string, number[]>(); // jednostavno ograničenje po korisniku (po instanci servera)

type Out = {
  title: string;
  sport: 'football' | 'f1' | 'nba' | 'nfl' | 'other';
  player: string;
  year: string;
  set: string;
  parallel: string;
  numbered: string;
  grader: 'raw' | 'psa' | 'bgs' | 'sgc' | 'pca';
  grade: string;
  confidence: 'visoka' | 'srednja' | 'niska';
  price_low_eur: number;
  price_high_eur: number;
  basis: string;
  note: string;
};

const SYSTEM = `Ti si stručnjak za sportske kolekcionarske kartice (Topps, Panini, Upper Deck) i njihove cene na tržištu.
Dobijaš fotografiju kartice (i možda poleđinu) i ponekad beleške prodavca. Zadatak:
1) Prepoznaj karticu što preciznije: igrač, godina/sezona, proizvođač i set, paralela (Refractor, Gold, X-Fractor...), numeracija (/99, /25...), rookie, autogram, relic. Ako je u slabu (PSA, BGS, SGC, PCA), pročitaj ocenu sa etikete.
2) Proceni realnu tržišnu vrednost u evrima za ovu karticu u ovom stanju, na osnovu nedavnih prodaja (npr. eBay sold). Ako imaš alat za pretragu, iskoristi ga da proveriš nedavne prodaje ove ili najsličnije kartice.
3) Beleške prodavca uzmi kao pomoć, ali veruj slici ako se ne slažu.
Budi pošten: ako nisi siguran, reci to kroz "confidence" i širi raspon. Nikad ne izmišljaj numeraciju koju ne vidiš.
Na kraju odgovori ISKLJUČIVO jednim JSON objektom (bez drugog teksta), na srpskom (latinica) gde je tekst:
{"title":"npr. 2026 Topps Chrome F1 · Ime Prezime · Rookie Refractor /99","sport":"football|f1|nba|nfl|other","player":"","year":"","set":"","parallel":"","numbered":"","grader":"raw|psa|bgs|sgc|pca","grade":"","confidence":"visoka|srednja|niska","price_low_eur":0,"price_high_eur":0,"basis":"kratko: na osnovu čega je cena (npr. 3 nedavne prodaje na eBayu 35–50 €)","note":"kratka napomena o stanju ili nesigurnosti"}`;

async function toB64(supabase: Awaited<ReturnType<typeof createClient>>, path: string) {
  const { data, error } = await supabase.storage.from('listing-images').download(path);
  if (error || !data) return null;
  const buf = Buffer.from(await data.arrayBuffer());
  return { type: 'image', source: { type: 'base64', media_type: data.type || 'image/jpeg', data: buf.toString('base64') } };
}

async function ask(body: Record<string, unknown>) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, j };
}

function parse(text: string): Out | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as Out;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ ok: false, msg: 'AI procena još nije uključena (nedostaje ključ na serveru).' }, { status: 503 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, msg: 'Prijavi se da bi koristio procenu.' }, { status: 401 });

  const now = Date.now();
  const list = (hits.get(user.id) ?? []).filter((t) => now - t < 3600_000);
  if (list.length >= LIMIT_PER_HOUR) {
    return NextResponse.json({ ok: false, msg: 'Iskoristio si procene za ovaj sat. Probaj malo kasnije.' }, { status: 429 });
  }

  const b = (await req.json().catch(() => ({}))) as { path?: string; back?: string; hint?: string; grader?: string; grade?: string };
  const own = (p?: string) => !!p && p.startsWith(`${user.id}/`) && !p.includes('..');
  if (!own(b.path)) return NextResponse.json({ ok: false, msg: 'Prvo dodaj sliku kartice.' }, { status: 400 });

  const front = await toB64(supabase, b.path!);
  if (!front) return NextResponse.json({ ok: false, msg: 'Slika nije mogla da se učita. Probaj ponovo.' }, { status: 400 });
  const back = own(b.back) ? await toB64(supabase, b.back!) : null;

  list.push(now);
  hits.set(user.id, list);

  const hint = (b.hint ?? '').slice(0, 500).trim();
  const graded = b.grader && b.grader !== 'raw' ? `Prodavac kaže da je gradirana: ${b.grader.toUpperCase()} ${b.grade ?? ''}.` : '';
  const content = [
    { type: 'text', text: 'Prednja strana kartice:' },
    front,
    ...(back ? [{ type: 'text', text: 'Poleđina kartice:' }, back] : []),
    { type: 'text', text: `${hint ? `Beleške prodavca: ${hint}\n` : 'Prodavac nije dao beleške, prepoznaj sve sa slike.\n'}${graded}\nVrati samo JSON.` },
  ];
  const base = {
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    max_tokens: 1500,
    system: SYSTEM,
    messages: [{ role: 'user', content }],
  };

  // prvo sa pretragom interneta (nedavne prodaje), a ako nalog nema tu opciju, bez nje
  let res = await ask({ ...base, tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }] });
  if (!res.ok) res = await ask(base);
  if (!res.ok) {
    console.error('procena', res.j);
    return NextResponse.json({ ok: false, msg: 'AI trenutno ne može da proceni karticu. Probaj ponovo za koji minut.' }, { status: 502 });
  }
  const text = ((res.j.content ?? []) as { type: string; text?: string }[])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('\n');
  const out = parse(text);
  if (!out) return NextResponse.json({ ok: false, msg: 'AI nije uspeo da prepozna karticu. Probaj jasniju sliku ili dodaj beleške.' }, { status: 502 });

  const lo = Math.max(0, Number(out.price_low_eur) || 0);
  const hi = Math.max(lo, Number(out.price_high_eur) || lo);
  const round = (x: number) => Math.round(x / 50) * 50;
  return NextResponse.json({
    ok: true,
    card: out,
    eur: [lo, hi],
    rsd: [round(lo * EUR_RSD), round(hi * EUR_RSD)],
  });
}
