// Whale, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-whale",
  start(root, env) {
"use strict";
// the engine thinks it owns a page: give it a small one
const real = root.ownerDocument;
const view = { w: env.width, h: env.height, dpr: env.dpr };
const makeLayer = (css) => {
  const c = real.createElement("canvas");
  c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;" + css;
  root.append(c);
  return c;
};
const layers = { world: makeLayer(""), bokeh: makeLayer("filter:blur(10px);opacity:.6;") };
const document = { getElementById: (id) => layers[id] || real.createElement("div"), createElement: (tag) => real.createElement(tag) };
const window = {
  get innerWidth() {
    return view.w;
  },
  get innerHeight() {
    return view.h;
  },
  get devicePixelRatio() {
    return view.dpr;
  },
  matchMedia: (q) => real.defaultView.matchMedia(q),
};

// ---------- small math helpers ----------
const TAU = Math.PI * 2;

const sq = (x) => x * x;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

const lerp = (a, b, t) => a + (b - a) * t;

const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const ell = (u, v, cu, cv, ru, rv) => sq((u - cu) / ru) + sq((v - cv) / rv);

const angleDiff = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

function hash2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function vnoise(x, y, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

const hypot2 = (x, y) => Math.sqrt(x * x + y * y);

// ---------- sampler output (reused to avoid allocations) ----------
const out = { r: 0, g: 0, b: 0, a: 1, ch: null, shine: 0 };

function hit(c, a = 1, shine = 0, k = 1) {
  out.r = c[0] * k;
  out.g = c[1] * k;
  out.b = c[2] * k;
  out.a = a;
  out.ch = null;
  out.shine = shine;
  return true;
}

// mixed colours straight into `out`, without building an intermediate array
function hitMix(c1, c2, t, a = 1, shine = 0, k = 1) {
  out.r = lerp(c1[0], c2[0], t) * k;
  out.g = lerp(c1[1], c2[1], t) * k;
  out.b = lerp(c1[2], c2[2], t) * k;
  out.a = a;
  out.ch = null;
  out.shine = shine;
  return true;
}

const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

const mixInto = (o, c1, c2, t) => {
  o[0] = lerp(c1[0], c2[0], t);
  o[1] = lerp(c1[1], c2[1], t);
  o[2] = lerp(c1[2], c2[2], t);
  return o;
};

const WHITE = [240, 244, 255];

const ANIMALS = [
  {
    id: "whale",
    label: "Whale",
    swatch: [88, 148, 224],
    side: true,
    tilt: 0.2,
    scale: 2.05,
    radius: 27,
    extent: 25,
    noBokeh: true,
    count: 2,
    speed: 1.1,
    turn: 0.22,
    phaseRate: 0.68,
    mode: "flow",
    direction: 90,
    spread: 0.06,
    zRange: [0.62, 1],
    keepInView: true,
    trail: { chars: "~·°", color: [130, 214, 248], life: 2.4, at: [[-20, 0]] },
    variants: [
      { back: [44, 66, 96], mid: [74, 104, 138], belly: [214, 230, 240], dark: [16, 26, 44], rim: [150, 214, 236] },
      { back: [38, 74, 92], mid: [66, 116, 132], belly: [206, 234, 234], dark: [12, 30, 42], rim: [142, 232, 226] },
      { back: [58, 62, 98], mid: [92, 98, 142], belly: [220, 222, 242], dark: [22, 24, 46], rim: [178, 190, 246] },
    ],
    prep(e, sway, t) {
      sunOn(e, t);
      // slow, powerful strokes of the tail, with long glides in between
      e.stroke = 0.7 + 0.3 * Math.sin(t * 0.21 + e.seed);
      e.finWave = Math.sin(e.phase * 0.5 + 0.6);
      e.fluke = 0.62 + 0.3 * Math.sin(e.phase - 1.1); // how much of the flukes we see
      e.time = t;
      const sg = e.songAt === undefined ? 99 : t - e.songAt;
      e.song = sg < 0.3 ? sg / 0.3 : Math.exp(-(sg - 0.3) / 2.8);
      if (e.song < 0.01) e.song = 0;
      e.speedMod = 0.85 + 0.25 * Math.max(0, Math.sin(e.phase)) + 0.14 * e.song;
    },
    sample(e) {
      if (!this.shape(e)) return false;
      // the back takes the light, the belly keeps the blue of the deep
      const k = 0.78 + 0.46 * e.sun - 0.02 * Math.max(0, SCRATCH_F[1]);
      out.r *= k * 0.96;
      out.g *= k;
      out.b *= k * 1.03;
      return true;
    },
    shape(e) {
      const u = SCRATCH_F[0];
      const v = SCRATCH_F[1];
      if (u > 14.6 || u < -24.5 || v > 14 || v < -8.5) return false;
      const P = e.pal;
      const sg = e.song;
      // the stroke travels down the back and grows toward the tail
      const q = u < 3 ? (3 - u) / 21 : 0;
      const w = v - 2.7 * e.stroke * Math.sin(e.phase - q * 1.7) * q * q;
      const near = whaleFlipper(e, P, u, v, 0);
      if (near) return near;
      // broad flukes in perspective: the near lobe hangs lower and looks bigger
      if (u < -16.2) {
        const low = w > 0;
        const r = (low ? w : -w) / ((low ? 6.6 : 5.2) * e.fluke);
        if (r < 1) {
          const lead = -16.4 - 4.9 * Math.pow(r, 1.3);
          const trail = -20.3 - 2.2 * Math.sqrt(r) + 1.5 * Math.exp(-r * r * 60) + 0.16 * Math.sin(r * 30);
          if (u < lead && u > trail) {
            if (lead - u < 0.34) return hit(P.rim, 1, 0, low ? 0.72 : 0.9);
            const m = vnoise(u * 0.9 + 40, r * 6, e.seed & 255);
            if (low && m > 0.62) return hit(P.belly, 1, 0, 0.62);
            return hitMix(P.back, P.mid, low ? 0.25 : 0.65, 1, 0.02, 0.92 + 0.15 * sg);
          }
        }
      }
      // the body between its two outlines
      if (u < 14 && u > -17.9) {
        const x = (14 - u) * 4;
        const i = x | 0;
        const f = x - i;
        const top = WHALE_TOP[i] + (WHALE_TOP[i + 1] - WHALE_TOP[i]) * f;
        const bot = WHALE_BOT[i] + (WHALE_BOT[i + 1] - WHALE_BOT[i]) * f;
        if (w > top && w < bot) {
          const h = (w - top) / (bot - top); // 0 back .. 1 belly
          // the jaw: nearly straight, then dropping behind the eye
          const jaw = u > 5.2 ? 0.75 + 0.05 * (14 - u) + (u < 7.4 ? sq(7.4 - u) * 0.34 : 0) : 99;
          if (ell(u, w, 5.0, 1.0, 0.44, 0.34) < 1) return ell(u, w, 5.14, 0.9, 0.15, 0.13) < 1 ? hit(WHITE) : hit(WHALE_EYE);
          if (ell(u, w, 5.0, 1.0, 0.85, 0.66) < 1) return hit(P.back, 1, 0, 0.72);
          if (Math.abs(w - jaw) < 0.17) return hit(P.dark, 1, 0, 1);
          const n = vnoise(u * 0.55 + 30, w * 0.7 + 30, e.seed & 511);
          const fine = vnoise(u * 2.1 + 9, w * 2.1 + 9, 77);
          // white throat with long pleats, running from the chin to the navel
          const edge = u > 5.2 ? jaw : 2.1 + 0.12 * (5.2 - u) + (n - 0.5) * 1.7;
          if (w > edge && u > -9.5) {
            const pl = ((w - edge * 0.35) / Math.max(0.6, bot - edge * 0.35)) * 8;
            const groove = u > -3.5 + n * 2 && pl - Math.floor(pl) < 0.26;
            const lit = (1.02 - 0.42 * smooth(0.55, 1, h)) * (groove ? 0.6 : 1);
            return sg > 0 ? hitMix(P.belly, WHALE_SONG_CORE, sg * 0.4, 1, 0.01, lit) : hit(P.belly, 1, 0.01, lit);
          }
          // knobs on the snout and lower lip, each with its little highlight
          if (u > 7 && u < 13.4) {
            const kx = u * 0.8 + (w > top + 0.95 ? 0.5 : 0);
            const kf = kx - Math.floor(kx) - 0.5;
            const ky = w > top + 0.95 ? w - top - 1.35 : w - top - 0.5;
            if (kf * kf + ky * ky * 1.5 < 0.055) return hit(P.rim, 1, 0, 0.86);
          }
          // light from the surface rests on the back and wanders over it
          if (w - top < 0.3) return hit(P.rim, 1, 0, u > -15 ? 0.95 : 0.7);
          const net = h < 0.4 ? caustics(u * 0.42, w * 0.55, e.time * 1.4, 23) * (1 - h * 2.5) : 0;
          if (net > 0.12) return hitMix(P.mid, P.rim, net * 0.75, 1, 0.01, 1);
          if (fine > 0.87 && u < 6) return hit(P.mid, 1, 0, 1.2); // old scars
          return hitMix(P.mid, P.back, clamp(h * 2 + (n - 0.5) * 0.7, 0, 1), 1, 0.02, (h > 0.75 ? 0.74 : 1) + 0.2 * sg);
        }
      }
      // the far flipper, half lost in the blue
      return whaleFlipper(e, P, u, v, 1);
    },
    // tap: the nearest whale sings and lets out a burst of bubbles; the other one answers
    onTap(x, y, t) {
      const e = nearestAnimal(x, y);
      const sx = e ? e.x + Math.cos(spriteAngle(e)) * 7 * scaleFor(e) * R.cell : x;
      const sy = e ? e.y - 4 * scaleFor(e) * R.cell : y;
      whaleSongs.push({ x: sx, y: sy, born: t, until: t + 5.8, echoed: new Set() });
      if (whaleSongs.length > 3) whaleSongs.shift();
      if (e) {
        e.songAt = t;
        // a burst of air from the blowhole, racing up toward the light
        const p = spritePoint(e, 6.4, -2.6);
        for (let q = 0; q < 34; q++) {
          spark(p.x + rand(-1.6, 1.6) * R.px, p.y - rand(0, 2) * R.px, {
            vx: rand(-9, 9) * R.dpr,
            vy: -rand(24, 92) * R.dpr,
            wob: 16 * R.dpr,
            drag: 0.8,
            life: rand(1.8, 4),
            ch: "°oO°",
            c: WHALE_SONG_CORE,
            a: rand(0.5, 0.95),
          });
        }
      }
    },
    tick(t) {
      for (let q = whaleSongs.length - 1; q >= 0; q--) {
        const ws = whaleSongs[q];
        if (t > ws.until) {
          whaleSongs.splice(q, 1);
          continue;
        }
        const r = (t - ws.born) * 145 * R.dpr;
        for (const o of liveAnimals()) {
          if (ws.echoed.has(o) || hypot2(o.x - ws.x, o.y - ws.y) > r) continue;
          ws.echoed.add(o);
          o.songAt = t;
        }
      }
    },
    over(t) {
      // the song: slow rings of light, each with its own ripple of notes
      for (const ws of whaleSongs) {
        const age = t - ws.born;
        const left = clamp((ws.until - t) / 1.8, 0, 1);
        for (let ring = 0; ring < 4; ring++) {
          const ra = age - ring * 0.5;
          if (ra <= 0) continue;
          const r = (2 + ra * 13) * R.px;
          const a = left * Math.exp(-ra / 2.4) * (1 - ring * 0.16);
          if (a < 0.03) continue;
          fxRing(ws.x, ws.y, r, 2.6, WHALE_SONG_DEEP, 0.42 * a);
          fxRing(ws.x, ws.y, r, 0.65, ring ? WHALE_SONG : WHALE_SONG_CORE, 0.7 * a);
          const n = Math.max(8, Math.ceil((TAU * r) / (R.px * 5)));
          for (let q = 0; q < n; q++) {
            const ang = (q / n) * TAU + ring;
            const w = r + Math.sin(ang * 6 + ra * 4) * 0.9 * R.px;
            glyphCell(((ws.x + Math.cos(ang) * w) / R.cell) | 0, ((ws.y + Math.sin(ang) * w) / R.cell) | 0, "♪~°·"[(q + ring) % 4], WHALE_SONG_CORE, a, true);
          }
        }
      }
    },
    reset() {
      whaleSongs.length = 0;
    },
    steer(e, t, dt) {
      // each keeps to its own depth, so they never swim through one another
      const k = scaleFor(e) * R.cell;
      const all = liveAnimals();
      const n = all.length;
      const lane = R.H * (n < 2 ? 0.5 : lerp(0.27, 0.74, all.indexOf(e) / (n - 1)));
      const off = lane + Math.sin(t * 0.07 + e.seed) * R.H * 0.04 - e.y;
      if (e.lane !== n) {
        // just arrived: straight to its depth
        if (e.lane === undefined) e.y += off;
        e.lane = n;
      } else e.y += clamp(off * 0.12, -4 * k, 4 * k) * dt;
      return false;
    },
  },
  ];

const whaleSongs = [];

 // { x, y, born, until, echoed }
const WHALE_EYE = [18, 22, 34];

const WHALE_SONG = [110, 224, 255];

const WHALE_SONG_CORE = [224, 250, 255];

const WHALE_SONG_DEEP = [40, 110, 230];

// a humpback's outline from the snout (u = 14) to the tail, every quarter unit
function whaleLine(pts) {
  const n = 132;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = 14 - i / 4;
    let q = 0;
    while (q < pts.length - 2 && u < pts[q + 1][0]) q++;
    const [u1, v1] = pts[q];
    const [u2, v2] = pts[q + 1];
    const [u0, v0] = pts[Math.max(0, q - 1)];
    const [u3, v3] = pts[Math.min(pts.length - 1, q + 2)];
    const t = clamp((u - u1) / (u2 - u1), 0, 1);
    const m1 = ((v2 - v0) / (u2 - u0 || 1)) * (u2 - u1);
    const m2 = ((v3 - v1) / (u3 - u1 || 1)) * (u2 - u1);
    out[i] = (2 * t * t * t - 3 * t * t + 1) * v1 + (t * t * t - 2 * t * t + t) * m1 + (3 * t * t - 2 * t * t * t) * v2 + (t * t * t - t * t) * m2;
  }
  return out;
}

const WHALE_TOP = whaleLine([[14, 0.7], [13.4, 0], [11, -0.75], [8, -1.45], [6.6, -2.2], [4, -2.75], [0, -3.25], [-4, -2.95], [-5.6, -2.75], [-7.2, -4.1], [-7.9, -4], [-8.3, -2.35], [-10, -1.85], [-13, -1.05], [-16, -0.62], [-18, -0.7]]);

const WHALE_BOT = whaleLine([[14, 0.75], [13.4, 1.7], [11, 3.1], [8, 4.15], [4, 4.6], [0, 4.2], [-4, 3.1], [-8, 2.05], [-12, 1.2], [-16, 0.68], [-18, 0.75]]);

// the humpback's huge knobbly flippers, a third of its length
function whaleFlipper(e, P, u, v, far) {
  const x = u - (far ? 4.2 : 3.4);
  const y = v - (far ? 2.6 : 2.5);
  const L = far ? 8.6 : 11.4;
  if (y < -1.6 || y > L + 1 || x > 4 || x < -L - 1) return false;
  const a = (far ? 0.35 : 0.72) + 0.3 * (far ? -e.finWave : e.finWave);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const p = (y * c - x * s) / L; // along the flipper
  if (p < 0 || p > 1) return false;
  const bend = 1.5 * Math.sin(Math.PI * p * 0.9);
  const d = x * c + y * s - bend; // across it, + is the front edge
  const w = lerp(1.35, 0.62, p) * Math.min(1, 0.55 + p * 4) * (p > 0.86 ? Math.sqrt(Math.max(0, 1 - sq((p - 0.86) / 0.14))) : 1);
  const front = w + 0.2 * Math.abs(Math.sin(p * 17));
  if (d > front || d < -w) return false;
  if (far) return hit(P.back, 1, 0, d > front - 0.3 ? 0.85 : 0.5);
  if (d > front - 0.36 && p > 0.12) return hit(WHITE, 1, 0, 0.9);
  const n = vnoise(p * 9 + 5, d * 1.3 + 5, e.seed & 255);
  if (n + p * 0.35 > 0.62) return hit(P.belly, 1, 0, 0.86);
  return hit(P.mid, 1, 0, d < -w + 0.4 ? 0.66 : 0.9);
}

const ANIMAL_BY_ID = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));

