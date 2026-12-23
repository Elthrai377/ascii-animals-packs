// Fireflies, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-fireflies",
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
    id: "fireflies",
    label: "Fireflies",
    swatch: [212, 255, 92],
    scale: 1.0,
    radius: 8,
    extent: 8,
    noBokeh: true,
    zRange: [0.3, 1],
    count: 18,
    speed: 2.0,
    turn: 1.4,
    phaseRate: 2.4,
    mode: "wander",
    retarget: [1.6, 4.2],
    direction: 0,
    spread: 1,
    trail: { chars: "·°'", color: [210, 255, 110], life: 1.2, at: [[-2, 0]] },
    variants: [
      { glow: [214, 255, 84], core: [255, 255, 214], wing: [212, 236, 206] },
      { glow: [255, 208, 80], core: [255, 250, 214], wing: [240, 224, 188] },
      { glow: [176, 255, 110], core: [246, 255, 220], wing: [204, 236, 204] },
    ],
    prep(e, sway, t) {
      // slow smooth bioluminescent breathing (warmly visible even between flashes)
      const raw = Math.sin(e.phase);
      const pulse = Math.pow(Math.max(0, 0.42 + 0.58 * raw), 1.45);
      const sync = e.syncAt === undefined ? 99 : t - e.syncAt;
      const burst = sync < 0.25 ? sync / 0.25 : Math.exp(-(sync - 0.25) / 1.7);
      e.glow = clamp(Math.max(pulse, burst), 0.4, 1);
      e.flap = Math.sin(t * 22 + e.seed);
      e.speedMod = 0.65 + 0.45 * Math.sin(t * 0.9 + e.seed * 3);
    },
    sample(e) {
      return fireflyShape(e, e.pal, SCRATCH_F[0], SCRATCH_F[1]);
    },
    // tap: sends a golden chime wave that swirls nearby fireflies together in a synchronized flash
    onTap(x, y, t) {
      ffPulses.push({ x, y, born: t, until: t + 5.8, synced: new Set() });
      if (ffPulses.length > 3) ffPulses.shift();
      for (let q = 0; q < 14; q++) {
        const a = rand(0, TAU);
        const sp = rand(12, 36) * R.dpr;
        spark(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.9, 1.8), ch: "*°·'", c: FF_GOLD, a: 0.9, drag: 0.5 });
      }
    },
    tick(t) {
      const live = liveAnimals();
      // subtle natural Kuramoto coupling so neighbors drift into glowing waves
      if (live.length > 1) {
        for (let i = 0; i < live.length; i++) {
          const a = live[i];
          let sum = 0;
          let cnt = 0;
          for (let j = 0; j < live.length; j++) {
            if (i === j) continue;
            const b = live[j];
            if (hypot2(a.x - b.x, a.y - b.y) < 28 * R.px) {
              sum += Math.sin(b.phase - a.phase);
              cnt++;
            }
          }
          if (cnt) a.phase += (sum / cnt) * 0.014;
        }
      }
      for (let q = ffPulses.length - 1; q >= 0; q--) {
        const fp = ffPulses[q];
        if (t > fp.until) {
          ffPulses.splice(q, 1);
          continue;
        }
        const r = (t - fp.born) * 210 * R.dpr;
        for (const e of live) {
          if (fp.synced.has(e) || hypot2(e.x - fp.x, e.y - fp.y) > r) continue;
          fp.synced.add(e);
          e.syncAt = t;
          e.phase = Math.floor(e.phase / TAU) * TAU + Math.PI * 0.5;
        }
      }
    },
    steer(e, t) {
      if (!ffPulses.length) return false;
      const fp = ffPulses[ffPulses.length - 1];
      if (t > fp.until - 0.9) return false;
      const dx = fp.x - e.x;
      const dy = fp.y - e.y;
      const d = hypot2(dx, dy) || 1;
      if (d > tapReach() * 1.4) return false;
      const rx = dx / d;
      const ry = dy / d;
      const orbitR = 7.5 * R.px;
      const err = clamp((d - orbitR) / orbitR, -0.8, 1.2);
      STEER.dx = -ry + rx * err * 1.3;
      STEER.dy = rx + ry * err * 1.3;
      STEER.boost = d > orbitR * 1.6 ? 1.45 : 1.05;
      STEER.turn = 2.8;
      STEER.crowd = 0.6;
      return true;
    },
    over(t) {
      for (const fp of ffPulses) {
        const age = t - fp.born;
        const left = clamp((fp.until - t) / 1.4, 0, 1);
        const a = left * Math.exp(-age / 1.6);
        fxGlow(fp.x, fp.y, 7 + Math.sin(age * 3), FF_GOLD, left * 0.4 * Math.exp(-age / 3));
        if (a < 0.03) continue;
        fxRing(fp.x, fp.y, age * 210 * R.dpr, 2.6, FF_AMBER, 0.45 * a);
        fxRing(fp.x, fp.y, age * 210 * R.dpr, 0.7, FF_GOLD, 0.8 * a);
      }
    },
    reset() {
      ffPulses.length = 0;
    },
    under() {
      // each lantern lights the air around it
      for (const e of liveAnimals()) {
        const k = scaleFor(e);
        const x = e.x - Math.cos(e.heading) * 2.4 * k * R.cell;
        const y = e.y - Math.sin(e.heading) * 2.4 * k * R.cell;
        fxGlow(x, y, ((6 + 9 * e.glow) * k) / R.u, e.pal.glow, 0.24 * e.glow * e.fade);
        fxGlow(x, y, ((3 + 2.5 * e.glow) * k) / R.u, e.pal.glow, 0.5 * e.glow * e.fade);
      }
    },
  },
  ];

