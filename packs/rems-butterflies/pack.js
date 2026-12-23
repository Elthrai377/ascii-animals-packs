// Butterfly, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-butterflies",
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

const SPARK_CHARS_A = ["·", "*", "."];

const ANIMALS = [
  {
    id: "butterflies",
    label: "Butterfly",
    swatch: [96, 160, 255],
    scale: 1.36,
    radius: 13,
    noBokeh: true,
    count: 8,
    speed: 2.4,
    turn: 1.5,
    phaseRate: 4.6,
    mode: "flow",
    direction: 30,
    spread: 0.35,
    trail: { chars: ".·'", color: [150, 190, 255], life: 1.4, at: [[-4, 0]] },
    variants: [
      { kind: 0, wing: [40, 118, 255], glow: [150, 226, 255], deep: [30, 62, 214], rim: [16, 16, 44], spot: [236, 246, 255], body: [44, 44, 76], fur: [70, 76, 120], eye: [20, 20, 40], tip: [120, 130, 190] },
      { kind: 1, wing: [246, 104, 26], glow: [255, 176, 62], deep: [206, 66, 22], rim: [26, 12, 20], spot: [255, 250, 240], body: [34, 20, 30], fur: [60, 40, 52], eye: [16, 8, 12], tip: [80, 50, 60] },
      { kind: 2, tail: true, wing: [255, 206, 62], glow: [255, 240, 156], deep: [236, 158, 40], rim: [24, 18, 26], spot: [255, 250, 220], dust: [70, 130, 255], eyespot: [255, 96, 52], body: [40, 30, 26], fur: [214, 170, 80], eye: [18, 12, 12], tip: [70, 50, 40] },
      { kind: 4, wing: [168, 92, 255], glow: [226, 178, 255], deep: [84, 40, 168], rim: [44, 24, 44], spot: [255, 244, 250], eyespot: [255, 150, 62], body: [66, 44, 64], fur: [104, 74, 100], eye: [24, 14, 26], tip: [255, 170, 90] },
      { kind: 3, tail: true, wing: [24, 214, 196], glow: [110, 246, 218], deep: [30, 118, 92], rim: [10, 30, 34], spot: [236, 255, 246], eyespot: [255, 120, 80], body: [20, 40, 40], fur: [40, 90, 78], eye: [8, 16, 16], tip: [60, 120, 110] },
    ],
    prep(e, sway, t) {
      e.sheen = clamp(1.5 * vnoise(t * 0.5, 3, e.seed) - 0.25, 0, 1);
      if (e.perch) {
        // resting on a flower: the wings open and close, slowly
        const c = 0.5 + 0.5 * Math.cos(t * 1.3 + e.seed);
        e.f = 0.34 + 0.66 * c;
        return;
      }
      // flutter, then glide with the wings held open for a moment
      const glide = clamp(vnoise(t * 0.35, e.seed * 0.01, e.seed) * 2.2 - 1.05, 0, 1);
      const c = 0.5 + 0.5 * Math.cos(e.phase);
      e.f = lerp(0.36 + 0.64 * Math.pow(c, 0.7), 0.96, glide);
      e.speedMod = 0.75 + 0.35 * c;
    },
    wobble(e, t) {
      return 0.5 * Math.sin(t * 0.9 + e.seed * 5) + 0.2 * Math.sin(t * 2.1 + e.seed);
    },
    sample(e) {
      return butterflyShape(e, e.pal, SCRATCH_F[0], SCRATCH_F[1]);
    },
    // tap: a flower grows up to there; once it is open, the nearest butterflies come to rest on it
    onTap(x, y, t) {
      const free = liveAnimals().filter((e) => !e.flower);
      free.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      // a petal colour that stands apart from the first visitor's wings
      const wing = free.length ? free[0].pal.wing : WHITE;
      const dist = (c) => Math.hypot(c[0] - wing[0], c[1] - wing[1], c[2] - wing[2]);
      const c = FLOWER_COLOURS.slice().sort((a, b) => dist(b) - dist(a))[(Math.random() * 2) | 0];
      const fl = { x, y, born: t, life: rand(19, 23), c, dim: mix(c, BG, 0.45), lit: mix(c, WHITE, 0.4), seed: (Math.random() * 1e6) | 0, spin: rand(0, TAU), bend: rand(-2.5, 2.5), leaves: [{ at: rand(0.2, 0.35), side: -1 }, { at: rand(0.45, 0.6), side: 1 }, { at: rand(0.7, 0.8), side: -1 }] };
      flowers.push(fl);
      if (flowers.length > 3) flowers[0].life = Math.min(flowers[0].life, t - flowers[0].born + 1.6);
    },
    // nobody stirs while it grows: the nearest butterflies set off once it has bloomed
    tick(t) {
      for (const fl of flowers) {
        const age = t - fl.born;
        if (fl.called || age < flowerGrowTime(fl) + 0.9) continue;
        fl.called = true;
        if (age > fl.life - 5) continue; // already wilting
        const free = liveAnimals().filter((e) => !e.flower);
        free.sort((a, b) => Math.hypot(a.x - fl.x, a.y - fl.y) - Math.hypot(b.x - fl.x, b.y - fl.y));
        const want = Math.min(free.length, 1 + ((Math.random() * 2.2) | 0));
        for (let n = 0; n < want; n++) {
          const e = free[n];
          e.flower = fl;
          e.perch = null;
          e.spot = n === 0 ? [0, 0] : [rand(-1, 1) * 1.6, rand(-1, 1) * 1.6];
        }
      }
    },
    steer(e, t, dt) {
      const fl = e.flower;
      if (!fl) return false;
      const gone = t - fl.born > fl.life - 1.6;
      if (e.perch && (gone || t > e.perch.until)) {
        // off again, with a little hop up and away
        e.flower = null;
        e.perch = null;
        e.heading = rand(0, TAU);
        e.scared = 0.5;
        e.scareX = Math.cos(e.heading);
        e.scareY = Math.sin(e.heading);
        return false;
      }
      const k = scaleFor(e) * R.cell;
      const tx = fl.x + e.spot[0] * k;
      const ty = fl.y + e.spot[1] * k;
      if (e.perch) {
        // now and then a speck of pollen floats up
        if (Math.random() < dt * 1.2) spark(tx + rand(-2, 2) * k, ty + rand(-2, 2) * k, { vy: -rand(6, 12) * R.dpr, wob: 6 * R.dpr, life: rand(1.6, 2.6), ch: pick(SPARK_CHARS_A), c: FLOWER_HEART, a: 0.8 });
        e.x = lerp(e.x, tx, Math.min(1, dt * 4));
        e.y = lerp(e.y, ty, Math.min(1, dt * 4));
        e.heading += angleDiff(e.perch.heading, e.heading) * Math.min(1, dt * 3);
        return HELD;
      }
      if (gone) {
        e.flower = null;
        return false;
      }
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = hypot2(dx, dy) || 1;
      if (d < 0.6 * k) {
        e.perch = { until: t + rand(5, 9), heading: e.heading + rand(-0.5, 0.5) };
        return HELD;
      }
      // flutter over on a gentle curve, then settle, slowing down
      const ang = Math.atan2(dy, dx);
      e.heading += clamp(angleDiff(ang, e.heading), -3 * dt, 3 * dt);
      const v = clamp(d * 0.9, 1.2 * k, 9 * k) * dt;
      const along = d < 6 * k ? ang : e.heading;
      e.x += Math.cos(along) * Math.min(v, d);
      e.y += Math.sin(along) * Math.min(v, d);
      return HELD;
    },
    under(t) {
      for (let q = flowers.length - 1; q >= 0; q--) {
        const fl = flowers[q];
        const age = t - fl.born;
        if (age > fl.life) {
          flowers.splice(q, 1);
          continue;
        }
        drawFlower(fl, age);
      }
    },
    reset() {
      flowers.length = 0;
    },
  },
  ];

