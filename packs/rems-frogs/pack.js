// Frog, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-frogs",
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

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  const ex = px - (ax + dx * t);
  const ey = py - (ay + dy * t);
  return Math.sqrt(ex * ex + ey * ey);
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

const FROG_PUPIL = [20, 26, 22];

const FLY_BODY = [70, 72, 84];

const FLY_WING = [210, 220, 236];

const ANIMALS = [
  {
    id: "frogs",
    label: "Frog",
    swatch: [110, 196, 86],
    scale: 1.62,
    radius: 15,
    zRange: [0.6, 1],
    noBokeh: true,
    count: 6,
    speed: 2.2,
    turn: 1.3,
    phaseRate: 1.7,
    mode: "wander",
    retarget: [3, 7],
    direction: 0,
    spread: 1,
    trail: { chars: "o°.", color: [120, 190, 150], life: 1.8, at: [[-7, 0]] },
    variants: [
      // red-eyed tree frog, blue dart frog, bumblebee dart frog, strawberry, leopard frog
      { skin: [92, 214, 62], flank: [56, 120, 236], limb: [80, 190, 66], dark: [20, 80, 40], belly: [214, 250, 150], lid: [96, 200, 70], eye: [240, 34, 40], toe: [255, 138, 40] },
      { kind: 1, skin: [40, 132, 255], flank: [26, 84, 210], limb: [22, 60, 190], dark: [8, 14, 44], belly: [120, 200, 255], lid: [36, 110, 236], eye: [30, 40, 70], toe: [24, 70, 200] },
      { kind: 2, skin: [255, 210, 36], flank: [240, 176, 24], limb: [240, 186, 32], dark: [20, 18, 24], belly: [255, 240, 130], lid: [230, 176, 30], eye: [40, 34, 30], toe: [60, 54, 50] },
      { skin: [244, 64, 44], flank: [200, 36, 60], limb: [52, 92, 210], dark: [70, 10, 30], belly: [255, 150, 110], lid: [220, 50, 44], eye: [30, 24, 40], toe: [40, 70, 180] },
      { kind: 3, skin: [150, 178, 78], flank: [110, 140, 70], limb: [130, 160, 72], dark: [54, 62, 34], belly: [226, 232, 160], lid: [160, 186, 90], eye: [244, 200, 90], toe: [170, 180, 110] },
    ],
    prep(e, sway, t) {
      // a slow breaststroke: legs drawn in, a kick, then a long glide
      const c = (e.phase / TAU) % 1;
      const kick = c < 0.18 ? c / 0.18 : c < 0.3 ? 1 : Math.max(0, 1 - (c - 0.3) / 0.5);
      e.ext = kick;
      e.blink = Math.sin(t * 0.9 + e.seed) > 0.985 ? 1 : 0;
      e.breath = Math.sin(t * 2.6 + e.seed);
      e.speedMod = c < 0.3 ? 0.4 + 1.8 * kick : 0.25 + 1.6 * Math.max(0, 1 - (c - 0.3) / 0.6);
      const g = e.gulpAt === undefined ? 9 : t - e.gulpAt;
      e.gulp = g < 0.6 ? Math.sin((g / 0.6) * Math.PI) : 0;
      if (e.hunt && e.hunt.stage === "tongue") e.ext = 0;
    },
    sample(e) {
      return frogShape(e, e.pal, SCRATCH_F[0], SCRATCH_F[1]);
    },
    // tap: a fly appears; the nearest frog swims up and snaps it with its tongue
    onTap(x, y, t) {
      const fly = { x, y, bx: x, by: y, born: t, ph: rand(0, TAU), hunter: null, caught: false, gone: false };
      frogFlies.push(fly);
      if (frogFlies.length > 4) frogFlies.shift().gone = true;
      const e = nearestAnimal(x, y, (o) => !o.hunt);
      if (e) {
        e.hunt = { fly, stage: "approach", t0: t };
        fly.hunter = e;
      }
      addRipple(x, y, { dur: 0.8, maxR: 2.5, chars: "·", color: [200, 220, 200] });
    },
    tick(t, dt) {
      for (let q = frogFlies.length - 1; q >= 0; q--) {
        const f = frogFlies[q];
        const age = t - f.born;
        if (f.gone || age > 14) {
          if (f.hunter && f.hunter.hunt && f.hunter.hunt.fly === f) f.hunter.hunt = null;
          frogFlies.splice(q, 1);
          continue;
        }
        if (f.caught) continue;
        // buzzing about in little loops; it wanders off if nobody catches it
        const drift = age > 10 ? (age - 10) * 30 * R.dpr : 0;
        f.x = f.bx + Math.cos(age * 5.3 + f.ph) * 1.4 * R.px + Math.sin(age * 8.1) * 0.5 * R.px + drift;
        f.y = f.by + Math.sin(age * 4.1 + f.ph) * 1.0 * R.px - drift * 0.6;
      }
    },
    steer(e, t, dt) {
      const h = e.hunt;
      if (!h) return false;
      const f = h.fly;
      if (f.gone) {
        e.hunt = null;
        return false;
      }
      const mouth = spritePoint(e, 4.8, 0, FROG_PT);
      const dx = f.x - mouth.x;
      const dy = f.y - mouth.y;
      const d = hypot2(dx, dy) || 1;
      const k = scaleFor(e) * R.cell;
      const aim = Math.atan2(f.y - e.y, f.x - e.x);
      if (h.stage === "approach") {
        if (d < 10 * k && Math.abs(angleDiff(aim, e.heading)) < 0.45) {
          h.stage = "tongue";
          h.t0 = t;
          return HELD;
        }
        STEER.dx = Math.cos(aim);
        STEER.dy = Math.sin(aim);
        STEER.boost = d < 18 * k ? 0.7 : 1.5;
        STEER.turn = 3;
        STEER.crowd = 0.3;
        return true;
      }
      // tongue out, then back with the fly, then a happy gulp
      e.heading += angleDiff(aim, e.heading) * Math.min(1, dt * 8);
      const p = t - h.t0;
      h.mx = mouth.x;
      h.my = mouth.y;
      if (p < FROG_OUT) {
        // the tip chases the fly as it buzzes
        const q = p / FROG_OUT;
        h.tx = mouth.x + dx * q;
        h.ty = mouth.y + dy * q;
      } else {
        if (!f.caught) {
          f.caught = true;
          h.ox = dx;
          h.oy = dy;
        }
        const q = Math.max(0, 1 - (p - FROG_OUT) / FROG_BACK);
        const back = q * q * (3 - 2 * q);
        h.tx = mouth.x + h.ox * back;
        h.ty = mouth.y + h.oy * back;
        f.x = h.tx;
        f.y = h.ty;
        if (p > FROG_OUT + FROG_BACK) {
          f.gone = true;
          e.gulpAt = t;
          e.hunt = null;
          const top = spritePoint(e, 2, 0, FROG_PT);
          heartPop(top.x, top.y - 4 * k);
        }
      }
      return HELD;
    },
    over(t) {
      const S = settings.size;
      for (const f of frogFlies) {
        if (f.gone) continue;
        const flap = Math.sin(t * 60);
        fxGlow(f.x, f.y, 3.2, FLY_WING, 0.12);
        fxSprite(f.x, f.y, 2.6, (u, v) => {
          if (ell(u, v, 0.55, -0.1, 0.42, 0.4) < 1) return hit(FLY_EYE);
          if (ell(u, v, -0.15, 0.1, 0.85, 0.62) < 1) return hit(FLY_BODY);
          const w = v + 0.75 + 0.35 * flap;
          if (ell(Math.abs(u + 0.1) - 1.15, w, 0, 0, 0.95, 0.55) < 1) return hit(FLY_WING, 0.6);
          return false;
        }, 1, true, S);
      }
      // tongues: pink, with a round sticky tip
      for (const e of liveAnimals()) {
        const h = e.hunt;
        if (!h || h.stage !== "tongue" || h.tx === undefined) continue;
        fxSeg(h.mx, h.my, h.tx, h.ty, 0.62 * S, FROG_TONGUE, 1, true, 0.42 * S);
        fxSeg(h.tx, h.ty, h.tx, h.ty, 0.95 * S, FROG_TONGUE, 1);
        fxSeg(h.tx - 0.2 * R.px, h.ty - 0.25 * R.px, h.tx - 0.2 * R.px, h.ty - 0.25 * R.px, 0.35 * S, FROG_TONGUE_HI, 1);
      }
    },
    reset() {
      frogFlies.length = 0;
    },
  },
  ];

