// Bat, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-bats",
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

const SPARK_CHARS_C = ["·", "°", "'"];

const ANIMALS = [
  {
    id: "bats",
    label: "Bat",
    swatch: [226, 32, 40],
    upright: true, // seen from the front, they never turn upside down
    scale: 1.24,
    radius: 19,
    extent: 17,
    noBokeh: true,
    zRange: [0.4, 1],
    count: 7,
    speed: 2.6,
    turn: 1.4,
    phaseRate: 10.5,
    mode: "wander",
    retarget: [2, 4.5],
    direction: 0,
    spread: 1,
    trail: { chars: "'`.", color: [190, 30, 40], life: 1.1, at: [[-9, 0]] },
    variants: [
      { web: [232, 18, 28], deep: [112, 4, 16], eye: [255, 214, 120] },
      { web: [196, 10, 34], deep: [84, 2, 20], eye: [255, 120, 90] },
      { web: [246, 44, 24], deep: [128, 12, 10], eye: [255, 236, 170] },
      { web: [206, 16, 66], deep: [86, 2, 34], eye: [255, 90, 110] },
    ],
    prep(e, sway, t) {
      // A true wingbeat. Down: the wing is spread wide and pushes, its tip bent up by
      // the air. Up: elbow and wrist fold, the hand hangs and is drawn in close to the
      // body, then flicks open again at the top. Now and then a short glide.
      const g = clamp((vnoise(t * 0.55, 1.7, e.seed) - 0.62) * 6, 0, 1);
      e.phaseMod = 1 - 0.72 * g;
      const ph = e.phase % TAU;
      const down = Math.cos(ph); // 1 at the top of the stroke, -1 at the bottom
      const up = Math.pow(Math.max(0, -Math.sin(ph)), 1.15) * (1 - g);
      e.flap = lerp(down, 0.35, g);
      // each push lifts the body, which sinks again while the wings come up
      e.bob = 1.3 * Math.sin(ph - 0.9) * (1 - g);
      e.speedMod = 0.85 + 0.4 * Math.max(0, Math.sin(ph));
      // lean into turns as they flit about
      e.tilt = lerp(e.tilt || 0, clamp(Math.cos(e.heading) * 0.26, -0.26, 0.26), 0.1);
      e.blink = (t + e.seed * 0.29) % 4.3 < 0.12;
      // the skeleton of one wing, as (u up, v out) pairs: shoulder, wrist, tip, two
      // finger ends, and where the skin joins the body. The outer hand lags the arm
      const W = e.bones || (e.bones = new Float64Array(12));
      const arm = 0.08 + 0.62 * e.flap + 0.12 * up;
      const hand = 0.1 + 0.66 * lerp(Math.cos(ph - 0.75), 0.3, g) - 1.05 * up;
      const open = 1 - 0.36 * up;
      const c = Math.cos(arm);
      const s = Math.sin(arm);
      W[0] = 1.5;
      W[1] = 1.2;
      W[2] = W[0] + 2.9 * c + 5 * s;
      W[3] = W[1] + (5 * c - 2.9 * s * 0.4) * (1 - 0.3 * up);
      const c2 = Math.cos(hand);
      const s2 = Math.sin(hand);
      const joint = (n, u, v) => {
        W[n] = W[2] + u * c2 + v * s2;
        W[n + 1] = W[3] + (v * c2 - u * s2 * 0.35) * open;
      };
      joint(4, 1.5 - 1.5 * up, 11.4 - 1.2 * up);
      joint(6, -5.4 - 1.2 * up, 8.2 - 2.6 * up);
      joint(8, -8, 2.4 - 0.6 * up);
      e.vMax = Math.max(W[3], W[5], W[7] + 0.4) + 0.8;
      e.uMin = Math.min(W[4], W[6], W[8]) - 1.6;
      W[10] = -7;
      W[11] = 0.35;
      // reddened by a lantern close by
      let lit = 0;
      for (const L of batLamps) if (L.on > 0) lit = Math.max(lit, L.on * clamp(1 - hypot2(e.x - L.x, e.y - L.y) / (26 * R.px * settings.size), 0, 1));
      e.lit = lit;
    },
    sample(e) {
      if (!batShape(e)) return false;
      if (e.lit > 0) {
        out.r = lerp(out.r, out.r * 1.2 + 46, e.lit);
        out.g = lerp(out.g, out.g * 1.1 + 12, e.lit);
        out.b = lerp(out.b, out.b + 8, e.lit);
      }
      return true;
    },
    shape(e) {
      const W = e.bones;
      const u = SCRATCH_F[0] - e.bob;
      const v = SCRATCH_F[1];
      if (!W || u > 13 || u < -14.5) return false;
      const P = e.pal;
      const av = v < 0 ? -v : v;
      // tall ears, sharp as horns
      if (u > 3.4 && u < 7.4 && av > 0.2 && av < 2.4) {
        const x = (u - 3.4) / 4;
        const c = 1.05 + 0.62 * x;
        const h = 0.95 * Math.pow(1 - x, 0.8);
        const d = Math.abs(av - c);
        if (d < h) return d < h * 0.42 && x < 0.62 ? hit(P.deep, 1, 0, 1.15) : hit(BAT_FUR, 1, 0, av > c ? 2.1 : 1);
      }
      // the head, with two burning slits and fangs
      const hd = ell(u, v, 3, 0, 1.75, 1.7);
      if (hd < 1) {
        if (!e.blink && Math.abs(u - 3.3 - (av - 0.8) * 0.42) < 0.33 && av > 0.32 && av < 1.28) return hit(P.eye);
        if (u < 2.25 && u > 1.5 && Math.abs(av - 0.42) < 0.19) return hit(BAT_FANG);
        return hit(BAT_FUR, 1, 0, hd > 0.72 ? 2.2 : 1.1);
      }
      // a lean body drawn out into a long whip of a tail
      if (u < 2.4 && u > -14) {
        const p = (2.4 - u) / 9.6;
        const w = p < 1 ? 1.75 * Math.pow(1 - p, 0.75) * (0.8 + 0.35 * Math.sin(Math.PI * Math.min(1, p * 1.5))) + 0.24 : 0.42 - 0.02 * (-u - 7);
        const sw = u < -6 ? 0.5 * Math.sin(e.phase * 0.5 + u * 0.4) * ((-6 - u) / 8) : 0;
        const d = Math.abs(v - sw);
        if (d < Math.max(w, e.thin * 0.5)) {
          // ribs and fur, just catching the red light
          if (u > -4 && d > w * 0.62) return hit(BAT_FUR, 1, 0, 2.3);
          return hit(BAT_FUR, 1, 0, u < -7 ? 2.6 : Math.sin(u * 3.2 + d * 1.6) > 0.55 ? 1.7 : 1);
        }
        if (u < -12.6 && d < 0.75 * (1 - Math.abs(u + 13.3) / 0.75)) return hit(P.web, 1, 0, 0.8); // a barb at the end
      }
      if (av < 0.3 || av > e.vMax || u < e.uMin) return false;
      // nothing above the front edge of the wing but the hook
      const lead = av < W[3] ? Math.max(W[0], W[2]) + 2.4 : Math.max(W[2], W[4]) + 0.8;
      if (u > lead) return false;
      // bones: arm, leading finger, two long fingers, and the hook at the wrist
      const th = Math.max(0.34, e.thin * 0.55);
      if (segDist(u, av, W[0], W[1], W[2], W[3]) < th * 1.5) return hit(BAT_FUR, 1, 0, u > W[0] + (av - W[1]) * 0.2 ? 3.4 : 1.9);
      if (segDist(u, av, W[2], W[3], W[4], W[5]) < th * 1.15) return hit(BAT_FUR, 1, 0, 3.4);
      if (segDist(u, av, W[2], W[3], W[2] + 1.9, W[3] - 0.5) < th) return hit(BAT_FANG, 1, 0, 0.55);
      if (segDist(u, av, W[2], W[3], W[6] - 0.9, W[7] + 0.35) < th * 0.9) return hit(BAT_FUR, 1, 0, 2);
      if (segDist(u, av, W[2], W[3], W[8] - 1, W[9]) < th * 0.9) return hit(BAT_FUR, 1, 0, 2);
      // the skin stretched between them, torn into deep scallops along the edge
      for (let n = 4; n < 12; n += 2) {
        const last = n === 10;
        const ax = W[n] - W[2];
        const ay = W[n + 1] - W[3];
        const bx = (last ? W[0] : W[n + 2]) - W[2];
        const by = (last ? W[1] : W[n + 3]) - W[3];
        const det = ax * by - ay * bx;
        if (det > -0.01 && det < 0.01) continue;
        const px = u - W[2];
        const py = av - W[3];
        const a = (px * by - py * bx) / det;
        const b = (ax * py - ay * px) / det;
        if (a < 0 || b < 0) continue;
        const s = a + b;
        const q = b / (s || 1);
        const edge = last ? 1 : 1 - (n === 8 ? 0.9 : 1.55) * q * (1 - q);
        if (s > edge) continue;
        if (!last && s > edge - 0.075) return hit(BAT_FUR, 1, 0, 1.2);
        // veins like ink run into the red
        const vein = vnoise(q * 7 + n * 3, s * 3.2, e.seed & 255);
        const k = 0.86 + 0.2 * e.flap;
        if (vein > 0.82 && s > 0.3) return hit(P.deep, 1, 0, 0.8 * k);
        if (s > edge - 0.17 && !last) return hitMix(P.web, P.eye, 0.28, 1, 0, k * 1.1);
        return hitMix(P.web, P.deep, clamp(0.72 - s * 0.95 + (vein - 0.5) * 0.4 + 0.5 * Math.pow(Math.abs(q - 0.5) * 2, 5), 0, 1), 1, 0.02, k * 1.12);
      }
      return false;
    },
    // tap: an iron lantern is let down on its chain, a blood-red flame inside; the
    // bats nearby come and wheel round it
    onTap(x, y, t) {
      const lamp = { x, y, born: t, until: t + 9 };
      batLamps.push(lamp);
      if (batLamps.length > 2) batLamps.shift().until = t;
      const free = liveAnimals().filter((e) => !e.lamp);
      free.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      const n = Math.min(free.length, 4 + ((Math.random() * 2) | 0));
      // one merry-go-round: all the same way, spread evenly, on rings of different sizes
      const dir = Math.random() < 0.5 ? -1 : 1;
      const a0 = rand(0, TAU);
      for (let q = 0; q < n; q++) {
        const e = free[q];
        const ring = q % 2;
        e.lamp = { lamp, ang: a0 + (q / n) * TAU, rx: ring ? rand(40, 45) : rand(26, 30), ry: ring ? rand(24, 27) : rand(14, 16), w: dir * 0.62, until: lamp.until - rand(0, 1.2) };
      }
    },
    steer(e, t, dt) {
      const o = e.lamp;
      if (!o) return false;
      if (t > o.until) {
        e.lamp = null;
        e.target = e.heading = o.ang;
        e.retargetAt = t + rand(1, 2.5);
        return false;
      }
      const k = scaleFor(e) * R.cell;
      o.ang += o.w * dt;
      const tx = o.lamp.x + Math.cos(o.ang) * o.rx * k;
      const ty = o.lamp.y + Math.sin(o.ang) * o.ry * k;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = hypot2(dx, dy) || 1;
      const v = clamp(d * 1.8, 2 * k, 24 * k) * dt;
      e.x += (dx / d) * Math.min(v, d);
      e.y += (dy / d) * Math.min(v, d);
      e.heading = Math.atan2(dy, dx);
      return HELD;
    },
    under(t) {
      // a pool of shadow around each one, so the wings cut clean against the red
      for (const e of liveAnimals()) fxGlow(e.x, e.y, (13 * scaleFor(e)) / R.u, GORE_INK, 0.55 * e.fade);
      // the lantern's warm glow on the dark, under the bats
      for (let q = batLamps.length - 1; q >= 0; q--) {
        const L = batLamps[q];
        const age = t - L.born;
        const left = L.until - t;
        if (left < -1.5) {
          batLamps.splice(q, 1);
          continue;
        }
        const on = Math.min(1, age * 2) * clamp((left + 1.5) / 1.5, 0, 1);
        const flick = 0.9 + 0.1 * Math.sin(t * 7) * Math.sin(t * 3.1);
        L.on = on * flick;
        fxGlow(L.x, L.y, 30 * settings.size, LAMP_BODY, L.on * 0.42);
      }
    },
    over(t) {
      // wrought iron: a spiked roof, bars, a barbed foot, and the flame behind them
      const S = settings.size;
      for (const L of batLamps) {
        if (!(L.on > 0)) continue;
        const age = t - L.born;
        const swing = 0.13 * Math.sin(age * 1.4) * (0.4 + Math.exp(-age * 0.5));
        const c = Math.cos(swing);
        const s = Math.sin(swing);
        const p = R.px * S;
        // the chain, link by link, up into the dark
        const top = L.y - 6.4 * p;
        const drop = Math.min(1, age * 2.2);
        for (let y = top, n = 0; y > -p; y -= 1.5 * p, n++) {
          const x = L.x + s * 6.4 * p * Math.max(0, 1 - n / 14);
          fxSeg(x, y, x, y - (n & 1 ? 0.5 : 1) * p, n & 1 ? 0.52 : 0.3, LAMP_CHAIN, L.on * drop * Math.max(0.22, 0.9 - n * 0.03));
        }
        fxSprite(L.x, L.y, 9.5, (x, y) => {
          const u = x * c + y * s;
          const v = -x * s + y * c;
          const au = Math.abs(u);
          if (v < -3 && v > -6.8 && au < 3.9 * Math.pow((v + 6.8) / 3.8, 1.5) + 0.32) return hit(LAMP_IRON, 1, 0, u < 0 ? 1.7 : 1);
          if (v > -4.6 && v < -2.6 && Math.abs(au - 3.7 - (v + 2.6) * -0.35) < 0.34) return hit(LAMP_IRON, 1, 0, 1.8); // corner spikes
          if (Math.abs(v + 2.7) < 0.42 && au < 3.7) return hit(LAMP_IRON, 1, 0, 2);
          if (Math.abs(v - 3.7) < 0.45 && au < 3.1) return hit(LAMP_IRON, 1, 0, 1.8);
          if (v > 4 && v < 7 && au < 2.5 * Math.pow((7 - v) / 3, 1.7) + 0.2) return hit(LAMP_IRON, 1, 0, u < 0 ? 1.6 : 1);
          if (v > -2.4 && v < 3.4) {
            const w = 3.2 - (v + 2.4) * 0.1;
            if (Math.abs(au - w) < 0.36 || au < 0.26) return hit(LAMP_IRON, 1, 0, 1.5);
            if (au < w) {
              const fl = (3.2 - v) / 5.4;
              const fw = 2 * Math.pow(Math.max(0, 1 - fl), 0.7) * Math.pow(Math.min(1, fl * 4 + 0.2), 0.6);
              const o = 0.55 * Math.sin(age * 7 + v * 1.4) * fl;
              if (Math.abs(u - o) < fw) return Math.abs(u - o) < fw * 0.45 && fl < 0.6 ? hit(LAMP_CORE) : hitMix(LAMP_FLAME, LAMP_BODY, fl);
              return hit(LAMP_BODY, 0.3);
            }
          }
          return false;
        }, L.on, true, S);
        if (Math.random() < 0.12) spark(L.x + rand(-5, 5) * R.px, L.y - rand(0, 5) * R.px, { vx: rand(-10, 10) * R.dpr, vy: -rand(8, 26) * R.dpr, wob: 14 * R.dpr, drag: 0.9, life: rand(1, 2.2), ch: pick(SPARK_CHARS_C), c: LAMP_FLAME, a: 0.85 });
      }
    },
    reset() {
      batLamps.length = 0;
    },
  },
  ];