const ffPulses = [];

 // { x, y, born, until, synced }
const FF_BODY = [34, 30, 32];

const FF_GOLD = [232, 255, 112];

const FF_COLLAR = [240, 120, 84];

const FF_CASE = [74, 58, 66];

const FF_AMBER = [150, 190, 40];

function fireflyShape(e, P, u, v) {
  const av = v < 0 ? -v : v;
  if (u > 5.4 || u < -5 || av > 5.6) return false;
  const gl = e.glow;
  // the lantern: three rings of cold light, almost white at the heart
  const ld = ell(u, v, -2.2, 0, 2.2, 1.3);
  if (ld < 1 && u < -0.9) return hitMix(P.glow, P.core, clamp((1.25 - ld) * gl, 0, 1), 1, 0, (0.5 + 0.66 * gl) * (Math.abs(((u + 10) % 1.2) - 0.6) < 0.12 ? 0.86 : 1));
  // a flat amber shield over the head, one dark spot on it
  const sd = ell(u, v, 2.2, 0, 1.0, 1.25);
  if (sd < 1) return av < 0.42 && u < 2.9 ? hit(FF_BODY, 1, 0, 1.5) : hitMix(FF_COLLAR, FF_STRAW, sd * 0.7, 1, 0, 0.92);
  if (ell(u, av, 3.3, 0.55, 0.38, 0.36) < 1) return hit(FF_BODY, 1, 0, 1.6);
  if (u > 3.3 && Math.abs(av - 0.3 - (u - 3.3) * 0.62) < Math.max(0.16, e.thin * 0.38)) return hit(FF_CASE, 0.9, 0, 1.6);
  // slate wing cases edged in straw, parted for flight
  const cx = (u - 1) * -0.86 + (av - 0.5) * 0.5;
  const cy = (u - 1) * 0.5 + (av - 0.5) * 0.86;
  const cd = ell(cx, cy, 1.9, 0.35, 2.15, 0.82);
  if (cd < 1) return cd > 0.68 && cy > 0.35 ? hit(FF_STRAW, 1, 0, 0.92) : hit(FF_CASE, 1, 0, 1.2 - 0.3 * cd);
  if (ell(u, v, 0, 0, 1.5, 0.8) < 1) return hit(FF_BODY, 1, 0, 1.3);
  const wd = ell(u + 0.3 + (av - 3) * (0.34 + 0.24 * e.flap), av, 0, 3, 1.05, 2.5);
  if (wd < 1) return hitMix(P.wing, P.glow, 0.5 * gl, (wd > 0.7 ? 0.4 : 0.2) + 0.16 * gl);
  return false;
}