const frogFlies = [];

 // { x, y, bx, by, born, ph, hunter, caught, gone }
const FROG_TONGUE = [255, 122, 152];

const FROG_OUT = 0.16;

 // seconds for the tongue to shoot out
const FROG_BACK = 0.3;

 // and to come back with the fly
const FROG_PT = { x: 0, y: 0 };

const FROG_TONGUE_HI = [255, 196, 210];

const FLY_EYE = [240, 80, 70];

// half the width of a frog seen from above: blunt snout, waist, bony hips
const FROG_LINE = whaleLine([[14, 0], [5.2, 0], [5, 0.75], [4.3, 1.6], [3.2, 2.25], [2, 2.5], [0.8, 2.5], [-0.8, 2.85], [-2.4, 2.7], [-3.8, 1.9], [-4.8, 1], [-5.3, 0], [-19, 0]]);

function frogShape(e, P, u, v) {
  const av = v < 0 ? -v : v;
  if (u > 7.4 || u < -15 || av > 9) return false;
  // eyes that bulge out of the outline, a slit of a pupil, a bright glint
  const ed = ell(u, av, 2.9, 2.1, 1.22, 1.12);
  if (ed < 1) {
    if (e.blink > 0.5) return hit(P.skin, 1, 0, 0.8);
    if (ed > 0.72) return hit(P.lid, 1, 0, 1.05);
    if (ell(u, av, 3.3, 2.0, 0.3, 0.3) < 1) return hit(WHITE);
    return ell(u, av, 2.9, 2.35, 0.86, 0.36) < 1 ? hit(FROG_PUPIL) : hit(P.eye, 1, 0, 1.1 - 0.25 * ed);
  }
  const sw = 1 + 0.13 * e.gulp + 0.025 * e.breath;
  if (u < 5.2 && u > -5.3) {
    const x = (14 - u) * 4;
    const i = x | 0;
    const hw = (FROG_LINE[i] + (FROG_LINE[i + 1] - FROG_LINE[i]) * (x - i)) * (u < 2 ? sw : 1);
    if (av < hw) {
      const d = av / hw;
      if (ell(u, av, 4.6, 0.5, 0.18, 0.18) < 1) return hit(P.dark);
      // wet skin: a long shine on one side of the spine, folds along the flanks
      const wet = Math.exp(-sq((v + 0.95) / 0.42)) * (u > -3 && u < 2.4 ? 1 : 0) * smooth(0.42, 0.62, vnoise(u * 1.1 + 30, 3, e.seed & 255));
      let k = 1.1 - 0.42 * d * d * d;
      if (Math.abs(d - 0.62) < 0.07 && u < 1.8) k *= 1.14;
      if (d > 0.84 && u < 2.2) return hit(P.flank, 1, 0, k * 1.1);
      if (P.kind === 1) {
        if (worley(u * 0.55 + 40, v * 0.62 + 40, e.seed & 255).a < 0.3 + 0.08 * (WORLEY.id - 0.5)) return hit(P.dark, 1, 0, 1.1);
      } else if (P.kind === 2) {
        const b = Math.abs(((u + 7.2) % 3.6) - 1.8 + 0.4 * Math.sin(v * 1.6));
        if (b < 0.72) return hit(P.dark, 1, 0, 1.2);
      } else if (P.kind === 3) {
        if (Math.abs(v) < 0.24) return hit(P.belly);
        if (worley(u * 0.6 + 40, v * 0.7 + 40, e.seed & 255).a < 0.24) return hit(P.dark);
      } else if (hash2(Math.round(u * 1.6), Math.round(v * 1.6), e.seed & 63) > 0.93) return hit(P.belly, 1, 0, 1.05);
      if (wet > 0.3) return hitMix(P.skin, WHITE, wet * 0.6, 1, 0, 1.05);
      return hit(P.skin, 1, 0, k);
    }
  }
  // slender arms, each finger ending in a sticky disc
  const x = e.ext;
  if (u > -3.4 && u < 5.8 && av > 1.6) {
    const ex = 0.7 - 1.5 * x;
    const ey = 4.3;
    const hx = 2.9 - 3 * x;
    const hy = 5.7 - 0.6 * x;
    if (segDist(u, av, 1.4, 2.2, ex, ey) < 0.62) return hit(P.skin, 1, 0, 0.88);
    if (segDist(u, av, ex, ey, hx, hy) < 0.45) return hit(P.limb, 1, 0, 0.95);
    for (let q = 0; q < 4; q++) {
      const an = -0.75 + q * 0.52;
      const tx = hx + Math.cos(an) * 1.5;
      const ty = hy + Math.sin(an) * 1.5;
      if (ell(u, av, tx, ty, 0.42, 0.42) < 1) return hit(P.toe, 1, 0, 1.1);
      if (segDist(u, av, hx, hy, tx, ty) < Math.max(0.18, e.thin * 0.36)) return hit(P.toe, 1, 0, 0.92);
    }
  }
  // back legs: folded like a Z, then one long line from hip to toe
  const kx = lerp(0.3, -7.4, x);
  const ky = lerp(5.5, 3.5, x);
  const ax = lerp(-4.7, -11, x);
  const ay = lerp(3.9, 2.4, x);
  const t1 = segDist(u, av, -3.9, 1.5, kx, ky);
  const taper = 1.12 - 0.36 * clamp((av - 1.5) / 4, 0, 1);
  if (t1 < taper) return hit(P.kind && Math.sin((u * 0.6 + av) * 2.6) > 0.6 ? P.dark : P.limb, 1, 0, 1.08 - 0.34 * (t1 / taper));
  const t2 = segDist(u, av, kx, ky, ax, ay);
  if (t2 < 0.74) return hit(P.kind && Math.sin((u - av) * 2.4) > 0.6 ? P.dark : P.limb, 1, 0, 1.02 - 0.3 * t2);
  const bx = lerp(-3.2, -13.6, x);
  const by = lerp(6.4, 3.4, x);
  if (segDist(u, av, ax, ay, bx, by) < 0.42) return hit(P.limb, 1, 0, 0.85);
  for (let q = 0; q < 5; q++) {
    const an = lerp(0.35 + q * 0.42, 2.3 + q * 0.36, x);
    const L = q === 3 ? 2.2 : 1.6;
    const tx = bx + Math.cos(an) * L;
    const ty = by + Math.sin(an) * L;
    if (ell(u, av, tx, ty, 0.38, 0.38) < 1) return hit(P.toe, 1, 0, 1.1);
    if (segDist(u, av, bx, by, tx, ty) < Math.max(0.17, e.thin * 0.34)) return hit(P.toe, 1, 0, 0.9);
  }
  // webbing between the toes, only spread while it kicks
  if (x > 0.25 && hypot2(u - bx, av - by) < 1.5) return hit(P.toe, 0.45 * x);
  return false;
}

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

