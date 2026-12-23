// Giant squid, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-squid",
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

function glyph(chars, c, a = 1, k = 1) {
  out.r = c[0] * k;
  out.g = c[1] * k;
  out.b = c[2] * k;
  out.a = a;
  out.ch = chars;
  out.shine = 0;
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
    id: "squid",
    label: "Giant squid",
    swatch: [64, 190, 160],
    side: true,
    tilt: 0.1,
    noBokeh: true,
    scale: 0.86,
    radius: 30,
    extent: 28,
    count: 2,
    speed: 1.25,
    turn: 0.36,
    phaseRate: 0.98,
    mode: "flow",
    direction: 90,
    spread: 0.1,
    zRange: [0.55, 1],
    keepInView: true,
    trail: { chars: "·°", color: [90, 190, 170], life: 2.0, at: [[-22, 0]] },
    variants: [
      { mantle: [30, 96, 98], hi: [96, 206, 186], dark: [8, 34, 40], glow: [186, 255, 230], eye: [236, 255, 206] },
      { mantle: [150, 44, 34], hi: [240, 122, 76], dark: [60, 12, 14], glow: [255, 214, 150], eye: [255, 230, 160] },
      { mantle: [46, 70, 120], hi: [122, 170, 226], dark: [14, 22, 50], glow: [190, 230, 255], eye: [220, 240, 255] },
    ],
    prep(e, sway, t) {
      const c = (e.phase / TAU) % 1;
      const jet = c < 0.25 ? Math.sin((c / 0.25) * Math.PI * 0.5) : Math.max(0, Math.cos(((c - 0.25) / 0.75) * Math.PI * 0.5));
      e.jet = jet;
      e.speedMod = 0.52 + 1.25 * (c > 0.2 && c < 0.55 ? Math.sin(((c - 0.2) / 0.35) * Math.PI) : 0.12);
      const fl = e.flashAt === undefined ? 99 : t - e.flashAt;
      e.flash = fl < 0.22 ? fl / 0.22 : Math.exp(-(fl - 0.22) / 2.0);
      if (e.flash < 0.01) e.flash = 0;
      const al = e.alarmAt === undefined ? 99 : t - e.alarmAt;
      e.alarm = al < 0.85 ? 1 - al / 0.85 : 0;
    },
    sample(e) {
      return squidShape(e, e.pal, SCRATCH_F[0], SCRATCH_F[1]);
    },
    // tap: giant squid flashes bioluminescent photophores, blasts an indigo ASCII ink cloud & jets away
    onTap(x, y, t) {
      const e = nearestAnimal(x, y);
      if (!e) return;
      const dx = e.x - x;
      const dy = e.y - y;
      const away = Math.atan2(dy, dx);
      e.escape = { dir: away, until: t + 1.65 };
      e.flashAt = t;
      e.alarmAt = t;
      e.phase = Math.floor(e.phase / TAU) * TAU + TAU + 0.22;
      wakeLeviathan(x, y, t);
      squidInks.push({ x: e.x, y: e.y, born: t, until: t + 5.8, seed: (Math.random() * 1e6) | 0 });
      if (squidInks.length > 4) squidInks.shift();
      for (let q = 0; q < 18; q++) {
        const a = rand(0, TAU);
        const sp = rand(18, 56) * R.dpr;
        spark(e.x, e.y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.1, 2.4), ch: "@#%&~*", c: q % 3 === 0 ? SQUID_GLOW : SQUID_INK_HI, a: 0.92, drag: 0.42 });
      }
      addRipple(x, y, { dur: 0.95, maxR: 4.5, chars: "°·~", color: SQUID_GLOW });
    },
    steer(e, t) {
      const esc = e.escape;
      if (!esc) return false;
      if (t > esc.until) {
        e.escape = null;
        return false;
      }
      const left = clamp((esc.until - t) / 1.65, 0, 1);
      STEER.dx = Math.cos(esc.dir);
      STEER.dy = Math.sin(esc.dir);
      STEER.boost = 1 + 3.0 * left;
      STEER.turn = 5.5;
      STEER.crowd = 0.2;
      return true;
    },
    over(t) {
      // billows of ink: dark, curling clouds with a violet rim, thinning into characters
      for (const k of squidInks) {
        const age = t - k.born;
        const p = age / (k.until - k.born);
        if (p >= 1) continue;
        const r = 4 + 15 * (1 - Math.pow(1 - Math.min(1, age / 2.4), 2.6));
        const a = Math.min(1, age * 5) * clamp(1 - (p - 0.35) / 0.65, 0, 1);
        fxSprite(k.x, k.y, r * 1.3, (u, v) => {
          const n = vnoise(u * 0.26 + k.seed + age * 0.22, v * 0.26 - age * 0.3, 3) * 0.65 + vnoise(u * 0.7 - age * 0.3, v * 0.7 + k.seed, 4) * 0.35;
          const d = hypot2(u, v * 1.15) / r + (n - 0.5) * 0.95;
          if (d > 1) return false;
          if (d > 0.86) return glyph(SQUID_INK_CHARS, SQUID_INK_HI, 0.95 * (1.6 - d));
          if (d > 0.6) return hitMix(SQUID_INK, SQUID_INK_HI, (d - 0.6) * 3.4, 0.85);
          return hit(SQUID_INK, 0.94);
        }, a, true, 1);
      }
      for (const e of liveAnimals()) {
        if (!(e.alarm > 0.05)) continue;
        fxMark(e.x, e.y - 9 * scaleFor(e) * R.cell - (1 - e.alarm) * 2 * R.px, "!", SQUID_ALARM, Math.min(1, e.alarm * 2));
      }
    },
    reset() {
      squidInks.length = 0;
    },
  },
  ];