const batLamps = [];

 // { x, y, born, until, on }
const LAMP_CORE = [255, 236, 190];

const LAMP_BODY = [214, 16, 28];

const LAMP_FLAME = [255, 92, 48];

const LAMP_IRON = [34, 26, 32];

const LAMP_CHAIN = [92, 74, 82];

const BAT_FUR = [22, 13, 18];

const BAT_FANG = [236, 224, 214];

// the bat's own drawing; the animal's sampler adds the lantern's warm light on top
function batShape(e) {
  return ANIMAL_BY_ID.bats.shape(e);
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

function halo(x, y, r, c, a, sy = 1) {
  const ry = r * sy;
  for (let j = Math.floor(y - ry); j <= y + ry; j++) {
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      const d = 1 - sq((i + 0.5 - x) / r) - sq((j + 0.5 - y) / ry);
      if (d > 0) lum(i, j, c, a * d * d * d);
    }
  }
}

// a moon with seas and craters
function moon(x, y, r, c, sea, haloC, haloA) {
  halo(x, y, r * 3.4, haloC, haloA * 0.5);
  halo(x, y, r * 1.8, haloC, haloA);
  for (let j = Math.floor(y - r); j <= y + r; j++) {
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      const dx = (i + 0.5 - x) / r;
      const dy = (j + 0.5 - y) / r;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const n = 0.7 * vnoise(dx * 2.1 + 9, dy * 2.1 + 4, 61) + 0.3 * vnoise(dx * 6 + 9, dy * 6 + 4, 62);
      let k = smooth(0.48, 0.66, n) * 0.75;
      for (let q = 0; q < 7; q++) {
        const cr = hypot2(dx - MOON_PITS[q * 3], dy - MOON_PITS[q * 3 + 1]) / MOON_PITS[q * 3 + 2];
        if (cr < 1) k = cr > 0.7 ? -0.12 : Math.max(k, 0.55);
      }
      mixInto(SEG_C, c, sea, clamp(k, 0, 1));
      const l = (1 - 0.35 * d * d) * (k < 0 ? 1.1 : 1);
      SEG_C[0] *= l;
      SEG_C[1] *= l;
      SEG_C[2] *= l;
      lay(i, j, SEG_C, 1);
    }
  }
}