const FF_STRAW = [226, 190, 120];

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

function halo(x, y, r, c, a, sy = 1) {
  const ry = r * sy;
  for (let j = Math.floor(y - ry); j <= y + ry; j++) {
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      const d = 1 - sq((i + 0.5 - x) / r) - sq((j + 0.5 - y) / ry);
      if (d > 0) lum(i, j, c, a * d * d * d);
    }
  }
}

// a leaf with a lit edge and a midrib
function leaf(x, y, ang, len, wid, c, hi, a) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const m = len + 1;
  for (let j = Math.floor(y - m); j <= y + m; j++) {
    for (let i = Math.floor(x - m); i <= x + m; i++) {
      const dx = i + 0.5 - x;
      const dy = j + 0.5 - y;
      const u = (dx * ca + dy * sa) / len;
      if (u < 0 || u > 1) continue;
      const v = (-dx * sa + dy * ca) / wid;
      const w = Math.sin(Math.PI * Math.pow(u, 0.75));
      const av = v < 0 ? -v : v;
      if (av > w) continue;
      const rib = av < 0.6 / wid || Math.abs(((u * 7 - av * 1.6) % 1) - 0.5) < 0.09;
      PEN(i, j, mixInto(SEG_C, c, hi, v < 0 && av > w - 1.1 / wid ? 0.95 : rib ? 0.5 : 0.12 + 0.2 * (v < 0 ? 1 : 0)), a);
    }
  }
}