function defaultTune() {
  return Object.fromEntries(ANIMALS.map((a) => [a.id, { direction: a.direction, spread: a.spread }]));
}

const DEFAULTS = {
  animal: "butterflies",
  clock24: false,
  density: 1,
  speed: 1,
  size: 1,
  depth: 0.6,
  sway: 0.5,
  cell: 6,
  trails: true,
  bokeh: true,
  scenery: true,
  daylight: true,
  random: false,
  reach: 220,
  scare: 1,
  tune: defaultTune(),
  tuneVersion: 2,
  look: 2,
};

let settings = structuredClone(DEFAULTS);

const world = document.getElementById("world");

const bokehCanvas = document.getElementById("bokeh");

const ctx = world.getContext("2d", { alpha: false });

const bctx = bokehCanvas.getContext("2d");

const BG = [0, 0, 0];

 // pure black: OLED screens switch those pixels off
const BG_PACKED = (255 << 24) | (BG[2] << 16) | (BG[1] << 8) | BG[0];

const BG_CSS = `rgb(${BG.join(",")})`;

const GRID_LINE = "rgba(0, 0, 0, 0.62)";

const UNIT = 9;

 // CSS pixels per design unit: sizes are designed on a 9px grid, however fine the cells are
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const R = {
  dpr: 1,
  W: 0,
  H: 0,
  cell: 9,
  u: 1, // cells per design unit
  px: 9, // pixels per design unit
  gp: 9, // pitch of the character grid, in pixels
  gcols: 0,
  grows: 0,
  gmap: null, // which character cells are taken in this frame
  gstamp: 0,
  glow: document.createElement("canvas"),
  glowCtx: null,
  cols: 0,
  rows: 0,
  line: 1,
  lo: document.createElement("canvas"),
  loCtx: null,
  img: null,
  buf: null,
  blo: document.createElement("canvas"),
  bloCtx: null,
  klo: document.createElement("canvas"), // background (far, blurred) animals
  kloCtx: null,
  kimg: null,
  kbuf: null,
  kblur: document.createElement("canvas"),
  kblurCtx: null,
  bimg: null,
  bbuf: null,
  overlay: document.createElement("canvas"),
  occ: null,
  tLife: null,
  tChar: null,
  tCol: null,
  font: "",
};

R.loCtx = R.lo.getContext("2d");

R.bloCtx = R.blo.getContext("2d");

R.kloCtx = R.klo.getContext("2d");

R.kblurCtx = R.kblur.getContext("2d");

R.glowCtx = R.glow.getContext("2d");

function resize() {
  R.dpr = window.devicePixelRatio || 1;
  R.W = Math.round(window.innerWidth * R.dpr);
  R.H = Math.round(window.innerHeight * R.dpr);
  R.cell = Math.max(3, Math.round(settings.cell * R.dpr));
  R.px = UNIT * R.dpr;
  R.u = R.px / R.cell;
  // characters keep a readable size: they sit on their own, coarser grid
  R.gp = Math.max(R.cell, Math.round(UNIT * R.dpr));
  R.gcols = Math.ceil(R.W / R.gp) + 1;
  R.grows = Math.ceil(R.H / R.gp) + 1;
  R.gmap = new Uint32Array(R.gcols * R.grows);
  R.gstamp = 0;
  R.line = Math.max(1, Math.round(R.dpr));
  R.cols = Math.ceil(R.W / R.cell) + 1;
  R.rows = Math.ceil(R.H / R.cell) + 1;

  for (const c of [world, bokehCanvas]) {
    c.width = R.W;
    c.height = R.H;
  }

  R.lo.width = R.blo.width = R.klo.width = R.kblur.width = R.cols;
  R.lo.height = R.blo.height = R.klo.height = R.kblur.height = R.rows;
  R.glow.width = Math.ceil(R.cols / 3);
  R.glow.height = Math.ceil(R.rows / 3);
  R.kimg = R.kloCtx.createImageData(R.cols, R.rows);
  R.kbuf = new Uint32Array(R.kimg.data.buffer);
  R.img = R.loCtx.createImageData(R.cols, R.rows);
  R.buf = new Uint32Array(R.img.data.buffer);
  R.bimg = R.bloCtx.createImageData(R.cols, R.rows);
  R.bbuf = new Uint32Array(R.bimg.data.buffer);

  const n = R.cols * R.rows;
  R.occ = new Int16Array(n);
  R.tLife = new Float32Array(n);
  R.tChar = new Uint8Array(n);
  R.tCol = new Uint8Array(n * 3);

  R.font = `600 ${Math.round(R.gp * 1.06)}px "Geist Mono", ui-monospace, monospace`;
  drawOverlay();
}

function drawOverlay() {
  const o = R.overlay;
  o.width = R.W;
  o.height = R.H;
  const g = o.getContext("2d");
  g.clearRect(0, 0, R.W, R.H);
  g.fillStyle = GRID_LINE;
  for (let i = 0; i <= R.cols; i++) g.fillRect(i * R.cell, 0, R.line, R.H);
  for (let j = 0; j <= R.rows; j++) g.fillRect(0, j * R.cell, R.W, R.line);
  const rg = g.createRadialGradient(R.W / 2, R.H * 0.45, Math.min(R.W, R.H) * 0.2, R.W / 2, R.H * 0.5, Math.hypot(R.W, R.H) * 0.62);
  rg.addColorStop(0, "rgba(0,0,0,0)");
  rg.addColorStop(1, "rgba(0,0,0,0.3)");
  g.fillStyle = rg;
  g.fillRect(0, 0, R.W, R.H);
}

let entities = [];

let bokehs = [];

let seedCounter = 1;

let simTime = 0;

let current = DEFAULTS.animal;

 // the animal shown in this tab (can differ from the saved pick in random mode)
const pointer = { x: -1e9, y: -1e9, active: false };

const foods = [];

 // koi pellets: { x, y, vx, vy, age, life, tint }
const ripples = [];

 // tap feedback: { x, y, age, dur, maxR, chars, color }
function scaleFor(e) {
  const far = 1 - settings.depth * 0.62;
  const depth = far + (1.12 - far) * e.z;
  return R.u * settings.size * (e.A.scale || 1) * depth * (e.bokeh ? (e.back ? 0.62 : 1.7) : 1);
}

// the kind that is least present on screen, so that they are never all the same
function dealVariant(A) {
  const n = A.variants.map(() => Math.random() * 0.9);
  for (const o of entities) if (o.A === A && !o.leaving) n[A.variants.indexOf(o.pal)]++;
  return A.variants[n.indexOf(Math.min(...n))];
}

function makeEntity(A, opts = {}) {
  const tune = settings.tune[A.id];
  const dirRad = ((tune.direction - 90) * Math.PI) / 180;
  const e = {
    A,
    x: opts.x ?? rand(0, R.W),
    y: opts.y ?? rand(0, R.H),
    z: opts.z ?? (A.zRange ? rand(A.zRange[0], A.zRange[1]) : Math.pow(Math.random(), 0.85)),
    seed: (seedCounter++ * 2654435761) >>> 16,
    pal: dealVariant(A),
    phase: rand(0, TAU),
    rateMul: rand(0.85, 1.15),
    speedMul: rand(0.75, 1.25),
    baseOff: rand(-1, 1),
    heading: 0,
    target: 0,
    retargetAt: 0,
    fade: opts.fade ?? 0,
    leaving: false,
    bokeh: !!opts.bokeh,
    back: !!opts.back,
    speedMod: 1,
    phaseMod: 1,
    lastTrail: -1,
    trailFlip: 0,
    scared: 0,
    scareX: 0,
    scareY: 0,
  };
  e.heading = e.target = dirRad + (A.mode === "flow" ? e.baseOff * Math.PI * tune.spread * 0.35 : rand(-1, 1) * Math.PI * tune.spread);
  e.face = Math.cos(e.heading) >= 0 ? 1 : -1;
  if (A.setup) A.setup(e);
  return e;
}

function desiredCount(A) {
  const area = (window.innerWidth * window.innerHeight) / (1440 * 900);
  if (A.empty) return 0;
  return Math.max(1, Math.round(A.count * settings.density * clamp(area, 0.35, 2.2)));
}

function syncPopulation(initial = false) {
  const A = ANIMAL_BY_ID[current];
  if (!scenes.some((s) => !s.leaving && s.id === current)) addScene(current, initial ? 1 : 0);
  const live = entities.filter((e) => !e.leaving && e.A === A);
  const want = desiredCount(A);
  if (live.length < want) {
    for (let i = live.length; i < want; i++) entities.push(makeEntity(A, { fade: initial ? 1 : 0 }));
  } else if (live.length > want) {
    live.slice(want).forEach((e) => (e.leaving = true));
  }
  const bWant = settings.bokeh && !reducedMotion.matches && !A.noBokeh ? 2 : 0;
  bokehs = bokehs.filter((b) => b.A === A || b.fade > 0);
  bokehs.forEach((b) => {
    if (b.A !== A) b.leaving = true;
  });
  const liveB = bokehs.filter((b) => !b.leaving);
  for (let i = liveB.length; i < bWant; i++) bokehs.push(makeEntity(A, { bokeh: true, back: !!A.backBokeh, z: A.backBokeh ? 0.2 : 1, fade: initial ? 1 : 0 }));
  liveB.slice(bWant).forEach((b) => (b.leaving = true));
}