const flowers = [];

const FLOWER_COLOURS = [
  [255, 168, 200],
  [255, 236, 242],
  [196, 172, 255],
  [255, 196, 120],
  [150, 200, 255],
];

const FLOWER_HEART = [255, 214, 92];

const FLOWER_HEART_DEEP = [226, 140, 46];

const FLOWER_LEAF = [86, 156, 92];

const FLOWER_STEM = [110, 176, 104];

// time for the stem to grow from the bottom of the screen up to the bloom
function flowerGrowTime(fl) {
  return 0.8 + Math.min(2.2, (R.H - fl.y) / (380 * R.dpr));
}

// a flower that grows from the bottom of the screen: the stem rises, leaves unfold
// along it, then the bloom opens where you clicked. At the end it wilts away.
function drawFlower(fl, age) {
  const S = settings.size;
  const grow = flowerGrowTime(fl);
  const close = clamp((fl.life - age) / 1.8, 0, 1);
  const a = Math.min(1, age * 4) * Math.min(1, close * 1.5);
  const base = R.H + R.px;
  const H = base - fl.y;
  // the stem, growing upward with a gentle curve and sway
  const g = clamp(age / grow, 0, 1);
  const reach = 1 - Math.pow(1 - g, 2.2);
  const at = (s) => fl.x + (Math.sin(s * Math.PI) * fl.bend * 1.6 + Math.sin(age * 0.9 + s * 2) * 0.5 * s) * R.px;
  const n = Math.max(6, Math.round(H / (3 * R.px)));
  for (let q = 0; q < n; q++) {
    const s0 = q / n;
    if (s0 >= reach) break;
    const s1 = Math.min(reach, (q + 1) / n);
    fxSeg(at(s0), base - H * s0, at(s1), base - H * s1, 0.55 * S, s0 > 0.7 ? FLOWER_STEM : FLOWER_LEAF, a, false, 0.42 * S);
  }
  // leaves unfold in turn as the stem passes them
  for (const L of fl.leaves) {
    const open = clamp((reach - L.at) * 5, 0, 1);
    if (open <= 0) continue;
    const e = 1 - Math.pow(1 - open, 3);
    const tilt = -0.55 + 0.12 * Math.sin(age * 1.1 + L.at * 9);
    fxSprite(at(L.at), base - H * L.at, 6, (u, v) => {
      const x = (u * L.side * Math.cos(tilt) + v * Math.sin(tilt)) / e;
      const y = -u * L.side * Math.sin(tilt) + v * Math.cos(tilt);
      if (x < 0 || x > 5.2) return false;
      const w = 1.35 * Math.sin((Math.PI * Math.pow(x / 5.2, 0.8))) * e;
      if (Math.abs(y) > w) return false;
      return Math.abs(y) < 0.2 ? hit(FLOWER_STEM) : hit(FLOWER_LEAF, 1, 0, y < 0 ? 1.08 : 0.72);
    }, a, false, S);
  }
  if (g < 1) return;
  // the bloom: two whorls of petals around a golden heart, opening with a little bounce
  const t2 = age - grow;
  const open = t2 < 1.1 ? 1 - Math.pow(1 - t2 / 1.1, 3) * Math.cos((t2 / 1.1) * 4) : 1;
  const z = clamp(open, 0, 1.12) * (0.35 + 0.65 * close);
  if (z <= 0.05) return;
  const spin = fl.spin + age * 0.05;
  fxGlow(at(1), fl.y, 9 * S * z, fl.c, 0.2 * a);
  fxSprite(at(1), fl.y, 5.4, (u, v) => {
    const r = hypot2(u, v);
    if (r < 1.15) return hash2(Math.round(u * 2.4), Math.round(v * 2.4), 3) > 0.6 ? hit(FLOWER_HEART_DEEP) : hit(FLOWER_HEART, 1, 0, 1.1 - 0.15 * r);
    const ang = Math.atan2(v, u) - spin;
    for (let k = 0; k < 2; k++) {
      const x = ang + (k * Math.PI) / 6;
      const pa = angleDiff(x, (Math.round((x / TAU) * 6) / 6) * TAU);
      const L = k ? 4.9 : 4.0;
      const w = r * Math.sin(Math.abs(pa));
      const s = (r * Math.cos(pa)) / L;
      if (s < 1 && w < 1.35 * Math.pow(Math.sin(Math.PI * Math.pow(s, 1.5) * 0.93 + 0.1), 0.6)) {
        // deep at the throat, pale at the tip, a faint crease down the middle
        const f = w < 0.16 ? 0.86 : 1;
        if (s < 0.5) return hitMix(fl.dim, fl.c, s * 2, 1, 0, (k ? 0.72 : 1) * f);
        return hitMix(fl.c, fl.lit, s * 2 - 1, 1, 0, (k ? 0.72 : 1) * f);
      }
    }
    return false;
  }, a, false, S * z * 1.2);
}