const squidInks = [];

 // { x, y, born, until, seed }
const SQUID_DARK = [10, 6, 14];

const SQUID_GLOW = [184, 76, 104];

const SQUID_INK = [6, 14, 18];

const SQUID_INK_HI = [34, 84, 84];

const SQUID_INK_CHARS = "@#%&~*·";

const SQUID_ALARM = [242, 196, 98];

function squidShape(e, P, u, v) {
  const av = v < 0 ? -v : v;
  if (u > 13.6 || u < -23.6 || av > 8) return false;
  const fl = e.flash;
  // lights on the skin run from the tail to the eyes
  const lamp = (s, row) => Math.pow(0.5 + 0.5 * Math.sin(s * 9 - e.phase * 1.6 + row), 4);
  if (u > -2 && u < 13.4) {
    const s = (13.4 - u) / 15.4; // 0 tail point .. 1 collar
    const r = (2.95 * Math.pow(Math.sin(Math.PI * 0.5 * Math.min(1, s * 1.35)), 0.8) + 0.25 * smooth(0.86, 1, s)) * (1 - 0.13 * e.jet * (1 - s * 0.4));
    if (av < r) {
      const d = v / r;
      const wet = Math.exp(-sq((d + 0.42) / 0.16));
      const spot = worley(u * 0.95 + 40, v * 1.1 + 40, e.seed & 255);
      let k = 1.12 - 0.5 * d * d + 0.12 * -d;
      if (Math.abs(av - r * 0.72) < 0.24 && WORLEY.id > 0.35 && s > 0.12) return hitMix(P.hi, P.glow, clamp(0.25 + 0.75 * lamp(s, 0) + fl, 0, 1), 1, 0, 1.05);
      if (spot.a < 0.3) return hit(P.dark, 1, 0, 1.5 + 1.4 * fl);
      if (wet > 0.35) return hitMix(P.hi, WHITE, wet * 0.5, 1, 0, 1);
      return hitMix(P.mantle, P.hi, clamp(0.45 - d * 0.45 + 0.4 * fl, 0, 1), 1, 0, k);
    }
    // fins like a pair of wings, sheer at the hem, rippling front to back
    if (u > 3.6) {
      const f = (13 - u) / 9.4;
      const w = r + 4.6 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(f, 0, 1), 0.82)), 0.85) * (0.9 + 0.12 * Math.sin(e.phase * 1.4 - f * 5));
      if (f > 0 && f < 1 && av < w) {
        const q = (av - r) / (w - r);
        const fold = 0.5 + 0.5 * Math.sin(e.phase * 1.4 - f * 9 + q * 1.5);
        if (q > 0.86) return hitMix(P.hi, P.glow, 0.35 + 0.5 * fl, 0.9);
        return hitMix(P.mantle, P.hi, fold * 0.7, 0.92 - 0.42 * q, 0, 0.8 + 0.35 * fold);
      }
    }
  }
  // the head: narrow, with an eye as wide as a plate on each side
  if (u <= -1.6 && u > -5.2) {
    const ed = ell(u, av, -3.2, 1.65, 1.0, 0.86);
    if (ed < 1) return ell(u, av, -2.95, 1.85, 0.26, 0.24) < 1 ? hit(WHITE) : ed < 0.42 ? hit(SQUID_DARK) : hit(P.eye, 1, 0, 1.08);
    if (av < 1.75 - 0.09 * sq(u + 3)) return hitMix(P.mantle, P.hi, v < 0 ? 0.55 : 0.1, 1, 0, 1.05 - 0.12 * av + 0.3 * fl);
  }
  if (u < -4.2) {
    const d = -4.2 - u;
    // eight arms, thick at the root, woven together and drawn to a point
    const p = d / 11.5;
    if (p < 1) for (let q = 0; q < 6; q++) {
      const f = (q - 2.5) / 2.5;
      const c = f * (1.15 + p * (2.1 - 1.3 * e.jet)) + Math.sin(e.phase * 1.05 - p * 3.4 + q * 1.25) * 1.15 * p;
      const w = 0.74 * Math.pow(1 - p, 0.7) + 0.1;
      const y = v - c;
      if (Math.abs(y) < Math.max(w, e.thin * 0.42)) {
        if (y > w * 0.35 && p > 0.15 && (d * 1.5) % 1 < 0.45) return hitMix(P.hi, P.glow, 0.3 + 0.6 * fl, 1);
        return hitMix(P.mantle, P.hi, y < 0 ? 0.6 : 0.12, 1, 0, (q & 1 ? 0.82 : 1.05) * (1 - 0.25 * p) + 0.3 * fl);
      }
    }
    // the two long whips, ending in clubs set with hooks
    const m = d / 19;
    if (m < 1) for (let s = -1; s <= 1; s += 2) {
      const y = Math.abs(v - s * (0.8 + m * 2.3) - Math.sin(e.phase * 0.85 - m * 4.6 + s * 0.8) * 1.9 * m);
      const club = m > 0.84 ? 0.85 * Math.sin(Math.PI * clamp((m - 0.84) / 0.16, 0, 1)) : 0;
      if (y < Math.max(0.24 + club, e.thin * 0.42)) return club > 0.3 ? hitMix(P.hi, P.glow, y < club * 0.5 ? 0.85 : 0.35, 1, 0, 1 + 0.2 * fl) : hit(P.hi, 0.95, 0, 0.92 + 0.3 * fl);
    }
  }
  return false;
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