const STEER = { dx: 0, dy: 0, boost: 1, turn: 1, crowd: 1 };

const HELD = 2;

 // returned by A.steer when the animal positioned itself
function updateFace(e, dt) {
  const c = Math.cos(e.heading);
  const want = c > 0.12 ? 1 : c < -0.12 ? -1 : Math.sign(e.face) || 1;
  e.face += clamp(want - e.face, -dt * 3.2, dt * 3.2);
}

function spriteAngle(e) {
  if (e.ang !== undefined) return e.ang; // set by an interaction (a hooked fish...)
  const A = e.A;
  if (A.upright) return -Math.PI / 2 + (e.tilt || 0);
  if (A.side) {
    const dir = e.face >= 0 ? 0 : Math.PI;
    return clamp(angleDiff(e.heading, dir), -0.7, 0.7) * (A.tilt ?? 0.45);
  }
  return e.heading + (A.facing || 0);
}

// horizontal squash of side-view sprites: 1 facing right, -1 facing left
function faceOf(e) {
  if (!e.A.side || e.ang !== undefined) return 1;
  const f = e.face;
  return ((f) < 0 ? -(f) : (f) + 0) < 0.16 ? (f < 0 ? -0.16 : 0.16) : f;
}

// sprite units (u forward, v lateral) to screen pixels
function spritePoint(e, u, v, outPt = {}) {
  const k = scaleFor(e) * R.cell;
  const a = spriteAngle(e);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const ur = u * faceOf(e) * k;
  const vr = v * k;
  outPt.x = e.x + ur * c - vr * s;
  outPt.y = e.y + ur * s + vr * c;
  return outPt;
}

function fxCell(i, j, c, a, front = false) {
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows || a <= 0.01) return;
  const idx = j * R.cols + i;
  const p = R.buf[idx] || BG_PACKED;
  a = Math.min(1, a);
  const r = clamp(lerp(p & 255, c[0] * light.r, a), 0, 255) | 0;
  const g = clamp(lerp((p >>> 8) & 255, c[1] * light.g, a), 0, 255) | 0;
  const b = clamp(lerp((p >>> 16) & 255, c[2] * light.b, a), 0, 255) | 0;
  R.buf[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
  if (front && a > 0.5) R.occ[idx] = 32000;
}

// a small picture drawn cell by cell around pixel (x, y). `sample(u, v)` gets
// design units (v down) and answers like an animal's sampler does.
function fxSprite(x, y, rad, sample, a = 1, front = true, size = 1) {
  if (a <= 0.01) return;
  const k = size * R.u;
  const cx = x / R.cell;
  const cy = y / R.cell;
  const r = rad * k;
  const i0 = Math.max(0, Math.floor(cx - r));
  const i1 = Math.min(R.cols - 1, Math.ceil(cx + r));
  const j0 = Math.max(0, Math.floor(cy - r));
  const j1 = Math.min(R.rows - 1, Math.ceil(cy + r));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      if (!sample((i + 0.5 - cx) / k, (j + 0.5 - cy) / k)) continue;
      FX_C[0] = out.r;
      FX_C[1] = out.g;
      FX_C[2] = out.b;
      if (out.ch) {
        const ch = out.ch.length > 1 ? out.ch[(hash2(i, j, (simTime * 5) | 0) * out.ch.length) | 0] : out.ch;
        glyphCell(i, j, ch, FX_C, out.a * a, front);
      } else fxCell(i, j, FX_C, out.a * a, front);
    }
  }
}

const FX_C = [0, 0, 0];

// a rounded stroke between two pixels, tapering from r0 to r1 design units
function fxSeg(x0, y0, x1, y1, r0, c, a, front = true, r1 = r0) {
  const u = R.cell;
  const ax = x0 / u;
  const ay = y0 / u;
  const dx = x1 / u - ax;
  const dy = y1 / u - ay;
  const L = dx * dx + dy * dy || 1;
  const w0 = Math.max(0.5, r0 * R.u);
  const w1 = Math.max(0.5, r1 * R.u);
  const m = Math.max(w0, w1);
  for (let j = Math.floor(Math.min(ay, ay + dy) - m); j <= Math.max(ay, ay + dy) + m; j++) {
    for (let i = Math.floor(Math.min(ax, ax + dx) - m); i <= Math.max(ax, ax + dx) + m; i++) {
      const px = i + 0.5 - ax;
      const py = j + 0.5 - ay;
      const t = clamp((px * dx + py * dy) / L, 0, 1);
      if (sq(px - dx * t) + sq(py - dy * t) <= sq(lerp(w0, w1, t))) fxCell(i, j, c, a, front);
    }
  }
}

// a soft ring of light, `th` design units thick
function fxRing(x, y, rPx, th, c, a, front = false) {
  if (a <= 0.012) return;
  const cx = x / R.cell;
  const cy = y / R.cell;
  const r = rPx / R.cell;
  const w = th * R.u;
  const o = r + w;
  const j1 = Math.min(R.rows - 1, Math.ceil(cy + o));
  for (let j = Math.max(0, Math.floor(cy - o)); j <= j1; j++) {
    const dy = j + 0.5 - cy;
    const ho = Math.sqrt(Math.max(0, o * o - dy * dy));
    const inner = r - w;
    const hi = inner > 0 && Math.abs(dy) < inner ? Math.sqrt(inner * inner - dy * dy) : 0;
    for (let s = 0; s < 2; s++) {
      const a0 = s ? cx + hi : cx - ho;
      const a1 = s ? cx + ho : cx - hi;
      for (let i = Math.max(0, Math.floor(a0)); i <= Math.min(R.cols - 1, a1); i++) {
        const d = Math.abs(hypot2(i + 0.5 - cx, dy) - r) / w;
        if (d < 1) fxCell(i, j, c, a * (1 - d) * (1 - d), front);
      }
    }
  }
}

// a round glow, brightest in the middle
function fxGlow(x, y, rad, c, a, front = false) {
  if (a <= 0.012) return;
  const cx = x / R.cell;
  const cy = y / R.cell;
  const r = rad * R.u;
  for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(R.rows - 1, cy + r); j++) {
    for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(R.cols - 1, cx + r); i++) {
      const d = 1 - (sq(i + 0.5 - cx) + sq(j + 0.5 - cy)) / (r * r);
      if (d > 0) fxCell(i, j, c, a * d * d * d, front);
    }
  }
}

// a character at (i, j) cells
function glyphCell(i, j, ch, c, a, front = true) {
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows || a <= 0.012) return;
  GLYPH_SCRATCH[0] = c[0] * light.r;
  GLYPH_SCRATCH[1] = c[1] * light.g;
  GLYPH_SCRATCH[2] = c[2] * light.b;
  GLYPH_SCRATCH[3] = Math.min(1, a);
  pushGlyphScratch(i, j, front ? 32001 : -1, ch);
}

// small drifting particles (pollen, bubbles, embers, sparkles...)
const sparks = [];

 // { x, y, vx, vy, age, life, ch, c, a, front, wob, grav }
function spark(x, y, o = {}) {
  sparks.push({ x, y, vx: o.vx ?? 0, vy: o.vy ?? 0, age: 0, life: o.life ?? 1.5, ch: o.ch ?? "·", c: o.c ?? WHITE, a: o.a ?? 0.8, front: o.front ?? true, wob: o.wob ?? 0, grav: o.grav ?? 0, drag: o.drag ?? 0.6, ph: rand(0, TAU) });
  if (sparks.length > 260) sparks.shift();
}

function stepSparks(dt) {
  for (let q = sparks.length - 1; q >= 0; q--) {
    const p = sparks[q];
    p.age += dt;
    if (p.age > p.life) {
      sparks.splice(q, 1);
      continue;
    }
    const drag = Math.pow(p.drag, dt);
    p.vx *= drag;
    p.vy = p.vy * drag + p.grav * dt;
    p.x += (p.vx + Math.sin(p.age * 3 + p.ph) * p.wob) * dt;
    p.y += p.vy * dt;
  }
}

function drawSparks() {
  for (const p of sparks) {
    const k = p.age / p.life;
    const a = p.a * Math.min(1, p.age * 6) * (1 - k * k);
    const ch = typeof p.ch === "string" && p.ch.length > 1 ? p.ch[Math.min(p.ch.length - 1, (k * p.ch.length) | 0)] : p.ch;
    glyphCell(Math.floor(p.x / R.cell), Math.floor(p.y / R.cell), ch, p.c, a, p.front);
  }
}

// a little pixel heart that floats up and fades
const hearts = [];

function drawHearts(dt) {
  for (let q = hearts.length - 1; q >= 0; q--) {
    const h = hearts[q];
    h.age += dt;
    if (h.age > h.life) {
      hearts.splice(q, 1);
      continue;
    }
    const p = h.age / h.life;
    // pops up with a little bounce, drifts upward, fades at the end
    const pop = p < 0.15 ? 0.6 + 0.4 * Math.sin((p / 0.15) * Math.PI * 0.5) : 1;
    const a = Math.min(1, (1 - p) * 2.5) * pop;
    fxSprite(
      h.x + Math.sin(h.age * 3) * 0.5 * R.px,
      h.y - h.age * 3.2 * R.px,
      3.4,
      (u, v) => {
        const x = Math.abs(u) / 2.5;
        const y = -v / 2.5;
        // the classic heart curve
        const d = x * x + sq(y - 0.75 * Math.sqrt(x));
        if (d > 0.82) return false;
        if (ell(u, v, -1.15, -1.0, 0.55, 0.5) < 1) return hit(WHITE);
        return hitMix(h.hi, h.c, clamp(0.5 + v * 0.35, 0, 1));
      },
      a,
      true,
      pop * settings.size,
    );
  }
}

// the live, settled animals of the current kind
function liveAnimals() {
  const A = ANIMAL_BY_ID[current];
  return entities.filter((e) => e.A === A && !e.leaving && !e.bokeh && e.fade > 0.6);
}

function nearestAnimal(x, y, filter) {
  let best = null;
  let bd = Infinity;
  for (const e of liveAnimals()) {
    if (filter && !filter(e)) continue;
    const d = hypot2(e.x - x, e.y - y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function tapReach() {
  return settings.reach * R.dpr;
}

function addRipple(x, y, opts = {}) {
  ripples.push({ x, y, age: 0, dur: opts.dur ?? 0.9, maxR: opts.maxR ?? 6, chars: opts.chars ?? "·", color: opts.color ?? [200, 210, 230] });
  if (ripples.length > 24) ripples.shift();
}

function tap(x, y) {
  const A = ANIMAL_BY_ID[current];
  const pale = mix(A.swatch, WHITE, 0.55);

  // most animals have an interaction of their own
  if (A.onTap) {
    A.onTap(x, y, simTime);
    return;
  }

  if (A.feeds) {
    const n = 6 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * 2.6 * R.px;
      const s = rand(0.3, 1.2) * R.px;
      foods.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, life: rand(14, 18), tint: rand(0.85, 1.12) });
    }
    while (foods.length > 80) foods.shift();
    addRipple(x, y, { dur: 1.3, maxR: 7, chars: "~", color: [150, 185, 220] });
    return;
  }

  const reach = tapReach();
  for (const e of entities) {
    if (e.leaving) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d = hypot2(dx, dy) || 1;
    const lim = reach + A.radius * scaleFor(e) * R.cell;
    if (d > lim) continue;
    const s = 0.45 + 0.55 * (1 - d / lim);
    e.scared = Math.max(e.scared, s);
    e.scareX = dx / d;
    e.scareY = dy / d;
    if (A.onScare) A.onScare(e);
  }
  addRipple(x, y, { dur: 0.75, maxR: Math.max(4, (reach / R.cell) * 0.45), chars: A.rippleChars || "·", color: pale });
}

const stepAll = [];

