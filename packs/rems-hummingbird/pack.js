// Hummingbird, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-hummingbird",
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

const SPARK_CHARS_B = ["·", "°", "*"];

const ANIMALS = [
  {
    id: "hummingbird",
    label: "Hummingbird",
    swatch: [56, 214, 152],
    side: true,
    tilt: 0.55,
    scale: 1.42,
    radius: 16,
    extent: 12,
    noBokeh: true,
    count: 6,
    speed: 2.9,
    turn: 1.8,
    phaseRate: 56,
    mode: "wander",
    retarget: [2.5, 6],
    direction: 0,
    spread: 0.65,
    trail: { chars: "·°*", color: [152, 240, 200], life: 1.1, at: [[-5, 0]] },
    variants: [
      { body: [38, 194, 130], crown: [68, 228, 160], throat: [255, 62, 130], belly: [194, 246, 220], wing: [134, 236, 222], tail: [28, 118, 142] },
      { body: [50, 144, 240], crown: [96, 190, 255], throat: [255, 198, 62], belly: [208, 236, 255], wing: [152, 214, 255], tail: [48, 92, 184] },
      { body: [172, 82, 242], crown: [216, 136, 255], throat: [255, 102, 190], belly: [238, 212, 255], wing: [224, 178, 255], tail: [110, 56, 178] },
      { body: [42, 198, 206], crown: [94, 236, 240], throat: [255, 118, 82], belly: [202, 250, 248], wing: [152, 242, 248], tail: [34, 126, 152] },
      { body: [92, 202, 80], crown: [144, 236, 118], throat: [255, 154, 48], belly: [220, 250, 196], wing: [178, 242, 160], tail: [48, 126, 86] },
    ],
    prep(e, sway, t) {
      // about nine beats a second, faster still at a flower: a true whirr
      e.wing = Math.sin(e.phase);
      e.beat = Math.cos(e.phase) >= 0 ? 1 : -1; // which way the blade is sweeping
      e.phaseMod = e.sipping ? 1.2 : e.dart ? 1.3 : 1;
      e.bob = Math.sin(t * 1.7 + e.seed);
      e.shimmer = t * 2 + e.seed;
      e.speedMod = 0.9;
      // upright and tail fanned while hovering, stretched out flat in a dart
      const want = e.dart ? 0 : 1;
      e.hover = e.hover === undefined ? want : e.hover + (want - e.hover) * 0.22;
      const pitch = lerp(0.02, -0.52, e.hover);
      e.pCos = Math.cos(pitch);
      e.pSin = Math.sin(pitch);
    },
    sample(e) {
      // apply the hover pitch inside the local frame (keeps the mirroring)
      const lu = SCRATCH_F[0];
      const lv = SCRATCH_F[1];
      if (lu * lu + lv * lv > 110) return false;
      const u = lu * e.pCos - lv * e.pSin;
      const v = lu * e.pSin + lv * e.pCos;
      const P = e.pal;
      // the near wing: a blade swept so fast that it leaves a fan of light
      const wx = u - 0.2;
      const wy = v + 0.75;
      const wr = hypot2(wx, wy);
      let fan = 0;
      let fr = 0;
      if (wr < 8.4 && wr > 0.3 && wy < 3.4) {
        const ang = Math.atan2(wy, wx);
        const mid = -2.02;
        let d = ang - mid;
        if (d < -Math.PI) d += TAU;
        if (d > -1.0 && d < 1.0) {
          const len = 8.2 * (1 - 0.18 * d * d);
          fr = wr / len;
          if (fr < 1) {
            const blade = (d - 0.86 * e.wing) * wr;
            const bw = 0.35 + 1.25 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.82 * fr));
            if (blade > -bw * 1.3 && blade < bw * 0.6) {
              // the blade itself, with its long feathers
              const f = Math.abs((((d - 0.86 * e.wing) * 7 + 50) % 1) - 0.5);
              if (blade > bw * 0.2) return hitMix(P.wing, WHITE, 0.55, 0.97);
              return hitMix(P.body, P.wing, clamp(fr * 1.7, 0, 1), 0.94, 0, f < 0.12 ? 0.74 : 1);
            }
            // everything the blade has just swept glows, brightest right behind it
            const back = (0.86 * e.wing - d) * e.beat;
            fan = (0.2 + 0.5 * (back > 0 ? Math.exp(-back * 1.5) : 0)) * (0.35 + 0.65 * fr) * (Math.sin(d * 26) > 0 ? 1 : 0.65);
          }
        }
      }
      // a round head, a bright eye with a white fleck behind it, a needle of a bill
      const hd = ell(u, v, 2.75, -1.7, 1.8, 1.62);
      if (hd < 1) {
        if (ell(u, v, 3.25, -1.85, 0.6, 0.58) < 1) return ell(u, v, 3.42, -2.02, 0.24, 0.24) < 1 ? hit(WHITE) : hit(HUM_DARK);
        if (ell(u, v, 2.35, -1.95, 0.34, 0.24) < 1) return hit(WHITE, 0.95);
        if (v > -1.35 && u > 2.1) return hit(P.throat, 1, 0.05, 1.02 + 0.2 * Math.sin(u * 4 + v * 5 + e.shimmer));
        return hit(P.crown, 1, 0.04, hd > 0.75 ? 0.86 : 1.04);
      }
      if (u >= 4.2 && u <= 9.6) {
        const s = (u - 4.2) / 5.4;
        const c = -1.55 + 0.35 * s * s;
        if (Math.abs(v - c) < Math.max(lerp(0.42, 0.2, s), e.thin * 0.6)) return hit(HUM_BEAK, 1, 0, 1 - 0.2 * s);
      }
      // a throat of sequins spilling onto the chest
      const td = ell(u, v, 2.1, -0.35, 1.55, 1.15);
      if (td < 1) return e.sipping ? hitMix(P.throat, WHITE, 0.25, 1, 0.08, 1.12) : hit(P.throat, 1, 0.06, 0.96 + 0.24 * Math.sin(u * 5) * Math.sin(v * 5 + e.shimmer));
      // body: iridescent back, pale belly, tapering to the tail
      const c = 0.35 + 0.05 * u * u * (u < 0 ? 1 : 0.4);
      const w = u > 0.2 ? 1.85 * Math.sqrt(Math.max(0, 1 - sq((u - 0.2) / 2.6))) : u > -4.6 ? 0.55 + 1.3 * Math.pow(1 - (0.2 - u) / 4.8, 0.9) : 0;
      const y = v - c;
      if (w > 0 && y > -w && y < w) {
        if (y > 0.2 * w) return hitMix(P.belly, P.body, clamp(-u * 0.2, 0, 0.7), 1, 0.02, y > w * 0.72 ? 0.84 : 1);
        const sc = Math.sin(u * 3.4 + ((v * 1.7) | 0) * 1.5) > 0.45;
        const m = fan > 0 ? fan : 0;
        return hitMix(P.body, m ? P.wing : P.crown, m ? m : sc ? 0.7 : 0.1, 1, 0.03, y < -w * 0.7 ? 1.1 : 0.96);
      }
      // a tail of five feathers, fanning wide when it hovers
      if (u < -3.4 && u > -9.6) {
        const tx = -3.4 - u;
        const ty = v - 1.05;
        const sp = 0.1 + 0.13 * e.hover + 0.03 * e.bob;
        const q = clamp(Math.round((Math.atan2(ty, tx) - 0.12) / sp), -2, 2);
        const a = 0.12 + q * sp;
        const x = tx * Math.cos(a) + ty * Math.sin(a);
        const yy = Math.abs(-tx * Math.sin(a) + ty * Math.cos(a));
        const L = 5.6 - 0.28 * q * q;
        if (x < L && yy < Math.max(0.6, e.thin * 0.7) * (x > L - 0.8 ? Math.sqrt(Math.max(0, (L - x) / 0.8)) : 1)) {
          if (x > L - 1 && q) return hit(WHITE, 0.95, 0, 0.92);
          return hit(q & 1 ? P.body : P.tail, 1, 0, 0.95);
        }
      }
      if (fan > 0) return hitMix(P.wing, WHITE, 0.2, fan);
      return false;
    },
    // tap: a trumpet flower comes down on its vine. The moment it opens, the birds
    // around rush to it: two drink at once, the others hover behind for their turn
    onTap(x, y, t) {
      const col = pick(HUM_BLOOM_COLOURS);
      humFlowers.push({ x, y, born: t, until: t + 12, c: col.c, hi: col.hi, called: false, spots: [null, null], queue: [] });
      if (humFlowers.length > 3) humFlowers.shift();
      for (let q = 0; q < 10; q++) {
        const a = rand(0, TAU);
        const s = rand(14, 42) * R.dpr;
        spark(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.6, 1.2), ch: pick(SPARK_CHARS_B), c: HUM_NECTAR, a: 0.9, drag: 0.45 });
      }
    },
    tick(t, dt) {
      for (let q = humFlowers.length - 1; q >= 0; q--) {
        const fl = humFlowers[q];
        if (t > fl.until) {
          humFlowers.splice(q, 1);
          continue;
        }
        if (!fl.called && t > fl.born + 0.75) {
          fl.called = true;
          const near = liveAnimals()
            .filter((o) => !o.flower)
            .sort((o, p) => hypot2(o.x - fl.x, o.y - fl.y) - hypot2(p.x - fl.x, p.y - fl.y))
            .slice(0, 4);
          near.forEach((o, n) => {
            o.flower = fl;
            o.sipping = false;
            o.goAt = t + n * 0.09 + rand(0, 0.14); // not quite all at the same instant
            if (n < 2) {
              // the side it comes from, unless the other bird took it
              const s = o.x < fl.x ? 0 : 1;
              fl.spots[fl.spots[s] ? 1 - s : s] = o;
            } else fl.queue.push(o);
          });
        }
        // a free place at the flower goes to the next in line
        for (let s = 0; s < 2; s++) {
          if (!fl.spots[s] && fl.queue.length && t < fl.until - 2) {
            const o = fl.queue.shift();
            fl.spots[s] = o;
            o.goAt = t + 0.05;
          }
        }
        if (fl.called && !fl.spots[0] && !fl.spots[1] && !fl.queue.length) fl.until = Math.min(fl.until, t + 1.4);
        if (Math.random() < dt * 2.2) {
          spark(fl.x + rand(-1.5, 1.5) * R.px, fl.y + 1.5 * R.px, { vy: rand(8, 20) * R.dpr, wob: 6 * R.dpr, life: rand(0.9, 1.5), ch: "·°", c: HUM_NECTAR, a: 0.72 });
        }
      }
    },
    // They fly the way real ones do: dead still in the air, then a dart so quick
    // you barely see it, and dead still again somewhere else.
    steer(e, t, dt) {
      const k = scaleFor(e) * R.cell;
      if (e.hx === undefined) {
        e.hx = e.x;
        e.hy = e.y;
        e.nextDart = t + rand(0.1, 1.8);
      }
      let fl = e.flower;
      if (fl && (t > fl.until - 0.5 || !humFlowers.includes(fl))) {
        humLeave(e, t);
        fl = null;
      }
      if (e.dart) {
        const d = e.dart;
        const p = clamp((t - d.t0) / d.dur, 0, 1);
        const s = p * p * (3 - 2 * p);
        const arc = Math.sin(Math.PI * p) * d.arc;
        e.x = lerp(d.x0, e.hx, s) - d.uy * arc;
        e.y = lerp(d.y0, e.hy, s) + d.ux * arc;
        if (p >= 1) {
          e.stopAt = t;
          e.stopX = d.ux;
          e.stopY = d.uy;
          e.dart = null;
        }
      } else {
        // holding still, with tiny corrections and a little bounce after braking
        const since = t - (e.stopAt === undefined ? -9 : e.stopAt);
        const br = Math.exp(-since * 9) * Math.sin(since * 26) * 9 * R.dpr;
        const j = (e.sipping ? 0.5 : 1) * R.dpr;
        e.x = e.hx + (e.stopX || 0) * br + (Math.sin(t * 5.3 + e.seed) * 1.6 + Math.sin(t * 12.1 + e.seed * 2) * 0.8) * j;
        e.y = e.hy + (e.stopY || 0) * br + (Math.sin(t * 4.1 + e.seed * 3) * 2.4 + Math.sin(t * 10.7 + e.seed) * 0.8) * j;
      }

      let look = 0; // where it wants to face
      if (fl) {
        const s = fl.spots[0] === e ? 0 : fl.spots[1] === e ? 1 : -1;
        const w = fl.queue.indexOf(e);
        const side = s >= 0 ? (s ? 1 : -1) : w % 2 ? 1 : -1;
        const tx = fl.x + side * (s >= 0 ? 9.6 : 23) * k;
        const ty = fl.y + (s >= 0 ? 4.6 * R.px * settings.size - 1.4 * k : (w % 2 ? -8 : 9) * k);
        look = -side;
        if (t >= e.goAt && !e.dart && hypot2(e.hx - tx, e.hy - ty) > 0.6 * k) humDart(e, tx, ty, t, 1.35);
        else if (s >= 0 && !e.dart && t >= e.goAt && !e.sipping && hypot2(e.hx - tx, e.hy - ty) <= 0.6 * k) {
          e.sipping = true;
          e.sipAt = t;
          e.sipFor = rand(1.5, 2.3);
        }
        if (s < 0 && !e.dart && t > e.goAt + 0.7 && Math.random() < dt * 1.6) {
          // impatient: a quick feint toward the flower and back
          e.stopAt = t;
          e.stopX = -side * 1.8;
          e.stopY = 0;
        }
        if (e.sipping) {
          if (Math.random() < dt * 10) {
            const bk = spritePoint(e, 7.8, -1.1, HUM_PT);
            spark(bk.x, bk.y, { vx: rand(-14, 14) * R.dpr, vy: rand(12, 34) * R.dpr, grav: 45 * R.dpr, life: rand(0.5, 0.9), ch: pick(SPARK_CHARS_B), c: HUM_NECTAR, a: 0.95 });
          }
          if (t - e.sipAt > e.sipFor) {
            const top = spritePoint(e, 1.5, -3.5, HUM_PT);
            heartPop(top.x, top.y - 2 * k, fl.c);
            humLeave(e, t);
            e.nextDart = t; // off like a shot
          }
        }
      } else if (!e.dart && t >= e.nextDart && settings.speed > 0.03) {
        // now and then a tiny sidestep, mostly a real dart across the garden
        if (Math.random() < 0.35) humDart(e, clamp(e.hx + rand(-7, 7) * k, 6 * k, R.W - 6 * k), clamp(e.hy + rand(-5, 5) * k, 8 * k, R.H * 0.86), t, 0.7);
        else {
          const spot = humSpot(e, k);
          humDart(e, spot.x, spot.y, t, 1);
        }
        const calm = Math.max(0.3, settings.speed);
        e.nextDart = t + (Math.random() < 0.3 ? rand(0.35, 0.7) : rand(1, 3)) / calm;
      }
      // short hops can go sideways or backwards; long ones turn the bird round
      if (e.dart && e.dart.long) look = e.dart.ux >= 0 ? 1 : -1;
      if (look) e.look = look;
      const f = e.look || (e.face >= 0 ? 1 : -1);
      e.face = clamp(e.face + clamp(f - e.face, -dt * 11, dt * 11), -1, 1);
      e.heading = e.dart && e.dart.long ? Math.atan2(e.dart.uy, e.dart.ux) : f > 0 ? 0 : Math.PI;
      return HELD;
    },
    over(t) {
      for (const fl of humFlowers) {
        const age = t - fl.born;
        const left = clamp((fl.until - t) / 1.1, 0, 1);
        const open = Math.min(1, age / 0.35);
        const a = left * open;
        if (a <= 0.02) continue;
        const S = settings.size;
        const sway = Math.sin(age * 1.4) * 0.5 * R.px;
        const p = R.px * S;
        // a vine lowers itself from above, curling at the end
        const drop = 1 - Math.pow(1 - Math.min(1, age / 0.6), 3);
        let vx = fl.x - 3 * p;
        let vy = -p;
        for (let q = 1; q <= 24; q++) {
          const s = (q / 24) * drop;
          const x = fl.x + (Math.sin(s * 5 + fl.born) * 1.6 * (1 - s) - 3 * (1 - s)) * p + sway * s;
          const y = (fl.y - 3.6 * p) * s;
          fxSeg(vx, vy, x, y, 0.34 * S, HUM_STEM, a * (0.4 + 0.6 * s), false);
          if (q % 5 === 2) {
            const d = q % 2 ? 1 : -1;
            fxSeg(x, y, x + d * 1.9 * p, y + 0.9 * p, 0.7 * S, HUM_STEM, a * (0.4 + 0.6 * s), false, 0.2);
          }
          vx = x;
          vy = y;
        }
        const z = clamp((age - 0.35) * 2.2, 0, 1);
        if (z <= 0) continue;
        fxGlow(fl.x + sway, fl.y, 10, fl.c, 0.28 * a * z);
        // a trumpet flower: slender tube, flared bell with curled lips, golden stamens
        fxSprite(fl.x + sway, fl.y, 7, (u, v) => {
          const au = Math.abs(u);
          if (v > 2.6 && v < 5.2 && (au < 0.2 || Math.abs(au - (v - 2.6) * 0.42) < 0.2)) return hit(HUM_NECTAR);
          if (v > 5 && v < 5.8 && (au < 0.42 || Math.abs(au - 1.1) < 0.42)) return hit(HUM_NECTAR, 1, 0, 1.1);
          if (v < -4 || v > 3.6) return false;
          const w = v < -2.6 ? 0.9 : 1 + 3.4 * Math.pow((v + 2.6) / 6, 2.1);
          const lip = v > 2.2 ? 0.5 * Math.cos(u * 1.9) : 0;
          if (au > w || v > 3 + lip) return false;
          if (v < -2.8) return hit(HUM_STEM);
          const fold = 0.88 + 0.16 * Math.cos((u / w) * 9);
          return hitMix(fl.c, fl.hi, clamp((v + 1) / 4.4, 0, 1), 1, 0, fold * (au / w > 0.82 ? 0.85 : 1));
        }, a, true, S * z);
      }
    },
    reset() {
      for (const e of entities) {
        e.flower = null;
        e.sipping = false;
      }
      humFlowers.length = 0;
    },
  },
  ];