// "!" and "?" above somebody's head
function fxMark(x, y, kind, c, a = 1) {
  const s = settings.size;
  if (kind === "!") {
    fxSeg(x, y - 3.4 * R.px * s, x, y - 1.1 * R.px * s, 0.62 * s, c, a, true, 0.4 * s);
    fxSeg(x, y + 0.35 * R.px * s, x, y + 0.35 * R.px * s, 0.52 * s, c, a);
  } else {
    fxSprite(x, y - 1.6 * R.px * s, 3, (u, v) => (Math.abs(hypot2(u, v + 0.6) - 1.15) < 0.4 && !(u < 0 && v > -0.6) ? hit(c) : Math.abs(u) < 0.4 && v > 0.4 && v < 1.3 ? hit(c) : ell(u, v, 0, 2.1, 0.45, 0.45) < 1 ? hit(c) : false), a, true, s);
  }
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

// drifting specks: pollen, plankton, embers, petals of light. Speeds in units/s
function motes(st, n, o) {
  const m = { o, list: [] };
  const N = Math.round((n * st.cols * st.rows) / sq(R.u) / 16000);
  for (let q = 0; q < N; q++) m.list.push({ x: rand(0, st.cols), y: rand(o.y0 ?? 0, o.y1 ?? 1) * st.rows, z: rand(0.35, 1), ph: rand(0, TAU), c: pick(o.colours) });
  return m;
}

function drawMotes(st, m, t, dt) {
  const o = m.o;
  const y0 = (o.y0 ?? 0) * st.rows;
  const y1 = (o.y1 ?? 1) * st.rows;
  for (const p of m.list) {
    p.x += (o.vx * p.z + Math.sin(t * 0.5 + p.ph) * (o.sway ?? 0.6)) * R.u * dt;
    p.y += o.vy * p.z * R.u * dt;
    if (p.x < -1) p.x += st.cols + 2;
    else if (p.x > st.cols + 1) p.x -= st.cols + 2;
    if (p.y < y0) p.y += y1 - y0;
    else if (p.y > y1) p.y -= y1 - y0;
    const edge = Math.min(1, Math.min(p.y - y0, y1 - p.y) / (4 * R.u) + (o.hard ? 1 : 0));
    const tw = 0.5 + 0.5 * Math.sin(t * (o.blink ?? 1.1) + p.ph * 3);
    const a = o.a * p.z * edge * (0.25 + 0.75 * tw * tw);
    if (o.ch && p.z > 0.72) ink(p.x, p.y, o.ch[(p.ph * 10) % o.ch.length | 0], p.c, a);
    else paint(p.x, p.y, p.c, a);
    if (p.z > 0.86 && o.glow !== false) {
      const b = a * 0.22;
      paint(p.x - 1, p.y, p.c, b);
      paint(p.x + 1, p.y, p.c, b);
      paint(p.x, p.y - 1, p.c, b);
      paint(p.x, p.y + 1, p.c, b);
    }
  }
}

// the net of light that waves throw: bright threads between dark cells
function caustics(x, y, t, s) {
  const a = vnoise(x + t * 0.22, y + t * 0.1, s) - vnoise(x * 1.1 - t * 0.17, y * 1.1 + 3 - t * 0.13, s + 1);
  const k = 1 - Math.abs(a) * 5.5;
  return k > 0 ? k * k : 0;
}

 // the lit scene on screen
let MASK = null;

let SOLID = 0;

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

const ABY_TEAL = [30, 128, 106];

const ABY_DEEP = [8, 40, 42];

const ABY_FLESH = [[10, 4, 5], [94, 28, 16], [206, 88, 38]];

const ABY_COLD = [58, 150, 128];

const ABY_GOLD = [255, 186, 96];

const ABY_LAMP = [255, 176, 84];

const ABY_IRIS = [[214, 168, 82], [168, 186, 128], [74, 150, 126], [10, 44, 46]];

const ABY_PUPIL = [3, 8, 16];

const ABY_INK = [2, 4, 6];

const ABY_WOOD = [[8, 6, 7], [120, 56, 26], [255, 168, 84]];

const ABY_RIDGE = [5, 22, 25];

const EYE = { x: -41, y: 45, rx: 26, ry: 34, c: Math.cos(0.24), s: Math.sin(0.24) };

function makeLeviathan(st) {
  const k = Math.min(st.rows / 100, st.cols / 150);
  const deck = (x) => 93 - (x + 6) * 0.3; // the sloping deck of the wreck
  return { k, cx: st.cols * 0.5, deck, man: { x: 27, y: deck(27) }, open: 1, wake: -99, tx: 0, ty: 0, lx: 0.4, ly: 0.3, size: 1, next: 9, shut: -99, lamp: 1, aim: Math.PI + 0.35 };
}

// how far right the creature reaches at height y
const ABY_EDGE = [[-8, -20], [4, -13], [16, -8], [30, -5.5], [46, -7], [60, -12], [70, -19], [82, -27], [101, -44]];

function abyssEdge(y) {
  let q = 0;
  while (q < ABY_EDGE.length - 2 && y > ABY_EDGE[q + 1][0]) q++;
  const p = clamp((y - ABY_EDGE[q][0]) / (ABY_EDGE[q + 1][0] - ABY_EDGE[q][0]), 0, 1);
  return lerp(ABY_EDGE[q][1], ABY_EDGE[q + 1][1], p * p * (3 - 2 * p) * 0.5 + p * 0.5);
}

const FLESH_C = [0, 0, 0];

// the skin at a point: wet folds running round the eye, warm where the lamp
// reaches it, cold green where the light from above does
function fleshAt(x, y, d) {
  const n = vnoise(x * 0.12 + 90, y * 0.12 + 90, 501);
  const m = vnoise(x * 0.5 + 90, y * 0.5 + 90, 502);
  const fold = Math.sin(d * 19 + n * 5.5);
  const crease = Math.pow(Math.max(0, -fold), 3);
  const warm = Math.exp(-sq((x + 14) / 34) - sq((y - 82) / 34));
  const cold = Math.exp(-sq((x + 6) / 15)) * smooth(66, 10, y);
  let lit = 0.12 + 0.95 * warm * (0.62 + 0.38 * fold) + 0.24 * (m - 0.5) - 0.5 * crease * (0.3 + warm);
  lit = clamp(lit, 0, 1);
  if (lit < 0.5) mixInto(FLESH_C, ABY_FLESH[0], ABY_FLESH[1], lit * 2);
  else mixInto(FLESH_C, ABY_FLESH[1], ABY_FLESH[2], lit * 2 - 1);
  if (cold > 0.05) mixInto(FLESH_C, FLESH_C, ABY_COLD, clamp(cold * (0.2 + 0.5 * m + 0.25 * fold), 0, 0.75));
  // wet pores catching the lamp
  if (warm > 0.25 && m > 0.7 && hash2(Math.round(x * 2.2), Math.round(y * 2.2), 503) > 0.62) mixInto(FLESH_C, FLESH_C, ABY_GOLD, 0.65 * warm);
  return FLESH_C;
}

function paintAbyss(st, b, W, H) {
  const k = b.k;
  const X = (x) => b.cx + x * k;
  // green light sinking from the upper right, thick with silt
  halo(X(46), -14 * k, 82 * k, ABY_TEAL, 0.95, 0.92);
  halo(X(14), 34 * k, 58 * k, ABY_DEEP, 0.9, 1);
  halo(X(28), b.man.y * k, 34 * k, [120, 44, 16], 0.42, 0.8);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5 - b.cx) / k;
      const y = (j + 0.5) / k;
      const o = (j * W + i) * 3;
      const n = 0.6 * vnoise(x * 0.05 + 40, y * 0.07 + 40, 505) + 0.4 * vnoise(x * 0.14 + 40, y * 0.17 + 40, 506);
      const f = 0.45 + 1.05 * n;
      LAYER[o] *= f;
      LAYER[o + 1] *= f;
      LAYER[o + 2] *= f;
    }
  }
  // its back: a long ridge set with pale suckers, sinking away into the murk
  const back = (x) => 13 + 0.42 * (x + 8) + 0.0016 * sq(x + 8) + 3.2 * (vnoise(x * 0.12 + 30, 1, 507) - 0.5) * 2;
  for (let i = Math.floor(X(-14)); i < W; i++) {
    const x = (i + 0.5 - b.cx) / k;
    const y0 = back(x);
    for (let j = Math.max(0, Math.floor(y0 * k)); j < H; j++) {
      const p = (j / k - y0) / 46;
      const n = vnoise(x * 0.2 + 60, (j / k) * 0.12 + 60, 508);
      lay(i, j, mixInto(SEG_C, ABY_RIDGE, ABY_INK, clamp(p + (n - 0.5) * 0.4, 0, 1)), 0.93 - 0.42 * smooth(0.5, 1.3, p));
    }
  }
  for (let q = 0; q < 34; q++) {
    const x = -4 + q * 2.35 + rand(-0.5, 0.5);
    const f = Math.exp(-q / 17);
    const r = (2.1 * f + 0.55) * rand(0.8, 1.15) * k;
    const y = (back(x) + rand(-0.4, 0.8)) * k;
    disc(X(x), y, r, r * 0.8, mix(ABY_RIDGE, ABY_COLD, 0.25 + 0.4 * f), 0.95, mix(ABY_COLD, WHITE, 0.25 * f));
    disc(X(x), y + r * 0.1, r * 0.52, r * 0.4, ABY_RIDGE, 0.95);
  }
  // the hill of flesh
  for (let j = 0; j < H; j++) {
    const y = (j + 0.5) / k;
    const ed = abyssEdge(y);
    for (let i = 0; i < Math.min(W, X(ed + 2)); i++) {
      const x = (i + 0.5 - b.cx) / k;
      const w = ed + 1.6 * (vnoise(y * 0.5 + 20, 1, 509) - 0.5) * 2;
      if (x > w) continue;
      const u = ((x - EYE.x) * EYE.c - (y - EYE.y) * EYE.s) / EYE.rx;
      const v = ((x - EYE.x) * EYE.s + (y - EYE.y) * EYE.c) / EYE.ry;
      lay(i, j, fleshAt(x, y, hypot2(u, v)), 1);
      if (w - x < 1 && y < 74) lay(i, j, ABY_COLD, 0.55 * smooth(74, 20, y));
    }
  }
  // a brow of swollen lobes hanging over the eye
  for (let q = 0; q < 23; q++) {
    const a = lerp(-2.95, -0.05, q / 22);
    for (let row = 0; row < 2; row++) {
      const d = row ? 1.17 : 1.075;
      const eu = Math.cos(a) * d * EYE.rx;
      const ev = Math.sin(a) * d * EYE.ry;
      const x = EYE.x + eu * EYE.c + ev * EYE.s;
      const y = EYE.y - eu * EYE.s + ev * EYE.c;
      const lit = smooth(-2.2, -0.4, a);
      const r = (row ? 2.6 : 2.1) * k * (0.8 + 0.45 * hash2(q, row, 511));
      disc(X(x), y * k, r, r * 1.2, mix(ABY_FLESH[0], ABY_COLD, 0.1 + 0.34 * lit), 1, mix(ABY_FLESH[1], ABY_COLD, lit));
      if (lit > 0.45) disc(X(x) + r * 0.3, y * k - r * 0.45, r * 0.26, r * 0.22, mix(ABY_COLD, WHITE, 0.55), 0.9);
    }
  }
  // suckers on an arm folded against its head
  for (const [x, y, r] of [[-72, 34, 3.4], [-66, 26, 3], [-73, 45, 3.6], [-66, 39, 2.7], [-60.5, 17, 2.5], [-74, 56, 3.2], [-67, 50.5, 2.5]]) {
    disc(X(x), y * k, r * k, r * k, ABY_FLESH[1], 1, ABY_FLESH[2]);
    disc(X(x), y * k, r * 0.72 * k, r * 0.72 * k, ABY_FLESH[0], 1);
    disc(X(x) + 0.3 * k, y * k + 0.4 * k, r * 0.4 * k, r * 0.36 * k, ABY_FLESH[1], 0.8);
  }

  // the wreck: a tilted deck, broken masts and rails, a leaning wheelhouse
  for (let i = Math.floor(X(-20)); i < W; i++) {
    const x = (i + 0.5 - b.cx) / k;
    const y0 = b.deck(x) + (x < -8 ? sq(-8 - x) * 0.09 : 0) + 0.8 * (vnoise(x * 0.9 + 50, 1, 513) - 0.5);
    for (let j = Math.max(0, Math.floor(y0 * k)); j < H; j++) {
      const y = j / k;
      const g = Math.exp(-sq((x - b.man.x + 3) / 17) - sq((y - b.man.y) / 9));
      // planks running along the slope, with nails and gaps
      const q = (y - y0) / 1.5;
      const seam = q - Math.floor(q) < 0.24 || ((x + Math.floor(q) * 3.7) / 6.5 + 40) % 1 < 0.06;
      const n = vnoise(x * 0.7 + 30, y * 1.3 + 30, 514);
      const l = clamp(g * (0.55 + 0.6 * n) - (seam ? 0.3 : 0), 0, 1);
      if (l < 0.5) mixInto(SEG_C, ABY_WOOD[0], ABY_WOOD[1], l * 2);
      else mixInto(SEG_C, ABY_WOOD[1], ABY_WOOD[2], l * 2 - 1);
      lay(i, j, SEG_C, 1);
    }
    lay(i, y0 * k, mixInto(SEG_C, ABY_COLD, ABY_LAMP, Math.exp(-sq((x - b.man.x) / 16))), 0.42);
  }
  const post = (x, h, lean, w) => {
    const y = b.deck(x);
    const g = Math.exp(-sq((x - b.man.x) / 20));
    seg(X(x), y * k + 1, X(x + lean), (y - h) * k, w * k, w * 0.55 * k, ABY_INK, mix(ABY_INK, ABY_COLD, 0.2), 1);
    seg(X(x) - w * k, y * k, X(x + lean) - w * 0.5 * k, (y - h) * k, 0.4, 0.4, mix(ABY_INK, ABY_LAMP, g * 0.8), mix(ABY_INK, ABY_COLD, 0.4), 0.8);
  };
  for (let x = -8; x < 82; x += 5.2) if (hash2(Math.round(x * 7), 1, 515) > 0.3 && Math.abs(x - b.man.x) > 4) post(x, 3.4 + 2.5 * hash2(Math.round(x), 2, 515), (hash2(Math.round(x), 3, 515) - 0.5) * 3, 0.28);
  post(-3, 17, -5, 0.6);
  post(1.5, 11, 3, 0.45);
  post(44, 31, 7, 0.95);
  post(61, 22, 5, 0.7);
  seg(X(41.5), 55 * k, X(60), 47 * k, 0.6 * k, 0.4 * k, ABY_INK, ABY_INK, 1);
  // ropes sagging from the mast
  for (const [x0, y0, x1, y1] of [[50.5, 47, 66, 52], [50, 49, 33, 80], [51, 47, 78, 62]]) for (let q = 0; q < 60; q++) {
    const p = q / 60;
    lay(X(lerp(x0, x1, p)), (lerp(y0, y1, p) + 5 * Math.sin(p * Math.PI)) * k, ABY_INK, 0.95);
  }
  for (let j = Math.floor(51 * k); j < 75 * k; j++) for (let i = Math.floor(X(65)); i < X(80); i++) {
    const x = (i - b.cx) / k - (j / k - 70) * -0.18;
    const y = j / k;
    if (x < 67 || x > 79 || (y < 55 && x < 70)) continue;
    const win = Math.abs(((x - 67) % 4) - 2) < 1 && y > 59 && y < 63;
    lay(i, j, win ? [16, 52, 50] : ABY_INK, 1);
  }
}