function step(dt) {
  const motion = reducedMotion.matches ? 0.3 : 1;
  const sp = settings.speed * motion;
  simTime += dt * motion;
  const t = simTime;
  const all = stepAll;
  all.length = 0;
  for (let i = 0; i < entities.length; i++) all.push(entities[i]);
  for (let i = 0; i < bokehs.length; i++) all.push(bokehs[i]);
  const reachPx = tapReach();
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    e._k = scaleFor(e);
  }

  // pellets drift apart a little, then sit and slowly dissolve
  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= Math.pow(0.12, dt);
    f.vy *= Math.pow(0.12, dt);
  }
  for (let i = foods.length - 1; i >= 0; i--) if (foods[i].age > foods[i].life || foods[i].eaten) foods.splice(i, 1);

  for (let i = 0; i < ripples.length; i++) ripples[i].age += dt;
  while (ripples.length && ripples[0].age > ripples[0].dur) ripples.shift();

  const cur = ANIMAL_BY_ID[current];
  if (cur.tick) cur.tick(t, dt * motion);
  stepSparks(dt * motion);

  for (let ei = 0; ei < all.length; ei++) {
    const e = all[ei];
    const A = e.A;
    const tune = settings.tune[A.id];
    const dirRad = ((tune.direction - 90) * Math.PI) / 180;

    e.fade = e.leaving ? Math.max(0, e.fade - dt / 0.6) : Math.min(1, e.fade + dt / 0.9);
    if (e.scared > 0) e.scared = Math.max(0, e.scared - dt / 1.4);
    const scare = e.scared * settings.scare;

    e.speedMod = 1;
    e.phaseMod = 1;
    A.prep(e, settings.sway, t);
    if (scare > 0) {
      e.speedMod = Math.max(e.speedMod, 0.9);
      e.phaseMod = Math.max(e.phaseMod, 1) * (1 + scare * 1.6);
    }
    e.phase += dt * A.phaseRate * e.rateMul * e.phaseMod * (0.55 + 0.45 * sp);

    // where does it want to go?
    if (A.mode === "flow") {
      e.target = dirRad + e.baseOff * Math.PI * tune.spread * 0.35 + (A.wobble ? A.wobble(e, t) * (0.4 + settings.sway * 1.2) : 0);
    } else if (A.mode === "school") {
      // the whole school drifts toward a slowly wandering shared heading
      const sc = e.school || 0;
      e.target = dirRad + Math.PI * tune.spread * (Math.sin(t * 0.11 + sc * 2.1) + 0.5 * Math.sin(t * 0.27 + sc * 5.3));
    } else if (t >= e.retargetAt) {
      e.target = dirRad + rand(-1, 1) * Math.PI * tune.spread;
      e.retargetAt = t + rand(A.retarget[0], A.retarget[1]);
    }

    let dx = Math.cos(e.target);
    let dy = Math.sin(e.target);
    const k = e._k;
    const reach = A.radius * k * R.cell;
    let boost = 1;
    let turnMul = 1;
    let crowd = 1.6;

    // an interaction in progress can take over where the animal goes
    if (A.steer && !e.bokeh && !e.leaving) {
      STEER.dx = dx;
      STEER.dy = dy;
      STEER.boost = 1;
      STEER.turn = 1;
      STEER.crowd = crowd;
      const how = A.steer(e, t, dt * motion);
      if (how === HELD) {
        // the animal moves itself (perched, hovering, tongue out...)
        if (A.side) updateFace(e, dt);
        continue;
      }
      if (how) {
        dx = STEER.dx;
        dy = STEER.dy;
        boost = STEER.boost;
        turnMul = STEER.turn;
        crowd = STEER.crowd;
      }
    }

    // koi: find the nearest pellet in range and go for it
    if (A.feeds && foods.length && !e.bokeh && !e.leaving) {
      const hx = e.x + Math.cos(e.heading) * 6.5 * k * R.cell;
      const hy = e.y + Math.sin(e.heading) * 6.5 * k * R.cell;
      // close koi rush in; koi further out notice more slowly and drift over
      const sense = reachPx * 2.6;
      let best = null;
      let bestD = sense;
      for (let fi = 0; fi < foods.length; fi++) {
        const f = foods[fi];
        if (f.eaten) continue;
        const d = hypot2(f.x - hx, f.y - hy);
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      if (best) {
        const close = clamp(1 - bestD / reachPx, 0, 1);
        const far = bestD > reachPx;
        const fx = (best.x - hx) / (bestD || 1);
        const fy = (best.y - hy) / (bestD || 1);
        const pull = far ? 2.2 : 3 + 5 * close;
        dx += fx * pull;
        dy += fy * pull;
        boost = far ? 2.2 : 2.4 + 1.4 * close;
        turnMul = far ? 2 : 2.4 + 2.6 * close;
        crowd = far ? 0.8 : 0.35;
        if (bestD < 3.5 * k * R.cell) boost *= 0.45;
        if (bestD < (1.3 * k + 0.8) * R.cell && best.age > 0.4 && t >= (e.nextBite || 0)) {
          best.eaten = true;
          e.ateAt = t;
          e.nextBite = t + rand(0.6, 1.1);
          addRipple(best.x, best.y, { dur: 0.7, maxR: 2.5, chars: "°", color: [170, 200, 230] });
          e.retargetAt = t + rand(0.4, 1.4);
        }
      }
    }

    // schooling: swim the way the neighbours swim, and stay close to them
    if (A.mode === "school" && !e.bokeh) {
      const lim = 22 * k * R.cell;
      const near = 6.5 * k * R.cell; // personal space: room to see each fish
      let ax = 0;
      let ay = 0;
      let cx = 0;
      let cy = 0;
      let px = 0;
      let py = 0;
      let n = 0;
      const wary = 26 * k * R.cell; // schools keep well clear of each other
      let fx = 0;
      let fy = 0;
      for (let oi = 0; oi < entities.length; oi++) {
        const o = entities[oi];
        if (o === e || o.leaving || o.A !== A || o.bokeh) continue;
        const ox = o.x - e.x;
        const oy = o.y - e.y;
        const d2 = ox * ox + oy * oy;
        if (o.school !== e.school) {
          if (d2 < wary * wary) {
            const d = Math.sqrt(d2) || 1;
            const push = (wary - d) / wary;
            fx -= (ox / d) * push;
            fy -= (oy / d) * push;
          }
          continue;
        }
        if (d2 > lim * lim) continue;
        ax += Math.cos(o.heading);
        ay += Math.sin(o.heading);
        cx += ox;
        cy += oy;
        n++;
        if (d2 < near * near) {
          const d = Math.sqrt(d2) || 1;
          const push = (near - d) / near;
          px -= (ox / d) * push;
          py -= (oy / d) * push;
        }
      }
      if (n) {
        dx = dx * 0.7 + (ax / n) * 1.5 + (cx / n / lim) * 0.8 + px * 1.6;
        dy = dy * 0.7 + (ay / n) * 1.5 + (cy / n / lim) * 0.8 + py * 1.6;
      }
      // fleeing another school wins over everything else
      if (fx || fy) {
        dx += fx * 6;
        dy += fy * 6;
        boost = Math.max(boost, 1 + Math.min(0.8, hypot2(fx, fy)));
      }
    }

    if (!e.bokeh) {
      for (let oi = 0; oi < entities.length; oi++) {
        const o = entities[oi];
        if (o === e || o.leaving || ((o.z - e.z) < 0 ? -(o.z - e.z) : (o.z - e.z) + 0) > 0.35) continue;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const lim = (reach + o.A.radius * o._k * R.cell) * 0.75;
        const d2 = ox * ox + oy * oy;
        if (d2 > 0 && d2 < lim * lim) {
          const d = Math.sqrt(d2);
          const w = (1 - d / lim) * crowd;
          dx += (ox / d) * w;
          dy += (oy / d) * w;
        }
      }
    }

    if (scare > 0 && !e.bokeh) {
      dx += e.scareX * 7 * scare;
      dy += e.scareY * 7 * scare;
      boost *= 1 + 2.2 * scare;
      turnMul *= 1 + 4 * scare;
    }

    if (A.hoverShy && pointer.active && !e.bokeh) {
      const px = e.x - pointer.x;
      const py = e.y - pointer.y;
      const d = hypot2(px, py);
      const lim = reach + 70 * R.dpr;
      if (d > 0 && d < lim) {
        const w = (1 - d / lim) * 2.5;
        dx += (px / d) * w;
        dy += (py / d) * w;
        boost *= 1 + (1 - d / lim) * 0.9;
        turnMul *= 1.8;
      }
    }

    // side-view animals mostly swim and fly level, rarely straight up or down
    if (A.side) dy *= 0.45;
    const desired = Math.atan2(dy, dx);
    const turn = A.turn * turnMul * dt;
    e.heading += clamp(angleDiff(desired, e.heading), -turn, turn);
    if (A.side) updateFace(e, dt);

    const parallax = e.bokeh ? 0.55 : 0.55 + 0.45 * e.z;
    const v = A.speed * e.speedMul * e.speedMod * sp * parallax * boost * R.cell * k * 0.6;
    e.x += Math.cos(e.heading) * v * dt;
    e.y += Math.sin(e.heading) * v * dt;

    // wrap around, re-entering at a fresh spot along the far edge, just out of sight
    const m = (A.extent || A.radius) * k * R.cell + 2 * R.cell;
    // (a school wraps straight across, so it keeps its formation)
    const keep = A.mode === "school";
    if (e.x < -m) {
      e.x = R.W + m;
      if (!keep) e.y = rand(0, R.H);
    } else if (e.x > R.W + m) {
      e.x = -m;
      if (!keep) e.y = rand(0, R.H);
    }
    if (e.y < -m) {
      e.y = R.H + m;
      if (!keep) e.x = rand(0, R.W);
    } else if (e.y > R.H + m) {
      e.y = -m;
      if (!keep) e.x = rand(0, R.W);
    }
  }

  keepOneInView(dt);

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const on = !s.leaving && settings.scenery;
    s.fade = on ? Math.min(1, s.fade + dt / 1.2) : Math.max(0, s.fade - dt / 0.6);
  }
  for (let i = scenes.length - 1; i >= 0; i--) if (scenes[i].leaving && scenes[i].fade <= 0) scenes.splice(i, 1);
  for (let i = entities.length - 1; i >= 0; i--) if (entities[i].leaving && entities[i].fade <= 0) entities.splice(i, 1);
  for (let i = bokehs.length - 1; i >= 0; i--) if (bokehs[i].leaving && bokehs[i].fade <= 0) bokehs.splice(i, 1);
}

// With only a few big animals, they can all drift off screen together. When
// that happens, bring one back in right away, from just beyond the edge it is
// flying away from, so it glides straight in.
function keepOneInView(dt) {
  const A = ANIMAL_BY_ID[current];
  if (!A.keepInView) return;
  // the ones gliding along the top or bottom edge are eased back into the picture
  for (const e of entities) {
    if (e.leaving || e.A !== A) continue;
    const y = clamp(e.y, R.H * 0.14, R.H * 0.86);
    if (y !== e.y && e.x > 0 && e.x < R.W) e.y += (y - e.y) * Math.min(1, dt * 0.35);
  }
  let best = null;
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e.leaving || e.A !== A) continue;
    const ext = (A.extent || A.radius) * 0.63 * scaleFor(e) * R.cell;
    if (e.x > -ext && e.x < R.W + ext && e.y > -ext && e.y < R.H + ext) return;
    best = best || e;
  }
  if (!best) return;
  // right on the threshold used above, so it counts as in view from now on
  const ext = (A.extent || A.radius) * 0.62 * scaleFor(best) * R.cell;
  // enter through the edge it is flying most squarely toward
  const c = Math.cos(best.heading);
  const sn = Math.sin(best.heading);
  if (((c) < 0 ? -(c) : (c) + 0) >= ((sn) < 0 ? -(sn) : (sn) + 0)) {
    best.x = c > 0 ? -ext : R.W + ext;
    best.y = rand(R.H * 0.15, R.H * 0.85);
  } else {
    best.x = rand(R.W * 0.15, R.W * 0.85);
    best.y = sn > 0 ? -ext : R.H + ext;
  }
}

// Flat typed store for pending glyphs: [i, j, order, r, g, b, a] in `nums`
// plus the character in `chars`. Typed storage avoids boxing every colour
// channel and keeps the frame free of garbage.
function makeFlatStore(initial) {
  return { n: 0, cap: initial, nums: new Float64Array(initial * 7), chars: new Array(initial) };
}

function growFlatStore(store) {
  const cap = store.cap * 2;
  const nums = new Float64Array(cap * 7);
  nums.set(store.nums);
  store.nums = nums;
  store.chars.length = cap;
  store.cap = cap;
}

const glyphStore = makeFlatStore(1024);

// scratch doubles: [0]=u, [1]=v, [2]=bright for the cell loop; [3..6] glyph rgba
const SCRATCH_F = new Float64Array(4);

const GLYPH_SCRATCH = new Float64Array(4);

function pushGlyphScratch(i, j, order, ch) {
  if (glyphStore.n >= glyphStore.cap) growFlatStore(glyphStore);
  const k = glyphStore.n++;
  const o = k * 7;
  const n = glyphStore.nums;
  const g = GLYPH_SCRATCH;
  n[o] = i;
  n[o + 1] = j;
  n[o + 2] = order;
  n[o + 3] = g[0];
  n[o + 4] = g[1];
  n[o + 5] = g[2];
  n[o + 6] = g[3];
  glyphStore.chars[k] = ch;
}