// stones, rounded, lit from above, mossy or bare
function boulder(x, y, rx, ry, c, hi, moss, seed) {
  for (let j = Math.floor(y - ry * 1.1); j <= Math.min(LH - 1, y + ry); j++) {
    for (let i = Math.floor(x - rx * 1.1); i <= x + rx * 1.1; i++) {
      const dx = (i + 0.5 - x) / rx;
      const dy = (j + 0.5 - y) / ry;
      const e = 0.88 + 0.24 * vnoise(dx * 1.6 + 7, dy * 1.6 + 7, seed);
      const d = hypot2(dx, dy) / e;
      if (d > 1) continue;
      const lit = clamp(-dy * 0.7 - dx * 0.25 + 0.15 + 0.35 * (vnoise((i / R.u) * 0.6, (j / R.u) * 0.6, seed + 1) - 0.5), 0, 1);
      if (moss && dy < -0.12 - 0.5 * vnoise(i * 0.3, 1, seed + 3) + 0.15) lay(i, j, mixInto(SEG_C, moss[0], moss[1], lit), 1);
      else lay(i, j, mixInto(SEG_C, c, hi, lit * lit), 1);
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

// a second still picture that lies over the animals (leaves they pass under, a
// branch across the view); only what was drawn on it shows
function bakeTop(st, draw) {
  st.top = { cols: st.cols, rows: st.rows };
  bake(st.top, draw);
}

function drawTop(st) {
  const T = st.top;
  drawBase(T);
  if (SC.fade < 1) return;
  const px = T.px;
  const n = Math.min(px.length, R.occ.length);
  for (let k = 0; k < n; k++) if (px[k]) R.occ[k] = 32000;
}

const FERN_LO = [8, 44, 34];

const FERN_HI = [96, 206, 120];

function mushroom(x, y, r, C) {
  halo(x, y - r * 1.6, r * 3.6, C[1], 0.26);
  seg(x, y + r * 0.6, x + r * 0.12, y - r * 1.4, r * 0.3, r * 0.22, mix(C[0], BG, 0.3), mix(C[1], WHITE, 0.2), 1);
  for (let j = Math.floor(y - r * 2.5); j <= y - r * 1.3; j++) {
    const p = (y - r * 1.3 - j) / (r * 1.2);
    const w = r * 1.25 * Math.sqrt(Math.max(0, 1 - p * p));
    for (let i = Math.floor(x - w); i <= x + w; i++) lay(i, j, hash2(i, j, 5) > 0.88 && p > 0.2 ? WHITE : mixInto(SEG_C, C[0], C[1], clamp(0.35 + p * 0.6 - (i - x) / (r * 4), 0, 1)), 1);
  }
}

function fern(f, y, t) {
  const u = R.u * f.s;
  for (let q = -2; q <= 2; q++) {
    const lean = (q * 5.2 + Math.sin(t * 0.6 + f.ph + q) * 0.8) * u;
    const h = (13 - Math.abs(q) * 2.1) * u;
    let px = f.x;
    let py = y;
    for (let k = 1; k <= 7; k++) {
      const p = k / 7;
      const nx = f.x + lean * Math.pow(p, 1.5);
      const ny = y - h * Math.sin(p * 1.9) * 0.98;
      mixInto(BL_A, FERN_LO, FERN_HI, p * 0.85);
      seg(px, py, nx, ny, 0.35 * u, 0.3 * u, BL_A, BL_A, 1);
      const l = 2.9 * (1 - p * 0.8) * u;
      const s = q < 0 ? -1 : 1;
      seg(nx, ny, nx + s * l * 0.35 - l * 0.3, ny - l * 0.9, 0.42 * u, 0.3, BL_A, FERN_HI, 1);
      seg(nx, ny, nx + s * l * 0.7, ny + l * 0.65, 0.42 * u, 0.3, BL_A, BL_A, 1);
      px = nx;
      py = ny;
    }
  }
}

// strips of haze sliding past
function driftMist(st, dt, c) {
  for (const m of st.mist) {
    m.x += m.v * R.u * dt;
    if (m.x - m.w > st.cols) m.x = -m.w;
    for (let j = Math.floor(m.y - m.h); j <= m.y + m.h; j++) {
      const v = 1 - sq((j + 0.5 - m.y) / m.h);
      if (v <= 0) continue;
      for (let i = Math.max(0, Math.floor(m.x - m.w)); i <= Math.min(st.cols - 1, m.x + m.w); i++) {
        const d = 1 - sq((i + 0.5 - m.x) / m.w);
        const n = vnoise((i - m.x) * 0.12, j * 0.5, 19);
        paint(i, j, c, m.a * d * v * (0.35 + 0.9 * n));
      }
    }
  }
}

const WOOD_MOON = [120, 186, 226];

const WOOD_HI = [214, 240, 255];

const WOOD_BARK = [[3, 8, 14], [20, 44, 56], [126, 170, 176]];

const WOOD_FAR = [[6, 24, 36], [20, 62, 78], [92, 156, 172]];

const WOOD_GLOW = [206, 255, 110];

const WOOD_AMBER = [255, 206, 96];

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
  // a sun breaking through a canyon of burning clouds, and the line of light that
  // falls from it. The phoenix itself hangs in the middle, in front of the disc
  // a seagrass meadow late in the day: low golden light coming through the blades,
  // every edge on fire, and black grass close to the eye
  // midsummer night in a forest older than anyone: moonlight slanting between the
  // trunks, a stream full of reflections, and lanterns waking up all the way back
  fireflies: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      const k = (st.k = H / 100);
      const kx = Math.min(k, W / 150);
      const X = (x) => W * 0.5 + x * kx;
      const half = W / kx / 2;
      sunInit(st, X(34), -30 * k, 128 * k, 0.8, 951);
      // the stream wanders from the clearing to our feet
      const mid = (y) => 6 + 15 * Math.sin((y - 66) * 0.105 + 0.5) * smooth(66, 86, y) - 8 * smooth(82, 100, y);
      const wid = (y) => 1.5 + 27 * Math.pow(clamp((y - 68) / 32, 0, 1), 1.55);
      st.water = new Uint8Array(W * H);
      bake(st, () => {
        MASK = st.mask;
        halo(X(20), 40 * k, 70 * k, [30, 96, 130], 0.8, 0.9);
        halo(X(8), 66 * k, 46 * k, [60, 140, 128], 0.7, 0.7);
        halo(X(34), -20 * k, 80 * k, [50, 96, 160], 0.6, 0.8);
        // trunks in four depths, mist thickening between them
        const trunk = (x, w, l, seed) => {
          const base = [70, 74, 82, 108][l] + 2 * hash2(seed, 1, 3);
          const C = l < 2 ? WOOD_FAR : WOOD_BARK;
          for (let j = 0; j < Math.min(H, base * k); j++) {
            const y = j / k;
            const p = y / base;
            const flare = Math.pow(p, 11) * (1.3 + 0.5 * Math.sin(seed));
            const cx = x + Math.sin(p * 2.4 + seed) * w * 0.5;
            const hw = w * (0.78 + 0.2 * p + flare) * (0.95 + 0.12 * vnoise(y * 0.2 + 9, seed, 953));
            for (let i = Math.floor(X(cx - hw)); i <= X(cx + hw); i++) {
              const e = ((i - W * 0.5) / kx - cx) / hw;
              if (Math.abs(e) > 1) continue;
              // furrowed bark, lit on the moon's side
              const s = x < 34 ? e : -e;
              const fur = vnoise(e * hw * 0.95 + 40 + 0.6 * Math.sin(y * 0.3), y * 0.09 + 9, 955 + (seed & 7));
              const fine = vnoise(e * hw * 2.6 + 40, y * 0.3 + 9, 957);
              const round = Math.sqrt(1 - e * e);
              const lit = clamp(0.1 + 0.5 * smooth(-0.1, 1, s) + (fur - 0.5) * 0.9 * round + (fine - 0.5) * 0.3 + (s > 0.86 ? 0.35 : 0), 0, 1);
              mixInto(SEG_C, C[0], lit < 0.5 ? C[1] : C[2], lit < 0.5 ? lit * 2 : lit * 0.8);
              if (l < 3) mixInto(SEG_C, SEG_C, [38, 106, 122], [0.62, 0.42, 0.12][l] * smooth(0.2, 1, p));
              lay(i, j, SEG_C, 1);
              // moss climbing the shaded side
              if (l > 1 && p > 0.45 && vnoise(e * 2 + 9, y * 0.14 + 9, 959 + (seed & 3)) > 0.95 - 0.5 * p) lay(i, j, mixInto(SEG_C, [6, 34, 24], [96, 168, 84], clamp(lit + 0.2 * (fine - 0.3), 0, 1)), 0.85);
            }
          }
        };
        const row = (l, n, w0, w1, gap) => {
          SOLID = [30, 55, 100, 180][l];
          for (let q = 0; q < n; q++) {
            const x = ((q + 0.5) / n - 0.5) * 2 * half + rand(-3, 3);
            if (Math.abs(x - 8) < gap) continue;
            trunk(x, rand(w0, w1), l, q * 3 + l * 17);
          }
        };
        row(0, 30, 0.7, 1.4, 3);
        row(1, 17, 1.3, 2.4, 9);
        // the ground: banks of moss falling to the water
        SOLID = 90;
        for (let j = Math.floor(68 * k); j < H; j++) for (let i = 0; i < W; i++) {
          const x = (i - W * 0.5) / kx;
          const y = j / k;
          const n = 3.2 * (vnoise(x * 0.09 + 40, y * 0.2 + 40, 961) - 0.5) * 2;
          const d = Math.abs(x - mid(y)) - wid(y) - n * smooth(68, 80, y);
          const g = 69 + 5 * vnoise(x * 0.07 + 40, 3, 962) - 3 * smooth(16, 50, Math.abs(x - 8));
          if (y < g) continue;
          if (d < 0) {
            st.water[j * W + i] = 1;
            continue;
          }
          const m = vnoise(x * 0.35 + 40, y * 0.6 + 40, 963);
          const lit = clamp(0.62 - d * 0.009 + (m - 0.5) * 0.9 + (d < 1.2 ? 0.25 : 0) + 0.7 * st.sunF[j * W + i] - 0.012 * (y - 70), 0, 1);
          lay(i, j, mixInto(SEG_C, [6, 28, 30], [96, 166, 96], lit * lit), 1);
        }
        row(2, 9, 3.2, 5, 27);
        for (let q = 0; q < 26; q++) {
          const y = 72 + 27 * Math.sqrt(Math.random());
          const s = q & 1 ? 1 : -1;
          const r = (0.9 + 3 * (y - 70) / 30) * rand(0.6, 1.2) * k;
          boulder(X(mid(y) + s * (wid(y) + rand(-1, 2))), y * k, r * 1.35, r, [6, 16, 24], [110, 150, 164], Math.random() < 0.6 ? [[6, 36, 24], [104, 176, 84]] : null, q + 965);
        }
        sunGrade(st, 0.45, 1.1);
        // black water holding the picture
        for (let j = Math.floor(68 * k); j < H; j++) for (let i = 0; i < W; i++) if (st.water[j * W + i]) {
          const y = j / k;
          const sj = Math.max(0, Math.floor((69 - (y - 69) * 1.5) * k));
          const o = (sj * W + clamp(i + Math.floor(Math.sin(j * 1.1) * 1.2), 0, W - 1)) * 3;
          lay(i, j, [LAYER[o] * 0.55 + 2, LAYER[o + 1] * 0.6 + 6, LAYER[o + 2] * 0.62 + 10], 1);
        }
        for (let q = 0; q < 26; q++) {
          const y = rand(74, 99);
          const s = Math.random() < 0.5 ? -1 : 1;
          const x = mid(y) + s * (wid(y) + rand(3, 26));
          if (Math.abs(x) < half) mushroom(X(x), y * k, rand(1, 2.4) * k * (0.5 + (y - 70) / 40), q % 3 ? [[24, 120, 140], [150, 250, 240]] : [[170, 70, 40], [255, 196, 120]]);
        }
        MASK = null;
      });
      bakeTop(st, () => {
        // two giants close by, and the canopy shutting out the sky
        MASK = null;
        const giant = (s) => {
          for (let j = 0; j < H; j++) {
            const y = j / k;
            const w = 13 + 2 * Math.sin(y * 0.06 + s) + 16 * Math.pow(y / 100, 9) + 2.4 * vnoise(y * 0.15 + 9, s, 967);
            for (let q = 0; q < w * k; q++) {
              const e = q / (w * k); // 1 at the inner edge
              const fur = vnoise((q / k) * 0.55 + 9 + 0.8 * Math.sin(y * 0.12), y * 0.06 + 9, 969 + s);
              const lit = clamp((s < 0 ? 0.75 : 0.35) * smooth(0.45, 1, e) + (fur - 0.5) * 0.7 * e + (e > 0.965 ? 0.4 : 0), 0, 1);
              mixInto(SEG_C, [2, 5, 9], lit > 0.5 ? [86, 134, 146] : [26, 54, 66], lit > 0.5 ? lit : lit * 2);
              if (vnoise((q / k) * 0.2 + 9, y * 0.1 + 9, 971) > 0.92 - 0.42 * (y / 100)) mixInto(SEG_C, [4, 26, 20], [86, 156, 78], lit * 1.1);
              lay(s < 0 ? q : W - 1 - q, j, SEG_C, 1);
            }
          }
        };
        giant(-1);
        giant(1);
        for (let q = 0; q < 330; q++) {
          const x = rand(-1, 1);
          const e = Math.pow(Math.abs(x), 1.6);
          const cx = X(x * half);
          const cy = (rand(-5, 6) + 25 * e * Math.random()) * k;
          const an = rand(0, TAU);
          const len = rand(2.4, 5.4) * k;
          const lit = clamp(0.25 + 0.7 * Math.exp(-sq((cx - X(30)) / (40 * k))) - cy / (60 * k), 0, 1) * rand(0.5, 1);
          leaf(cx, cy, an, len, len * 0.3, [3, 16, 22], mix([18, 60, 58], [130, 196, 150], lit), 1);
        }
      });
      st.ferns = [];
      const n = Math.round(W / k / 9);
      for (let q = 0; q < n; q++) {
        const x = (q + rand(0, 1)) / n;
        if (Math.abs(x - 0.47) < 0.13) continue;
        st.ferns.push({ x: x * W, s: rand(0.75, 1.3) * (0.7 + 0.9 * Math.abs(x - 0.5)) * (k / u) * 1.5, ph: rand(0, TAU) });
      }
      st.mist = [];
      for (let q = 0; q < 7; q++) st.mist.push({ x: rand(0, W), y: H * rand(0.58, 0.82), w: rand(26, 56) * k, h: rand(1.8, 4) * k, v: rand(0.4, 1.1), a: rand(0.06, 0.13) });
      // hundreds of them, too far away to be more than sparks
      st.sparks = [];
      for (let q = 0; q < 280; q++) {
        const z = Math.random();
        st.sparks.push({ x: X((Math.random() < 0.7 ? rand(-34, 46) : rand(-half, half))), y: (38 + 36 * Math.pow(Math.random(), 0.7) + z * z * 18) * k, z, ph: rand(0, TAU), v: rand(0.5, 1.2), c: Math.random() < 0.78 ? WOOD_GLOW : WOOD_AMBER });
      }
      st.dust = dust(st, 150);
    },
    under(st, t, dt) {
      sunTick(st, t);
      drawBase(st);
      const k = st.k;
      sunRays(st, t, WOOD_MOON, WOOD_HI, 0.5);
      driftMist(st, dt, WOOD_MOON);
      // slow silver on the stream
      const W = st.cols;
      for (let j = Math.floor(68 * k); j < st.rows; j++) for (let i = 0; i < W; i++) if (st.water[j * W + i]) {
        const n = vnoise((i / k) * 0.12 + 9, (j / k) * 0.9 - t * 0.55 + 40, 973);
        const a = smooth(0.66, 0.9, n) * (0.2 + 0.7 * sunCell(st, i, j));
        if (a > 0.03) paint(i, j, WOOD_HI, a);
      }
      // the far lanterns blink in waves that cross the wood
      for (const s of st.sparks) {
        const w = Math.sin(t * 1.15 * s.v + s.ph) * 0.4 + Math.sin(t * 1.4 - s.x / (13 * k) + s.y / (21 * k));
        const a = Math.pow(clamp(w * 0.62 + 0.22, 0, 1), 1.4);
        if (a < 0.04) continue;
        const x = s.x + Math.sin(t * 0.33 + s.ph) * 2.2 * k;
        const y = s.y + Math.cos(t * 0.27 + s.ph * 2) * 1.5 * k;
        paint(x, y, s.c, Math.min(1, a * 1.2));
        if (s.z > 0.45) {
          halo(x, y, (1.5 + 2.4 * s.z) * k, s.c, 0.32 * a);
          paint(x + 1, y, s.c, a * 0.5);
        }
        // and once more, upside down, in the water
        const ry = (69 + (69 - y / k) * 0.62 + 4) * k;
        const q = Math.floor(ry) * W + Math.floor(x);
        if (st.water[q]) seg(x, ry - k, x, ry + 1.6 * k, 0.4, 0.4, s.c, s.c, a * 0.5);
      }
      // the near ones light the moss and the water beneath them
      for (const e of entities) {
        if (e.A.id !== "fireflies") continue;
        const x = e.x / R.cell;
        const y = Math.max(e.y / R.cell, 74 * k);
        halo(x, Math.min(st.rows, y + 9 * k), 15 * k, e.pal.glow, 0.11 * (e.glow || 0) * e.fade, 0.35);
      }
      for (const f of st.ferns) fern(f, st.rows + 1, t);
      drawDust(st, st.dust, t, dt, WOOD_HI);
    },
    over(st, t) {
      drawTop(st);
      sunRays(st, t, WOOD_MOON, WOOD_HI, 0.1, true);
    },
  },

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
current = "fireflies";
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