// a tap makes it notice: it turns to the spot, and the lamp dies for a moment
function wakeLeviathan(x, y, t) {
  const s = scenes.find((q) => q.id === "squid" && !q.leaving && q.st && q.st.beast);
  if (!s) return;
  s.st.beast.wake = t;
  s.st.beast.tx = x / R.cell;
  s.st.beast.ty = y / R.cell;
}

const ABY_C = [0, 0, 0];

function drawAbyss(st, t, dt) {
  const b = st.beast;
  const k = b.k;
  const X = (x) => b.cx + x * k;
  const awake = t >= b.wake ? clamp(1 - (t - b.wake - 5) / 3, 0, 1) : 0;
  // slow beams from the surface
  for (let j = 0; j < 62 * k; j++) {
    const p = j / (62 * k);
    for (let i = Math.floor(X(2)); i < st.cols; i++) {
      const x = (i - b.cx) / k + j / k * 0.42;
      const v = vnoise(x * 0.085 + t * 0.035, 1.5, 521) * 0.7 + vnoise(x * 0.25 - t * 0.05, 4.5, 522) * 0.4 - 0.5;
      if (v > 0) paint(i, j, ABY_COLD, v * 0.62 * (1 - p) * (1 - p) * smooth(2, 26, x));
    }
  }
  for (let j = 0; j < 9 * k; j++) for (let i = Math.floor(X(18)); i < st.cols; i++) {
    const c = caustics(((i / R.u) * 0.12), (j / R.u) * 0.4, t, 91) * (1 - j / (9 * k)) * smooth(18, 40, (i - b.cx) / k);
    if (c > 0.05) paint(i, j, ABY_IRIS[1], c * 0.6);
  }
  abyssEye(st, b, t, dt, awake);

  // an arm lying along the bottom, coiling a little higher whenever it is awake
  b.rise = (b.rise || 0) + (awake - (b.rise || 0)) * Math.min(1, dt * 0.9);
  abyssArm(b, -66, 104, 0.95 + 0.25 * b.rise, -2.25, 58 + 12 * b.rise, 6.6, t, 0, 0.55, 1);

  // the diver: a few cells of courage
  const m = b.man;
  const flick = awake > 0 && t - b.wake < 2.6 ? (hash2((t * 14) | 0, 1, 523) > 0.62 ? 0.9 : 0.06) : 0.92 + 0.08 * Math.sin(t * 9) * Math.sin(t * 2.3);
  b.lamp += (flick - b.lamp) * Math.min(1, dt * 22);
  const mx = X(m.x);
  const my = m.y * k;
  const z = 1.35 * k; // the size of a man, down here
  const hx = mx - 2.5 * z;
  const hy = my - 5.4 * z;
  const goal = awake > 0 ? Math.atan2(b.ty - hy, b.tx - hx) : Math.atan2(EYE.y * k + 14 * k * Math.sin(t * 0.21) - hy, X(EYE.x) - hx);
  b.aim += angleDiff(goal, b.aim) * Math.min(1, dt * 1.6);
  const ca = Math.cos(b.aim);
  const sa = Math.sin(b.aim);
  const L = 58 * k;
  for (let j = Math.max(0, Math.floor(hy - L)); j < Math.min(st.rows, hy + L * 0.5); j++) {
    for (let i = Math.max(0, Math.floor(hx - L)); i < Math.min(st.cols, hx + L); i++) {
      const dx = i + 0.5 - hx;
      const dy = j + 0.5 - hy;
      const al = dx * ca + dy * sa;
      if (al < 0.5 || al > L) continue;
      const lat = Math.abs(-dx * sa + dy * ca) / (0.8 * k + al * 0.24);
      if (lat > 1) continue;
      const p = al / L;
      paint(i, j, ABY_LAMP, b.lamp * (1 - lat * lat) * Math.pow(1 - p, 2.2) * (0.28 + 0.24 * vnoise(i * 0.12 + t * 0.4, j * 0.12, 524)));
    }
  }
  halo(hx, hy, 9 * k, ABY_LAMP, 0.6 * b.lamp);
  const br = Math.sin(t * 1.4) * 0.12 * k;
  halo(mx, my - 4 * k, 13 * k, ABY_LAMP, 0.36 * b.lamp);
  const S = (x0, y0, x1, y1, w0, w1) => seg(mx + x0 * z, my + y0 * z, mx + x1 * z, my + y1 * z, w0 * z, w1 * z, ABY_INK, ABY_INK, 1);
  S(-0.5, 0, -0.35, -2.9, 0.42, 0.5);
  S(0.9, 0.1, 0.3, -2.9, 0.42, 0.5);
  S(0, -2.8, 0, -5 + br / k, 0.95, 0.9);
  S(1, -3.4, 1, -5.1 + br / k, 0.75, 0.7); // tanks
  disc(mx - 0.1 * z, my - 6.5 * z + br, 0.95 * z, 0.95 * z, ABY_INK, 1);
  S(-0.3, -4.9, -2.3, -5.3, 0.4, 0.32);
  S(0.5, -4.6, 1.5, -2.9, 0.38, 0.32);
  // edges picked out by his own lamp
  seg(mx - 1.05 * z, my - 0.4 * z, mx - 1.05 * z, my - 6.6 * z, 0.4, 0.4, ABY_LAMP, ABY_LAMP, 0.75 * b.lamp);
  disc(hx, hy, 0.75 * k, 0.75 * k, WHITE, Math.min(1, b.lamp * 1.1));
  // his breath, going up in bursts; faster when he is afraid
  const beat = (t * (awake > 0 ? 0.9 : 0.36)) % 1;
  if (beat < 0.3 && Math.random() < dt * 16) st.air.push({ x: mx, y: my - 7 * k, r: rand(0.25, 0.75) * k, ph: rand(0, TAU) });
  for (let q = st.air.length - 1; q >= 0; q--) {
    const a = st.air[q];
    a.y -= (6 + a.r) * k * dt;
    if (a.y < -4) st.air.splice(q, 1);
    else {
      const x = a.x + Math.sin(t * 2 + a.ph) * 0.8 * k;
      if (a.r > 0.75) disc(x, a.y, a.r, a.r, ABY_COLD, 0.5, WHITE);
      else paint(x, a.y, ABY_IRIS[1], 0.6);
    }
  }
}