const humFlowers = [];

 // { x, y, born, until, c, hi, called, spots, queue }
const HUM_DARK = [18, 18, 26];

const HUM_BEAK = [206, 212, 228];

const HUM_STEM = [72, 164, 104];

const HUM_NECTAR = [255, 224, 104];

const HUM_BLOOM_COLOURS = [
  { c: [255, 96, 176], hi: [255, 194, 228] },
  { c: [255, 150, 74], hi: [255, 222, 160] },
  { c: [184, 118, 255], hi: [232, 200, 255] },
  { c: [86, 218, 244], hi: [198, 248, 255] },
];

const HUM_PT = { x: 0, y: 0 };

// a dart to (x, y): a few tenths of a second, whatever the distance
function humDart(e, x, y, t, quick) {
  const dx = x - e.x;
  const dy = y - e.y;
  const d = hypot2(dx, dy) || 1;
  const k = scaleFor(e) * R.cell;
  const v = 1500 * R.dpr * quick * clamp(settings.speed, 0.35, 2.2);
  e.dart = { x0: e.x, y0: e.y, ux: dx / d, uy: dy / d, t0: t, dur: clamp(d / v, 0.14, 0.7), arc: rand(-0.09, 0.09) * d, long: d > 11 * k };
  e.hx = x;
  e.hy = y;
}