// small drifting particles (pollen, bubbles, embers, sparkles...)
const sparks = [];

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

 // { x, y, age, life, c }
function heartPop(x, y, c = [255, 140, 176]) {
  hearts.push({ x, y, age: 0, life: 1.8, c, hi: mix(c, WHITE, 0.6) });
  if (hearts.length > 12) hearts.shift();
}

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

// rings opening on still water. rate in rings/s, size in units
function rings(st, t, dt, rate, size, c, a) {
  if (!st.rings) st.rings = [];
  if (Math.random() < dt * rate) st.rings.push({ x: rand(0, st.cols), y: rand(0, st.rows), born: t, R: rand(0.5, 1) * size * R.u });
  for (let q = st.rings.length - 1; q >= 0; q--) {
    const g = st.rings[q];
    const p = (t - g.born) / 2.8;
    if (p > 1 || p < 0) {
      st.rings.splice(q, 1);
      continue;
    }
    for (let k = 0; k < 2; k++) {
      const r = g.R * (1 - Math.pow(1 - p, 2)) * (k ? 0.55 : 1) + 0.5;
      const n = Math.ceil(TAU * r);
      for (let m = 0; m < n; m++) paint(g.x + Math.cos((m / n) * TAU) * r, g.y + Math.sin((m / n) * TAU) * r, c, a * (1 - p) * (k ? 0.5 : 1));
    }
    if (p < 0.12) paint(g.x, g.y, WHITE, 0.8);
  }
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

// light falling through leaves: soft moving patches, kept on a coarse grid
const DAP = 4;

function dappleTick(st, t, size, lo, hi, seed) {
  const w = (st.dw = Math.ceil(st.cols / DAP) + 2);
  const h = Math.ceil(st.rows / DAP) + 2;
  if (!st.dap || st.dap.length !== w * h) st.dap = new Float32Array(w * h);
  const f = DAP / R.u / size;
  for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) {
    const n = 0.64 * vnoise(i * f + 0.35 * Math.sin(t * 0.21) + 20, j * f + t * 0.03 + 20, seed) + 0.36 * vnoise(i * f * 2.7 + 20 + 0.3 * Math.sin(t * 0.37), j * f * 2.7 + 20 - t * 0.05, seed + 1);
    st.dap[q] = smooth(lo, hi, n);
  }
}

