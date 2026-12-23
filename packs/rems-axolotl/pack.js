// Axolotl, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-axolotl",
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

const SPARK_CHARS_B = ["·", "°", "*"];

const ANIMALS = [
  {
    id: "axolotl",
    label: "Axolotl",
    swatch: [255, 138, 190],
    scale: 1.24,
    radius: 21,
    extent: 17,
    noBokeh: true,
    count: 5,
    speed: 1.9,
    turn: 1.2,
    phaseRate: 1.7,
    mode: "wander",
    retarget: [3.5, 7.5],
    direction: 0,
    spread: 1,
    trail: { chars: "°·", color: [200, 236, 220], life: 1.4, at: [[-17, 0]] },
    variants: [
      // the pale one everybody knows, the wild one, golden albino, copper
      { body: [255, 206, 210], blush: [250, 146, 160], gill: [222, 26, 62], fin: [255, 226, 230], dark: [190, 96, 112], ring: [255, 236, 190] },
      { body: [150, 140, 84], blush: [172, 148, 96], gill: [206, 52, 78], fin: [186, 186, 124], dark: [72, 68, 42], ring: [226, 190, 90], gold: [236, 206, 110], spots: true },
      { body: [255, 218, 128], blush: [255, 186, 110], gill: [246, 92, 60], fin: [255, 240, 186], dark: [204, 142, 60], ring: [255, 250, 216] },
      { body: [190, 122, 92], blush: [214, 132, 106], gill: [196, 40, 50], fin: [226, 172, 140], dark: [138, 80, 62], ring: [240, 206, 150], gold: [246, 212, 160], spots: true },
      { body: [255, 224, 232], blush: [255, 170, 190], gill: [240, 60, 104], fin: [255, 240, 246], dark: [206, 128, 146], ring: [250, 230, 210] },
    ],
    prep(e, sway, t) {
      sunOn(e, t);
      // the gills sweep forward in a quick flick, then drift back
      const g = (t * 0.23 + (e.seed % 97) * 0.13) % 1;
      e.gill = (g < 0.09 ? Math.sin((g / 0.09) * Math.PI) * -1.1 : 0) + 0.9 * (e.happy || 0) * -1;
      e.sw = Math.sin(e.phase);
      e.stepL = Math.sin(e.phase * 0.9);
      const h = e.happyAt === undefined ? 99 : t - e.happyAt;
      e.happy = h < 1.8 ? Math.sin((h / 1.8) * Math.PI) : 0;
      e.speedMod = 0.76 + 0.24 * Math.sin(e.phase * 0.5) + 0.24 * e.happy;
    },
    sample(e) {
      const u = SCRATCH_F[0];
      const v = SCRATCH_F[1];
      return axoShape(e, e.pal, u, v) ? shine(e, u, v, 0.95) : false;
    },
    // tap: a glowing velvety marimo moss ball drops in; the nearest axolotl
    // paddles up, boops it with its snout, flares its gills bright, and pops a heart
    onTap(x, y, t) {
      const ball = { x, y, bx: x, by: y, vx: 0, vy: 0, born: t, stage: "settle", at: t, chaser: null, boopAt: 0 };
      axoBalls.push(ball);
      if (axoBalls.length > 3) {
        const old = axoBalls.shift();
        if (old.chaser && old.chaser.ball === old) old.chaser.ball = null;
      }
      const e = nearestAnimal(x, y, (o) => !o.ball);
      if (e) {
        e.ball = ball;
        ball.chaser = e;
      }
      addRipple(x, y, { dur: 0.9, maxR: 3.2, chars: "·°", color: AXO_MOSS_LIGHT });
    },
    tick(t, dt) {
      for (let q = axoBalls.length - 1; q >= 0; q--) {
        const b = axoBalls[q];
        const age = t - b.born;
        if (age > 11 || (b.stage === "done" && t - b.at > 2.2)) {
          if (b.chaser && b.chaser.ball === b) b.chaser.ball = null;
          axoBalls.splice(q, 1);
          continue;
        }
        if (b.stage === "settle") {
          b.x = b.bx + Math.sin(age * 2.1) * 0.45 * R.px;
          b.y = b.by + Math.sin(age * 1.4) * 0.35 * R.px;
          if (Math.random() < dt * 2.0) {
            spark(b.x + rand(-1.2, 1.2) * R.px, b.y - 1.4 * R.px, { vy: -rand(10, 22) * R.dpr, wob: 5 * R.dpr, life: rand(0.9, 1.6), ch: "°o·", c: AXO_BUBBLE, a: 0.75 });
          }
        } else if (b.stage === "roll") {
          const drag = Math.pow(0.22, dt);
          b.vx *= drag;
          b.vy *= drag;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (Math.random() < dt * 5) {
            spark(b.x + rand(-1, 1) * R.px, b.y + rand(-1, 1) * R.px, { vy: -rand(6, 16) * R.dpr, life: rand(0.7, 1.3), ch: pick(SPARK_CHARS_B), c: AXO_MOSS_LIGHT, a: 0.85 });
          }
          if (t - b.at > 1.8) {
            b.stage = "done";
            b.at = t;
          }
        }
      }
    },
    steer(e, t) {
      const b = e.ball;
      if (!b) return false;
      if (b.stage !== "settle") {
        e.ball = null;
        return false;
      }
      const snout = spritePoint(e, 10, 0, AXO_PT);
      const dx = b.x - snout.x;
      const dy = b.y - snout.y;
      const d = hypot2(dx, dy) || 1;
      const k = scaleFor(e) * R.cell;
      if (d < 3.2 * k) {
        const ang = Math.atan2(b.y - e.y, b.x - e.x);
        const spd = 88 * R.dpr;
        b.vx = Math.cos(ang) * spd;
        b.vy = Math.sin(ang) * spd;
        b.stage = "roll";
        b.at = t;
        e.happyAt = t;
        e.ball = null;
        heartPop(snout.x, snout.y - 3.5 * k, e.pal.gill);
        for (let n = 0; n < 8; n++) {
          const a = rand(0, TAU);
          const s = rand(18, 48) * R.dpr;
          spark(b.x, b.y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.6, 1.1), ch: pick(SPARK_CHARS_B), c: AXO_MOSS_LIGHT, a: 0.9, drag: 0.45 });
        }
        return false;
      }
      const aim = Math.atan2(b.y - e.y, b.x - e.x);
      STEER.dx = Math.cos(aim);
      STEER.dy = Math.sin(aim);
      STEER.boost = d < 14 * k ? 0.95 : 1.55;
      STEER.turn = 3.2;
      STEER.crowd = 0.4;
      return true;
    },
    over(t) {
      // a velvety moss ball, rolling as it goes, trailing tiny pearls of air
      for (const b of axoBalls) {
        const age = t - b.born;
        const pop = age < 0.4 ? 1 - Math.pow(1 - age / 0.4, 3) * Math.cos(age * 12) : 1;
        const fade = b.stage === "done" ? clamp(1 - (t - b.at) / 2.2, 0, 1) : clamp((11 - age) / 1.5, 0, 1);
        const a = Math.min(1, age * 5) * fade;
        if (a <= 0.02) continue;
        b.roll = (b.roll || 0) + Math.hypot(b.vx, b.vy) * 0.0009 * (b.vx < 0 ? -1 : 1);
        fxGlow(b.x, b.y, 8, AXO_MOSS, 0.26 * a);
        const c = Math.cos(b.roll);
        const s = Math.sin(b.roll);
        fxSprite(b.x, b.y, 4.4, (u, v) => {
          const r = hypot2(u, v);
          const x = u * c + v * s;
          const y = -u * s + v * c;
          const fuzz = 3.1 + 0.55 * vnoise(Math.cos(Math.atan2(y, x)) * 6 + 9, Math.sin(Math.atan2(y, x)) * 6 + 9, 5);
          if (r > fuzz) return false;
          // two shiny eyes make it a friend
          if (Math.abs(Math.abs(x) - 1.05) < 0.42 && Math.abs(y - 0.1) < 0.55) return y < -0.1 && x * Math.sign(x) < 1.1 ? hit(WHITE) : hit(AXO_EYE);
          const n = vnoise(x * 1.6 + 20, y * 1.6 + 20, 11);
          const lit = clamp(0.55 - (u + v * 1.6) * 0.14 + (n - 0.5) * 0.55, 0, 1);
          return lit > 0.5 ? hitMix(AXO_MOSS, AXO_MOSS_LIGHT, lit * 2 - 1) : hitMix(AXO_MOSS_DARK, AXO_MOSS, lit * 2);
        }, a, true, pop * settings.size);
      }
    },
    reset() {
      for (const b of axoBalls) if (b.chaser) b.chaser.ball = null;
      axoBalls.length = 0;
    },
  },
  ];

