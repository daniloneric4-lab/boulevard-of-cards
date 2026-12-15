// Kapanje boje preko crteža: kad se crtež oboji, sa donjih ivica mrlja boje
// polako cure kapi (u boji te mrlje), stanu, izblede i krenu nove.
// Crta se na posebnom <canvas> preko crteža; radi samo dok je crtež na ekranu.

type Src = { x: number; y: number; c: string };
type Drop = { x: number; y: number; len: number; max: number; v: number; w: number; c: string; life: number; fade: number };

const GW = 180; // mreža za analizu slike (manja kopija)

// Nađi mesta gde se mrlja boje završava naniže (odatle curi kap)
export function findSources(img: HTMLImageElement, crop = 1): Src[] {
  const gh = Math.round((GW * 4 * crop) / 3);
  const c = document.createElement('canvas');
  c.width = GW;
  c.height = gh;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * crop, 0, 0, GW, gh);
  const d = x.getImageData(0, 0, GW, gh).data;
  const out: Src[] = [];
  const at = (i: number, j: number) => (j * GW + i) * 4;
  for (let j = Math.floor(gh * 0.2); j < gh - 3; j++) {
    for (let i = 2; i < GW - 2; i++) {
      const k = at(i, j);
      const a = d[k + 3];
      if (a < 200) continue;
      const r = d[k], g = d[k + 1], b = d[k + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx - mn < 120 || mx < 150) continue; // samo jarka boja iz mrlja (ne koža, dres ni senke)
      const below = d[at(i, j + 2) + 3];
      if (below > 60) continue; // ispod mora biti prazno
      out.push({ x: (i + 0.5) / GW, y: (j + 1) / gh, c: `rgb(${r},${g},${b})` });
    }
  }
  // proredi: najviše ~120 izvora, ravnomerno
  const step = Math.max(1, Math.floor(out.length / 120));
  return out.filter((_, n) => n % step === 0);
}

export function startDrips(cv: HTMLCanvasElement, sources: Src[], isActive: () => boolean) {
  if (!sources.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const ctx = cv.getContext('2d')!;
  const drops: Drop[] = [];
  let raf = 0;
  let last = 0;
  let spawnIn = 0;

  const spawn = (W: number, H: number) => {
    const s = sources[Math.floor(Math.random() * sources.length)];
    const dpr = W / cv.clientWidth || 1;
    drops.push({
      x: s.x * W + (Math.random() - 0.5) * 2 * dpr,
      y: s.y * H - 2 * dpr,
      len: 0,
      max: (40 + Math.random() * 150) * dpr,
      v: (14 + Math.random() * 22) * dpr, // px u sekundi
      w: (2.2 + Math.random() * 3.2) * dpr,
      c: s.c,
      life: 1,
      fade: 0,
    });
  };

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    const W = cv.width, H = cv.height;
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    if (!isActive()) return;
    spawnIn -= dt;
    if (spawnIn <= 0 && drops.length < 9) {
      spawn(W, H);
      spawnIn = 0.5 + Math.random() * 1.1;
    }
    for (let n = drops.length - 1; n >= 0; n--) {
      const p = drops[n];
      if (p.len < p.max) {
        // usporava kako se kap izdužuje, kao prava boja
        const slow = 1 - (p.len / p.max) * 0.85;
        p.len = Math.min(p.max, p.len + p.v * slow * dt);
      } else {
        p.fade += dt;
        if (p.fade > 2.2) p.life -= dt / 1.6;
        if (p.life <= 0) { drops.splice(n, 1); continue; }
      }
      ctx.globalAlpha = Math.max(0, p.life) * 0.95;
      ctx.strokeStyle = p.c;
      ctx.fillStyle = p.c;
      ctx.lineCap = 'round';
      // trag: tanji pri vrhu, deblji ka kapi
      ctx.lineWidth = p.w * 0.75;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + p.len);
      ctx.stroke();
      // kap na dnu
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + p.len, p.w * 0.9, p.w * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
