// Klondike's pond as real water (Jack's picks 2026-12-09: "Real water, inked"). The
// surface is a wave simulation on a coarse grid (a cell every 4 px) that every touch
// disturbs: a tap drops a train of rings (bigger for a quick tap), a finger drawn through
// it leaves a V-shaped wake, a finger held still makes a dimple and slow rings, koi near the
// surface leave wakes of their own. Waves spread, cross and add up as water's do.
//
// It is drawn twice with WebGL. Under the koi: the painted floor of the pond, bent by the
// waves as light is through water (refraction). Over the koi: the light on the surface,
// glints of the sun or moon where a wave catches it, the sky's sheen on the slopes, shade in
// the troughs, and a faint brushed ink line along each crest, so it still looks painted,
// like the cards. A koi under a passing wave wobbles with it (pond.js asks `slope()`).
//
// Where WebGL is missing, or the phone is too slow for it, the pond keeps its drawn rings
// (pond.js, ring()).

const CELL = 4;
const LOOK = { bend: 0.55, glint: 0.5, ink: 0.45, last: 0.55, tap: 0.6, wake: 0.6 };   // Jack's sliders (55, 50, 45, 55, 60, 60)

// How the water is drawn, so it can sit with the painted cards, koi and pads (Jack,
// 2026-12-09: "the game no longer has a consistent artistic appearance"). These are the
// dials of the looks page; the defaults are Jack's pick.
//   tones: 0 smooth light, or that many flat washes; brush: 0 sunlit glints, 1 brushed
//   white marks; glintTint: the glints' color; ink, inkW (line width), inkDay/inkNight;
//   caustics: light gathered by the waves on the floor and the koi; sheen: the sky on the
//   slopes; padLight: pads lit by the water's light; padShadow: their shadows on the floor.
// Jack's pick on the looks page (2026-12-09): "One shared light and ink", as offered:
// two washes, brushed glints (45), card ink (50, fine 60), light gathered by the waves 30,
// sky sheen 30, bend 45, pads lit 60, pad shadows 65.
export const STYLE = {
  tones: 2, brush: 1, glint: 0.45, glintTint: [1, 1, 1], ink: 0.5, inkW: 0.7,
  inkDay: [0.11, 0.16, 0.36], inkNight: [0.82, 0.86, 0.95], caustics: 0.3, sheen: 0.6, bend: 0.45,
  padLight: 0.6, padShadow: 1.51,
};
export function setStyle(o) { Object.assign(STYLE, o); }