const axoBalls = [];

 // { x, y, bx, by, vx, vy, born, stage, at, chaser, boopAt }
const AXO_EYE = [20, 18, 28];

const AXO_MOSS = [76, 214, 108];

const AXO_MOSS_LIGHT = [150, 250, 146];

const AXO_MOSS_DARK = [34, 132, 68];

const AXO_PT = { x: 0, y: 0 };

const AXO_BUBBLE = [180, 236, 255];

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

// half the width of an axolotl seen from above, snout to tail
const AXO_LINE = whaleLine([[14, 0], [10.7, 0], [10.3, 1.7], [9.2, 3.1], [7.6, 3.95], [5.8, 4.1], [4.2, 3.35], [2.8, 2.3], [1, 2.25], [-2, 2.7], [-5, 2.5], [-7.6, 1.65], [-10, 1.05], [-14, 0.6], [-19, 0.1]]);

const AXO_LEGS = [0.7, 2.1, -5.7, 1.9];

function axoShape(e, P, u, v) {
  if (u > 11 || u < -19 || v > 11 || v < -11) return false;
  // it swims like a newt: the wave starts behind the head and grows to the tail
  const q = u < 3 ? (3 - u) / 22 : 0;
  const c = 4.4 * Math.pow(q, 1.5) * Math.sin(e.phase - q * 5.6);
  const w = v - c;
  const av = w < 0 ? -w : w;
  const side = w < 0 ? -1 : 1;
  if (u < 10.8) {
    const x = (14 - u) * 4;
    const i = x | 0;
    const hw = AXO_LINE[i] + (AXO_LINE[i + 1] - AXO_LINE[i]) * (x - i);
    if (av < hw) {
      const d = av / hw;
      // small lidless eyes, set wide, ringed with a metallic line
      const ey = ell(u, av, 7.5, 3.05, 0.72, 0.62);
      if (ey < 1) return ell(u, av, 7.75, 3.0, 0.22, 0.2) < 1 ? hit(WHITE) : ey > 0.62 ? hit(P.ring) : hit(AXO_EYE);
      if (ell(u, av, 9.9, 0.75, 0.2, 0.17) < 1) return hit(P.dark); // nostrils
      const n = vnoise(u * 0.7 + 40, w * 0.7 + 40, e.seed & 255);
      let k = 1.06 - 0.4 * d * d * d;
      // the wide mouth just showing along the snout
      if (u > 7 && d > 0.86) k *= 0.8;
      // folds between the ribs, and the ridge that becomes the tail fin
      if (u < 1.6 && u > -7 && d > 0.3 && Math.sin(u * 4.1 + d * 1.2) > 0.72) k *= 0.84;
      if (P.spots) {
        if (n > 0.66) return hit(P.dark, 1, 0, k * 1.05);
        if (hash2(Math.round(u * 2.3), Math.round(w * 2.3), e.seed & 63) > 0.93) return hit(P.gold, 1, 0, k);
      }
      if (av < 0.3 && u < 3.5) return hit(P.fin, 1, 0, 1.1);
      // blood showing through thin skin: cheeks, crown, belly sides
      const blush = Math.exp(-sq((u - 5.4) / 1.5) - sq((av - 3) / 1.1)) * 0.75 + (n - 0.5) * 0.3 + (u < 1 ? 0.14 : 0);
      return hitMix(P.body, P.blush, clamp(blush, 0, 0.8), 1, 0, k);
    }
    // the fin: a sheer sail on both sides of the tail, finely rayed
    if (u < -5.5 && u > -18.8) {
      const s = (-5.5 - u) / 13.3;
      const f = hw + 2.35 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.75)), 0.8) + 0.2 * Math.sin(u * 2.1 + e.phase);
      if (av < f) return av > f - 0.32 ? hit(P.fin, 0.85, 0, 1.1) : hit(P.fin, Math.sin(u * 3.4 - av * 1.6) > 0.4 ? 0.62 : 0.42);
    }
  }
  // three feathery gills behind each cheek, beating the water now and then
  if (u < 6.4 && u > -5.5 && av > 2.6) {
    for (let g = 0; g < 3; g++) {
      const L = g === 1 ? 7.4 : 6.5;
      const a = 0.18 + g * 0.42 + e.gill * (0.3 - g * 0.05) + 0.09 * Math.sin(e.time * 1.2 + g * 1.4 + side);
      const bx = av - 3.15 + g * 0.2;
      const by = 5 - g * 0.85 - u; // + is backward
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = bx * ca + by * sa;
      if (x < -0.4 || x > L) continue;
      const p = x / L;
      const y = -bx * sa + by * ca + 1.5 * p * p; // the stalk arches forward
      const ay = y < 0 ? -y : y;
      if (ay < 0.62 - 0.42 * p) return hitMix(P.blush, P.gill, clamp(p * 1.7, 0, 1), 1, 0, 1.12);
      const f = 1.75 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + p * 0.85)), 0.7);
      if (ay < f) {
        const comb = (x * 1.35 - ay * 0.85 + 20) % 1;
        if (comb < 0.56) return hit(P.gill, 0.96, 0, 1.1 - (0.42 * ay) / f);
      }
    }
  }
  // thin legs with long separate fingers, paddling in turn
  for (let l = 0; l < 4; l += 2) {
    const front = l === 0;
    const s = Math.sin(e.phase * 0.9 + (front ? 0 : Math.PI) + (side > 0 ? 0 : Math.PI));
    const ku = front ? AXO_LEGS[l] - 0.9 + 1.1 * s : AXO_LEGS[l] + 0.4 + 0.8 * s;
    const kv = 4.3;
    const hu = front ? AXO_LEGS[l] + 0.9 + 2 * s : AXO_LEGS[l] - 1.6 + 1.7 * s;
    const hv = front ? 6 : 5.8;
    if (u > hu + 2 && u > ku + 1) continue;
    if (segDist(u, av, AXO_LEGS[l], AXO_LEGS[l + 1], ku, kv) < 0.74) return hit(P.body, 1, 0, 0.86);
    if (segDist(u, av, ku, kv, hu, hv) < 0.55) return hit(P.body, 1, 0, 0.9);
    const n = front ? 4 : 5;
    for (let f = 0; f < n; f++) {
      const a = (front ? 0.7 : -0.5) - (f - (n - 1) / 2) * 0.52;
      if (segDist(u, av, hu, hv, hu + Math.sin(a) * 1.5, hv + Math.cos(a) * 1.5) < Math.max(0.2, e.thin * 0.42)) return hit(P.blush, 1, 0, 0.98);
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

// the net of light that waves throw: bright threads between dark cells
function caustics(x, y, t, s) {
  const a = vnoise(x + t * 0.22, y + t * 0.1, s) - vnoise(x * 1.1 - t * 0.17, y * 1.1 + 3 - t * 0.13, s + 1);
  const k = 1 - Math.abs(a) * 5.5;
  return k > 0 ? k * k : 0;
}

// the surface seen from below, rippling along the top of the screen
function surface(st, t, c, hi, h, a) {
  const H = Math.round(h * R.u);
  for (let j = 0; j < H; j++) {
    const f = 1 - j / H;
    for (let i = 0; i < st.cols; i++) {
      const k = caustics((i / R.u) * 0.13, (j / R.u) * 0.42, t, 91);
      const v = k * f * a;
      if (v > 0.02) paint(i, j, k > 0.7 ? hi : c, v);
    }
  }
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

// long ribbons of weed, swaying
function weeds(st, n, h0, h1, c0, c1, where) {
  const w = [];
  for (let q = 0; q < n; q++) {
    const x = where ? where(q / n) * st.cols : rand(0, st.cols);
    w.push({ x, h: rand(h0, h1) * R.u, ph: rand(0, TAU), w: rand(0.55, 1.05) * R.u, k: rand(0.55, 1), y: st.rows + 1 });
  }
  return { w: w.sort((a, b) => a.k - b.k), c0, c1 };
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

// finishes a sample: dims it in the shade, warms it in a beam, and lets the net of
// light from the waves wander over whatever faces up (`top` 0..1)
function shine(e, u, v, top) {
  const s = e.sun === undefined ? 0.5 : e.sun;
  const net = top > 0.05 ? caustics(u * 0.36 + (e.seed % 40), v * 0.36, e.time * 1.5, 23) * top : 0;
  const k = 0.66 + 0.56 * s + 0.7 * net * (0.25 + s);
  const g = 12 * net * s;
  out.r = out.r * k + g;
  out.g = out.g * k + g * 1.05;
  out.b = out.b * k + g * 0.9;
  // never burnt out: past a point the light only warms the colour
  const m = Math.max(out.r, out.g, out.b);
  if (m > 236) {
    const q = (236 + (m - 236) * 0.16) / m;
    out.r *= q;
    out.g *= q;
    out.b *= q;
  }
  return true;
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

// ribbons of weed with the light behind them: they glow where a beam falls
const LW_A = [0, 0, 0];

function litWeeds(st, W, t, a, hi, gain = 1) {
  const side = st.sun.x;
  for (const b of W.w) {
    const n = Math.max(4, Math.round(b.h / (4 * R.u)));
    let px = b.x;
    let py = b.y;
    for (let k = 1; k <= n; k++) {
      const p = k / n;
      const nx = b.x + (Math.sin(t * 0.7 + b.ph + p * 3.1) * 2.6 * p + Math.sin(t * 0.31 + b.x * 0.02) * 3.2 * p * p) * R.u;
      const ny = b.y - b.h * p;
      const l = clamp(sunCell(st, nx, ny) * 1.9 * gain, 0, 1);
      mixInto(LW_A, W.c0, W.c1, p * b.k);
      mixInto(LW_A, LW_A, hi, l * 0.78 * (0.35 + 0.65 * p));
      const w = b.w * (p > 0.85 ? 0.5 : 1);
      seg(px, py, nx, ny, w, w, LW_A, LW_A, a);
      if (l > 0.12) {
        const o = nx < side ? w * 0.75 : -w * 0.75;
        seg(px + o, py, nx + o, ny, 0.45, 0.45, hi, hi, a * Math.min(1, l * 1.3));
      }
      px = nx;
      py = ny;
    }
  }
}

const CAVE_LIGHT = [90, 236, 206];

const ROOT_LO = [24, 70, 56];

const CAVE_FAR = [[3, 14, 18], [14, 58, 58], [66, 146, 126]];

const TEMPLE = [[5, 16, 18], [54, 82, 72], [206, 208, 160]];

const MOSS_STONE = [[4, 26, 18], [34, 104, 48], [176, 226, 104]];

const CAVE_SUN = [226, 255, 210];

const LILY_DARK = [4, 26, 22];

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
  axolotl: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      const k = H / 100;
      const kx = Math.min(k, W / 150);
      st.k = k;
      const X = (x) => W * 0.5 + x * kx;
      sunInit(st, X(12), -9 * k, 98 * k, 0.5, 721);
      bake(st, () => {
        MASK = st.mask;
        halo(X(12), -8 * k, 66 * k, [46, 190, 158], 0.95, 1.2);
        halo(X(16), 62 * k, 66 * k, [10, 82, 80], 0.75, 0.9);
        // the far wall of the cave, soft with distance
        SOLID = 30;
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
          const x = (i - W * 0.5) / kx;
          const open = 30 + 16 * (vnoise((j / k) * 0.06 + 20, 1, 723) - 0.5) * 2 + (j / k) * 0.12;
          if (Math.abs(x - 12) > open) crust(st, i, j, CAVE_FAR, 725, 0.1 + 0.2 * smooth(open + 26, open, Math.abs(x - 12)), 0.7);
        }
        // the pyramid: five steps, a stair up the middle, a small house on top
        SOLID = 80;
        const px = 26;
        for (let l = 0; l < 6; l++) {
          const w = l === 5 ? 8.5 : 42 - l * 6.6;
          const y1 = 101 - l * 7.4;
          const h = l === 5 ? 9 : 7.4;
          for (let j = Math.floor((y1 - h) * k); j < Math.min(H, y1 * k); j++) {
            const y = (j / k - (y1 - h)) / h;
            for (let i = Math.max(0, Math.floor(X(px - w))); i < Math.min(W, X(px + w)); i++) {
              const x = (i - W * 0.5) / kx - px;
              const ax = Math.abs(x);
              const stair = ax < 5.4 && l < 5;
              const row = Math.floor(y * 3);
              const joint = y * 3 - row < 0.16 || ((x + (row & 1) * 1.7 + 200) / 3.4) % 1 < 0.1;
              let lit = 0.34 - 0.18 * y - (joint ? 0.2 : 0);
              if (stair) lit = (y * 4) % 1 < 0.42 ? 0.6 : 0.2;
              else if (ax < 6.6 && l < 5) lit += 0.14; // the balustrade
              else if (l < 5 && y > 0.3 && y < 0.72) {
                // a carved band of stepped spirals
                const g = ((ax + 100) / 4.2) % 1;
                const z = (y - 0.3) / 0.42;
                if ((g < 0.18 && z > 0.1) || (z > 0.82 && g < 0.72) || (g > 0.56 && g < 0.72 && z > 0.36) || (z > 0.36 && z < 0.54 && g > 0.34 && g < 0.72)) lit += 0.26;
              }
              if (l === 5 && ax < 2.2 && y > 0.36) {
                lay(i, j, [3, 14, 16], 1);
                continue;
              }
              crust(st, i, j, TEMPLE, 727, lit, 0.45);
              // moss on every tread, hanging over the edge
              if (y < 0.12 + 0.3 * vnoise(x * 0.7 + 60, l, 729) && !(stair && l < 4)) crust(st, i, j, MOSS_STONE, 731, 0.4, 0.8);
            }
          }
        }
        // the stone face, half sunk on the left, looking up
        SOLID = 100;
        const fx = -43;
        const fy = 78;
        for (let j = Math.floor((fy - 22) * k); j < H; j++) for (let i = Math.max(0, Math.floor(X(fx - 21))); i < X(fx + 21); i++) {
          const x = (i - W * 0.5) / kx - fx;
          const y = j / k - fy;
          const q = Math.pow(Math.abs(x) / 18.5, 3) + Math.pow(Math.abs(y - 3) / 23, 3);
          if (q > 1 + 0.1 * (vnoise(x * 0.4 + 30, y * 0.4 + 30, 733) - 0.5)) continue;
          const ax = Math.abs(x);
          let lit = 0.58 + 0.014 * x - 0.006 * y - 0.3 * Math.pow(q, 3);
          if (y < -10.5) lit += (((x + 60) / 3.6) % 1 < 0.14 ? -0.25 : 0.08) + (Math.abs(y + 11.2) < 0.7 ? 0.25 : 0); // the headdress
          const eye = hypot2(ax - 7.4, (y + 3) * 1.15);
          if (eye < 5.2) lit = eye > 4 ? lit + 0.32 : eye > 2.4 ? 0 : eye > 1.2 ? lit + 0.4 : 0;
          if (ax < 2.4 + Math.max(0, y) * 0.22 && y > -7 && y < 6.5) lit += ax > 2.2 ? -0.4 : 0.3 - 0.08 * ax; // nose
          if (y > 9 && y < 15.5 && ax < 11.5) {
            const tooth = ((x + 60) / 3.3) % 1;
            lit = y < 9.8 || y > 14.7 ? lit + 0.2 : tooth < 0.2 ? 0 : y > 11.9 && y < 12.8 ? 0 : lit + 0.3;
          }
          if (ax > 14.5 && y > -8) lit += Math.abs(hypot2(ax - 16.4, y - 3) - 2.6) < 0.7 ? 0.24 : -0.05; // ear plugs
          crust(st, i, j, TEMPLE, 735, lit, 0.5);
          if (vnoise(x * 0.16 + 70, y * 0.16 + 70, 737) + (y < -14 ? 0.14 : 0) + (ax > 14 ? 0.08 : 0) > 0.74) crust(st, i, j, MOSS_STONE, 739, 0.36, 0.9);
        }
        for (let q = 0; q < 22; q++) {
          const x = q % 2 ? rand(-78, -20) : rand(-20, 78);
          const r = rand(2.4, 6.5) * k;
          boulder(X(x), H - r * 0.2, r * 1.4, r, [8, 26, 28], [70, 128, 118], [[12, 66, 44], [124, 206, 110]], q);
        }
        sunGrade(st, 0.17, 1.35);
        // the mouth of the cave, black against the light
        SOLID = 200;
        for (let i = 0; i < W; i++) {
          const x = (i - W * 0.5) / kx;
          const d = Math.abs(x - 12);
          const g = smooth(17, 34, d);
          const s = Math.pow(vnoise((i / u) * 0.2, 3, 5), 3.2) * 34 + vnoise((i / u) * 0.05, 9, 6) * 13;
          const y = g * (4 + s * (0.35 + d * 0.011)) * k;
          for (let j = 0; j < y; j++) lay(i, j, mixInto(SEG_C, [2, 6, 8], [10, 34, 36], Math.pow(j / y, 3)), 1);
          if (y > 1) lay(i, y, [120, 230, 196], 0.65 * Math.exp(-d / 34));
        }
        for (const s of [-1, 1]) for (let j = 0; j < H; j++) {
          const w = (9 + 11 * vnoise((j / k) * 0.07 + 10, s, 741) + 7 * vnoise((j / k) * 0.25 + 10, s, 742) - (s > 0 ? 4 : 0)) * k;
          for (let q = 0; q < w; q++) lay(s < 0 ? q : W - 1 - q, j, mixInto(SEG_C, [2, 5, 7], [8, 26, 28], Math.pow(q / w, 5)), 1);
          lay(s < 0 ? w : W - 1 - w, j, [70, 170, 150], 0.3 * smooth(100, 20, j / k));
        }
        SOLID = 0;
        MASK = null;
      });
      st.weed = weeds(st, 26, 8, 24, [4, 40, 34], [70, 180, 96], (q) => rand(0.06, 0.94));
      st.roots = [];
      for (let q = 0; q < 17; q++) {
        const x = (q % 2 ? rand(-40, -7) : rand(31, 66)) + rand(-2, 2);
        st.roots.push({ x: X(x), l: rand(14, 44) * k, ph: rand(0, TAU) });
      }
      st.dust = dust(st, 260);
      st.b = bubbles(st, 7);
      // leaves lying on the surface, dark against the sky
      st.pads2 = [];
      for (let q = 0; q < 12; q++) st.pads2.push({ x: rand(-20, 44), r: rand(2, 4.6), ph: rand(0, TAU) });
    },
    under(st, t, dt) {
      sunTick(st, t);
      drawBase(st);
      const k = st.k;
      sunRays(st, t, CAVE_LIGHT, CAVE_SUN, 0.95);
      surface(st, t, CAVE_LIGHT, CAVE_SUN, 6, 0.6);
      sunDisc(st, t, 8 * k, CAVE_LIGHT, [250, 255, 226]);
      for (const p of st.pads2) {
        const x = st.cols * 0.5 + (p.x + Math.sin(t * 0.12 + p.ph) * 1.5) * k;
        disc(x, 1.2 * k + Math.sin(t * 0.7 + p.ph) * 0.3 * k, p.r * k, 1.1 * k, LILY_DARK, 0.92);
        seg(x, 1.5 * k, x + Math.sin(t * 0.4 + p.ph) * 2 * k, 15 * k, 0.45, 0.35, LILY_DARK, CAVE_LIGHT, 0.4);
      }
      netOn(st, t, CAVE_SUN, 0.95, st.rows * 0.4);
      for (const r of st.roots) {
        let px = r.x;
        let py = 0;
        for (let n = 1; n <= 8; n++) {
          const p = n / 8;
          const nx = r.x + Math.sin(t * 0.5 + r.ph + p * 2) * 2.4 * p * R.u;
          const ny = r.l * p;
          const l = clamp(sunCell(st, nx, ny) * 2, 0, 1);
          mixInto(LW_A, ROOT_LO, CAVE_SUN, l * 0.7);
          seg(px, py, nx, ny, 0.5, 0.5, LW_A, LW_A, 0.9);
          if (n > 2) disc(nx + (n & 1 ? 1 : -1) * 0.8 * R.u, ny, 0.7 * R.u, 0.5 * R.u, LW_A, 0.8);
          px = nx;
          py = ny;
        }
      }
      litWeeds(st, st.weed, t, 1, [214, 255, 150]);
      drawDust(st, st.dust, t, dt, CAVE_SUN);
      drawBubbles(st, st.b, t, dt);
    },
    over(st, t) {
      sunRays(st, t, CAVE_LIGHT, CAVE_SUN, 0.26, true);
    },
  },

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
current = "axolotl";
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