function dappleAt(st, i, j) {
  if (!st.dap || i < 0 || j < 0 || i >= st.cols || j >= st.rows) return 0;
  const x = i / DAP;
  const y = j / DAP;
  const a = x | 0;
  const b = y | 0;
  const fx = x - a;
  const fy = y - b;
  const q = b * st.dw + a;
  const D = st.dap;
  return (D[q] * (1 - fx) + D[q + 1] * fx) * (1 - fy) + (D[q + st.dw] * (1 - fx) + D[q + st.dw + 1] * fx) * fy;
}

const RAIN_RING = [130, 214, 220];

const POND_SHADOW = [1, 6, 12];

// a lily pad lit from above: raised rim, radiating veins, a wet shine
function pondPad(x, y, r, notch, seed, C, l) {
  for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) {
    const dx = i + 0.5 - x;
    const dy = j + 0.5 - y;
    const an = Math.atan2(dy, dx);
    const d = hypot2(dx, dy) / (r * (1 + 0.03 * Math.sin(an * 4 + seed) + 0.018 * Math.sin(an * 9 + seed)));
    const no = Math.abs(angleDiff(an, notch));
    if (d > 1 || (d > 0.08 && no < 0.3 * (1 - d * 0.35))) continue;
    const q = (((an - notch) / TAU) * 17 + 40) % 1;
    const vein = Math.abs(q - 0.5) < 0.5 / (d * r + 0.6) * 0.62 && d > 0.12;
    const n = vnoise((i / R.u) * 0.33 + 20, (j / R.u) * 0.33 + 20, seed & 255);
    let t = 0.34 - (dx + dy * 1.2) / (r * 3.4) + 0.42 * (n - 0.5) + 0.12 * Math.sin((q - 0.25) * TAU);
    if (vein) t += 0.2;
    if (d > 1 - 1.3 / r) t += dx + dy < 0 ? 0.45 : -0.2;
    mixInto(SEG_C, C[0], C[1], clamp(t * l, 0, 1));
    if (n > 0.76 && d < 0.8) mixInto(SEG_C, SEG_C, C[2], (n - 0.76) * 2.6 * l);
    lay(i, j, SEG_C, 1);
  }
}