const MOON_PITS = [-0.35, 0.45, 0.17, 0.42, -0.3, 0.13, 0.1, 0.68, 0.1, -0.55, -0.2, 0.1, 0.55, 0.32, 0.12, -0.05, -0.62, 0.09, 0.16, 0.12, 0.07];

const STAR_COLOURS = [[226, 234, 255], [180, 204, 255], [255, 226, 196], [206, 190, 255]];

function starfield(st, depth, density = 1) {
  st.stars = [];
  const n = Math.round(((st.cols * st.rows * depth) / sq(R.u) / 90) * density);
  for (let q = 0; q < n; q++) st.stars.push({ i: rand(0, st.cols) | 0, j: (Math.pow(Math.random(), 1.25) * st.rows * depth) | 0, ph: rand(0, TAU), sp: rand(0.4, 1.8), m: Math.pow(Math.random(), 3), c: pick(STAR_COLOURS) });
}

function twinkle(st, t) {
  const k = 0.55 + 0.45 * light.night;
  for (const s of st.stars) {
    const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
    const a = k * (0.14 + 0.72 * s.m) * (0.45 + 0.55 * tw);
    paint(s.i, s.j, s.c, a);
    if (s.m > 0.62 && tw > 0.4) {
      const b = a * 0.42 * tw;
      paint(s.i - 1, s.j, s.c, b);
      paint(s.i + 1, s.j, s.c, b);
      paint(s.i, s.j - 1, s.c, b);
      paint(s.i, s.j + 1, s.c, b);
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

const GORE_SKY = [186, 20, 30];

const GORE_VIOLET = [92, 34, 84];

const GORE_STAIN = [112, 6, 18];

const GORE_BOLT = [255, 150, 140];

const GORE_VEIL = [26, 4, 12];

const GORE_MIST = [120, 14, 26];

const GORE_HAZE = [96, 88, 122];

const GORE_INK = [8, 2, 6];

const GORE_FAR = [96, 24, 34];

const GORE_GLOW = [255, 26, 24];

const GORE_WIN = [255, 58, 40];

const GORE_WIN_HI = [255, 176, 120];

const GORE_STONE = [[5, 3, 6], [40, 36, 47], [98, 90, 106]];

const GORE_RIM = [206, 30, 36];

// a lancet: narrow, pointed, split by a mullion, something burning inside
function goreWindow(w, a) {
  for (let j = Math.floor(w.y - w.h); j < w.y; j++) {
    const p = (w.y - j - 0.5) / w.h;
    const hw = (w.w / 2) * (p > 0.5 ? Math.pow(Math.max(0, 1 - (p - 0.5) / 0.52), 0.6) : 1);
    for (let i = Math.round(w.x - hw); i < w.x + hw - 0.01; i++) {
      if (w.w > 3.2 && Math.abs(i + 0.5 - w.x) < 0.55) continue;
      paint(i, j, mixInto(SEG_C, GORE_WIN, GORE_WIN_HI, (1 - p) * a), a);
    }
  }
}

function fortress(st, cx, by, k, W) {
  const X = (x) => cx + x * k;
  const Y = (y) => by - y * k;
  const moonX = 24;
  const rock = (i, j, lit, tone = 1, wild = false) => {
    // vertical strokes, like dry paint dragged down the stone
    const n = wild ? 0.62 * vnoise((i / k) * 0.42 + (j / k) * 0.2 + 70, (j / k) * 0.2 - (i / k) * 0.06 + 70, 413) + 0.38 * vnoise((i / k) * 1.1 - (j / k) * 0.5 + 170, (j / k) * 0.7 + 70, 414) : 0.6 * vnoise((i / k) * 0.85 + 70, (j / k) * 0.17 + 70, 411) + 0.4 * vnoise((i / k) * 1.9 + 70, (j / k) * 0.55 + 70, 412);
    const l = clamp(lit + (n - 0.5) * 1.05, 0, 1);
    if (l < 0.62) mixInto(SEG_C, GORE_STONE[0], GORE_STONE[1], l * 1.1);
    else mixInto(SEG_C, GORE_STONE[1], GORE_STONE[2], (l - 0.62) * 1.5);
    SEG_C[0] *= tone;
    SEG_C[1] *= tone;
    SEG_C[2] *= tone;
    lay(i, j, SEG_C, 1);
  };
  // lit haze hanging in front of whatever has been built so far
  const redAir = (x, y, r, a) => {
    for (let j = 0; j < LH; j++) for (let i = 0; i < W; i++) {
      const d = 1 - sq((i - X(x)) / (r * k)) - sq((j - Y(y)) / (r * 0.52 * k));
      if (d <= 0) continue;
      const n = 0.45 + 0.8 * vnoise((i / k) * 0.045 + 60, (j / k) * 0.12 + 60, 443);
      lay(i, j, GORE_AIR, Math.min(0.5, a * d * d * n));
    }
  };
  // a needle of a roof: concave, barbed with crockets, a long finial
  const needle = (x, w, y, h, tone = 1, barbs = true) => {
    const side = x > moonX ? -1 : 1;
    const n = h * k;
    for (let j = 0; j < n; j++) {
      const p = j / n;
      const hw = Math.max(0.5, w * k * Math.pow(1 - p, 1.75));
      for (let i = Math.floor(X(x) - hw); i <= X(x) + hw; i++) {
        const d = (i + 0.5 - X(x)) / hw;
        rock(i, Y(y) - j, 0.34 + 0.3 * d * side, tone);
        if (d * side > 0.74 && hw > 1.4) lay(i, Y(y) - j, GORE_RIM, 0.4 * tone);
      }
    }
    if (barbs) for (let q = 1; q < h / 3.2; q++) {
      const p = (q * 3.2) / h;
      const hw = w * Math.pow(1 - p, 1.75);
      for (let s = -1; s <= 1; s += 2) seg(X(x + s * hw * 0.7), Y(y + q * 3.2), X(x + s * (hw + 1.25)), Y(y + q * 3.2 + 1.3), 0.6, 0.4, GORE_STONE[0], s === side ? GORE_RIM : GORE_STONE[1], 0.95 * tone);
    }
    seg(X(x), Y(y + h) + 1, X(x), Y(y + h + 3), 0.5, 0.4, GORE_STONE[0], GORE_RIM, 0.9 * tone);
  };
  const lancet = (x, y, w, h) => {
    for (let j = Math.floor(Y(y) - h * k - 1.5); j <= Y(y) + 1; j++) for (let i = Math.floor(X(x) - (w * k) / 2 - 1.3); i <= X(x) + (w * k) / 2 + 0.5; i++) lay(i, j, GORE_STONE[0], 0.9);
    st.windows.push({ x: X(x), y: Y(y), w: Math.max(2, w * k), h: h * k, ph: rand(0, TAU) });
  };
  // a tower: ribbed shaft, jutting galleries with teeth, pinnacles round the roof
  const tower = (x, w, y0, y1, roof, tone = 1, o = {}) => {
    const side = x > moonX ? -1 : 1;
    const levels = o.levels || [];
    for (let j = Math.floor(Y(y1)); j < Y(y0); j++) {
      const y = (by - j) / k;
      let hw = (w / 2) * (1 + 0.16 * smooth(y1 - 6, y0, y));
      let ledge = 0;
      for (const l of [y1 - 1.6, ...levels]) {
        const d = l - y;
        if (d > -1.3 && d < 3.4) {
          // corbels stepping out under the gallery
          const e = d < 0 ? 1 : 1 - d / 3.4;
          hw = Math.max(hw, w / 2 + 1.7 * e);
          ledge = d < 0 ? 1 : 0.5;
        }
      }
      const r = hw * k;
      for (let i = Math.floor(X(x) - r); i < X(x) + r; i++) {
        const d = (i + 0.5 - X(x)) / r;
        const f = ((i - X(x)) / k + 40) / 1.55;
        const rib = f - Math.floor(f) < 0.3;
        if (ledge === 0.5 && rib) {
          lay(i, j, GORE_STONE[0], 1);
          continue;
        }
        rock(i, j, 0.36 + 0.26 * d * side + (ledge === 1 ? 0.16 : 0) - (rib ? 0.12 : 0), tone * (0.5 + 0.5 * smooth(y0 - 4, y0 + 26, y)));
        if (d * side > 1 - 1.2 / r) lay(i, j, GORE_RIM, 0.62 * tone * smooth(4, 60, y));
      }
    }
    // teeth, spikes and gargoyles along every gallery
    for (const l of [y1 - 1.6, ...levels]) {
      const hw = w / 2 + 1.7;
      for (let q = -hw; q <= hw; q += 1.5) seg(X(x + q), Y(l + 1.2), X(x + q), Y(l + 2.7), 0.6, 0.4, GORE_STONE[0], GORE_STONE[1], tone);
      for (let s = -1; s <= 1; s += 2) seg(X(x + s * hw * 0.9), Y(l), X(x + s * (hw + 2.6 + (o.arms || 0))), Y(l + 0.7), 0.75, 0.4, GORE_STONE[0], s === side ? GORE_RIM : GORE_STONE[1], tone);
    }
    if (roof) {
      const hw = w / 2;
      for (let s = -1; s <= 1; s += 2) needle(x + s * hw * 0.98, 1.05, y1, roof * 0.42, tone, false);
      if (w > 8) for (let s = -1; s <= 1; s += 2) needle(x + s * hw * 0.5, 1.2, y1, roof * 0.58, tone, false);
      needle(x, hw * 0.92, y1, roof, tone);
    }
    for (const [dx, y, ww, h] of o.win || []) lancet(x + dx, y, ww, h);
  };
  // a mass of rock under a jagged profile
  const crag = (pts, tone, seed) => {
    const a = Math.max(0, Math.floor(X(pts[0][0])));
    const b = Math.min(W, Math.ceil(X(pts[pts.length - 1][0])));
    for (let i = a; i < b; i++) {
      const x = (i + 0.5 - cx) / k;
      let q = 0;
      while (q < pts.length - 2 && x > pts[q + 1][0]) q++;
      const p = clamp((x - pts[q][0]) / (pts[q + 1][0] - pts[q][0]), 0, 1);
      const y = lerp(pts[q][1], pts[q + 1][1], p) + (vnoise(x * 0.75 + 90, 1, seed) - 0.5) * 6;
      const side = x > moonX ? -1 : 1;
      const y2 = vnoise((x + 1.6 * side) * 0.75 + 90, 1, seed);
      const y1 = vnoise(x * 0.75 + 90, 1, seed);
      for (let j = Math.floor(Y(y)); j < LH; j++) rock(i, j, 0.36 + (y1 - y2) * 0.8 - 0.3 * clamp((j - Y(y)) / (24 * k), 0, 1), tone, true);
      lay(i, Y(y), GORE_RIM, 0.7 * tone);
      lay(i, Y(y) + 1, GORE_RIM, 0.25 * tone);
    }
  };

  // far outworks, half lost in the red air
  tower(72, 6, 14, 46, 20, 0.72, { win: [[0, 38, 1.2, 3]] });
  tower(17, 4.6, 10, 40, 17, 0.72);
  redAir(34, 24, 62, 0.5);
  // the cliff and what clings to it
  crag([[8, -4], [15, 9], [22, 21], [28, 29], [40, 33], [60, 33], [68, 25], [80, 19], [110, 8]], 0.95, 421);
  tower(64, 8, 24, 58, 22, 0.94, { levels: [42], win: [[0, 48, 1.5, 4], [0, 33, 1.4, 3.4]] });
  tower(37, 7.4, 27, 70, 24, 0.96, { levels: [52], win: [[0, 60, 1.6, 4.4], [0, 42, 1.5, 4]] });
  tower(49, 15, 27, 69, 23, 1, { levels: [44, 57], arms: 1.6, win: [[-3.6, 60, 1.7, 4.8], [3.4, 60, 1.7, 4.8], [-4.4, 47.5, 1.7, 5], [0, 47.5, 1.7, 5.6], [4.4, 47.5, 1.7, 5], [0, 33, 2.6, 7.4]] });
  tower(56, 6.4, 40, 77, 20, 1, { levels: [62], win: [[0, 68, 1.5, 4]] });
  tower(29, 5.6, 22, 53, 22, 1, { win: [[0, 44, 1.4, 3.6]] });
  // flying buttresses leaning on the keep
  for (const [x0, y0, x1, y1] of [[29, 46, 41, 56], [65, 50, 57, 58], [32, 33, 41, 44]]) {
    for (let q = 0; q <= 30; q++) {
      const p = q / 30;
      const x = lerp(x0, x1, p);
      const y = lerp(y0, y1, p) + 2.6 * Math.sin(p * Math.PI);
      seg(X(x), Y(y), X(x), Y(y - 1.5), 0.8, 0.8, GORE_STONE[1], GORE_STONE[0], 1);
      if (q % 6 === 3) seg(X(x), Y(y), X(x), Y(y + 2.2), 0.7, 0.4, GORE_STONE[0], GORE_RIM, 0.9);
    }
  }

  redAir(46, 14, 58, 0.42);
  // the lone tower on the left, and the broken arch reaching for it
  crag([[-66, -6], [-58, 5], [-50, 14], [-38, 13], [-31, 4], [-27, -6]], 0.8, 431);
  tower(-45, 11, 9, 61, 27, 0.98, { levels: [38, 50], arms: 1.2, win: [[-2, 53, 1.5, 4.2], [2, 53, 1.5, 4.2], [0, 41, 1.8, 5], [0, 26, 1.7, 5]] });
  tower(-15, 8.6, 2, 43, 24, 0.98, { levels: [31], arms: 1.2, win: [[0, 34, 1.6, 4.4], [0, 21, 1.6, 4.6]] });
  const ax = -29.6;
  const ay = 27;
  for (let q = 0; q <= 150; q++) {
    const p = q / 150;
    if (p > 0.6 && p < 0.67) continue; // where it has fallen in
    const a = Math.PI * p;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const th = 3.4 + 0.9 * vnoise(q * 0.16, 3, 433);
    for (let r = 0; r < th * k; r += 0.7) {
      const i = X(ax + c * 10.6) + c * r;
      const j = Y(ay + s * 10.6) - s * r;
      rock(Math.floor(i), Math.floor(j), 0.36 + 0.3 * (r / (th * k)) - (q % 9 < 2 ? 0.25 : 0), 1);
    }
    lay(X(ax + c * 10.6), Y(ay + s * 10.6), GORE_RIM, 0.55);
    if (q % 8 === 4) seg(X(ax + c * (10.6 + th)), Y(ay + s * (10.6 + th)), X(ax + c * (12.6 + th)), Y(ay + s * (13.4 + th)), 0.7, 0.4, GORE_STONE[0], GORE_RIM, 0.9);
    // stonework hanging into the opening
    if (q % 25 === 12) seg(X(ax + c * 10.6), Y(ay + s * 10.6), X(ax + c * 8.7), Y(ay + s * 8.7), 0.9, 0.4, GORE_STONE[0], GORE_STONE[1], 1);
  }

  redAir(-24, 12, 66, 0.5);
  // the aqueduct in front: tall arches under a crooked, spiked parapet
  const deck = (x) => 21 - 0.12 * (x + 80) + 0.0005 * sq(x + 80);
  for (let i = 0; i < Math.min(W, X(26)); i++) {
    const x = (i + 0.5 - cx) / k;
    const d = deck(x) - 5.5 * smooth(8, 26, x);
    const f = (x + 200) / 11.5;
    const c = (f - Math.floor(f) - 0.5) * 11.5;
    const open = d - 4 - (Math.abs(c) < 3.6 ? 0 : 99) - 3.6 * (1 - Math.sqrt(Math.max(0, 1 - sq(c / 3.6))));
    for (let j = Math.floor(Y(d)); j < LH; j++) {
      const y = (by - j) / k;
      if (y < open) continue;
      rock(i, j, 0.17 + (Math.abs(Math.abs(c) - 4.6) < 0.4 ? 0.2 : 0) + (d - y < 1.4 ? 0.12 : 0), 0.34);
      if (Math.abs(y - open) < 0.6 || (y < open + 2 && Math.abs(Math.abs(c) - 3.7) < 0.25)) lay(i, j, GORE_RIM, 0.2);
    }
    lay(i, Y(d), GORE_RIM, 0.5);
    if (Math.abs(Math.abs(c) - 3.6) < 0.7 / k && open > 0) for (let j = Math.floor(Y(d - 7)); j < LH; j++) lay(i, j, GORE_RIM, 0.1);
  }
  for (let x = -96; x < 16; x += 2.3) {
    const h = 2 + 2.4 * hash2(Math.round(x * 10), 1, 441);
    const o = (hash2(Math.round(x * 10), 2, 441) - 0.5) * 1.3;
    seg(X(x), Y(deck(x)), X(x + o), Y(deck(x) + h), 0.65, 0.4, GORE_STONE[0], GORE_RIM, 0.95);
    seg(X(x), Y(deck(x) + 1.3), X(x + 2.3), Y(deck(x + 2.3) + 1.3), 0.5, 0.5, GORE_STONE[0], GORE_STONE[1], 0.9);
  }
  for (let x = -73.75; x < 6; x += 23) needle(x, 1.5, deck(x), 13, 0.9);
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

const GORE_RAY = [176, 18, 26];

const GORE_RAY_HI = [255, 84, 56];

const GORE_AIR = [104, 12, 26];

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
  bats: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      starfield(st, 0.55, 0.45);
      const k = Math.min(H / 100, W / 150);
      const mx = W * 0.5 + 24 * k;
      const my = H - 67 * k;
      const mr = 28 * k;
      sunInit(st, mx, my, 86 * k, 9, 985, true);
      st.moon = { x: mx, y: my, r: mr };
      st.windows = [];
      bake(st, () => {
        MASK = st.mask;
        // torn clouds, violet far from the moon and red around it
        for (let j = 0; j < H; j++) {
          for (let i = 0; i < W; i++) {
            const x = (i - W * 0.5) / k;
            const y = (H - j) / k;
            const d = hypot2(i - mx, j - my) / k;
            const f = 0.55 * vnoise(x * 0.028 + 60, y * 0.075 + x * 0.012 + 40, 401) + 0.3 * vnoise(x * 0.07 + 60, y * 0.19 + x * 0.03 + 40, 402) + 0.15 * vnoise(x * 0.2 + 60, y * 0.5 + 40, 403);
            const a = smooth(0.44, 0.78, f) * (0.3 + 0.7 * Math.exp(-sq(d / 62))) * smooth(104, 60, y);
            if (a > 0.01) lum(i, j, mixInto(SEG_C, GORE_SKY, GORE_VIOLET, smooth(12, 58, d + (y - 40) * 0.3)), a * 0.5);
          }
        }
        halo(W * 0.5 - 28 * k, H - 24 * k, 62 * k, [150, 16, 26], 0.34, 0.5);
        moon(mx, my, mr, [255, 62, 40], [150, 10, 20], [214, 18, 26], 0.34);
        // old scars and stains over the disc, darker toward one side
        for (let j = Math.floor(my - mr); j <= my + mr; j++) for (let i = Math.floor(mx - mr); i <= mx + mr; i++) {
          const dx = (i + 0.5 - mx) / mr;
          const dy = (j + 0.5 - my) / mr;
          const q = dx * dx + dy * dy;
          if (q > 1) continue;
          const n = 0.6 * vnoise(dx * 3.4 + 20, dy * 3.4 + 20, 405) + 0.4 * vnoise(dx * 9 + 20, dy * 9 + 20, 406);
          lay(i, j, GORE_STAIN, clamp(0.1 + (n - 0.42) * 1.5 + 0.34 * Math.max(0, dx * 0.6 - dy * 0.5), 0, 0.72));
          if (q > 0.9 && dy * 0.7 - dx * 0.5 > 0.2) lay(i, j, [255, 128, 92], 0.5);
        }
        halo(W * 0.5 + 74 * k, H + 2 * k, 46 * k, [92, 84, 120], 0.42, 0.8);
        SOLID = 190;
        fortress(st, W * 0.5, H, k, W);
        SOLID = 0;
        MASK = null;
      });
      st.veil = { cols: W, mist: [] };
      for (let q = 0; q < 5; q++) st.veil.mist.push({ x: rand(0, W), y: my + rand(-0.75, 0.9) * mr, w: rand(20, 46) * u, h: rand(1.2, 3) * u, v: rand(0.7, 1.8), a: rand(0.5, 0.8) });
      st.mist = [];
      for (let q = 0; q < 8; q++) st.mist.push({ x: rand(0, W), y: H - rand(1, 20) * u, w: rand(30, 64) * u, h: rand(2, 4.4) * u, v: rand(0.4, 1.3), a: rand(0.16, 0.34) });
      st.haze = { cols: W, mist: [] };
      for (let q = 0; q < 5; q++) st.haze.mist.push({ x: rand(0.4, 1.1) * W, y: H - rand(0, 12) * u, w: rand(26, 52) * u, h: rand(2, 4) * u, v: rand(0.3, 0.8), a: rand(0.16, 0.3) });
      // a far flock crossing the moon
      st.flock = [];
      for (let q = 0; q < 13; q++) st.flock.push({ x: rand(-16, 16), y: rand(-8, 8), s: rand(0.8, 1.7), ph: rand(0, TAU) });
      st.m = motes(st, 60, { vx: 0.7, vy: -1.5, a: 0.8, blink: 1.6, ch: "·'*", colours: [[255, 60, 40], [200, 20, 30], [255, 130, 70]] });
      st.bolt = null;
      st.nextBolt = 14;
    },
    under(st, t, dt) {
      twinkle(st, t);
      drawBase(st);
      // rarely, far off, a slow red flash of lightning
      if (!st.bolt && t > st.nextBolt) {
        const pts = [];
        let x = rand(0.04, 0.3) * st.cols;
        for (let y = -1; y < st.rows * rand(0.42, 0.6); y += rand(2, 5) * R.u) {
          pts.push(x, y);
          x += rand(-3.4, 3.8) * R.u;
        }
        st.bolt = { born: t, pts };
        st.nextBolt = t + rand(18, 34);
      }
      if (st.bolt) {
        const a = Math.max(0, 1 - (t - st.bolt.born) / 0.9);
        const P = st.bolt.pts;
        if (a <= 0) st.bolt = null;
        else {
          halo(P[P.length >> 2 << 1], st.rows * 0.2, 46 * R.u, GORE_SKY, 0.3 * a * a);
          for (let q = 2; q < P.length; q += 2) seg(P[q - 2], P[q - 1], P[q], P[q + 1], 0.6, 0.5, GORE_BOLT, GORE_BOLT, a * a * 0.9);
        }
      }
      sunTick(st, t * 0.8);
      sunRays(st, t, GORE_RAY, GORE_RAY_HI, 0.42);
      driftMist(st.veil, dt, GORE_VEIL);
      // the flock: tiny black wings
      const m = st.moon;
      const cx = m.x + Math.sin(t * 0.045) * m.r * 1.7;
      const cy = m.y - m.r * 0.3 + Math.sin(t * 0.09) * m.r * 0.35;
      for (const f of st.flock) {
        const x = cx + (f.x + Math.sin(t * 0.3 + f.ph) * 3) * R.u;
        const y = cy + (f.y + Math.cos(t * 0.37 + f.ph) * 2) * R.u;
        const w = 1.5 * f.s * R.u;
        const l = (0.25 + 0.75 * Math.sin(t * 7 + f.ph)) * f.s * R.u;
        const c = hypot2(x - m.x, y - m.y) < m.r ? GORE_INK : GORE_FAR;
        seg(x, y, x - w, y - l, 0.5, 0.4, c, c, 1);
        seg(x, y, x + w, y - l, 0.5, 0.4, c, c, 1);
      }
      for (const w of st.windows) {
        const f = 0.72 + 0.28 * Math.sin(t * 1.3 + w.ph) * Math.sin(t * 3.7 + w.ph * 2);
        goreWindow(w, f);
        halo(w.x, w.y - w.h * 0.5, w.h * 1.1 + 2 * R.u, GORE_GLOW, 0.24 * f);
      }
      driftMist(st, dt, GORE_MIST);
      driftMist(st.haze, dt, GORE_HAZE);
      drawMotes(st, st.m, t, dt);
    },
  },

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
current = "bats";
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