// somewhere free to hover, away from the others; the Direction setting leans the choice
function humSpot(e, k) {
  const tune = settings.tune.hummingbird;
  const dir = ((tune.direction - 90) * Math.PI) / 180;
  let best = null;
  let bs = -Infinity;
  for (let q = 0; q < 6; q++) {
    const x = rand(0.05, 0.95) * R.W;
    const y = rand(0.09, 0.84) * R.H;
    const d = hypot2(x - e.x, y - e.y) || 1;
    let room = 40;
    for (const o of liveAnimals()) if (o !== e) room = Math.min(room, hypot2(x - (o.hx ?? o.x), y - (o.hy ?? o.y)) / k);
    const lean = ((x - e.x) * Math.cos(dir) + (y - e.y) * Math.sin(dir)) / d;
    const s = room + lean * 26 * Math.max(0, 0.65 - tune.spread) - Math.abs(d / k - 45) * 0.12;
    if (s > bs) {
      bs = s;
      best = { x, y };
    }
  }
  return best;
}

function humLeave(e, t) {
  const fl = e.flower;
  if (fl) {
    for (let s = 0; s < 2; s++) if (fl.spots[s] === e) fl.spots[s] = null;
    const w = fl.queue.indexOf(e);
    if (w >= 0) fl.queue.splice(w, 1);
  }
  e.flower = null;
  e.sipping = false;
  e.nextDart = t + rand(0, 0.5);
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

const BL_B = [0, 0, 0];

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

const PETAL_SETS = [
  [[255, 92, 150], [255, 190, 216], [255, 222, 110]],
  [[120, 130, 255], [206, 214, 255], [255, 236, 160]],
  [[255, 168, 66], [255, 226, 140], [150, 70, 30]],
  [[210, 110, 255], [240, 200, 255], [255, 226, 120]],
  [[240, 240, 255], [255, 255, 255], [255, 206, 70]],
  [[80, 210, 255], [200, 246, 255], [255, 244, 190]],
];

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

// light broken up on water: a road under the sun, faint lines elsewhere
function waterGlints(st, t, hy, x0, w0, w1, c, hi, dim, seed) {
  const W = st.cols;
  for (let j = hy + 1; j < st.rows; j++) {
    const d = (j - hy) / (st.rows - hy);
    const w = lerp(w0, w1, d);
    for (let i = 0; i < W; i++) {
      const x = (i - x0) / w;
      const path = Math.exp(-x * x);
      const n = vnoise((i / R.u) * (0.05 + 0.03 / (d + 0.15)) + 9, (j / R.u) * 0.8 - t * 0.45 + 40, seed);
      const a = smooth(0.72 - 0.34 * path, 0.95 - 0.2 * path, n) * (0.14 + 0.8 * path);
      if (a > 0.02) paint(i, j, path > 0.3 ? (n > 0.76 ? hi : c) : dim, a);
    }
  }
}

const VINE_LO = [16, 74, 58];

const VINE_HI = [74, 184, 110];

const FALLS_SUN = [226, 255, 176];

const FALLS_HI = [255, 255, 226];

const FALLS_WATER = [150, 226, 230];

const FALLS_FOAM = [240, 255, 255];

const FALLS_ROCK = [[4, 18, 20], [26, 70, 58], [150, 190, 110]];

const FALLS_FAR = [[10, 44, 48], [34, 104, 92], [140, 206, 150]];

const RAINBOW = [[255, 90, 90], [255, 170, 70], [255, 240, 110], [100, 240, 140], [90, 180, 255], [170, 120, 255]];

// a palm or fern frond arching out of the shade
function frond(x, y, len, ang, bend, C, l) {
  let px = x;
  let py = y;
  const n = Math.ceil(len / 1.6);
  for (let q = 1; q <= n; q++) {
    const p = q / n;
    const a = ang + bend * p * p;
    const nx = px + Math.cos(a) * (len / n);
    const ny = py + Math.sin(a) * (len / n);
    seg(px, py, nx, ny, 0.6, 0.5, C[0], mixInto(BL_A, C[0], C[1], 0.4 * l), 1);
    const w = len * 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + p * 0.88)), 0.8);
    for (const s of [-1, 1]) {
      const b = a + s * (1.15 - 0.35 * p);
      const up = Math.sin(b) < 0 ? 1 : 0.45;
      seg(nx, ny, nx + Math.cos(b) * w, ny + Math.sin(b) * w + w * 0.18, 0.62, 0.35, mixInto(BL_A, C[0], C[1], 0.25 * up * l), mixInto(BL_B, C[0], C[1], up * l * (0.55 + 0.45 * ((q * 7) % 3) / 2)), 1);
    }
    px = nx;
    py = ny;
  }
}

