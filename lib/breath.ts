// "Disanje" lika na crtežima: samo sportista se blago diže i širi, pozadina i prskana boja stoje.
// Za svaki crtež postoji mala mapa lika (/vizuali/art/<ime>-w.png, belo = lik, mekane ivice)
// i tačka oslonca (sredina lika, linija stopala). Slika se u WebGL-u blago razvlači od stopala
// naviše, samo tamo gde je mapa bela, pa nema rupa ni duplih ivica.

// [sredina lika po širini, linija stopala po visini], u delovima slike (0..1)
export const BREATH: Record<string, [number, number]> = {
  'f1-1': [0.608, 0.975],
  'f1-2': [0.447, 0.98],
  'f1-3': [0.634, 0.969],
  'f1-4': [0.563, 0.974],
  'football-1': [0.557, 0.808],
  'football-2': [0.652, 0.806],
  'football-3': [0.678, 0.891],
  'football-4': [0.664, 0.811],
  'nba-1': [0.601, 0.877],
  'nba-2': [0.625, 0.886],
  'nba-3': [0.601, 0.658],
  'nba-4': [0.455, 0.927],
  'nfl-1': [0.666, 0.931],
  'nfl-2': [0.657, 0.957],
  'nfl-3': [0.644, 0.94],
  'nfl-4': [0.464, 0.818],
  'other-1': [0.681, 0.828],
  'other-2': [0.673, 0.966],
  'other-3': [0.751, 0.93],
  'other-4': [0.724, 0.667],
  'home-1': [0.401, 0.537],
  'home-2': [0.533, 0.588],
};

const PERIOD = 5.5; // sekundi po udahu
const VS = `attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}`;
const FS = `precision mediump float;varying vec2 v;
uniform sampler2D uC,uS,uW,uM;uniform float uCrop,uSk,uS0,uAmp;uniform vec2 uA;
void main(){
  vec2 p=vec2(v.x,v.y*uCrop);
  float w=texture2D(uW,p).r*uAmp;
  float up=max(0.,uA.y-p.y);
  vec2 q=p+vec2(-(p.x-uA.x)*.005,up*.011)*w;
  vec4 c=texture2D(uC,q)*texture2D(uM,v).a;
  vec4 s=texture2D(uS,q)*uSk*uS0;
  gl_FragColor=c+s*(1.-c.a);
}`;

export type Breather = {
  // mask: platno sa maskom razlivanja boje (alfa), ili null = cela slika; sk: providnost skice
  draw: (mask: HTMLCanvasElement | null, sk: number, t: number) => void;
  breathes: boolean;
};

function tex(gl: WebGLRenderingContext, unit: number) {
  const t = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  return t;
}

// Vraća null ako WebGL nije dostupan (tada se crtež crta kao pre, bez disanja).
export function makeBreather(
  cv: HTMLCanvasElement,
  name: string,
  color: HTMLImageElement,
  sketch: HTMLImageElement | null,
  crop = 1,
): Breather | null {
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const pr = gl.createProgram()!;
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const U = (n: string) => gl.getUniformLocation(pr, n);
  const T = { C: tex(gl, 0), S: tex(gl, 1), W: tex(gl, 2), M: tex(gl, 3) };
  gl.uniform1i(U('uC'), 0);
  gl.uniform1i(U('uS'), 1);
  gl.uniform1i(U('uW'), 2);
  gl.uniform1i(U('uM'), 3);
  gl.uniform1f(U('uCrop'), crop);
  const anchor = BREATH[name];
  gl.uniform2f(U('uA'), anchor ? anchor[0] : 0.5, anchor ? anchor[1] : 1);
  // dok se mapa lika ne učita, težina je 0 (crna) = nema pomeranja
  gl.activeTexture(gl.TEXTURE2);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  const up = (unit: number, t: WebGLTexture, src: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  };
  let haveC = false, haveS = false;
  let lastArgs: [HTMLCanvasElement | null, number, number] | null = null;
  const again = () => { if (lastArgs) api.draw(...lastArgs); };
  const when = (img: HTMLImageElement, f: () => void) => {
    if (img.complete && img.naturalWidth) f();
    else img.addEventListener('load', f, { once: true });
  };
  when(color, () => { up(0, T.C, color); haveC = true; again(); });
  if (sketch) when(sketch, () => { up(1, T.S, sketch); haveS = true; again(); });
  if (anchor) {
    const w = new Image();
    w.src = `/vizuali/art/${name}-w.png`;
    when(w, () => { up(2, T.W, w); again(); });
  }
  // svaki lik diše u svom ritmu, da ne dišu svi u isti mah
  const phase = [...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7;
  // softversko crtanje (bez grafičke kartice) je sporo: tada nema disanja, samo mirna slika
  let slowGpu = false;
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const ren = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    slowGpu = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(ren);
  } catch {}
  const reduce = slowGpu || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastMask: HTMLCanvasElement | null | undefined;
  let maskV = -1;

  const api: Breather = {
    breathes: !!anchor && !reduce,
    draw(mask, sk, t) {
      lastArgs = [mask, sk, t];
      const r = cv.getBoundingClientRect();
      if (!r.width) return;
      // crtež je slikan, pa ne treba puna oštrina ekrana; manje piksela = brže
      const dpr = Math.min(1.25, window.devicePixelRatio || 1);
      const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      gl.viewport(0, 0, W, H);
      if (mask) {
        const v = Number(mask.dataset.v || 0);
        if (mask !== lastMask || v !== maskV) { up(3, T.M, mask); maskV = v; }
      } else if (lastMask !== null) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, T.M);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      }
      lastMask = mask;
      const amp = anchor && !reduce ? 0.5 - 0.5 * Math.cos(((t + phase) / PERIOD) * Math.PI * 2) : 0;
      gl.uniform1f(U('uAmp'), amp);
      gl.uniform1f(U('uSk'), sk);
      gl.uniform1f(U('uS0'), haveS ? 1 : 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!haveC && !haveS) return;
      if (!haveC) {
        // bez boje: samo skica
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, T.M);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
        lastMask = undefined;
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
  return api;
}