const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}';
const COMMON = `precision mediump float;varying vec2 uv;uniform sampler2D hm;uniform vec2 px;uniform float tones;
float Q(float v){if(tones<.5)return v;float x=v*tones;return (floor(x)+smoothstep(.4,.6,fract(x)))/tones;}
float H(vec2 q){return texture2D(hm,q).r-.5;}
vec3 N(out float h,out float g){h=H(uv);float dx=H(uv+vec2(px.x,0.))-H(uv-vec2(px.x,0.)),dy=H(uv+vec2(0.,px.y))-H(uv-vec2(0.,px.y));g=length(vec2(dx,dy));return normalize(vec3(-dx*14.,-dy*14.,1.));}`;
// the floor, bent: the painting covers the board from the bottom (as the CSS does)
const FLOOR = COMMON + `uniform sampler2D bg;uniform vec2 size,org;uniform float k,bend;
void main(){float h,g;vec3 n=N(h,g);vec2 p=uv*size+n.xy*bend*26.;vec2 q=(p-org)/k/vec2(780.,1700.);
vec3 L=normalize(vec3(-.45,-.6,.66));float sh=(dot(n,L)-L.z)*.8;sh=tones>.5?sign(sh)*Q(min(1.,abs(sh)*3.))/3.:sh;
vec3 c=texture2D(bg,clamp(q,0.,1.)).rgb*(1.+sh);gl_FragColor=vec4(c,1.);}`;
// the light on the surface, and the ink, over the koi (premultiplied)
const LIGHT = COMMON + `uniform float glint,ink,inkW,night,bloom,brush,caust,sheenK;uniform vec2 bat;uniform vec2 size;uniform vec3 inkc,tint;
float hash(float n){return fract(sin(n)*43758.5);}
void main(){float h,g;vec3 n=N(h,g);vec3 L=normalize(vec3(-.45,-.6,.66));
float lit=dot(n,L)-L.z;vec3 R=reflect(-L,n);float s=pow(max(0.,R.z),220.)*glint*2.2;
vec2 p=uv*size;float row=floor(p.y/3.5),d=fract(p.x/(16.+8.*hash(row))+hash(row+7.));
float ry=fract(p.y/3.5);float bs=smoothstep(.15,.35,pow(max(0.,R.z),60.)*glint*2.)*smoothstep(0.,.08,d)*smoothstep(.7,.55,d)*smoothstep(0.,.35,ry)*smoothstep(1.,.65,ry);
s=mix(s,bs*.9,brush);
float b=bloom*exp(-dot((uv-bat)*size,(uv-bat)*size)/1800.);
float sheen=clamp((1.-n.z)*3.*(.4+glint),0.,.2)*(night>.5?.5:1.)*sheenK;
float lap=H(uv+vec2(px.x,0.))+H(uv-vec2(px.x,0.))+H(uv+vec2(0.,px.y))+H(uv-vec2(0.,px.y))-4.*h;
float ca=clamp(-lap*60.,0.,1.)*caust;
float hl=Q(clamp(max(0.,lit)*.35+sheen*.5+ca*.35,0.,1.))+clamp(s*(1.+b*3.)+b*.25,0.,1.);
float dk=Q(clamp(max(0.,-lit)*.35,0.,.25)*(night>.5?.5:1.)*4.)/4.;
float line=(1.-smoothstep(.12*inkW,.45*inkW,abs(h-.025)/(g*.5+1e-5)))*smoothstep(.005,.025,g)*ink*.75;
vec3 sky=(night>.5?vec3(.75,.8,.95):vec3(1.,.99,.95))*tint;hl=clamp(hl,0.,1.);
float a=clamp(hl+dk+line,0.,1.);gl_FragColor=vec4(sky*hl+inkc*line,a);}`;

export class PondWater {
  static make(pond) {
    try { const w = new PondWater(pond); return w.ok ? w : null; } catch (e) { return null; }
  }

  constructor(pond) {
    this.pond = pond;
    this.floor = document.createElement('canvas'); this.floor.className = 'pond-gl';
    this.light = document.createElement('canvas'); this.light.className = 'pond-gl pond-gl-light';
    const opt = { premultipliedAlpha: true, antialias: false, alpha: true };
    this.g1 = this.floor.getContext('webgl', { ...opt, alpha: false });
    this.g2 = this.light.getContext('webgl', opt);
    if (!this.g1 || !this.g2) return;
    this.p1 = this.prog(this.g1, FLOOR, ['hm', 'bg', 'px', 'size', 'org', 'k', 'bend', 'tones']);
    this.p2 = this.prog(this.g2, LIGHT, ['hm', 'px', 'glint', 'ink', 'inkW', 'night', 'bloom', 'bat', 'size', 'tones', 'brush', 'caust', 'sheenK', 'inkc', 'tint']);
    this.t1 = this.tex(this.g1); this.b1 = this.tex(this.g1); this.t2 = this.tex(this.g2);
    this.night = null; this.img = null; this.loaded = false;
    this.blooms = [];
    this.ok = true;
  }