// a lobster-claw: red bracts in a zigzag, edged with gold
function heliconia(x, y, s, d, l) {
  seg(x - d * 1.5 * s, y + 17 * s, x, y + 5 * s, 0.5 * s, 0.45 * s, [8, 40, 28], [44, 120, 60], 1);
  for (let q = 0; q < 6; q++) {
    const by = y + (5 - q * 2.5) * s;
    const bx = x + d * q * 0.28 * s;
    const k = q & 1 ? 1 : -1;
    const L = (5.6 - q * 0.62) * s;
    for (let m = 0; m <= 8; m++) {
      const p = m / 8;
      const cx = bx + k * L * p;
      const cy = by - L * 0.42 * p * p - 0.4 * s;
      const w = 1.15 * s * Math.pow(1 - p, 0.6);
      seg(cx, cy - w, cx, cy + w * 0.7, 0.55, 0.55, mixInto(BL_A, [255, 88, 40], [255, 214, 90], clamp(p * 1.2 - 0.1, 0, 1) * l), mixInto(BL_B, [120, 10, 34], [230, 36, 50], 0.35 + 0.65 * l), 1);
    }
  }
}

// a hibiscus: five wide ruffled petals and a long golden pistil
function hibiscus(x, y, r, an, set, l) {
  for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) {
    const dx = i + 0.5 - x;
    const dy = (j + 0.5 - y) / 0.9;
    const d = hypot2(dx, dy) / r;
    if (d > 1) continue;
    const a = Math.atan2(dy, dx) - an;
    const p = angleDiff(a, (Math.round((a / TAU) * 5) / 5) * TAU);
    const edge = 0.76 + 0.2 * Math.cos(p * 2.4) + 0.045 * Math.sin(a * 17);
    if (d > edge) continue;
    let t = clamp(0.15 + d * 0.75 - dy / r * 0.25, 0, 1) * l;
    if (Math.abs(p) > 0.56 - 0.06 * d) t *= 0.35;
    if (Math.abs(Math.sin(p * 9)) < 0.18) t *= 0.75;
    if (d < 0.24) lay(i, j, mixInto(SEG_C, set[2], set[0], d * 3), 1);
    else lay(i, j, mixInto(SEG_C, set[0], set[1], t), 1);
  }
  const px = x + Math.cos(an + 0.5) * r * 0.75;
  const py = y + Math.sin(an + 0.5) * r * 0.75;
  seg(x, y, px, py, 0.45, 0.4, [255, 200, 90], [255, 236, 150], 1);
  for (let q = 0; q < 6; q++) lay(px + rand(-1.4, 1.4), py + rand(-1.4, 1.4), [255, 240, 140], 1);
}