// wings traced from pinned specimens, seen from above
const WING_FORE = polar([[28, 0], [34, 6], [43, 9.4], [51, 11.2], [57, 11], [65, 9.6], [76, 8.6], [87, 8.2], [96, 7.4], [103, 4.4], [106, 0]]);

const WING_HIND = polar([[84, 0], [92, 5.6], [102, 7.3], [116, 7.9], [130, 7.8], [143, 7.4], [154, 6.4], [164, 5], [174, 3], [180, 0]]);

const WING_TAIL = polar([[84, 0], [92, 5.4], [102, 7], [116, 7.6], [130, 7.7], [140, 7.8], [146, 8.6], [150, 11.2], [154, 11.4], [157, 7.2], [164, 5.2], [174, 3], [180, 0]]);

const VEIN_FORE = [44, 54, 63, 73, 84, 95];

const VEIN_HIND = [100, 112, 124, 136, 148, 161];

function butterflyShape(e, P, u, v) {
  const av = v < 0 ? -v : v;
  // a slim furry body and two clubbed antennae
  if (av < 1.2) {
    if (ell(u, v, 3.7, 0, 0.72, 0.72) < 1) return av > 0.36 ? hit(P.eye) : hit(P.body, 1, 0, 1.2);
    if (ell(u, v, 1.7, 0, 1.7, 0.95) < 1) return hit(P.fur, 1, 0, 1.12 - 0.35 * av);
    if (u < 0.5 && u > -5.4 && av < 0.62 * Math.sqrt(Math.max(0, 1 - sq((u + 2.2) / 3.3)))) return hit(P.body, 1, 0, Math.sin(u * 4.4) > 0 ? 1.25 : 0.8);
  }
  if (u > 4 && u < 9.4 && av < 4.2) {
    const s = (u - 4) / 4.6;
    if (s < 1 && Math.abs(av - (0.25 + 2.9 * s * (0.55 + 0.45 * s))) < Math.max(0.17, e.thin * 0.42)) return hit(P.body, 0.95, 0, 1.5);
    if (ell(u, av, 8.7, 3.2, 0.5, 0.42) < 1) return hit(P.tip);
  }
  const f = e.f;
  if (av < 0.25 || av > 11.2 * f + 0.4) return false;
  const w = (av - 0.25) / f; // folded wings look narrower
  // the forewing lies over the hindwing
  let du = u - 1.5;
  let r = hypot2(du, w);
  let deg = Math.atan2(w, du) * 57.2958;
  let m = polarAt(WING_FORE, deg);
  if (r < m) return wingPattern(e, P, r / Math.max(m, 7.2), deg, r, false, v);
  du = u - 0.6;
  r = hypot2(du, w);
  deg = Math.atan2(w, du) * 57.2958;
  m = polarAt(P.tail ? WING_TAIL : WING_HIND, deg) * (1 + (P.tail ? 0 : 0.02 * Math.sin(deg * 0.52)));
  if (r < m) return wingPattern(e, P, r / Math.max(m, 6), deg, r, true, v);
  return false;
}