function rasterize(e, order, buf, transparentBg) {
  const A = e.A;
  const k = scaleFor(e);
  const cx = e.x / R.cell;
  const cy = e.y / R.cell;
  const rad = A.radius * k;
  const i0 = Math.max(0, Math.floor(cx - rad));
  const i1 = Math.min(R.cols - 1, Math.ceil(cx + rad));
  const j0 = Math.max(0, Math.floor(cy - rad));
  const j1 = Math.min(R.rows - 1, Math.ceil(cy + rad));
  if (i0 > i1 || j0 > j1) return;

  // samplers use this to keep thin parts (necks, legs) at least about one cell wide
  e.thin = 0.55 / k;
  const ang = spriteAngle(e);
  const cs = Math.cos(ang) / k;
  const sn = Math.sin(ang) / k;
  const f = faceOf(e);
  const lr = (A.extent || A.radius) * k;
  SCRATCH_F[2] = brightOf(e);
  const sF = SCRATCH_F;

  for (let j = j0; j <= j1; j++) {
    const dy = j + 0.5 - cy;
    sF[3] = 1 - (0.22 * dy) / lr;
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - cx;
      sF[0] = (dx * cs + dy * sn) / f;
      sF[1] = -dx * sn + dy * cs;
      if (A.sample(e)) putCell(e, i, j, order, buf, transparentBg);
    }
  }
}

function brightOf(e) {
  return e.bokeh ? (e.back ? 0.62 : 1) : lerp(0.52, 1, e.z);
}

// writes the sample in `out` into cell (i, j)
function putCell(e, i, j, order, buf, transparentBg) {
  const bright = SCRATCH_F[2];
  const fade = e.fade;
  const a = out.a * fade;
  if (a <= 0.01) return;
  const lr = light.r;
  const lg = light.g;
  const lb = light.b;

  // while fading in or out, the cells that have not settled flicker as characters
  if (fade < 1 && !e.bokeh && hash2(i, j, e.seed ^ 0x5bd1) > fade) {
    const stick = (simTime * 14) | 0;
    if (transparentBg || hash2(i, j, e.seed + stick * 7) > 0.7) return;
    const ga = Math.min(1, out.a * fade * 2.5) * (0.45 + 0.55 * bright);
    GLYPH_SCRATCH[0] = out.r * bright * lr;
    GLYPH_SCRATCH[1] = out.g * bright * lg;
    GLYPH_SCRATCH[2] = out.b * bright * lb;
    GLYPH_SCRATCH[3] = ga;
    pushGlyphScratch(i, j, order, SCRAMBLE[(hash2(i, j, e.seed + stick) * SCRAMBLE.length) | 0]);
    return;
  }

  if (out.ch) {
    if (transparentBg) return;
    const set = out.ch;
    const ch = set.length > 1 ? set[(hash2(i, j, e.seed + ((simTime * 5) | 0)) * set.length) | 0] : set;
    GLYPH_SCRATCH[0] = out.r * bright * lr;
    GLYPH_SCRATCH[1] = out.g * bright * lg;
    GLYPH_SCRATCH[2] = out.b * bright * lb;
    GLYPH_SCRATCH[3] = a * (0.45 + 0.55 * bright);
    pushGlyphScratch(i, j, order, ch);
    return;
  }

  // a whisper of texture, and soft light from above
  const jit = (0.94 + 0.12 * hash2(i, j, e.seed)) * SCRATCH_F[3];
  let r = out.r * jit * lr;
  let g = out.g * jit * lg;
  let b = out.b * jit * lb;
  if (out.shine && hash2(i, j, e.seed ^ 77) < out.shine * 0.05) {
    r = lerp(r, 245, 0.65);
    g = lerp(g, 248, 0.65);
    b = lerp(b, 255, 0.65);
  }

  const idx = j * R.cols + i;
  if (transparentBg) {
    const al = clamp(a * 255, 0, 255) | 0;
    buf[idx] = (al << 24) | (clamp(b * bright, 0, 255) << 16) | (clamp(g * bright, 0, 255) << 8) | clamp(r * bright, 0, 255);
    return;
  }

  const p = buf[idx] || BG_PACKED;
  const t = a * bright;
  r = clamp(lerp(p & 255, r, t), 0, 255) | 0;
  g = clamp(lerp((p >>> 8) & 255, g, t), 0, 255) | 0;
  b = clamp(lerp((p >>> 16) & 255, b, t), 0, 255) | 0;
  buf[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
  if (a > 0.5) R.occ[idx] = order;
}

const TRAIL_PT = { x: 0, y: 0 };

function emitTrails(e, dt) {
  if (!settings.trails || e.bokeh || e.fade < 0.5 || e.A.noTrail) return;
  const A = e.A;
  const tr = A.trail;
  e.trailFlip = (e.trailFlip + 1) % tr.at.length;
  const [tu, tv] = tr.at[e.trailFlip];
  const pt = spritePoint(e, tu, tv, TRAIL_PT);
  const i = Math.floor(pt.x / R.cell);
  const j = Math.floor(pt.y / R.cell);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  const idx = j * R.cols + i;
  if (idx === e.lastTrail) return;
  e.lastTrail = idx;
  if (Math.random() > 0.75) return;
  const bright = lerp(0.35, 0.9, e.z);
  R.tLife[idx] = bright;
  R.tChar[idx] = (Math.random() * tr.chars.length) | 0;
  R.tCol[idx * 3] = tr.color[0];
  R.tCol[idx * 3 + 1] = tr.color[1];
  R.tCol[idx * 3 + 2] = tr.color[2];
}

// Canvas colours are built from integer channels and cached; alpha goes through
// globalAlpha so the common path allocates no strings. alpha3 mirrors
// Number(x.toFixed(3)) exactly, falling back to toFixed only on rounding boundaries.
const rgbCache = new Map();

function rgbCss(r, g, b) {
  const key = (r << 16) | (g << 8) | b;
  let s = rgbCache.get(key);
  if (s === undefined) {
    if (rgbCache.size >= 16384) rgbCache.clear();
    s = `rgb(${r},${g},${b})`;
    rgbCache.set(key, s);
  }
  return s;
}

const ALPHA_IO = new Float64Array(2);

function alpha3s() {
  let x = ALPHA_IO[0];
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  const y = x * 1000;
  ALPHA_IO[1] = Math.abs(y - Math.floor(y) - 0.5) < 1e-7 ? Number(x.toFixed(3)) : Math.round(y) / 1000;
}

let trailChars = ".";

const sortedEntities = [];

// claim the character cell under pixel (px, py); false if it is already taken
const GCELL = { x: 0, y: 0 };

function claimGlyph(px, py) {
  const gi = (px / R.gp) | 0;
  const gj = (py / R.gp) | 0;
  if (gi < 0 || gj < 0 || gi >= R.gcols || gj >= R.grows) return false;
  const idx = gj * R.gcols + gi;
  if (R.gmap[idx] === R.gstamp) return false;
  R.gmap[idx] = R.gstamp;
  GCELL.x = (gi + 0.5) * R.gp;
  GCELL.y = (gj + 0.5) * R.gp;
  return true;
}

// light spilling from the brightest cells into the black around them
function drawGlow() {
  const g = R.glowCtx;
  const w = R.glow.width;
  const h = R.glow.height;
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, w, h);
  g.filter = "blur(2.2px)";
  g.imageSmoothingEnabled = true;
  g.drawImage(R.lo, 0, 0, w, h);
  g.filter = "none";
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.34;
  ctx.drawImage(R.glow, 0, 0, w * 3 * R.cell, h * 3 * R.cell);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function render(dt) {
  const buf = R.buf;
  buf.fill(0); // transparent: the blurred far layer shows through empty cells
  R.occ.fill(-1);
  glyphStore.n = 0;
  sceneInkStore.n = 0;
  const sdt = dt * (reducedMotion.matches ? 0.3 : 1);
  drawScenes(false, sdt);
  const cur = ANIMAL_BY_ID[current];
  if (cur.under) cur.under(simTime, sdt);

  sortedEntities.length = 0;
  for (let i = 0; i < entities.length; i++) sortedEntities.push(entities[i]);
  for (let i = 1; i < sortedEntities.length; i++) {
    const e = sortedEntities[i];
    let j = i - 1;
    while (j >= 0 && sortedEntities[j].z > e.z) {
      sortedEntities[j + 1] = sortedEntities[j];
      j--;
    }
    sortedEntities[j + 1] = e;
  }
  for (let n = 0; n < sortedEntities.length; n++) {
    rasterize(sortedEntities[n], n, buf, false);
    emitTrails(sortedEntities[n], dt);
  }
  drawFood();
  if (cur.over) cur.over(simTime, sdt);
  drawHearts(sdt);
  drawSparks();
  drawScenes(true, sdt);

  R.loCtx.putImageData(R.img, 0, 0);
  ctx.fillStyle = BG_CSS;
  ctx.fillRect(0, 0, R.W, R.H);
  drawFarLayer();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(R.lo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  ctx.drawImage(R.overlay, 0, 0);
  drawGlow();

  ctx.font = R.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const half = R.cell / 2 + R.line / 2;
  drawSceneInk(half);

  // trails fade out underneath the animals
  const A = ANIMAL_BY_ID[current];
  trailChars = A.trail.chars;
  R.gstamp++;
  const life = R.tLife;
  const decay = dt / A.trail.life;
  const occ = R.occ;
  for (let idx = 0; idx < life.length; idx++) {
    const l = life[idx];
    if (l <= 0) continue;
    const nl = l - decay;
    life[idx] = nl;
    if (nl <= 0.02 || occ[idx] >= 0) continue;
    const i = idx % R.cols;
    const j = (idx / R.cols) | 0;
    if (!claimGlyph((i + 0.5) * R.cell, (j + 0.5) * R.cell)) continue;
    const tc = idx * 3;
    ALPHA_IO[0] = nl * 0.55;
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(R.tCol[tc] | 0, R.tCol[tc + 1] | 0, R.tCol[tc + 2] | 0);
    ctx.fillText(trailChars[R.tChar[idx] % trailChars.length], GCELL.x, GCELL.y);
  }
  ctx.globalAlpha = 1;

  const gNums = glyphStore.nums;
  const gChars = glyphStore.chars;
  const gN = glyphStore.n;
  R.gstamp++;
  // front to back: the nearest character wins its cell
  for (let g = gN - 1; g >= 0; g--) {
    const o = g * 7;
    const i = gNums[o];
    const j = gNums[o + 1];
    const order = gNums[o + 2];
    if (occ[j * R.cols + i] > order) continue;
    if (!claimGlyph((i + 0.5) * R.cell, (j + 0.5) * R.cell)) continue;
    ALPHA_IO[0] = gNums[o + 6];
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(clamp(gNums[o + 3] | 0, 0, 255), clamp(gNums[o + 4] | 0, 0, 255), clamp(gNums[o + 5] | 0, 0, 255));
    ctx.fillText(gChars[g], GCELL.x, GCELL.y);
  }
  ctx.globalAlpha = 1;

  drawRipples(half);

  // out-of-focus foreground animals
  bctx.clearRect(0, 0, R.W, R.H);
  if (bokehs.length) {
    R.bbuf.fill(0);
    for (let i = 0; i < bokehs.length; i++) if (!bokehs[i].back) rasterize(bokehs[i], 0, R.bbuf, true);
    R.bloCtx.putImageData(R.bimg, 0, 0);
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(R.blo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  }
}

// far animals: drawn small and dim at cell resolution, blurred there (cheap),
// then smoothed further by the upscale, behind everything else
function drawFarLayer() {
  let any = false;
  for (let i = 0; i < bokehs.length; i++) {
    const b = bokehs[i];
    if (!b.back) continue;
    if (!any) R.kbuf.fill(0);
    any = true;
    rasterize(b, 0, R.kbuf, true);
  }
  if (!any) return;
  R.kloCtx.putImageData(R.kimg, 0, 0);
  const g = R.kblurCtx;
  g.clearRect(0, 0, R.cols, R.rows);
  g.filter = "blur(1.3px)";
  g.drawImage(R.klo, 0, 0);
  g.filter = "none";
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(R.kblur, 0, 0, R.cols * R.cell, R.rows * R.cell);
}

// pellets float on the surface, so they sit above the koi
const FOOD = [226, 140, 66];

const FOOD_HI = [255, 214, 150];

function drawFood() {
  for (let fi = 0; fi < foods.length; fi++) {
    const f = foods[fi];
    const i = Math.floor(f.x / R.cell);
    const j = Math.floor(f.y / R.cell);
    if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
    const pop = clamp(f.age / 0.18, 0, 1);
    const a = pop * clamp((f.life - f.age) / 2.5, 0, 1);
    if (a <= 0.02) continue;
    // a warm crumb in a tiny halo, rocking on the water
    fxGlow(f.x, f.y, 1.9, FOOD, a * 0.35);
    fxSeg(f.x, f.y, f.x, f.y, 0.62, FOOD, a);
    fxCell(i, j, FOOD_HI, a, true);
  }
}

function drawRipples(half) {
  for (let ri = 0; ri < ripples.length; ri++) {
    const rp = ripples[ri];
    const p = clamp(rp.age / rp.dur, 0, 1);
    const radius = 0.6 + rp.maxR * (1 - Math.pow(1 - p, 2.2));
    const alpha = Math.pow(1 - p, 1.3) * 0.8;
    if (alpha <= 0.02) continue;
    const n = Math.max(8, Math.ceil(TAU * radius * 1.15));
    R.gstamp++;
    ALPHA_IO[0] = alpha;
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(rp.color[0] | 0, rp.color[1] | 0, rp.color[2] | 0);
    for (let q = 0; q < n; q++) {
      const a = (q / n) * TAU;
      if (!claimGlyph(rp.x + Math.cos(a) * radius * R.gp, rp.y + Math.sin(a) * radius * R.gp)) continue;
      ctx.fillText(rp.chars[q % rp.chars.length], GCELL.x, GCELL.y);
    }
  }
  ctx.globalAlpha = 1;
}

const NIGHT_TINT = [0.92, 0.95, 1.06];

const LIGHT_KEYS = [
  // [hour, colour multipliers, how much it is night]
  [0, NIGHT_TINT, 1],
  [4.5, NIGHT_TINT, 1],
  [6.5, [1.08, 0.9, 0.92], 0.3],
  [8.5, [1, 1, 1], 0],
  [16.5, [1, 1, 1], 0],
  [18.5, [1.1, 0.9, 0.76], 0.25],
  [20.5, [0.88, 0.86, 1.02], 0.75],
  [22, NIGHT_TINT, 1],
  [24, NIGHT_TINT, 1],
];

const light = { r: 1, g: 1, b: 1, night: 0 };

let hourOverride = null;

 // set from the console (e.g. 21.5) to preview another time of day
function updateLight(now = new Date()) {
  if (!settings.daylight) {
    light.r = light.g = light.b = 1;
    light.night = 0;
    return;
  }
  const h = hourOverride ?? now.getHours() + now.getMinutes() / 60;
  let k = 1;
  while (k < LIGHT_KEYS.length - 1 && LIGHT_KEYS[k][0] <= h) k++;
  const [h0, c0, n0] = LIGHT_KEYS[k - 1];
  const [h1, c1, n1] = LIGHT_KEYS[k];
  const x = clamp((h - h0) / (h1 - h0 || 1), 0, 1);
  const s = x * x * (3 - 2 * x);
  light.r = lerp(c0[0], c1[0], s);
  light.g = lerp(c0[1], c1[1], s);
  light.b = lerp(c0[2], c1[2], s);
  light.night = lerp(n0, n1, s);
}

// cells that have not settled yet during a cross-fade flicker through these
const SCRAMBLE = "#%&*+=:-.";

let scenes = [];

 // { S, id, st, fade, leaving, seed }
const SC = { fade: 1, seed: 0, top: false, tick: 0 };

const sceneInkStore = makeFlatStore(2048);

 // [i, j, r, g, b, a, top] + chars
function addScene(id, fade = 0) {
  const S = SCENES[id];
  if (!S) return;
  scenes.push({ S, id, st: null, fade, leaving: false, seed: (seedCounter++ * 2654435761) >>> 16 });
}

function unsettled(i, j) {
  return SC.fade < 1 && hash2(i, j, SC.seed) > SC.fade;
}

// a character in the scenery
function ink(i, j, ch, c, a) {
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  a *= Math.min(1, SC.fade * 1.6);
  if (a <= 0.012) return;
  if (unsettled(i, j)) ch = SCRAMBLE[(hash2(i, j, SC.seed + SC.tick) * SCRAMBLE.length) | 0];
  if (sceneInkStore.n >= sceneInkStore.cap) growFlatStore(sceneInkStore);
  const q = sceneInkStore.n++;
  const o = q * 7;
  const n = sceneInkStore.nums;
  n[o] = i;
  n[o + 1] = j;
  n[o + 2] = c[0] * light.r;
  n[o + 3] = c[1] * light.g;
  n[o + 4] = c[2] * light.b;
  n[o + 5] = a;
  n[o + 6] = SC.top ? 1 : 0;
  sceneInkStore.chars[q] = ch;
}

// a filled cell in the scenery
function paint(i, j, c, a) {
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  if (unsettled(i, j)) return ink(i, j, "#", c, a);
  a *= SC.fade;
  if (a <= 0.01) return;
  const idx = j * R.cols + i;
  const p = R.buf[idx] || BG_PACKED;
  const r = clamp(lerp(p & 255, c[0] * light.r, a), 0, 255) | 0;
  const g = clamp(lerp((p >>> 8) & 255, c[1] * light.g, a), 0, 255) | 0;
  const b = clamp(lerp((p >>> 16) & 255, c[2] * light.b, a), 0, 255) | 0;
  R.buf[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
  if (SC.top && a > 0.5) R.occ[idx] = 32000; // hides trails and glyphs underneath
}

let PEN = paint;

let LAYER = null;

 // premultiplied r, g, b of the backdrop being painted
let LW = 0;

let LH = 0;

function lay(i, j, c, a) {
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= LW || j >= LH || a <= 0) return;
  if (a > 1) a = 1;
  if (MASK !== null && a > 0.5) MASK[j * LW + i] = SOLID;
  const o = (j * LW + i) * 3;
  LAYER[o] += (c[0] - LAYER[o]) * a;
  LAYER[o + 1] += (c[1] - LAYER[o + 1]) * a;
  LAYER[o + 2] += (c[2] - LAYER[o + 2]) * a;
}

// light: adds up instead of covering
function lum(i, j, c, a) {
  if (LAYER === null) return paint(i, j, c, a);
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= LW || j >= LH || a <= 0) return;
  const o = (j * LW + i) * 3;
  LAYER[o] += c[0] * a;
  LAYER[o + 1] += c[1] * a;
  LAYER[o + 2] += c[2] * a;
}

function bake(st, draw) {
  LW = st.cols;
  LH = st.rows;
  LAYER = st.base = new Float32Array(LW * LH * 3);
  PEN = lay;
  try {
    draw(LW, LH, R.u);
  } finally {
    PEN = paint;
    LAYER = null;
  }
  st.px = new Uint32Array(LW * LH);
  st.lit = -1;
}

function drawBase(st) {
  const px = st.px;
  if (!px) return;
  const key = light.r * 1e6 + light.g * 1e3 + light.b;
  if (st.lit !== key) {
    st.lit = key;
    const b = st.base;
    for (let k = 0, o = 0; k < px.length; k++, o += 3) {
      // a little dither keeps the dark gradients smooth
      const d = hash2(k, 7, 3);
      const r = Math.min(255, b[o] * light.r + d) | 0;
      const g = Math.min(255, b[o + 1] * light.g + d) | 0;
      const l = Math.min(255, b[o + 2] * light.b + d) | 0;
      px[k] = r + g + l < 5 ? 0 : ((255 << 24) | (l << 16) | (g << 8) | r) >>> 0;
    }
  }
  const buf = R.buf;
  const n = Math.min(px.length, buf.length);
  if (SC.fade >= 1) {
    for (let k = 0; k < n; k++) if (px[k]) buf[k] = px[k];
    return;
  }
  // dissolves in, cell by cell
  const f = SC.fade;
  for (let k = 0; k < n; k++) if (px[k] && hash2(k, SC.seed, 5) < f) buf[k] = px[k];
}

const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const SEG_C = [0, 0, 0];

// a tapering stroke
function seg(x0, y0, x1, y1, w0, w1, c0, c1, a) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = dx * dx + dy * dy || 1;
  const m = Math.max(w0, w1, 0.5);
  const jb = Math.max(y0, y1) + m;
  const ib = Math.max(x0, x1) + m;
  for (let j = Math.floor(Math.min(y0, y1) - m); j <= jb; j++) {
    for (let i = Math.floor(Math.min(x0, x1) - m); i <= ib; i++) {
      const px = i + 0.5 - x0;
      const py = j + 0.5 - y0;
      const t = clamp((px * dx + py * dy) / L, 0, 1);
      const w = Math.max(0.5, w0 + (w1 - w0) * t);
      if (sq(px - dx * t) + sq(py - dy * t) <= w * w) PEN(i, j, mixInto(SEG_C, c0, c1, t), a);
    }
  }
}

const BL_A = [0, 0, 0];

function disc(x, y, rx, ry, c, a, hi) {
  for (let j = Math.floor(y - ry); j <= y + ry; j++) {
    for (let i = Math.floor(x - rx); i <= x + rx; i++) {
      const dx = (i + 0.5 - x) / rx;
      const dy = (j + 0.5 - y) / ry;
      const d = dx * dx + dy * dy;
      if (d < 1) PEN(i, j, hi ? mixInto(SEG_C, c, hi, clamp(0.35 - (dx + dy * 1.4) * 0.5, 0, 1)) : c, a);
    }
  }
}

function halo(x, y, r, c, a, sy = 1) {
  const ry = r * sy;
  for (let j = Math.floor(y - ry); j <= y + ry; j++) {
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      const d = 1 - sq((i + 0.5 - x) / r) - sq((j + 0.5 - y) / ry);
      if (d > 0) lum(i, j, c, a * d * d * d);
    }
  }
}