const q8 = (x, y) => (hash2(Math.floor(x * 9), Math.floor(y * 9), 5) * 255) | 0;

// the crown of a tree on a slope: rounded masses of leaves, bright on top
function foliage(x, y, r, C, l, seed) {
  for (let j = Math.floor(y - r); j <= y + r * 0.9; j++) for (let i = Math.floor(x - r * 1.35); i <= x + r * 1.35; i++) {
    const dx = (i + 0.5 - x) / (r * 1.3);
    const dy = (j + 0.5 - y) / r;
    const w = worley(dx * 2.6 + 40, dy * 2.4 + 40, seed);
    const d = hypot2(dx, dy) + (w.a - 0.35) * 0.42;
    if (d > 0.95) continue;
    const t = clamp(0.46 - dy * 0.42 - dx * 0.16 + (w.y * 0.9 + w.x * 0.35) * 0.75 + 0.3 * (hash2(i, j, seed) - 0.5) - (d > 0.8 ? 0.15 : 0), 0, 1) * l * 1.35;
    lay(i, j, t < 0.5 ? mixInto(SEG_C, C[0], C[1], t * 2) : mixInto(SEG_C, C[1], C[2], Math.min(1, t * 2 - 1)), 1);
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
  hummingbird: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      const k = (st.k = H / 100);
      const kx = Math.min(k, W / 150);
      const X = (x) => W * 0.5 + x * kx;
      const half = W / kx / 2;
      sunInit(st, X(-46), -24 * k, 124 * k, 0.95, 921);
      // where the water runs: [centre, half width, top, bottom] of each fall
      st.falls = [[18, 5.5, 13, 41], [14, 9, 43, 66], [20, 15, 68, 86]].map(([x, w, a, b]) => ({ x: X(x), w: w * k, y0: a * k, y1: b * k }));
      st.pool = Math.round(86 * k);
      bake(st, () => {
        MASK = st.mask;
        halo(X(-30), -20 * k, 100 * k, [70, 160, 100], 0.6, 0.9);
        halo(X(16), 34 * k, 60 * k, [70, 190, 170], 0.7, 1);
        halo(X(10), 80 * k, 90 * k, [12, 84, 92], 0.6, 0.6);
        // cliffs: far ones veiled in mist, then the gorge itself
        for (let l = 0; l < 3; l++) {
          SOLID = [24, 60, 110][l];
          for (let j = 0; j < H; j++) {
            const y = j / k;
            for (let i = 0; i < W; i++) {
              const x = (i - W * 0.5) / kx - 17;
              const n = 7 * (vnoise(y * 0.07 + 20, l * 5 + (x < 0 ? 0 : 3), 923) - 0.5) + 4 * (vnoise(y * 0.28 + 20, l * 5 + (x < 0 ? 0 : 3), 924) - 0.5) + (Math.floor(y / 9 + l) % 2 ? 1.6 : 0);
              const gap = [7, 12, 26][l] + n + [4, 10, 13][l] * smooth(12, 88, y) + (l === 2 ? 26 * smooth(62, 6, y) : [20, 14][l] * smooth(18, 2, y));
              const top = [10, 8, 0][l] + 5 * vnoise(x * 0.12 + 40, l, 925);
              if (Math.abs(x) < gap || y < top) continue;
              const d = Math.abs(x) - gap;
              crust(st, i, j, l === 0 ? [[26, 84, 84], [64, 146, 124], [176, 226, 170]] : l === 1 ? FALLS_FAR : FALLS_ROCK, 927 + l, 0.34 - 0.2 * clamp(d / 22, 0, 1), 0.8);
            }
          }
          // trees and tree ferns clinging to the walls, one above the other
          const list = [];
          for (let q = 0; q < [150, 120, 95][l]; q++) list.push([rand(-half, half), rand(4, 92), rand(2.6, 5.4) * [0.8, 1.15, 1.7][l]]);
          list.sort((a, b) => a[1] - b[1]);
          for (const [x, y, r] of list) {
            const at = Math.floor(y * k) * W + Math.floor(X(x));
            if (st.mask[at] !== SOLID) continue;
            const f = clamp(0.22 + 0.95 * st.sunF[at] - (l === 2 ? 0.12 : 0), 0.1, 1);
            foliage(X(x), y * k, r * k, l === 0 ? [[24, 92, 88], [70, 160, 124], [190, 240, 170]] : l === 1 ? [[8, 48, 46], [36, 118, 78], [170, 226, 110]] : [[3, 20, 22], [18, 76, 50], [146, 206, 84]], f, q8(x, y));
          }
          // mist pooled behind each plane
          if (l < 2) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
            const n = vnoise((i / k) * 0.03 + 7, (j / k) * 0.05 + 7, 931 + l);
            lum(i, j, [70, 170, 160], (0.17 - 0.06 * l) * n * smooth(6, 60, j / k) * Math.exp(-sq((i - X(14)) / (62 * k))));
          }
        }
        // rock shelves the falls break on
        SOLID = 120;
        for (const f of st.falls) for (let q = 0; q < 9; q++) {
          const x = f.x + (q / 8 - 0.5) * f.w * 3;
          boulder(x + rand(-1, 1) * k, f.y1 + rand(0, 2.2) * k, rand(2.6, 5) * k, rand(1.6, 3) * k, [6, 26, 28], [96, 140, 110], [[8, 58, 34], [140, 216, 90]], q + 933);
        }
        sunGrade(st, 0.3, 0.78);
        // the pool
        SOLID = 0;
        for (let j = st.pool; j < H; j++) for (let i = 0; i < W; i++) {
          const d = (j - st.pool) / (H - st.pool);
          const e = Math.exp(-sq((i - X(18)) / (46 * k)));
          lay(i, j, [mixInto(SEG_C, [10, 66, 72], [2, 18, 26], d)[0] + 40 * e * (1 - d), SEG_C[1] + 90 * e * (1 - d), SEG_C[2] + 84 * e * (1 - d)], 1);
        }
        MASK = null;
      });
      bakeTop(st, () => {
        // the bank under our feet: fronds and flowers, sunlit on the left
        const G = [[[3, 20, 22], [30, 104, 84]], [[4, 28, 20], [70, 170, 72]], [[4, 22, 14], [150, 220, 80]]];
        for (let l = 0; l < 3; l++) for (let q = 0; q < 11; q++) {
          const s = q & 1 ? 1 : -1;
          const e = Math.random();
          frond(X(s * (half + 5 - e * 30)), (103 + l * 2) * k, (34 - e * 12 - l * 4) * k, -Math.PI / 2 - s * rand(0.1, 0.85), -s * rand(0.5, 1.5), G[l], (s < 0 ? 1 : 0.62) * (0.7 + 0.15 * l));
        }
        for (const [x, y, s, d, l] of [[-half + 12, 66, 1, 1, 1], [-half + 24, 76, 0.85, -1, 1], [half - 10, 70, 1, -1, 0.75]]) heliconia(X(x), y * k, s * k, d, l);
        const P = [[[196, 18, 92], [255, 150, 190], [110, 6, 50]], [[236, 92, 24], [255, 214, 110], [150, 20, 40]], [[150, 60, 206], [240, 190, 255], [70, 16, 110]], [[226, 214, 226], [255, 255, 250], [206, 30, 90]]];
        for (const [x, y, r, c, l] of [[-half + 7, 84, 6, 0, 1], [-half + 20, 91, 5.4, 1, 1], [-half + 34, 95, 4.6, 3, 1], [-half + 4, 97, 5, 2, 0.9], [half - 7, 87, 6, 2, 0.85], [half - 20, 93, 5.2, 0, 0.85], [half - 34, 97, 4.4, 1, 0.85], [half - 3, 74, 4.4, 3, 0.8]]) hibiscus(X(x), y * k, r * k, rand(0, 1.2), P[c], l);
        // leaves hanging in from the canopy
        for (let q = 0; q < 13; q++) {
          const s = q & 1 ? 1 : -1;
          const e = Math.random();
          frond(X(s * (half + 4 - e * 34)), -5 * k, (26 - e * 10) * k, Math.PI / 2 + s * rand(-0.2, 0.7), s * rand(-0.9, 0.5), G[q % 2], 0.6);
        }
      });
      st.vines = [];
      const n = Math.round(W / k / 11);
      for (let q = 0; q < n; q++) {
        const x = (q + rand(0.1, 0.9)) / n;
        const edge = Math.abs(x - 0.5) * 2;
        st.vines.push({ x: x * W, l: (5 + 34 * edge * edge * rand(0.5, 1)) * k, ph: rand(0, TAU), set: pick([PETAL_SETS[0], PETAL_SETS[1], PETAL_SETS[3]]), k: rand(0.5, 1) });
      }
      st.spray = [];
      for (let q = 0; q < 90; q++) st.spray.push({ f: q % 3, x: rand(-1, 1), v: rand(0.4, 1), ph: rand(0, 1) });
      st.dust = dust(st, 220);
    },
    under(st, t, dt) {
      sunTick(st, t);
      drawBase(st);
      const k = st.k;
      // falling water: long ropes that slide, break and turn to foam
      for (const [n, f] of st.falls.entries()) {
        for (let j = Math.max(0, Math.floor(f.y0)); j < f.y1; j++) {
          const p = (j - f.y0) / (f.y1 - f.y0);
          const w = f.w * (0.72 + 0.34 * p);
          for (let i = Math.floor(f.x - w); i <= f.x + w; i++) {
            const x = (i - f.x) / w;
            const a = vnoise((x * f.w) / k * 1.15 + 30, (j / k) * 0.12 - t * (2.3 + 0.2 * n), 941 + n);
            const b = vnoise((x * f.w) / k * 2.6 + 30, (j / k) * 0.3 - t * 4.4, 945 + n);
            const e = 1 - x * x * x * x;
            const v = clamp((0.62 * a + 0.38 * b) * 1.5 - 0.22 + 0.3 * p * p, 0, 1) * e;
            const l = 0.62 + 0.6 * sunCell(st, i, j);
            if (v > 0.05) paint(i, j, mixInto(LW_A, FALLS_WATER, FALLS_FOAM, v * l), Math.min(0.96, v * 1.25 * l));
          }
        }
        halo(f.x, f.y1, f.w * 1.8, FALLS_WATER, 0.3 + 0.04 * Math.sin(t * 3 + n), 0.42);
      }
      for (const s of st.spray) {
        const f = st.falls[s.f];
        const p = (t * s.v * 0.55 + s.ph) % 1;
        paint(f.x + s.x * f.w * (1.1 + 0.8 * p), f.y1 - (Math.sin(Math.PI * p) * 7 * s.v - p * 2) * k, FALLS_FOAM, 0.7 * (1 - p));
      }
      waterGlints(st, t, st.pool, st.falls[2].x, 16 * k, 34 * k, FALLS_WATER, FALLS_FOAM, FALLS_WATER, 947);
      // the rainbow, standing in the spray
      const rx = st.falls[1].x + 6 * k;
      const ry = 92 * k;
      const ro = 41 * k;
      for (let j = Math.floor(ry - ro); j < 84 * k; j++) for (let i = Math.floor(rx - ro); i <= rx + ro; i++) {
        const d = (ro - hypot2(i + 0.5 - rx, j + 0.5 - ry)) / (1.25 * k);
        if (d < 0 || d >= 6) continue;
        const a = 0.34 * smooth(0, 0.6, Math.sin(((Math.atan2(ry - j, i - rx)) / Math.PI) * Math.PI)) * (0.55 + 0.45 * vnoise(i * 0.05, j * 0.05 - t * 0.2, 949));
        if (a > 0.03) paint(i, j, RAINBOW[d | 0], a);
      }
      sunRays(st, t, FALLS_SUN, FALLS_HI, 0.6);
      for (const v of st.vines) {
        const n = Math.max(3, Math.round(v.l / (3.4 * R.u)));
        let px = v.x;
        let py = -1;
        for (let q = 1; q <= n; q++) {
          const p = q / n;
          const nx = v.x + (Math.sin(t * 0.6 + v.ph + p * 2.2) * 2.6 * p + Math.sin(q * 1.1 + v.ph) * 0.7) * R.u;
          const ny = v.l * p;
          seg(px, py, nx, ny, 0.32 * R.u, 0.32 * R.u, VINE_LO, VINE_HI, 0.75 + 0.25 * p);
          const s = q & 1 ? 1 : -1;
          seg(nx, ny, nx + s * 2.2 * R.u, ny + 1.3 * R.u, 0.95 * R.u, 0.4, VINE_LO, VINE_HI, 0.7 + 0.3 * v.k);
          if (q > 2 && (q + ((v.ph * 9) | 0)) % 3 === 0) bloom(nx - s * 1.2 * R.u, ny, 1.9 * R.u, 5, v.ph, v.set[0], v.set[1], v.set[2], 1);
          px = nx;
          py = ny;
        }
        bloom(px, py + R.u, 2.5 * R.u, 5, v.ph + Math.sin(t * 0.6 + v.ph) * 0.2, v.set[0], v.set[1], v.set[2], 1);
      }
      drawDust(st, st.dust, t, dt, FALLS_HI);
    },
    over(st, t) {
      sunRays(st, t, FALLS_SUN, FALLS_HI, 0.12, true);
      drawTop(st);
    },
  },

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
current = "hummingbird";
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