function wingPattern(e, P, p, deg, r, hind, v) {
  // the wings are thin: light comes through them, and scales flash as they tilt
  const sheen = e.sheen * (0.6 + 0.4 * Math.sin(deg * 0.05 + (v < 0 ? 1.6 : 0) + e.f * 3));
  const k = 0.82 + 0.22 * e.f + 0.2 * sheen;
  const V = hind ? VEIN_HIND : VEIN_FORE;
  let vd = 99;
  let cell = 0; // which space between two veins, and how far across it
  for (let q = 0; q < 6; q++) {
    const d = Math.abs(deg - V[q]);
    if (d < vd) vd = d;
    if (deg > V[q]) cell = q + 1;
  }
  const a0 = cell ? V[cell - 1] : hind ? 88 : 34;
  const a1 = cell < 6 ? V[cell] : hind ? 172 : 104;
  const mid = Math.abs((deg - a0) / (a1 - a0) - 0.5) * 2; // 0 between the veins .. 1 on one
  const vein = p > 0.44 && vd * r * 0.0175 < Math.max(0.17, e.thin * 0.36);
  const front = !hind && deg < 42;
  const apex = !hind && deg < 63;
  const kind = P.kind;
  if (kind === 0) {
    // a morpho: metal blue, black-edged, white beads at the tip
    const b = hind ? 0.86 : apex ? 0.7 + (deg - 42) * 0.006 : 0.84;
    if (p > b || front) return p > b + 0.07 && p < 0.96 && mid < 0.4 ? hit(P.spot, 1, 0, 0.95) : hit(P.rim, 1, 0, 1 + 0.4 * (1 - p));
    if (vein) return hit(P.deep, 1, 0, k * 0.8);
    return p < 0.5 ? hitMix(P.glow, P.wing, p * 1.7 + 0.1 - 0.5 * sheen, 1, 0.02, k) : hitMix(P.wing, P.deep, (p - 0.5) * 2.2 - 0.6 * sheen, 1, 0.02, k);
  }
  if (kind === 1) {
    // a monarch: stained glass, black leading, two rows of white dots
    if (p > 0.84 || (apex && p > 0.68) || front) {
      if (p > 0.88 && p < 0.95 && Math.abs(mid - 0.4) < 0.3) return hit(P.spot);
      if (apex && p > 0.7 && p < 0.79 && mid < 0.5) return hit(P.glow, 1, 0, 1.05);
      return hit(P.rim);
    }
    if ((vein && (cell & 1)) || (hind ? false : Math.abs(p - 0.5) < 0.03)) return hit(P.rim, 1, 0, 1.2);
    return hitMix(P.glow, P.wing, clamp(p * 1.2, 0, 1), 1, 0, k * (1.06 - 0.16 * mid));
  }
  if (kind === 2) {
    // a tiger swallowtail: ink stripes from the leading edge, blue dust behind
    if (hind) {
      if (p > 0.92 || deg > 168) return hit(P.rim);
      if (p > 0.7) return deg > 144 && p > 0.74 && p < 0.88 ? hit(P.eyespot) : p > 0.82 && mid < 0.5 ? hit(P.glow) : p < 0.82 && mid < 0.75 ? hit(P.dust) : hit(P.rim);
      if (vein && p > 0.5) return hit(P.rim, 1, 0, 1.4);
    } else {
      if (p > 0.82 || front) return p > 0.86 && p < 0.95 && mid < 0.5 ? hit(P.glow) : hit(P.rim);
      const x = r * Math.cos((deg - 64) * 0.0175) * 0.093;
      const bar = deg < 68 ? 1 : clamp((94 - deg) / 26, 0, 1);
      for (let q = 0; q < 3; q++) if (Math.abs(x - 0.27 - q * 0.2) < 0.04 * bar) return hit(P.rim);
      if (vein && p > 0.6) return hit(P.deep, 1, 0, 0.8);
    }
    return hitMix(P.glow, P.wing, p, 1, 0, k);
  }
  if (kind === 3) {
    // an emerald swallowtail: green dust on black, one band of turquoise light
    const c = hind ? 0.56 : 0.62 - (deg - 60) * 0.0016;
    const h = 0.1 + (hind ? 0.02 : 0) + 0.02 * mid;
    const d = Math.abs(p - c);
    if (d < h && !front) return vein ? hit(P.wing, 1, 0, 0.8) : hitMix(P.glow, P.wing, d / h - 0.4 * sheen, 1, 0.02, k * 1.05);
    if (hind && p > 0.8 && p < 0.9 && mid < 0.55) return hit(deg > 146 ? P.eyespot : P.wing, 1, 0, 0.95);
    return hash2(Math.round(r * 2.2), Math.round(deg * 0.35), 9) < 0.24 - 0.2 * p + 0.25 * sheen ? hit(P.deep, 1, 0, k * 1.1) : hit(P.rim);
  }
  // a purple emperor: violet silk over brown, a broken white band
  if (p > 0.88 || front) return hit(P.rim, 1, 0, 1.2);
  const band = Math.abs(p - (hind ? 0.5 : 0.6)) < 0.055;
  if (band && mid < 0.75) return hit(P.spot, 1, 0, 0.98);
  if (apex && p > 0.74 && p < 0.82 && mid < 0.5) return hit(P.spot);
  const es = hind ? ell(deg, r, 142, 5.4, 9, 0.9) : 9;
  if (es < 1) return es < 0.3 ? hit(P.spot) : es < 0.62 ? hit(P.rim) : hit(P.eyespot);
  if (vein) return hit(P.deep, 1, 0, k * 0.7);
  return hitMix(P.wing, P.deep, clamp(p * 1.3 - 0.35 - 0.7 * sheen, 0, 1), 1, 0.02, k);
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

// a blade or stem: rises from (x, y) and leans over by `lean` at the tip
const TIP = { x: 0, y: 0 };

function blade(x, y, h, lean, w, c0, c1, a, n = 5) {
  let px = x;
  let py = y;
  for (let k = 1; k <= n; k++) {
    const p = k / n;
    const nx = x + lean * Math.pow(p, 1.8);
    const ny = y - h * p + Math.abs(lean) * 0.25 * p * p;
    seg(px, py, nx, ny, w * (1 - (k - 1) / n), w * (1 - p), mixInto(BL_A, c0, c1, (k - 1) / n), mixInto(BL_B, c0, c1, p), a);
    px = nx;
    py = ny;
  }
  TIP.x = px;
  TIP.y = py;
}

const BL_A = [0, 0, 0];

const BL_B = [0, 0, 0];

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

// a flower seen from above: petals around a heart
function bloom(x, y, r, n, ang, c, hi, heart, a, squash = 1) {
  for (let j = Math.floor(y - r); j <= y + r; j++) {
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      const dx = i + 0.5 - x;
      const dy = (j + 0.5 - y) / squash;
      const d = hypot2(dx, dy) / r;
      if (d > 1) continue;
      if (d < 0.26) {
        PEN(i, j, heart, a);
        continue;
      }
      const p = Math.abs(Math.cos((Math.atan2(dy, dx) - ang) * n * 0.5));
      if (d < 0.5 + 0.5 * p) PEN(i, j, mixInto(SEG_C, c, hi, clamp(d * 1.2 - 0.3, 0, 1) * (0.4 + 0.6 * p)), a);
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

// ribbons of weed with the light behind them: they glow where a beam falls
const LW_A = [0, 0, 0];

// outline of a wing or petal around its hinge: a radius for every degree
function polar(pts) {
  const T = new Float32Array(182);
  for (let d = 0; d < 182; d++) {
    let k = 0;
    while (k < pts.length - 2 && d > pts[k + 1][0]) k++;
    const [a0, r0] = pts[k];
    const [a1, r1] = pts[k + 1];
    if (d < pts[0][0] || d > pts[pts.length - 1][0]) continue;
    const p = clamp((d - a0) / (a1 - a0 || 1), 0, 1);
    T[d] = lerp(r0, r1, p * 0.45 + (p * p * (3 - 2 * p)) * 0.55);
  }
  return T;
}

const polarAt = (T, deg) => {
  const i = deg | 0;
  return i < 0 || i > 180 ? 0 : T[i] + (T[i + 1] - T[i]) * (deg - i);
};

// haze: the colour of a far hill, warmed by the sun and lost in the distance
const HAZE = [0, 0, 0];

function haze(st, i, j, c, sun, k, reach) {
  const d = hypot2(i - st.sun.x, (j - st.sun.y) * 1.2) / reach;
  return mixInto(HAZE, c, sun, k * Math.exp(-d * d));
}

const MEADOW_GOLD = [255, 206, 118];

const MEADOW_HI = [255, 244, 206];

const MEADOW_STEM0 = [10, 12, 22];

const MEADOW_STEM1 = [58, 92, 54];

const MEADOW_INK = [7, 4, 14];

const POPPY_HEART = [40, 8, 34];

// petal, petal with the light behind it, heart
const MEADOW_SETS = [
  [[206, 40, 58], [255, 128, 74], [60, 10, 30]],
  [[196, 78, 168], [255, 184, 214], [255, 206, 92]],
  [[104, 74, 206], [214, 178, 255], [255, 214, 120]],
  [[226, 206, 226], [255, 246, 222], [255, 190, 64]],
];

// a wild flower seen from the side, against the light. `l` is how much sun it gets
function wildFlower(kind, x, y, r, set, ph, l, a) {
  const [c, hi, heart] = set;
  const g = 0.35 + 0.65 * l;
  if (kind === 0) {
    // a poppy: a crumpled cup of silk that glows like a lamp
    for (let j = Math.floor(y - r * 1.05); j <= y + r * 0.8; j++) for (let i = Math.floor(x - r * 1.15); i <= x + r * 1.15; i++) {
      const dx = (i + 0.5 - x) / r;
      const dy = (j + 0.5 - y) / r;
      const adx = dx < 0 ? -dx : dx;
      const w = dy > 0.5 ? 0.62 * Math.sqrt(Math.max(0, 1 - sq((dy - 0.35) / 0.45))) : 1.08 * Math.pow(Math.max(0, 1 - sq((dy + 0.25) / 1.15)), 0.4);
      if (adx > w || dy < -0.72 + 0.16 * Math.cos(dx * 6.5 + ph) + 0.12 * dx * dx) continue;
      let t = clamp(0.42 - dy * 0.55 + 0.25 * (dx * Math.sign(LIT ? LIT.sun.x - x : 1)), 0, 1) * g;
      const fold = Math.abs(dx - 0.34 * Math.sin(ph) - dy * 0.22);
      if (fold < 0.09) t *= 0.45;
      if (Math.sin(dx * 15 + ph) > 0.55) t *= 0.82;
      if (dy > 0.28 && adx < 0.42) mixInto(SEG_C, c, POPPY_HEART, 0.75);
      else mixInto(SEG_C, c, hi, t);
      PEN(i, j, SEG_C, a);
    }
    return;
  }
  if (kind === 1) {
    // a cosmos, turned a little away
    bloom(x, y, r * 1.05, 8, ph, mixInto(BL_A, MEADOW_INK, c, 0.45 + 0.55 * g), mixInto(BL_B, c, hi, g), heart, a, 0.62);
    return;
  }
  if (kind === 2) {
    // a lupin: florets in whorls, pale at the tip
    for (let q = 0; q < 10; q++) {
      const p = q / 9;
      const w = r * 0.55 * (1 - p * 0.82);
      const yy = y + r * (0.9 - p * 3.4);
      for (let s = -1; s <= 1; s++) disc(x + s * w * 0.95, yy + (s ? r * 0.1 : 0), w * 0.5 + 0.3, r * 0.13 + 0.3, mixInto(BL_A, mixInto(BL_B, MEADOW_INK, c, 0.45 + 0.55 * g), hi, clamp(p * 0.8 + (s ? -0.1 : 0.3), 0, 1) * g), a);
    }
    return;
  }
  // an allium: a round firework of stars
  for (let q = 0; q < 46; q++) {
    const an = q * 2.39996 + ph;
    const d = r * 1.02 * Math.sqrt((q + 0.5) / 46);
    PEN(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.95, mixInto(BL_A, c, hi, clamp(0.35 + 0.5 * hash2(q, 3, 9) - Math.sin(an) * 0.4, 0, 1) * g), a);
  }
}

// a plume of grass, its beard catching the sun
function beardedGrass(x, y, h, lean, l, a, c, hi) {
  blade(x, y, h, lean, 0.5 * R.u, c, c, a, 6);
  const tx = TIP.x;
  const ty = TIP.y;
  const d = lean < 0 ? -1 : 1;
  for (let q = 0; q < 9; q++) {
    const p = q / 9;
    const bx = tx + d * p * p * 4 * R.u;
    const by = ty - p * 5.5 * R.u + p * p * 3 * R.u;
    const n = (1.9 * Math.sin(Math.PI * (0.2 + 0.75 * p)) + 0.4) * R.u;
    seg(bx - n * 0.35, by + n * 0.5, bx + d * n * 0.6, by - n * 0.7, 0.45, 0.4, mixInto(BL_A, c, hi, l), hi, a * (0.45 + 0.55 * l));
  }
}

const SCENES = {
  // the last hour of a summer day: wild flowers against the light, a lone tree on
  // the hill with the sun behind it, pollen in the air
  butterflies: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      const k = (st.k = H / 100);
      const kx = Math.min(k, W / 150);
      const X = (x) => W * 0.5 + x * kx;
      sunInit(st, X(33), 60 * k, 74 * k, 9, 811, true);
      starfield(st, 0.35, 0.8);
      bake(st, () => {
        MASK = st.mask;
        const sx = st.sun.x;
        const sy = st.sun.y;
        halo(sx, sy, 128 * k, [96, 26, 104], 0.75, 0.82);
        halo(sx, sy, 84 * k, [214, 78, 62], 0.72, 0.72);
        halo(sx, sy, 46 * k, [255, 176, 88], 0.85, 0.8);
        // long clouds lit from underneath
        for (let j = 0; j < H * 0.66; j++) for (let i = 0; i < W; i++) {
          const y = j / k;
          const n = 0.6 * vnoise(((i - sx) / k) * 0.022 + 40, y * 0.13 + 40, 813) + 0.4 * vnoise(((i - sx) / k) * 0.07 + 40, y * 0.36 + 40, 814);
          const v = smooth(0.52, 0.8, n) * smooth(8, 26, y);
          if (v < 0.02) continue;
          const d = hypot2((i - sx) / k, (y - 60) * 1.3);
          const e = smooth(0.52, 0.6, n) - smooth(0.6, 0.74, n);
          lum(i, j, d < 50 ? [255, 150, 92] : [150, 52, 110], v * 0.5 * Math.exp(-sq(d / 82)));
          lum(i, j, [255, 206, 150], Math.max(0, e) * 0.5 * Math.exp(-sq(d / 58)));
        }
        // hills one behind the other, dissolving in golden haze
        for (let l = 0; l < 3; l++) {
          SOLID = 30 + l * 45;
          const r = crest(W, (71 + l * 7) * k, (12 - l * 2) * k, 0.016 + l * 0.009, 815 + l);
          // woods along the ridges
          if (l) for (let i = 0; i < W; i++) {
            const x = (i - sx) / k;
            const wood = smooth(0.42, 0.62, vnoise(x * 0.045 + 40, l, 821)) * smooth(9, 22, Math.abs(x - 4));
            r[i] -= wood * (1.2 + 3.2 * Math.pow(vnoise(x * 0.42 + 80, l, 822), 0.8) + 0.9 * vnoise(x * 1.5 + 80, l, 823)) * k;
          }
          for (let i = 0; i < W; i++) for (let j = Math.max(0, Math.floor(r[i])); j < H; j++) {
            const dd = (j - r[i]) / k;
            haze(st, i, j, [[74, 28, 86], [48, 20, 66], [26, 14, 46]][l], [[255, 150, 84], [226, 104, 70], [150, 66, 64]][l], 0.95 - l * 0.12, (62 - l * 6) * k);
            const f = Math.exp(-dd * (0.07 + l * 0.02)) + (l < 2 ? 0.22 : 0.1);
            lay(i, j, [HAZE[0] * f, HAZE[1] * f, HAZE[2] * f], 1);
            if (dd < 0.8) lum(i, j, MEADOW_GOLD, 0.5 * Math.exp(-sq((i - sx) / (52 * k))));
          }
        }
        // the lone oak, holes in its crown burning with light
        SOLID = 170;
        const tx = X(37);
        const ty = 79 * k;
        const wood = [20, 8, 26];
        const limb = (x, y, an, len, w, d) => {
          const x1 = x + Math.sin(an) * len;
          const y1 = y - Math.cos(an) * len;
          seg(x, y, x1, y1, w, w * 0.72, wood, wood, 1);
          if (d < 1) return tips.push([x1, y1]);
          limb(x1, y1, an - rand(0.25, 0.7), len * rand(0.66, 0.86), w * 0.68, d - 1);
          limb(x1, y1, an + rand(0.25, 0.7), len * rand(0.66, 0.86), w * 0.68, d - 1);
          if (d > 1 && Math.random() < 0.6) limb(x1, y1, an + rand(-0.3, 0.3), len * 0.7, w * 0.6, d - 1);
        };
        const tips = [];
        for (const s of [-1, 1]) seg(tx + s * 3.4 * k, ty + 1.5 * k, tx, ty - 5 * k, 0.5 * k, 1.1 * k, wood, wood, 1);
        limb(tx, ty, -0.05, 10 * k, 1.5 * k, 4);
        for (const [x, y] of tips) for (let q = 0; q < 6; q++) {
          const px = x + rand(-3.4, 3.4) * k;
          const py = y + rand(-2.6, 2) * k;
          const r = rand(0.6, 1.7) * k;
          for (let j = Math.floor(py - r); j <= py + r; j++) for (let i = Math.floor(px - r * 1.2); i <= px + r * 1.2; i++) {
            const d = hypot2((i + 0.5 - px) / (r * 1.2), (j + 0.5 - py) / r);
            if (d > 1 || hash2(i, j, 817) < d * 0.5) continue;
            const s = hypot2(i - sx, j - sy) / k;
            const lit = clamp(hash2(i, j, 818) * 1.5 - 0.55, 0, 1) * Math.exp(-sq(s / 21));
            lay(i, j, mixInto(SEG_C, [30, 12, 30], [255, 168, 78], lit), 1);
          }
        }
        // the meadow itself: thousands of heads, smaller and denser with distance
        for (let q = 0; q < 900; q++) {
          const p = Math.pow(q / 900, 0.8);
          const y = (83 + 19 * p) * k;
          const x = rand(0, W);
          const n = vnoise((x / k) * 0.045 + 9, p * 3 + 9, 819);
          const set = MEADOW_SETS[clamp(Math.floor(n * 5.2 - 0.6), 0, 3)];
          const l = Math.exp(-sq((x - sx) / (46 * k)));
          const c = mix(mix(set[0], [16, 6, 30], 0.5 + 0.28 * p), set[1], l * (0.75 - 0.45 * p));
          const r = (0.35 + 0.75 * p) * k;
          seg(x, y, x, y + (1 + 3 * p) * k, 0.4, 0.4, [24, 20, 38], [8, 8, 18], 0.8);
          disc(x, y, Math.max(0.6, r), Math.max(0.6, r * 0.8), c, 1);
        }
        SOLID = 0;
        MASK = null;
      });
      const F = (n, y0, y1, r0, r1, where) => {
        const l = [];
        for (let q = 0; q < n; q++) {
          const kind = pick([0, 0, 1, 1, 2, 3]);
          l.push({ x: where(q / n) * W, h: rand(y0, y1) * k, r: rand(r0, r1) * k * (kind === 2 ? 0.8 : 1), kind, set: MEADOW_SETS[kind === 0 ? 0 : kind === 1 ? pick([1, 3, 1]) : kind === 2 ? 2 : pick([1, 2])], ph: rand(0, TAU), lean: rand(-4, 4) * k });
        }
        return l.sort((a, b) => b.h - a.h);
      };
      const n = Math.round((W / k) / 7);
      st.mid = F(n, 9, 30, 1.9, 3.3, (q) => clamp(q + rand(-0.03, 0.03), 0, 1));
      st.near = F(5, 30, 46, 3.8, 5, (q) => (q < 0.5 ? rand(-0.02, 0.1) : rand(0.88, 1.01)));
      st.grass = [];
      for (let q = 0; q < (W / u) * 0.9; q++) st.grass.push({ x: rand(0, W), h: rand(4, 15) * k, ph: rand(0, TAU), w: rand(0.35, 0.6) * u });
      st.plumes = [];
      for (let q = 0; q < 15; q++) st.plumes.push({ x: rand(0, W), h: rand(16, 34) * k, ph: rand(0, TAU), s: Math.random() < 0.5 ? -1 : 1 });
      st.dust = dust(st, 260);
    },
    under(st, t, dt) {
      sunTick(st, t);
      drawBase(st);
      twinkle(st, t);
      const k = st.k;
      const H = st.rows;
      sunRays(st, t, MEADOW_GOLD, MEADOW_HI, 0.5);
      const pulse = 1 + 0.05 * Math.sin(t * 0.8);
      halo(st.sun.x, st.sun.y, 11 * k * pulse, MEADOW_HI, 0.75);
      for (const g of st.plumes) {
        const l = Math.exp(-sq((g.x - st.sun.x) / (54 * k)));
        beardedGrass(g.x, H + 1, g.h, g.s * g.h * 0.16 + Math.sin(t * 0.7 + g.ph + g.x * 0.02) * g.h * 0.09, l, 1, MEADOW_STEM0, MEADOW_GOLD);
      }
      for (const f of st.mid) {
        const l = Math.exp(-sq((f.x - st.sun.x) / (62 * k)));
        const lean = f.lean + Math.sin(t * 0.75 + f.ph + f.x * 0.02) * f.h * 0.09;
        blade(f.x, H + 1, f.h, lean, 0.42 * R.u, MEADOW_STEM0, mixInto(LW_A, MEADOW_STEM1, MEADOW_GOLD, l * 0.7), 1);
        wildFlower(f.kind, TIP.x, TIP.y, f.r, f.set, f.ph, 0.25 + 0.75 * l, 1);
      }
      for (const g of st.grass) {
        const l = Math.exp(-sq((g.x - st.sun.x) / (50 * k)));
        blade(g.x, H + 1, g.h, Math.sin(t * 0.9 + g.x * 0.03 + g.ph * 0.4) * g.h * 0.28, g.w, MEADOW_INK, mixInto(LW_A, MEADOW_STEM1, MEADOW_GOLD, l), 1, 3);
      }
      drawDust(st, st.dust, t, dt, MEADOW_HI);
    },
    over(st, t) {
      sunRays(st, t, MEADOW_GOLD, MEADOW_HI, 0.13, true);
      for (const f of st.near) {
        const lean = f.lean + Math.sin(t * 0.6 + f.ph) * f.h * 0.07;
        blade(f.x, st.rows + 1, f.h, lean, 0.8 * R.u, MEADOW_INK, MEADOW_STEM0, 1, 7);
        wildFlower(f.kind > 1 ? 1 : f.kind, TIP.x, TIP.y, f.r, f.set, f.ph, 0.16, 1);
      }
    },
  },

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
current = "butterflies";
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