  prog(gl, fs, names) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(p);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; for (const n of names) U[n] = gl.getUniformLocation(p, n);
    if (U.hm) gl.uniform1i(U.hm, 0); if (U.bg) gl.uniform1i(U.bg, 1);
    return U;
  }

  tex(gl) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // Into the pond's layers: the floor under the koi, the light over them.
  mount(water, koiLayer) {
    water.insertBefore(this.floor, water.firstChild);
    koiLayer.after(this.light);
    water.classList.add('pond-real');
  }

  unmount() {
    this.floor.remove(); this.light.remove();
    this.pond.water.classList.remove('pond-real');
    for (const gl of [this.g1, this.g2]) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  }

  size(W, H) {
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H;
    // (the floor at the screen's own sharpness, as the painting behind it; the light, soft
    // anyway, at less, so the phone has less to draw)
    const d = Math.min(2, window.devicePixelRatio || 1), dl = Math.min(1.25, d);
    this.floor.width = Math.round(W * d); this.floor.height = Math.round(H * d);
    this.light.width = Math.round(W * dl); this.light.height = Math.round(H * dl);
    this.g1.viewport(0, 0, this.floor.width, this.floor.height); this.g2.viewport(0, 0, this.light.width, this.light.height);
    const gw = Math.max(8, Math.ceil(W / CELL) + 2), gh = Math.max(8, Math.ceil(H / CELL) + 2);
    const a = new Float32Array(gw * gh), b = new Float32Array(gw * gh);
    // keep what was moving, where it can be
    if (this.h1) for (let y = 0; y < Math.min(gh, this.gh); y++) for (let x = 0; x < Math.min(gw, this.gw); x++) { a[y * gw + x] = this.h0[y * this.gw + x]; b[y * gw + x] = this.h1[y * this.gw + x]; }
    this.gw = gw; this.gh = gh; this.h0 = a; this.h1 = b; this.bytes = new Uint8Array(gw * gh);
  }

  // The painting of the pond's floor, day or night (the same files the CSS uses).
  paint(night) {
    if (night === this.night) return;
    this.night = night; this.loaded = false;
    const img = this.img = new Image();
    img.onload = () => {
      if (this.img !== img) return;
      const gl = this.g1; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.b1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      this.loaded = true;
    };
    img.src = new URL('assets/img/pond/water-' + (night ? 'night' : 'day') + '.webp', document.baseURI).href;
  }

  // A soft dent in the water at (x, y), `r` cells wide.
  poke(x, y, r, amt) {
    if (!this.h1) return;
    this.calm = false;
    const gx = x / CELL + 1, gy = y / CELL + 1, R = Math.ceil(r * 2), gw = this.gw, h = this.h1;
    for (let j = Math.max(1, Math.floor(gy - R)); j < Math.min(this.gh - 1, gy + R); j++) for (let i = Math.max(1, Math.floor(gx - R)); i < Math.min(gw - 1, gx + R); i++) {
      const d2 = ((i - gx) ** 2 + (j - gy) ** 2) / (r * r);
      if (d2 < 4) h[j * gw + i] -= amt * Math.exp(-d2 * 1.5);
    }
  }

  // A drop: a train of rings. `s` 0 to 1 (a slow touch to a quick, firm tap).
  drop(x, y, s = 0.6, kind = '') {
    const k = kind === 'faint' || kind === 'rain' || kind === 'wake' || kind === 'trace' ? 0.35 : kind === 'win' || kind === 'surface' ? 1.4 : 1;
    const amt = 0.55 * k * (0.45 + s) * LOOK.tap / 0.6, r = 1.8 + 1.1 * s * Math.min(k, 1.2);
    this.poke(x, y, r, amt);
    if (k >= 1) setTimeout(() => this.poke(x, y, 1.3, -0.6 * amt * 0.7), 90);
  }

  // A finger drawn from (x0, y0) to (x1, y1) at `speed` px a second: the water parts
  // before it and closes behind, so a wake opens out in a V.
  stroke(x0, y0, x1, y1, speed) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 4)), amt = 0.22 * (LOOK.wake / 0.6) * (0.5 + Math.min(1, speed / 900));
    for (let i = 0; i < n; i++) this.poke(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1.8, amt);
  }

  // How the surface slopes at a point (for a koi to wobble under it), in px.
  slope(x, y) {
    if (!this.h1) return [0, 0];
    const gw = this.gw, i = Math.max(1, Math.min(gw - 2, Math.round(x / CELL + 1))), j = Math.max(1, Math.min(this.gh - 2, Math.round(y / CELL + 1))), h = this.h1, c = j * gw + i;
    return [(h[c + 1] - h[c - 1]) * 6, (h[c + gw] - h[c - gw]) * 6];
  }

  // How brightly the water's light falls on a thing floating at (x, y): 1 is even light.
  lightAt(x, y) {
    const [sx, sy] = this.slope(x, y), v = (-sx * 0.45 - sy * 0.6) * 0.25;
    const t = STYLE.tones > 0.5 ? Math.round(v * 3) / 3 : v;
    return 1 + Math.max(-0.35, Math.min(0.35, t)) * STYLE.padLight;
  }

  // A glint that blooms where a note lands, `delay` seconds from now.
  bloom(x, y, delay) { this.calm = false; this.blooms.push({ x, y, at: performance.now() / 1000 + delay }); }

  step(dt) {
    if (!this.h1 || this.calm) return;
    const damp = 0.955 + 0.04 * LOOK.last, gw = this.gw, gh = this.gh;
    for (let s = 0; s < 2; s++) {
      const a = this.h0, b = this.h1;
      for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) { const i = y * gw + x; a[i] = ((b[i - 1] + b[i + 1] + b[i - gw] + b[i + gw]) * 0.5 - a[i]) * damp; }
      this.h0 = b; this.h1 = a;
    }
    // the pond's banks are out of sight: waves fade into them instead of bouncing back
    const h = this.h1, E = 10;
    for (let e = 0; e < E; e++) {
      const m = 0.8 + 0.2 * e / E;
      for (let x = 0; x < gw; x++) { h[e * gw + x] *= m; h[(gh - 1 - e) * gw + x] *= m; }
      for (let y = 0; y < gh; y++) { h[y * gw + e] *= m; h[y * gw + gw - 1 - e] *= m; }
    }
    // still again: nothing left to draw, so the phone stops drawing it (the painting behind
    // shows the same still water) until the next touch
    let top = 0;
    for (let i = 0; i < h.length; i += 3) { const v = h[i] < 0 ? -h[i] : h[i]; if (v > top) top = v; }
    if (top < 0.006) { this.h0.fill(0); h.fill(0); this.calm = true; }
  }

  draw(night) {
    if (!this.h1) return;
    const t0 = performance.now() / 1000;
    if (this.calm && !this.blooms.some(b => t0 < b.at + 0.6)) {
      if (this.shown !== false) { this.floor.style.visibility = 'hidden'; this.light.style.visibility = 'hidden'; this.shown = false; }
      return;
    }
    if (this.shown === false) { this.light.style.visibility = ''; this.shown = true; }
    const h = this.h1, by = this.bytes;
    for (let i = 0; i < by.length; i++) { const v = 128 + h[i] * 60; by[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
    const t = performance.now() / 1000;
    this.blooms = this.blooms.filter(b => t < b.at + 0.6);
    const B = this.blooms.find(b => t >= b.at), bloom = B ? 1 - (t - B.at) / 0.6 : 0;
    // the floor: only once its painting is in (until then the CSS painting shows)
    this.floor.style.visibility = this.loaded ? '' : 'hidden';
    const px = [1 / this.gw, 1 / this.gh], uvOf = (x, y) => [(x / CELL + 1) / this.gw, (y / CELL + 1) / this.gh];
    if (this.loaded) {
      const gl = this.g1, U = this.p1;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t1); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, this.gw, this.gh, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, by);
      const W = this.W, H = this.H, k = Math.max(W / 780, H / 1700);
      // (the grid has a cell of margin each side: the floor's pixels are mapped to it)
      gl.uniform2f(U.px, px[0], px[1]); gl.uniform2f(U.size, this.gw * CELL, this.gh * CELL);
      gl.uniform2f(U.org, (W - 780 * k) / 2 + CELL, H - 1700 * k + CELL); gl.uniform1f(U.k, k); gl.uniform1f(U.bend, STYLE.bend / 0.55); gl.uniform1f(U.tones, STYLE.tones);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const gl = this.g2, U = this.p2;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t2); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, this.gw, this.gh, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, by);
    gl.uniform2f(U.px, px[0], px[1]); gl.uniform2f(U.size, this.gw * CELL, this.gh * CELL);
    gl.uniform1f(U.glint, STYLE.glint / 0.5); gl.uniform1f(U.ink, STYLE.ink / 0.45); gl.uniform1f(U.night, night ? 1 : 0);
    gl.uniform1f(U.inkW, STYLE.inkW); gl.uniform1f(U.tones, STYLE.tones); gl.uniform1f(U.brush, STYLE.brush); gl.uniform1f(U.caust, STYLE.caustics);
    gl.uniform1f(U.sheenK, STYLE.sheen); gl.uniform3fv(U.inkc, night ? STYLE.inkNight : STYLE.inkDay); gl.uniform3fv(U.tint, STYLE.glintTint);
    gl.uniform1f(U.bloom, bloom); const ba = B ? uvOf(B.x, B.y) : [0, 0]; gl.uniform2f(U.bat, ba[0], ba[1]);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