const PAD_TONES = [
  [[6, 34, 30], [86, 168, 82], [220, 244, 190]],
  [[8, 40, 40], [58, 146, 104], [200, 246, 214]],
  [[40, 26, 26], [150, 112, 62], [240, 214, 160]],
];

// a water lily: pointed petals in four rows, light gathering in the cup
function waterLily(x, y, r, ang, C) {
  for (let k = 0; k < 4; k++) {
    const rr = r * (1 - k * 0.2);
    const n = 9 - k;
    for (let q = 0; q < n; q++) {
      const a = ang + ((q + (k & 1) * 0.5) / n) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const s = clamp(0.6 - (ca + sa) * 0.3, 0.25, 1); // the side toward the light
      const m = mix(C[0], C[1], clamp(0.12 + k * 0.24 + s * 0.25, 0, 1));
      seg(x + ca * rr * 0.15, y + sa * rr * 0.15, x + ca * rr * 0.6, y + sa * rr * 0.6, rr * 0.1, rr * 0.2, mix(C[0], POND_SHADOW, 0.35), m, 1);
      seg(x + ca * rr * 0.6, y + sa * rr * 0.6, x + ca * rr, y + sa * rr, rr * 0.2, 0.3, m, mix(m, C[1], s), 1);
    }
  }
  disc(x, y, r * 0.2, r * 0.2, C[2], 1, WHITE);
}