function crest(cols, base, amp, f, seed) {
  const r = new Float32Array(cols);
  for (let i = 0; i < cols; i++) {
    const x = (i / R.u) * f;
    r[i] = base - amp * (0.62 * vnoise(x, 3, seed) + 0.26 * vnoise(x * 2.6, 5, seed + 1) + 0.12 * vnoise(x * 7, 9, seed + 2));
  }
  return r;
}

// the net of light that waves throw: bright threads between dark cells
function caustics(x, y, t, s) {
  const a = vnoise(x + t * 0.22, y + t * 0.1, s) - vnoise(x * 1.1 - t * 0.17, y * 1.1 + 3 - t * 0.13, s + 1);
  const k = 1 - Math.abs(a) * 5.5;
  return k > 0 ? k * k : 0;
}

function bubbles(st, n) {
  const b = [];
  for (let q = 0; q < n; q++) b.push({ x: rand(0, st.cols), y: rand(0, st.rows), r: rand(0.5, 1.5), v: rand(2.5, 5), ph: rand(0, TAU) });
  return b;
}

const BUB = [150, 220, 255];

function drawBubbles(st, list, t, dt) {
  for (const b of list) {
    b.y -= b.v * R.u * dt;
    if (b.y < -3) {
      b.y = st.rows + rand(0, 20);
      b.x = rand(0, st.cols);
    }
    const x = b.x + Math.sin(t * 1.6 + b.ph) * R.u;
    const r = b.r * R.u;
    if (r < 1) paint(x, b.y, BUB, 0.5);
    else {
      const n = Math.ceil(TAU * r);
      for (let q = 0; q < n; q++) paint(x + Math.cos((q / n) * TAU) * r, b.y + Math.sin((q / n) * TAU) * r, BUB, 0.34);
      paint(x - r * 0.4, b.y - r * 0.4, WHITE, 0.75);
    }
  }
}

function coral(x, y, h, kind, C) {
  const u = R.u;
  if (kind === 0) {
    // branching
    const grow = (px, py, a, l, w, d) => {
      const nx = px + Math.sin(a) * l;
      const ny = py - Math.cos(a) * l;
      seg(px, py, nx, ny, w, w * 0.8, mix(C[0], C[1], 1 - d / 4), mix(C[0], C[1], 1 - (d - 1) / 4), 1);
      if (d <= 1) return disc(nx, ny, w * 1.15, w * 1.15, mix(C[1], WHITE, 0.4), 1);
      grow(nx, ny, a - rand(0.25, 0.6), l * rand(0.65, 0.9), w * 0.8, d - 1);
      grow(nx, ny, a + rand(0.25, 0.6), l * rand(0.65, 0.9), w * 0.8, d - 1);
      if (Math.random() < 0.35) grow(nx, ny, a, l * 0.7, w * 0.75, d - 1);
    };
    grow(x, y, rand(-0.12, 0.12), h * 0.32, 0.75 * u, 4);
  } else if (kind === 1) {
    // a sea fan: a lacework of veins
    for (let j = Math.floor(y - h); j <= y; j++) {
      for (let i = Math.floor(x - h * 0.8); i <= x + h * 0.8; i++) {
        const dx = (i + 0.5 - x) / (h * 0.75);
        const dy = (y - j) / h;
        const d = hypot2(dx, (dy - 0.52) * 1.9);
        if (d > 0.95 + 0.1 * Math.sin(Math.atan2(dy - 0.4, dx) * 9)) {
          if (Math.abs(dx) < 0.05 && dy < 0.3) lay(i, j, C[0], 1);
          continue;
        }
        const a = Math.atan2(dx, dy + 0.12);
        const net = Math.abs(((a * 7 + 40) % 1) - 0.5) < 0.17 || Math.abs(((hypot2(dx, dy) * 8) % 1) - 0.5) < 0.12;
        if (net) lay(i, j, mixInto(SEG_C, C[0], C[1], clamp(dy * 1.2, 0, 1)), 1);
        else lay(i, j, C[0], 0.32);
      }
    }
  } else if (kind === 2) {
    // a brain coral, grooved
    const r = h * 0.62;
    for (let j = Math.floor(y - r); j <= y + 1; j++) {
      for (let i = Math.floor(x - r * 1.25); i <= x + r * 1.25; i++) {
        const dx = (i + 0.5 - x) / (r * 1.25);
        const dy = (j + 0.5 - y) / r;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const g = Math.sin((vnoise((i / u) * 0.35, (j / u) * 0.35, 17) * 6 + dx * 2) * 3.2);
        lay(i, j, mixInto(SEG_C, C[0], C[1], clamp(0.3 - dy * 0.5 + (g > 0 ? 0.3 : -0.25), 0, 1)), 1);
      }
    }
  } else {
    // tubes, dark at the mouth
    const n = 3 + ((Math.random() * 3) | 0);
    for (let q = 0; q < n; q++) {
      const tx = x + (q - (n - 1) / 2) * 2.1 * u;
      const th = h * rand(0.45, 0.95);
      const lx = tx + (q - (n - 1) / 2) * 0.7 * u;
      seg(tx, y, lx, y - th, 0.9 * u, 1.15 * u, C[0], C[1], 1);
      disc(lx, y - th, 1.25 * u, 0.75 * u, mix(C[1], WHITE, 0.35), 1);
      disc(lx, y - th, 0.7 * u, 0.4 * u, mix(C[0], BG, 0.6), 1);
    }
  }
}