function abyssEye(st, b, t, dt, awake) {
  const k = b.k;
  // it watches the diver; the pointer; whatever has just been touched
  let gx = b.cx + b.man.x * k;
  let gy = (b.man.y - 5) * k;
  if (awake > 0) {
    gx = b.tx;
    gy = b.ty;
  } else if (pointer.active) {
    gx = pointer.x / R.cell;
    gy = pointer.y / R.cell;
  }
  const ex = b.cx + EYE.x * k;
  const ey = EYE.y * k;
  const dx = gx - ex;
  const dy = gy - ey;
  const d0 = hypot2(dx, dy) || 1;
  const far = Math.min(1, d0 / (60 * k));
  // heavy, deliberate movements, except when something wakes it
  const v = Math.min(1, dt * (awake > 0 ? 6 : 0.9));
  b.lx += ((dx / d0) * far - b.lx) * v;
  b.ly += ((dy / d0) * far - b.ly) * v;
  // the pupil: wide in the dark, breathing, a pinprick when it stares
  b.size += ((awake > 0 ? 0.56 : 1.02 + 0.1 * Math.sin(t * 0.4)) - b.size) * Math.min(1, dt * (awake > 0 ? 7 : 0.7));
  if (t > b.next) {
    b.shut = t;
    b.next = t + rand(9, 18);
  }
  const bl = (t - b.shut) / 2.2; // a slow, wet blink
  const closed = bl > 0 && bl < 1 && awake < 0.4 ? Math.pow(Math.sin(bl * Math.PI), 1.4) : 0;
  const lidUp = lerp(-0.86 - 0.12 * awake, 0.22, closed);
  const lidLow = lerp(1.05, 0.2, closed);
  const pu = b.lx * 0.36;
  const pv = b.ly * 0.3;
  const R0 = EYE.ry * 1.06 * k;
  const shake = awake > 0.9 ? (hash2((t * 24) | 0, 2, 525) - 0.5) * 0.012 : 0;
  for (let j = Math.max(0, Math.floor(ey - R0)); j < Math.min(st.rows, ey + R0); j++) {
    for (let i = Math.max(0, Math.floor(ex - R0)); i < Math.min(st.cols, ex + R0); i++) {
      const x = (i + 0.5 - ex) / k;
      const y = (j + 0.5 - ey) / k;
      const u = (x * EYE.c - y * EYE.s) / EYE.rx;
      const w = (x * EYE.s + y * EYE.c) / EYE.ry;
      const q = u * u + w * w;
      if (q > 1) continue;
      const bow = 0.3 * u * u;
      if (w < lidUp + bow || w > lidLow - bow) {
        // the lids, wrinkled, with a wet red edge
        const e = Math.min(Math.abs(w - lidUp - bow), Math.abs(w - lidLow + bow));
        const f = fleshAt(x + EYE.x, y + EYE.y + closed * 6, 1.05 + e * 0.8);
        if (e < 0.035) mixInto(f, f, ABY_FLESH[2], 0.55);
        paint(i, j, f, 1);
        continue;
      }
      const a = u - pu - shake;
      const c = w - pv;
      const r = Math.sqrt(sq(a * 1.12) + c * c);
      const rp = 0.3 * b.size;
      const n0 = Math.atan2(c, a);
      const fib = vnoise(n0 * 17 + 60, r * 3.4, 526);
      const fine = vnoise(n0 * 46 + 160, r * 7, 527);
      const pr = r / (rp * (1 + 0.05 * (fib - 0.5)));
      if (pr < 1) {
        // not quite black: something moves far down inside
        const g = vnoise(a * 9 + t * 0.12, c * 9 - t * 0.09, 528);
        paint(i, j, mixInto(ABY_C, ABY_PUPIL, ABY_DEEP, clamp((g - 0.5) * 0.9 + 0.2 * pr * pr, 0, 0.5)), 1);
        continue;
      }
      const p = (r - rp) / (1.02 - rp);
      const z = clamp(p + (fib - 0.5) * 0.34, 0, 1);
      if (z < 0.24) mixInto(ABY_C, ABY_IRIS[0], ABY_IRIS[1], z / 0.24);
      else if (z < 0.6) mixInto(ABY_C, ABY_IRIS[1], ABY_IRIS[2], (z - 0.24) / 0.36);
      else mixInto(ABY_C, ABY_IRIS[2], ABY_IRIS[3], (z - 0.6) / 0.4);
      // a globe lit from the upper right, shadowed by its brow; warmed from below
      const nz = Math.sqrt(1 - q);
      let l = 0.34 + 0.6 * clamp(0.62 * u - 0.5 * w + 0.5 * nz, 0, 1) + 0.24 * Math.max(0, w) ;
      l *= smooth(lidUp + bow - 0.02, lidUp + bow + 0.34, w) * 0.8 + 0.2;
      l *= smooth(1, 0.8, q) * 0.55 + 0.45;
      l *= (0.62 + 0.55 * fib) * (fine > 0.6 ? 1.18 : 0.92) * (pr < 1.12 ? 0.7 : 1) * (1 + 0.3 * awake);
      ABY_C[0] *= l * (1 + 0.45 * Math.max(0, w) * b.lamp);
      ABY_C[1] *= l;
      ABY_C[2] *= l * (1 - 0.25 * Math.max(0, w));
      // wet glints where the surface light lands
      const gl = Math.exp(-sq((u - 0.46) / 0.17) - sq((w + 0.46) / 0.13));
      if (gl > 0.12 && hash2(i, j, 529) < gl * 0.85) mixInto(ABY_C, ABY_C, WHITE, 0.45 + 0.35 * gl);
      paint(i, j, ABY_C, 1);
    }
  }
  if (closed < 0.4) {
    // the window of light on the cornea, and the diver's lamp, tiny, in the pupil
    const wx = ex + (0.2 * EYE.rx * EYE.c - 0.3 * EYE.ry * -EYE.s * -1) * k;
    disc(wx, ey - 0.3 * EYE.ry * k, 1.7 * k, 1.1 * k, ABY_IRIS[1], 0.85, WHITE);
    const lx = ex + (pu * EYE.rx * EYE.c + pv * EYE.ry * EYE.s + 2.4) * k;
    const ly = ey + (-pu * EYE.rx * EYE.s + pv * EYE.ry * EYE.c + 3) * k;
    disc(lx, ly, 0.62 * k, 0.62 * k, ABY_LAMP, 0.9 * b.lamp);
  }
}