const JUNGLE_MOON = [150, 226, 206];

const JUNGLE_HI = [226, 255, 236];

const JUNGLE_INK = [2, 8, 10];

// a giant Amazonian water lily: a tray as wide as a table, its rim turned up,
// ribs branching to the edge
function victoria(x, y, r, notch, seed, l) {
  for (let j = Math.floor(y - r - 2); j <= y + r + 2; j++) for (let i = Math.floor(x - r - 2); i <= x + r + 2; i++) {
    const dx = i + 0.5 - x;
    const dy = j + 0.5 - y;
    const an = Math.atan2(dy, dx);
    const d = hypot2(dx, dy) / (r * (1 + 0.012 * Math.sin(an * 7 + seed)));
    if (d > 1.03) continue;
    const no = Math.abs(angleDiff(an, notch));
    if (d > 0.3 && no < 0.035 / d) continue;
    const s = -(dx * 0.6 + dy * 0.8) / r; // toward the moon
    const rim = 2.1 * R.u / r;
    if (d > 1 - rim) {
      // the rim: rosy outside, catching light on the far side, throwing shade inside
      const q = (d - (1 - rim)) / rim;
      const lit = clamp(0.35 + (q > 0.45 ? 0.6 : -0.6) * -s + 0.1, 0, 1);
      lay(i, j, mixInto(SEG_C, q > 0.45 ? [70, 18, 44] : [10, 40, 32], q > 0.45 ? [236, 122, 134] : [130, 214, 120], lit * l), 1);
      continue;
    }
    const n = vnoise((i / R.u) * 0.22 + 20, (j / R.u) * 0.22 + 20, seed & 255);
    let t = 0.3 + 0.2 * s + 0.35 * (n - 0.5);
    // ribs fork twice on their way out
    const N = d < 0.34 ? 9 : d < 0.66 ? 18 : 36;
    const q = ((an - notch) / TAU) * N + 60;
    const off = Math.abs((q % 1) - 0.5) * (TAU / N) * d * r;
    if (off < 0.62 && d > 0.06) t += 0.26;
    const ring = Math.abs(((d * r) / (3.4 * R.u)) % 1 - 0.5);
    if (ring < 0.09 && (N < 36 || (q | 0) & 1)) t += 0.13;
    if (d > 1 - rim * 1.8 && s < 0) t += -s * 0.1;
    else if (d > 1 - rim * 1.9) t -= 0.14;
    mixInto(SEG_C, [5, 32, 26], [112, 206, 96], clamp(t * l, 0, 1));
    lay(i, j, SEG_C, 1);
    if (n > 0.8) lum(i, j, JUNGLE_HI, (n - 0.8) * 1.3 * l);
  }
}