let LIT = null;

 // the lit scene on screen
let MASK = null;

let SOLID = 0;

 // how near what is being baked stands: 0 water .. 200 right in front
const RAYS = 1024;

function sunInit(st, x, y, reach, wide, seed, full = false) {
  const W = st.cols;
  const H = st.rows;
  const n = W * H;
  st.sunA = new Uint16Array(n);
  st.sunF = new Float32Array(n);
  st.sunT = new Float32Array(RAYS);
  st.mask = new Uint8Array(n);
  st.sun = { x, y, seed, full };
  for (let j = 0, q = 0; j < H; j++) {
    for (let i = 0; i < W; i++, q++) {
      const dx = i + 0.5 - x;
      const dy = full ? j + 0.5 - y : Math.max(0.01, j + 0.5 - y);
      const a = Math.atan2(dx, dy);
      st.sunA[q] = clamp((a / (full ? TAU : Math.PI) + 0.5) * (RAYS - 1), 0, RAYS - 1);
      st.sunF[q] = Math.exp(-Math.pow(hypot2(dx, dy) / reach, 1.5)) * Math.exp(-sq(a / wide));
    }
  }
  sunTick(st, 0);
}

function sunTick(st, t) {
  LIT = st;
  const s = st.sun.seed;
  for (let q = 0; q < RAYS; q++) {
    const a = (q / RAYS - 0.5) * (st.sun.full ? TAU : Math.PI);
    st.sunT[q] = smooth(0.38, 0.76, 0.58 * vnoise(a * 8 + 40 + t * 0.045, t * 0.05, s) + 0.42 * vnoise(a * 23 + 60 - t * 0.07, t * 0.08 + 9, s + 1));
  }
}

const sunCell = (st, i, j) => {
  i |= 0;
  j |= 0;
  if (i < 0 || j < 0 || i >= st.cols || j >= st.rows) return 0;
  const q = j * st.cols + i;
  return (0.25 + 0.75 * st.sunT[st.sunA[q]]) * st.sunF[q];
};

// light on an animal at (x, y) pixels, eased so it glides in and out of the beams
function sunOn(e, t) {
  const v = LIT ? clamp(sunCell(LIT, e.x / R.cell, clamp(e.y / R.cell, 0, LIT.rows - 1)) * 1.7, 0, 1) : 0.5;
  e.sun = e.sun === undefined ? v : e.sun + (v - e.sun) * 0.08;
  e.time = t;
}

function sunRays(st, t, c, hi, k, front) {
  const n = st.cols * st.rows;
  const W = st.cols;
  for (let q = 0; q < n; q++) {
    const f = st.sunF[q];
    if (f < 0.02) continue;
    const m = st.mask[q];
    if (front && m > 150) continue;
    const a = st.sunT[st.sunA[q]] * f * k * (front ? 1 : 1 - m / 230);
    if (a > 0.016) paint(q % W, (q / W) | 0, a > 0.42 ? hi : c, a);
  }
}

// the waves' net of light sliding over rock and sand
function netOn(st, t, c, k, y0 = 0) {
  const W = st.cols;
  const u = R.u;
  for (let q = Math.floor(y0) * W; q < st.mask.length; q++) {
    const m = st.mask[q];
    if (m < 20 || m > 150) continue;
    const l = (0.3 + 0.7 * st.sunT[st.sunA[q]]) * st.sunF[q];
    if (l < 0.05) continue;
    const a = caustics(((q % W) / u) * 0.15, (((q / W) | 0) / u) * 0.27, t, 97) * l * k;
    if (a > 0.03) paint(q % W, (q / W) | 0, c, a);
  }
}

// the sun itself, broken up by the waves
function sunDisc(st, t, r, c, hi) {
  const { x, y } = st.sun;
  halo(x, Math.max(0, y), r * 2.6, c, 0.5);
  for (let j = 0; j < Math.min(st.rows, y + r * 1.4); j++) {
    for (let i = Math.max(0, Math.floor(x - r * 3)); i < Math.min(st.cols, x + r * 3); i++) {
      const d = hypot2((i - x) / (r * 1.9), (j - Math.max(0, y)) / r);
      const n = caustics((i / R.u) * 0.16, (j / R.u) * 0.5, t * 1.6, 91);
      const a = clamp(1.25 - d + n * 0.55, 0, 1) * smooth(1.6, 0.5, d);
      if (a > 0.04) paint(i, j, a > 0.6 ? hi : c, a);
    }
  }
}

// specks that only show where a beam crosses them
function dust(st, n) {
  const l = [];
  for (let q = 0; q < Math.round((n * st.cols * st.rows) / sq(R.u) / 16000); q++) l.push({ x: rand(0, st.cols), y: rand(0, st.rows), z: rand(0.4, 1), ph: rand(0, TAU) });
  return l;
}

function drawDust(st, l, t, dt, c) {
  for (const p of l) {
    p.x += (0.5 * p.z + 0.7 * Math.sin(t * 0.3 + p.ph)) * R.u * dt;
    p.y += (0.35 * p.z + 0.4 * Math.sin(t * 0.23 + p.ph * 2)) * R.u * dt;
    if (p.x > st.cols) p.x = 0;
    if (p.x < 0) p.x = st.cols - 1;
    if (p.y > st.rows) p.y = 0;
    const a = clamp(sunCell(st, p.x, p.y) * 2, 0, 1) * p.z * (0.6 + 0.4 * Math.sin(t * 1.4 + p.ph));
    if (a > 0.05) {
      paint(p.x, p.y, c, a);
      if (p.z > 0.85 && a > 0.4) {
        paint(p.x + 1, p.y, c, a * 0.35);
        paint(p.x - 1, p.y, c, a * 0.35);
        paint(p.x, p.y + 1, c, a * 0.35);
        paint(p.x, p.y - 1, c, a * 0.35);
      }
    }
  }
}

// rock: relief from noise, brighter on the side of the sun and where its light reaches
function crust(st, i, j, C, seed, lit, gain = 1) {
  i |= 0;
  j |= 0;
  if (i < 0 || j < 0 || i >= st.cols || j >= st.rows) return;
  const x = i / R.u;
  const y = j / R.u;
  const s = i < st.sun.x ? 0.7 : -0.7;
  const a = 0.6 * vnoise(x * 0.13 + 60, y * 0.17 + 60, seed) + 0.4 * vnoise(x * 0.42 + 60, y * 0.55 + 60, seed + 1);
  const b = 0.6 * vnoise((x + s) * 0.13 + 60, (y - 1.2) * 0.17 + 60, seed) + 0.4 * vnoise((x + s) * 0.42 + 60, (y - 1.2) * 0.55 + 60, seed + 1);
  const l = clamp(lit + (a - b) * 2.1 * gain + 0.75 * st.sunF[j * st.cols + i], 0, 1);
  if (l < 0.5) mixInto(SEG_C, C[0], C[1], l * 2);
  else mixInto(SEG_C, C[1], C[2], l * 2 - 1);
  lay(i, j, SEG_C, 1);
}

// darkens or lights everything solid according to the sun
function sunGrade(st, lo, k) {
  for (let q = 0; q < st.mask.length; q++) {
    if (st.mask[q] < 20) continue;
    const f = Math.min(1.35, lo + k * st.sunF[q]);
    LAYER[q * 3] *= f;
    LAYER[q * 3 + 1] *= f;
    LAYER[q * 3 + 2] *= f;
  }
}

// cells of stones or scales: distance to the nearest centre, to the next, and whose it is
const WORLEY = { a: 0, b: 0, id: 0, x: 0, y: 0 };

function worley(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  WORLEY.a = WORLEY.b = 9;
  for (let n = -1; n < 2; n++) for (let m = -1; m < 2; m++) {
    const h = hash2(xi + m, yi + n, seed);
    const dx = xi + m + 0.15 + 0.7 * h - x;
    const dy = yi + n + 0.15 + 0.7 * hash2(xi + m, yi + n, seed + 1) - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < WORLEY.a) {
      WORLEY.b = WORLEY.a;
      WORLEY.a = d;
      WORLEY.id = h;
      WORLEY.x = dx;
      WORLEY.y = dy;
    } else if (d < WORLEY.b) WORLEY.b = d;
  }
  return WORLEY;
}

const KRILL = [236, 120, 110];

const KRILL_HI = [255, 186, 160];

const POLAR_RAY = [96, 206, 232];

const POLAR_HI = [226, 255, 252];

const POLAR_ROCK = [[3, 12, 26], [18, 54, 84], [110, 176, 196]];

const PENGUIN_BACK = [10, 18, 34];

const PENGUIN_BELLY = [236, 244, 246];

const PENGUIN_GOLD = [255, 196, 84];

// an emperor penguin flying under water, a string of silver bubbles behind it
function penguin(x, y, a, s, t, ph) {
  const c = Math.cos(a);
  const n = Math.sin(a);
  const f = c < 0 ? -1 : 1; // belly down
  const at = (u, v) => [x + (u * c - v * f * n) * s, y + (u * n + v * f * c) * s];
  for (let q = 0; q < 13; q++) {
    const u = -3 + q * 0.5;
    const w = 1.15 * Math.pow(Math.max(0, 1 - sq((u + 0.1) / 3.1)), 0.6);
    const [x0, y0] = at(u, -w * 0.6);
    const [x1, y1] = at(u, w * 0.62);
    paint(x0, y0, PENGUIN_BACK, 1);
    seg(x0, y0, x1, y1, 0.42 * s, 0.42 * s, u > 2 ? PENGUIN_BACK : mixInto(BL_A, PENGUIN_BACK, PENGUIN_BELLY, 0.1), u > 1.9 ? PENGUIN_BACK : PENGUIN_BELLY, 1);
  }
  const g = at(1.8, 0.35);
  paint(g[0], g[1], PENGUIN_GOLD, 1);
  const b0 = at(2.9, 0);
  const b1 = at(3.9, 0.2);
  seg(b0[0], b0[1], b1[0], b1[1], 0.4, 0.35, PENGUIN_GOLD, PENGUIN_BACK, 1);
  const fl = 1.5 * Math.sin(t * 7 + ph);
  const w0 = at(0.9, -0.2);
  const w1 = at(-1.2, -0.4 + fl);
  seg(w0[0], w0[1], w1[0], w1[1], 0.5 * s, 0.35, PENGUIN_BACK, [40, 60, 88], 1);
  for (let q = 1; q < 13; q++) {
    const p = at(-3.2 - q * 1.15, 0.5 * Math.sin(q * 1.7 + ph) * (0.3 + q * 0.07));
    paint(p[0], p[1] - q * q * 0.03 * s, POLAR_HI, 0.62 * (1 - q / 13));
  }
}

const FAR_WHALE = [10, 62, 104];