// an arm drawn from its root outward; suckers line the inner side
const ARM_A = [0, 0, 0];

const ARM_B = [0, 0, 0];

function abyssArm(b, x0, y0, ang, curl, L, w0, t, id, tone, side) {
  const k = b.k;
  const n = Math.ceil(L * 1.1);
  const s = (L * k) / n;
  let x = b.cx + x0 * k;
  let y = y0 * k;
  for (let q = 0; q < n; q++) {
    const p = q / n;
    const a = ang + curl * p + 2.4 * Math.sign(curl) * Math.pow(p, 5) + 0.14 * Math.sin(t * 0.4 + id - p * 5) * (0.3 + p);
    const dx = Math.cos(a);
    const dy = -Math.sin(a);
    const w = (w0 * Math.pow(1 - p, 0.75) + 0.35) * k * 0.6;
    const warm = clamp(1 - hypot2((x - b.cx) / k - b.man.x, y / k - b.man.y) / 44, 0, 1);
    mixInto(ARM_A, ABY_FLESH[0], mixInto(ARM_B, ABY_FLESH[1], ABY_FLESH[2], 0.45 + 0.55 * warm), 0.55 + tone * (0.3 + 0.4 * warm));
    seg(x, y, x + dx * s, y + dy * s, w, w, ARM_A, ARM_A, 1);
    mixInto(ARM_A, ABY_FLESH[0], ABY_FLESH[1], tone * (0.6 + 0.7 * warm) * (0.75 + 0.25 * Math.sin(q * 1.3)));
    seg(x, y + 0.9, x + dx * s, y + dy * s + 0.9, w - 0.8, w - 0.8, ARM_A, ARM_A, 1);
    const r = Math.min(1.35 * k, w * 0.46);
    if (q > 2 && q % 3 === 0 && r > 0.6) {
      const ox = x + dy * w * 0.55 * side;
      const oy = y - dx * w * 0.55 * side;
      mixInto(ARM_A, ABY_FLESH[1], ABY_GOLD, 0.2 + 0.6 * warm);
      ARM_A[0] *= tone + 0.4;
      ARM_A[1] *= tone + 0.4;
      ARM_A[2] *= tone + 0.4;
      disc(ox, oy, r, r, ARM_A, 1);
      if (r > 1) disc(ox, oy, r * 0.5, r * 0.5, ABY_FLESH[0], 1);
    }
    x += dx * s;
    y += dy * s;
  }
}