// one big jungle leaf with cuts and ribs, seen against the light
function monstera(x, y, len, ang, C, l) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  for (let j = Math.floor(y - len); j <= y + len; j++) for (let i = Math.floor(x - len); i <= x + len; i++) {
    const dx = i + 0.5 - x;
    const dy = j + 0.5 - y;
    const p = (dx * ca + dy * sa) / len;
    if (p < 0 || p > 1) continue;
    const q = (-dx * sa + dy * ca) / len;
    const aq = Math.abs(q);
    const w = 0.42 * Math.pow(Math.sin(Math.PI * Math.pow(p, 0.62)), 0.8);
    if (aq > w) continue;
    const s = (p * 7.5 - aq * 5.2 + 40) % 1;
    if (aq > w * 0.42 && s < 0.2) continue; // the slits
    const rib = aq * len < 0.8 || Math.abs(s - 0.62) < 0.09;
    const edge = aq > w - 1.2 / len || (aq > w * 0.42 && s < 0.3);
    lay(i, j, mixInto(SEG_C, C[0], C[1], clamp((rib ? 0.42 : 0.12) + (edge ? 0.5 : 0) + (q < 0 ? 0.16 : 0), 0, 1) * l), 1);
  }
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
  frogs: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      const k = (st.k = H / 100);
      const kx = Math.min(k, W / 150);
      const X = (x) => W * 0.5 + x * kx;
      const half = W / kx / 2;
      const pads = (st.pads = []);
      const put = (x, y, r, big) => {
        if (pads.some((p) => Math.hypot(p.x - X(x), p.y - y * k) < (p.r + r * k) * 1.02)) return false;
        pads.push({ x: X(x), y: y * k, r: r * k, notch: rand(0, TAU), seed: (Math.random() * 1e6) | 0, big });
        return true;
      };
      put(-half + 20, 78, 25, true);
      put(half - 20, 24, 21, true);
      put(half - 42, 82, 15, true);
      put(-half + 40, 16, 13, true);
      for (let q = 0; q < 260 && pads.length < 26; q++) {
        const x = rand(-half, half);
        const y = rand(0, 100);
        if (Math.random() < 1.25 * Math.exp(-sq(x / 34) - sq((y - 50) / 30))) continue;
        put(x, y, rand(2.6, 7));
      }
      bake(st, () => {
        halo(X(-20), 26 * k, 90 * k, [8, 78, 74], 0.62);
        halo(X(34), 70 * k, 80 * k, [6, 48, 70], 0.55);
        // duckweed gathered along the current
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
          const x = i / k;
          const y = j / k;
          const n = 0.7 * vnoise(x * 0.035 + y * 0.02 + 9, y * 0.06 + 9, 871) + 0.3 * vnoise(x * 0.16, y * 0.16, 872);
          const h = hash2(i, j, 873);
          const c2 = vnoise(x * 0.55 + 9, y * 0.55 + 9, 876);
          if (n > 0.58 && c2 > 0.86 - (n - 0.58) * 1.5 && h > 0.12) lay(i, j, mix([14, 74, 44], [92, 176, 78], clamp((c2 - 0.55) * 2 + 0.3 * hash2(i, j, 874), 0, 1)), 0.95);
        }
        // shade under everything that floats
        for (const p of pads) disc(p.x + 1.4 * k, p.y + 2 * k, p.r * 1.04, p.r * 1.04, JUNGLE_INK, 0.75);
        for (const p of pads) {
          const l = clamp(0.62 + 0.75 * Math.exp(-sq((p.x - X(-10)) / (62 * k)) - sq((p.y - 34 * k) / (52 * k))), 0, 1.3);
          if (p.big) victoria(p.x, p.y, p.r, p.notch, p.seed, l);
          else pondPad(p.x, p.y, p.r, p.notch, p.seed, PAD_TONES[p.seed % 7 === 0 ? 2 : p.seed & 1], l * 0.95);
        }
        const set = [[[150, 60, 150], [255, 214, 246], [255, 210, 90]], [[150, 160, 190], [250, 255, 250], [255, 214, 96]]];
        waterLily(X(-half + 47), 62 * k, 6.4 * k, 0.4, set[1]);
        waterLily(X(half - 46), 38 * k, 5.6 * k, 1.1, set[0]);
        waterLily(X(half - 26), 62 * k, 5 * k, 0.2, set[0]);
        for (const p of pads) if (!p.big && p.r > 5 * k && p.seed % 3 === 0) waterLily(p.x, p.y, 3.6 * k, p.notch, set[p.seed & 1]);
      });
      bakeTop(st, () => {
        // leaves close to the eye, framing the pool
        const C = [[[2, 12, 14], [44, 128, 92]], [[2, 9, 14], [30, 96, 96]], [[3, 14, 10], [86, 150, 74]]];
        for (const [x, y, len, a, c, l] of [
          [-half - 9, 34, 34, -0.42, 1, 0.75], [-half - 6, -6, 40, 0.62, 0, 0.95], [-half + 12, -12, 30, 1.25, 2, 0.85],
          [half + 8, 104, 40, -2.45, 0, 0.8], [half + 10, 70, 32, -2.98, 1, 0.65], [half - 20, 112, 30, -1.85, 2, 0.7],
          [half + 6, -8, 26, 2.3, 1, 0.8],
        ]) monstera(X(x), y * k, len * k, a, C[c], l);
      });
      st.drops = [];
      st.glow = motes(st, 30, { vx: 0.5, vy: -0.4, a: 0.9, blink: 1.3, colours: [[206, 255, 120], [150, 255, 190]] });
    },
    under(st, t, dt) {
      drawBase(st);
      const k = st.k;
      dappleTick(st, t, 17 * k / R.u, 0.48, 0.72, 875);
      // the moon in pieces on the black water; softer on the leaves
      const B = st.base;
      const inv = 1 / R.u;
      for (let j = 0, q = 0; j < st.rows; j++) for (let i = 0; i < st.cols; i++, q++) {
        const d = dappleAt(st, i, j);
        if (d < 0.05) continue;
        const b = B[q * 3 + 1];
        if (b > 52) {
          paint(i, j, JUNGLE_MOON, d * 0.13);
          continue;
        }
        const n = caustics(i * inv * 0.085, j * inv * 0.2, t * 0.8, 877);
        const a = d * (0.06 + 0.26 * n * n);
        if (a > 0.02) paint(i, j, n > 0.6 ? JUNGLE_HI : JUNGLE_MOON, a);
      }
      rings(st, t, dt, 11, 8, RAIN_RING, 0.4);
      // the frogs' shadows
      for (const e of entities) {
        if (e.A.id !== "frogs") continue;
        const z = (scaleFor(e) * R.cell) / R.cell;
        const p = spritePoint(e, -1, 0);
        disc(p.x / R.cell + 1.3 * z, p.y / R.cell + 1.9 * z, 4.6 * z, 4.6 * z, JUNGLE_INK, 0.4 * e.fade);
      }
      drawMotes(st, st.glow, t, dt);
    },
    over(st, t, dt) {
      drawTop(st);
      // a few drops falling past the eye
      if (Math.random() < dt * 16) st.drops.push({ x: rand(0, st.cols), y: rand(-0.1, 0.9) * st.rows, l: 0 });
      for (let q = st.drops.length - 1; q >= 0; q--) {
        const d = st.drops[q];
        d.l += dt * 3.4;
        if (d.l > 1) {
          st.drops.splice(q, 1);
          continue;
        }
        const s = d.l * 14 * R.u;
        seg(d.x - s * 0.18, d.y + s, d.x - s * 0.18 - 0.6 * R.u, d.y + s + 3.6 * R.u * (1 - d.l), 0.4, 0.4, RAIN_RING, WHITE, 0.45 * (1 - d.l));
      }
    },
  },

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
current = "frogs";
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