const SCENES = {
  // the last hour of a summer day: wild flowers against the light, a lone tree on
  // the hill with the sun behind it, pollen in the air
  // an old garden pond in autumn, looked at from the bank: sun sifting through a
  // maple onto the pebbles, koi sliding under the lily pads with their shadows
  // the great rising: on moonless nights the whole swarm drifts up out of a canyon
  // where everything that lives makes its own light
  // daybreak on a marsh: the sun just over the trees, mist lying on still water,
  // reeds against the light and a spider's web strung with dew
  // a jungle pool in warm rain at night: moonlight dripping through the canopy onto
  // giant lily trays, every drop opening a ring of silver
  // winter morning, after an old woodblock print: a vermilion sun, a white mountain
  // in the mist, snow on the pines and not a sound
  // the edge of a reef: a wall of coral on one side, open blue on the other, and the
  // midday sun raining through; far off, another school turning like a mirror
  // the old forest by moonlight, seen from the sky: a river of tarnished silver, fog
  // caught in the treetops, and a ring of stones where a blue fire never goes out
  // dark fantasy: a blood moon behind a fortress of needles on its cliff, a broken
  // arch to a lone tower, and an aqueduct walking off through the red mist
  // open ocean from far below: the whole sky squeezed into one bright window
  // overhead, the hull of a small boat crossing it, and nothing beneath but blue
  // a drowned temple under a hole in the roof of a cave: one great shaft of day
  // falls on its steps, a stone face watches from the moss
  // a cloud forest gorge: water falling through three terraces, sun pouring in over
  // the rim, a rainbow standing in the spray and flowers crowding every ledge
  // cosmic horror: an eye as large as the wreck it has come to look at, a hill of
  // red flesh fading into green water, and one diver with a lamp
  // under the Antarctic ice: the sun comes down through one wide hole in the pack,
  // blue facets glow around it, penguins dive in from above
  whale: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      const k = (st.k = H / 100);
      const kx = Math.min(k, W / 150);
      const X = (x) => W * 0.5 + x * kx;
      const half = W / kx / 2;
      const hole = 20; // where the ice is open
      sunInit(st, X(hole), -24 * k, 126 * k, 0.72, 987);
      bake(st, () => {
        MASK = st.mask;
        halo(X(hole), -18 * k, 112 * k, [26, 146, 190], 0.95, 0.9);
        halo(X(-10), 46 * k, 100 * k, [6, 52, 104], 0.6, 0.8);
        // bergs far off, dissolving in the blue
        for (let l = 0; l < 2; l++) {
          SOLID = 24 + l * 16;
          for (let i = 0; i < W; i++) {
            const x = (i - W * 0.5) / kx;
            const y = (12 + 40 * Math.pow(vnoise(x * (0.03 + l * 0.012) + 40, l, 989), 1.8) + 5 * vnoise(x * 0.17 + 40, l, 990)) * smooth(6, 30, Math.abs(x - hole)) * (l ? 0.85 : 1.15);
            for (let j = 0; j < y * k; j++) {
              const p = j / (y * k);
              const w = vnoise(x * 0.16 + 40, (j / k) * 0.07 + x * 0.05 + 40, 991 + l);
              lay(i, j, mixInto(SEG_C, l ? [58, 158, 196] : [40, 128, 172], l ? [10, 62, 104] : [12, 66, 112], clamp(p * 0.8 + (w > 0.5 ? 0.25 : 0), 0, 1)), 0.95);
            }
            lay(i, y * k, [120, 220, 236], 0.3);
          }
        }
        // the seabed: slopes of dark rock crowded with cold-water life
        SOLID = 100;
        st.floor = crest(W, H + 1 * k, 17 * k, 0.02, 993);
        for (let i = 0; i < W; i++) for (let j = Math.max(0, Math.floor(st.floor[i])); j < H; j++) crust(st, i, j, POLAR_ROCK, 995, 0.3 - 0.02 * (j - st.floor[i]) / k, 0.9);
        for (let q = 0; q < Math.round(W / k / 5); q++) {
          const i = clamp(Math.floor(rand(0, W)), 0, W - 1);
          const y = st.floor[i] + rand(0, 5) * k;
          const C = pick([[[96, 26, 44], [255, 138, 120]], [[110, 60, 14], [255, 206, 104]], [[70, 30, 100], [206, 150, 255]], [[90, 100, 110], [240, 250, 250]]]);
          if (q % 3) coral(i, y, rand(3.5, 9) * k, pick([0, 1, 2]), C);
          else for (let m = 0; m < 5; m++) disc(i + rand(-3, 3) * k, y - rand(0, 1.6) * k, rand(0.7, 1.5) * k, rand(0.6, 1.2) * k, C[0], 1, C[1]);
        }
        sunGrade(st, 0.42, 1.35);
        // the pack itself, close overhead: facets, seams, keels hanging down
        SOLID = 170;
        const keels = [[-half + 9, 17, 42], [-half + 40, 11, 19], [-9, 8, 11], [half - 12, 16, 37], [half - 33, 8, 14]];
        for (let i = 0; i < W; i++) {
          const x = (i - W * 0.5) / kx;
          let y = 6 + 5 * vnoise(x * 0.09 + 40, 1, 997);
          for (const [kx, kw, kh] of keels) {
            const d = Math.abs(x - kx) / kw;
            if (d < 1) y = Math.max(y, kh * Math.pow(1 - d, 0.9) * (0.8 + 0.35 * vnoise(x * 0.24 + 40, kx, 998)));
          }
          y *= smooth(10, 15.5, Math.abs(x - hole) + 1.6 * vnoise(x * 0.4 + 40, 5, 999));
          if (y < 0.4) continue;
          for (let j = 0; j < y * k; j++) {
            const yy = j / k;
            const w = worley(x * 0.135 + yy * 0.05 + 60, yy * 0.105 - x * 0.02 + 60, 1001);
            const e = w.b - w.a;
            const s = x < hole ? 1 : -1;
            // each facet is a flat plane: one shade, tilted toward the hole or away
            let l = 0.28 + 0.5 * w.id + 0.22 * w.x * s + 0.35 * Math.exp(-Math.abs(x - hole) / 40) - 0.012 * yy;
            if (e < 0.05) l += 0.3;
            const lower = 1 - clamp((y - yy) / 2.2, 0, 1);
            l = clamp(l + 0.24 * lower, 0, 1);
            if (l < 0.55) mixInto(SEG_C, [8, 50, 98], [62, 160, 206], l / 0.55);
            else mixInto(SEG_C, [62, 160, 206], [226, 255, 252], (l - 0.55) / 0.45);
            lay(i, j, SEG_C, 1);
          }
          lay(i, y * k, [206, 255, 252], 0.85);
        }
        SOLID = 0;
        MASK = null;
        halo(X(hole), 0, 30 * k, [150, 246, 244], 0.55, 0.9);
      });
      st.pod = { x: rand(0, 1) * W, y: 60 * k };
      st.krill = [];
      for (let g = 0; g < 3; g++) {
        const cl = { x: rand(0.1, 0.9) * W, y: rand(0.45, 0.82) * H, ph: rand(0, TAU), list: [] };
        for (let q = 0; q < 90; q++) cl.list.push({ a: rand(0, TAU), d: Math.pow(Math.random(), 0.7), ph: rand(0, TAU), c: Math.random() });
        st.krill.push(cl);
      }
      st.birds = [];
      for (let q = 0; q < 6; q++) st.birds.push({ ph: q * 0.9 + rand(0, 0.4), s: rand(0.75, 1.15), r: rand(0.8, 1.25), v: rand(0.85, 1.1), z: rand(0, TAU) });
      st.dust = dust(st, 260);
      st.b = bubbles(st, 9);
    },
    under(st, t, dt) {
      const u = R.u;
      const k = st.k;
      sunTick(st, t);
      drawBase(st);
      // three more whales, so far away they are only shapes
      st.pod.x += 0.55 * u * dt;
      if (st.pod.x > st.cols + 70 * k) st.pod.x = -70 * k;
      for (let q = 0; q < 3; q++) {
        const x = st.pod.x - q * 23 * k;
        const y = st.pod.y + (q === 1 ? -9 : q * 3) * k + Math.sin(t * 0.3 + q * 2) * 1.5 * k;
        const s = (1 - q * 0.16) * k;
        for (let m = -9; m <= 7; m++) {
          const w = (m > 0 ? 2.1 * Math.sqrt(Math.max(0, 1 - sq(m / 7.6))) : 2.1 * Math.pow(1 + m / 9.4, 1.1) + 0.2) * s;
          const yy = y + Math.sin(t * 0.7 + q + m * 0.24) * (m < 0 ? -m * 0.1 : 0) * s;
          seg(x + m * s, yy - w * 0.7, x + m * s, yy + w * 0.9, 0.6 * s, 0.6 * s, FAR_WHALE, FAR_WHALE, 0.4);
        }
        seg(x + 2 * s, y + 1.4 * s, x - 2 * s, y + 6 * s, 0.7 * s, 0.4 * s, FAR_WHALE, FAR_WHALE, 0.5);
      }
      sunRays(st, t, POLAR_RAY, POLAR_HI, 0.72);
      sunDisc(st, t, 7 * k, POLAR_RAY, POLAR_HI);
      netOn(st, t, POLAR_HI, 0.8, st.rows * 0.6);
      for (const cl of st.krill) {
        cl.x += 0.9 * u * dt;
        if (cl.x > st.cols + 24 * u) cl.x = -24 * u;
        for (const q of cl.list) {
          const x = cl.x + Math.cos(q.a + 0.15 * Math.sin(t * 0.4 + q.ph)) * q.d * 17 * u;
          const y = cl.y + Math.sin(q.a + t * 0.05 + cl.ph) * q.d * 6 * u + Math.sin(t * 2 + q.ph) * 0.5 * u;
          paint(x, y, q.c > 0.5 ? KRILL : KRILL_HI, 0.35 + 0.45 * Math.max(0, Math.sin(t * 1.4 + q.ph)));
          if (q.c > 0.6) paint(x - 1, y, KRILL, 0.35);
        }
      }
      // the penguins loop down out of the light and back up for air
      for (const b of st.birds) {
        const a = t * 0.34 * b.v + b.ph;
        const px = (q) => st.sun.x + (Math.sin(q) * 30 + Math.sin(q * 2.3 + b.z) * 7) * b.r * k;
        const py = (q) => (21 - Math.cos(q * 2) * 17 * b.r + Math.sin(q * 1.7 + b.z) * 3) * k;
        const x = px(a);
        const y = py(a);
        penguin(x, y, Math.atan2(py(a + 0.02) - y, px(a + 0.02) - x), 0.85 * b.s * k, t, b.z);
      }
      drawDust(st, st.dust, t, dt, POLAR_HI);
      drawBubbles(st, st.b, t, dt);
    },
    over(st, t) {
      sunRays(st, t, POLAR_RAY, POLAR_HI, 0.16, true);
    },
  },

  // a sun breaking through a canyon of burning clouds, and the line of light that
  // falls from it. The phoenix itself hangs in the middle, in front of the disc
  // a seagrass meadow late in the day: low golden light coming through the blades,
  // every edge on fire, and black grass close to the eye
  // midsummer night in a forest older than anyone: moonlight slanting between the
  // trunks, a stream full of reflections, and lanterns waking up all the way back
  // a lagoon seen through a great arch of rock: sun on white sand, light rippling
  // over everything, gardens of coral in the shade
  };

function drawScenes(over, dt) {
  SC.tick = (simTime * 14) | 0;
  SC.top = over;
  for (const s of scenes) {
    if (s.fade <= 0) continue;
    if (!s.st || s.st.cols !== R.cols || s.st.rows !== R.rows) {
      s.st = { cols: R.cols, rows: R.rows };
      s.S.init(s.st);
    }
    SC.fade = s.fade;
    SC.seed = s.seed;
    const fn = over ? s.S.over : s.S.under;
    if (fn) fn(s.st, simTime, dt);
  }
}

function drawSceneInk(half) {
  const occ = R.occ;
  const sNums = sceneInkStore.nums;
  const sChars = sceneInkStore.chars;
  const sN = sceneInkStore.n;
  R.gstamp++;
  for (let g = 0; g < sN; g++) {
    const o = g * 7;
    const i = sNums[o];
    const j = sNums[o + 1];
    if (!sNums[o + 6] && occ[j * R.cols + i] >= 0) continue;
    if (!claimGlyph((i + 0.5) * R.cell, (j + 0.5) * R.cell)) continue;
    ALPHA_IO[0] = sNums[o + 5];
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(clamp(sNums[o + 2], 0, 255) | 0, clamp(sNums[o + 3], 0, 255) | 0, clamp(sNums[o + 4], 0, 255) | 0);
    ctx.fillText(sChars[g], GCELL.x, GCELL.y);
  }
  ctx.globalAlpha = 1;
}

const applySettings = (s = {}) => {
  for (const key of ["density", "speed", "size"]) if (Number.isFinite(s[key])) settings[key] = clamp(s[key], 0.2, 3);
};
applySettings(env.settings);
current = "whale";
if (typeof updateLight === "function") updateLight();
resize();
syncPopulation(true);
let lightAge = 0;
return {
  frame(dt) {
    if ((lightAge += dt) > 30) {
      lightAge = 0;
      if (typeof updateLight === "function") updateLight();
    }
    step(dt);
    render(dt);
  },
  tap(x, y) {
    tap(x * view.dpr, y * view.dpr);
  },
  resize(w, h, dpr) {
    view.w = w;
    view.h = h;
    view.dpr = dpr;
    resize();
    syncPopulation();
  },
  settings(s) {
    applySettings(s);
    syncPopulation();
  },
  stop() {
    root.replaceChildren();
  },
};
  },
});