// every minute or so an arm slides out of the dark behind the diver, hangs over
// him, and withdraws. It comes at once when the eye is awake
function creepingArm(b, t) {
  const c = (t % 58) / 58;
  const calm = smooth(0.3, 0.55, c) * (1 - smooth(0.78, 0.94, c));
  const out = Math.max(calm, 0.85 * (b.rise || 0));
  if (out < 0.02) return;
  abyssArm(b, 88, 74, 2.3 + 0.1 * out, 0.95, 84 * out, 8, t, 3, 0.5, -1);
}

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
  squid: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const b = (st.beast = makeLeviathan(st));
      bake(st, () => paintAbyss(st, b, W, H));
      st.m = motes(st, 110, { vx: 0.25, vy: 0.5, a: 0.55, blink: 0.5, glow: false, colours: [[130, 200, 180], [90, 150, 140], [190, 220, 200]] });
      st.air = [];
    },
    under(st, t, dt) {
      drawBase(st);
      drawAbyss(st, t, dt);
      drawMotes(st, st.m, t, dt);
    },
    over(st, t) {
      // the arm that comes round behind the diver passes in front of everything
      creepingArm(st.beast, t);
    },
  },

  // under the Antarctic ice: the sun comes down through one wide hole in the pack,
  // blue facets glow around it, penguins dive in from above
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
current = "squid";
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
