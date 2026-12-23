// Dragon, by Rems. Exported from a fork of ASCII Animals, not written by hand.
definePack({
  api: 1,
  id: "rems-dragons",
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

const FLAME_CHARS = ["^", "*", "'"];

const EMBER_CHARS = ["*", "·", "'"];

const ANIMALS = [
  {
    id: "dragons",
    label: "Dragon",
    swatch: [222, 92, 70],
    scale: 1.4,
    radius: 21,
    extent: 17, // visible size, without the fire: used to wrap around the screen edges
    keepInView: true, // so few of them that the sky could otherwise sit empty
    noBokeh: true, // no blurred dragons behind the forest
    zRange: [0.8, 1], // always close: more cells for the details, and brighter
    count: 3,
    speed: 3.4,
    turn: 0.4,
    phaseRate: 1.35,
    mode: "flow",
    direction: 80,
    spread: 0.35,
    trail: { chars: "'`.", color: [255, 200, 160], life: 1.4, at: [[-16, 0]] },
    variants: [
      // crimson
      { body: [196, 62, 50], dark: [104, 26, 24], belly: [238, 176, 120], web: [150, 52, 46], tip: [236, 120, 84], horn: [240, 226, 196], eye: [255, 220, 100] },
      // jade
      { body: [58, 158, 118], dark: [24, 80, 60], belly: [206, 226, 170], web: [52, 126, 100], tip: [120, 214, 170], horn: [236, 232, 204], eye: [255, 226, 100] },
      // pearl
      { body: [222, 222, 234], dark: [130, 132, 152], belly: [250, 246, 238], web: [184, 186, 206], tip: [236, 238, 250], horn: [255, 246, 226], eye: [110, 190, 255] },
      // midnight
      { body: [70, 92, 160], dark: [30, 38, 76], belly: [170, 182, 220], web: [58, 76, 136], tip: [120, 150, 220], horn: [226, 230, 246], eye: [130, 230, 255] },
      // gold
      { body: [214, 160, 64], dark: [112, 72, 24], belly: [250, 226, 160], web: [176, 124, 52], tip: [244, 200, 110], horn: [255, 246, 220], eye: [255, 120, 60] },
    ],
    prep(e, sway, t) {
      // slow, deep wingbeats with long calm glides, like the cranes
      const g = vnoise(t * 0.16, 2.3, e.seed);
      const glide = clamp(g * 2.5 - 1.1, 0, 1);
      const c = Math.cos(e.phase);
      e.f = lerp(0.55 + 0.45 * c, 0.92, glide);
      e.speedMod = 0.85 + 0.25 * c * (1 - glide);
      e.sw = Math.sin(t * 0.7 + e.seed); // the neck and tail sway gently
      e.tw = t * 0.9 + e.seed;
      // seen very slightly from the side: the wing on the viewer's side looks bigger
      e.near += ((Math.cos(e.heading) >= 0 ? 1 : -1) - (e.near || 0)) * 0.05;
      e.near = e.near || 0;
      const b = e.breath;
      e.jaw = 0;
      if (b) {
        if (t < b.fireAt) e.jaw = 0.3 * clamp((t - b.t0) / 0.8, 0, 1);
        else if (t < b.end) e.jaw = 1;
        else e.jaw = Math.max(0, 1 - (t - b.end) * 3);
      }
    },
    wobble(e, t) {
      return 0.25 * Math.sin(t * 0.2 + e.seed * 2);
    },
    sample(e) {
      return sampleDragon(e) ? moonlit(e, SCRATCH_F[0], SCRATCH_F[1]) : false;
    },
        // tap a tree of the forest and the fire catches it, then spreads through the forest
    // Only one dragon breathes at a time, and only once it faces the spot.
    onTap(x, y, t) {
      const hitTree = forestTreeAt(x, y);
      const spot = { x, y, tree: hitTree ? hitTree.tr : null };
      addRipple(x, y, { dur: 0.9, maxR: 3, chars: "·", color: [255, 200, 150] });
      const busy = liveAnimals().find((o) => o.breath);
      if (busy) {
        // still aiming: change target. Already breathing: that spot comes next
        if (t < busy.breath.fireAt) Object.assign(busy.breath, spot);
        else dragonNext = spot;
        return;
      }
      dragonNext = null;
      dragonAim(spot, t);
    },
    steer(e, t, dt) {
      // dragons give each other room: when two get close they drift gently apart
      const k0 = scaleFor(e) * R.cell;
      for (const o of liveAnimals()) {
        if (o === e) continue;
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const q = hypot2(dx, dy) / (30 * k0);
        if (q < 1 && q > 0) {
          const d = hypot2(dx, dy) || 1;
          const push = (1 - q) * 20 * k0 * dt;
          e.x += (dx / d) * push * 0.5;
          e.y += (dy / d) * push + (dy >= 0 ? 1 : -1) * push * 0.5;
        }
      }
      // keep well out of another dragon's fire
      for (const o of liveAnimals()) {
        if (o === e || !o.breath || t < o.breath.fireAt || t > o.breath.end) continue;
        const f = dragonFlame(o, t);
        const px = e.x - f.mx;
        const py = e.y - f.my;
        const along = px * f.c + py * f.s;
        const lat = -px * f.s + py * f.c;
        if (along > -6 * k0 && along < f.reach + 20 * k0 && ((lat) < 0 ? -(lat) : (lat) + 0) < 12 * k0) {
          const side = lat >= 0 ? 1 : -1;
          STEER.dx = -f.s * side;
          STEER.dy = f.c * side;
          STEER.boost = 2.2;
          STEER.turn = 3;
          STEER.crowd = 0;
          return true;
        }
      }
      const b = e.breath;
      if (!b) return false;
      if (t > b.end + 0.6) {
        e.breath = null;
        return false;
      }
      const m = dragonMouth(e);
      const dist = hypot2(b.x - m.x, b.y - m.y);
      const off = angleDiff(Math.atan2(b.y - m.y, b.x - m.x), e.heading);
      STEER.crowd = 0;
      if (t < b.fireAt) {
        // too close to turn: glide on a little first, then swing round toward the spot
        // (measured from the middle of the body, since the head is far out in front)
        const mid = hypot2(b.x - e.x, b.y - e.y);
        if (mid < 19 * k0 && Math.abs(off) > 0.4) b.away = true;
        else if (mid > 27 * k0) b.away = false;
        STEER.dx = b.away ? Math.cos(e.heading) : b.x - m.x;
        STEER.dy = b.away ? Math.sin(e.heading) : b.y - m.y;
        STEER.turn = 3;
        STEER.boost = b.away ? 4.5 : dist > 20 * k0 && Math.abs(off) < 0.9 ? 3.4 : 0.5;
        if (!b.away) e.heading += clamp(off, -1.5 * dt, 1.5 * dt) * clamp((t - b.t0) * 2, 0, 1);
        const ready = Math.abs(off) < 0.22 && dist < 22 * k0 && dist > 5 * k0;
        if (t > b.t0 + 15) {
          e.breath = null; // it never got there: better no fire than fire the wrong way
          return false;
        }
        if (ready && t > b.t0 + 0.6) {
          b.fireAt = t;
          b.end = t + 1.9;
          b.rel = clamp(off, -0.22, 0.22); // from here on the jet stays in line with the head
          b.range = clamp(dist + 4 * k0, 12 * k0, 24 * k0);
        }
        return true;
      }
      STEER.dx = Math.cos(e.heading);
      STEER.dy = Math.sin(e.heading);
      STEER.turn = 1;
      STEER.boost = 0.25;
      if (t >= b.fireAt && t < b.end) {
        const f = dragonFlame(e, t);
        // the tree catches once the flames reach it
        if (b.tree && b.tree.at < 0 && t > b.fireAt + 0.35) b.tree.at = t;
        const ex = f.mx + f.c * f.len;
        const ey = f.my + f.s * f.len;
        if (Math.random() < dt * 12) spark(ex, ey, { vx: f.c * 26 * R.dpr + rand(-12, 12) * R.dpr, vy: f.s * 26 * R.dpr - rand(6, 18) * R.dpr, grav: -12 * R.dpr, drag: 0.4, life: rand(1.2, 2.2), ch: "*·.", c: [255, 200, 120], a: 0.85, wob: 8 * R.dpr });
      }
      return true;
    },
    over(t) {
      // the fire: a bright core of solid cells inside a flickering flurry of characters
      for (const e of liveAnimals()) {
        const b = e.breath;
        if (!b || t < b.fireAt || t > b.end) continue;
        const f = dragonFlame(e, t);
        if (f.len < R.px) continue;
        drawFlame(f, scaleFor(e), t, e.seed);
      }
    },
    tick(t) {
      if (dragonNext && !liveAnimals().some((o) => o.breath)) {
        const s = dragonNext;
        dragonNext = null;
        dragonAim(s, t);
      }
    },
    reset() {
      dragonNext = null;
    },
  },
  ];

const DRAGON_PT = { x: 0, y: 0 };

const FIRE_CORE = [255, 248, 214];

const FIRE_HOT = [255, 214, 96];

const FIRE_MID = [255, 150, 50];

const FIRE_COOL = [236, 76, 40];

const FIRE_CHARS = "*+x·°";

const DRAGON_FLAME = { mx: 0, my: 0, c: 1, s: 0, len: 0, reach: 0 };

// lateral sway of the neck and tail
function dragonSway(u, e) {
  if (u > 4) return 0.5 * e.sw * sq((u - 4) / 8);
  if (u < -4) return 1.4 * ((-4 - u) / 13) * Math.sin(e.tw + u * 0.35);
  return 0;
}

const WING_SPAN = 13;

const WING = (() => {
  const S = WING_SPAN;
  const sh = [1.6, 0];
  const el = [3.8, 0.3 * S];
  const wr = [2.7, 0.52 * S];
  const tips = [[-1.4, 1.0 * S], [-4.3, 0.86 * S], [-6.0, 0.64 * S], [-6.5, 0.38 * S]];
  const attach = [-5.4, 0.02 * S];
  const fan = tips.concat([attach]).map((p) => ({ p, ang: Math.atan2(p[1] - wr[1], p[0] - wr[0]), len: Math.hypot(p[0] - wr[0], p[1] - wr[1]) }));
  return { sh, el, wr, tips, attach, fan };
})();

// 0 nothing, 1 membrane (with how far out, in out.r), 2 bone, 3 claw
const WING_HIT = { kind: 0, depth: 0 };

const WING_UV = new Float64Array(2);

function dragonWingAt() {
  const W = WING;
  const H = WING_HIT;
  const u = WING_UV[0];
  const ws = WING_UV[1];
  H.kind = 0;
  if (ws < -0.3 || ws > WING_SPAN + 1.2 || u > 4.6 || u < -7.6) return H;
  // bones: the arm, and the fingers reaching slightly past the membrane to a claw
  {
    const ax = W.sh[0], ay = W.sh[1];
    const dx = W.el[0] - ax, dy = W.el[1] - ay;
    let t = ((u - ax) * dx + (ws - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = u - (ax + dx * t), ey = ws - (ay + dy * t);
    if (Math.sqrt(ex * ex + ey * ey) < 0.55) { H.kind = 2; return H; }
  }
  {
    const ax = W.el[0], ay = W.el[1];
    const dx = W.wr[0] - ax, dy = W.wr[1] - ay;
    let t = ((u - ax) * dx + (ws - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = u - (ax + dx * t), ey = ws - (ay + dy * t);
    if (Math.sqrt(ex * ex + ey * ey) < 0.48) { H.kind = 2; return H; }
  }
  {
    const ax = W.wr[0], ay = W.wr[1];
    const dx = 0.9, dy = 0.5;
    let t = ((u - ax) * dx + (ws - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = u - (ax + dx * t), ey = ws - (ay + dy * t);
    if (Math.sqrt(ex * ex + ey * ey) < 0.3) { H.kind = 3; return H; } // thumb claw
  }
  for (let ti = 0; ti < W.tips.length; ti++) {
    const t = W.tips[ti];
    const dx = t[0] - W.wr[0];
    const dy = t[1] - W.wr[1];
    const L = Math.sqrt(dx * dx + dy * dy);
    const ex = t[0] + (dx / L) * 0.7;
    const ey = t[1] + (dy / L) * 0.7;
    const ax = W.wr[0], ay = W.wr[1];
    const sdx = ex - ax, sdy = ey - ay;
    let p = ((u - ax) * sdx + (ws - ay) * sdy) / (sdx * sdx + sdy * sdy || 1);
    p = p < 0 ? 0 : p > 1 ? 1 : p;
    const qx = u - (ax + sdx * p), qy = ws - (ay + sdy * p);
    if (Math.sqrt(qx * qx + qy * qy) < 0.32) {
      const hx = u - t[0], hy = ws - t[1];
      const wx = u - W.wr[0], wy = ws - W.wr[1];
      H.kind = Math.sqrt(hx * hx + hy * hy) < 0.75 && Math.sqrt(wx * wx + wy * wy) > L ? 3 : 2;
      return H;
    }
  }
  // membrane: the triangles by the arm, and the fan between the fingers
  {
    const a = W.sh, b = W.el, c = W.wr;
    const d1 = (u - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (ws - b[1]);
    const d2 = (u - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (ws - c[1]);
    const d3 = (u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (ws - a[1]);
    if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) {
      H.kind = 1;
      H.depth = 0.25;
      return H;
    }
  }
  {
    const a = W.sh, b = W.wr, c = W.attach;
    const d1 = (u - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (ws - b[1]);
    const d2 = (u - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (ws - c[1]);
    const d3 = (u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (ws - a[1]);
    if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) {
      H.kind = 1;
      H.depth = 0.25;
      return H;
    }
  }
  const ang = Math.atan2(ws - W.wr[1], u - W.wr[0]);
  const wdx = u - W.wr[0], wdy = ws - W.wr[1];
  const d = Math.sqrt(wdx * wdx + wdy * wdy);
  for (let k = 0; k < W.fan.length - 1; k++) {
    const A = W.fan[k];
    const B = W.fan[k + 1];
    // angles sweep from the outer finger round to the flank
    let a0 = A.ang;
    let a1 = B.ang;
    let x = ang;
    if (a1 < a0) a1 += TAU;
    if (x < a0) x += TAU;
    if (x > a1) continue;
    const fr = (x - a0) / (a1 - a0 || 1);
    // each panel of membrane is pulled in between the fingertips
    const scallop = k === W.fan.length - 2 ? 0.12 : 0.24;
    const r = lerp(A.len, B.len, fr) * (1 - scallop * Math.sin(Math.PI * fr));
    if (d < r) {
      H.kind = 1;
      H.depth = d / r;
      return H;
    }
    return H;
  }
  return H;
}

function sampleDragon(e) {
  const u = SCRATCH_F[0];
  const v = SCRATCH_F[1];
  if (u < -19 || u > 14.5) return false;
  const P = e.pal;
  const sway = u > 4 ? 0.5 * e.sw * sq((u - 4) / 8) : u < -4 ? 1.4 * ((-4 - u) / 13) * Math.sin(e.tw + u * 0.35) : 0;
  const vv = v - sway;
  const av = vv < 0 ? -vv : vv + 0;
  const nearSide = ((v || 1) < 0) === ((e.near || 1) < 0) ? 1 : 0;
  const nr = e.near || 0;
  const tilt = nr < 0 ? -nr : nr + 0;
  const side = nearSide ? 1 + 0.08 * tilt : 1 - 0.1 * tilt;

  // head: a long skull, brow ridges over glowing eyes, nostrils, two pairs of horns
  if (u > 8) {
    {
      const ea = (u - 10.5) / 0.38, eb = (av - 0.72) / 0.3;
      if (ea * ea + eb * eb < 1) {
      out.r = P.eye[0] * (1.2);
      out.g = P.eye[1] * (1.2);
      out.b = P.eye[2] * (1.2);
      out.a = 1;
      out.ch = null;
      out.shine = 0.3;
      return true;
    };
    }
    {
      const ax = 9.9, ay = 0.95, dx = 11.1 - 9.9, dy = 0.75 - 0.95;
      let t = ((u - ax) * dx + (av - ay) * dy) / (dx * dx + dy * dy || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = u - (ax + dx * t), ey = av - (ay + dy * t);
      if (Math.sqrt(ex * ex + ey * ey) < 0.22) {
      out.r = P.dark[0] * (side);
      out.g = P.dark[1] * (side);
      out.b = P.dark[2] * (side);
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
    }
    if (u > 12.4 && u < 12.9 && (av - 0.35 < 0 ? -(av - 0.35) : (av - 0.35) + 0) < 0.16) {
      out.r = P.dark[0];
      out.g = P.dark[1];
      out.b = P.dark[2];
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
    const jaw = 0.3 * (e.jaw || 0);
    {
      const ea = (u - 10.0) / 1.9, eb = vv / (1.25 + jaw);
      if (ea * ea + eb * eb < 1 || (u > 10.5 && u < 13.3 && av < (0.95 + jaw) * (1 - (u - 10.5) / 3.6))) {
        if (u > 12 && av < 0.18 && e.jaw > 0.3) {
      out.r = FIRE_HOT[0];
      out.g = FIRE_HOT[1];
      out.b = FIRE_HOT[2];
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
        {
      out.r = P.body[0] * ((av < 0.3 ? 1.1 : 1) * side);
      out.g = P.body[1] * ((av < 0.3 ? 1.1 : 1) * side);
      out.b = P.body[2] * ((av < 0.3 ? 1.1 : 1) * side);
      out.a = 1;
      out.ch = null;
      out.shine = 0.06;
      return true;
    };
      }
    }
  }
  {
    const ax = 9.2, ay = 0.75, dx = 7.0 - 9.2, dy = 1.9 - 0.75;
    let t = ((u - ax) * dx + (av - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = u - (ax + dx * t), ey = av - (ay + dy * t);
    if (Math.sqrt(ex * ex + ey * ey) < 0.3) {
      out.r = P.horn[0];
      out.g = P.horn[1];
      out.b = P.horn[2];
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  }
  {
    const ax = 7.0, ay = 1.9, dx = 6.0 - 7.0, dy = 2.0 - 1.9;
    let t = ((u - ax) * dx + (av - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = u - (ax + dx * t), ey = av - (ay + dy * t);
    if (Math.sqrt(ex * ex + ey * ey) < 0.22) {
      out.r = P.horn[0];
      out.g = P.horn[1];
      out.b = P.horn[2];
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  }
  {
    const ax = 9.6, ay = 1.1, dx = 8.4 - 9.6, dy = 1.7 - 1.1;
    let t = ((u - ax) * dx + (av - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = u - (ax + dx * t), ey = av - (ay + dy * t);
    if (Math.sqrt(ex * ex + ey * ey) < 0.2) {
      out.r = P.horn[0] * (0.9);
      out.g = P.horn[1] * (0.9);
      out.b = P.horn[2] * (0.9);
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  }

  // neck, body and tail: rows of scales, a crest of spines down the back
  let hw = 0;
  if (u > 4 && u <= 9) hw = 0.95 - 0.35 * ((u - 4) / 5);
  else if (u > -4.5 && u <= 4) {
    const q = (u + 0.2) / 4.3;
    const rad = 1 - q * q;
    hw = 1.95 * Math.sqrt(rad > 0 ? rad : 0) + 0.4;
  } else if (u <= -4.5 && u > -16.5) {
    const w = 1.3 * (1 - (-4.5 - u) / 12.5) + 0.15;
    hw = w > e.thin ? w : e.thin;
  }
  if (hw > 0 && av < hw) {
    // spines: little diamonds along the middle of the back
    const sp = ((u * 0.75) % 1 + 1) % 1;
    if (u < 8.5 && u > -14 && av < 0.42 * (1 - (sp - 0.5 < 0 ? -(sp - 0.5) : (sp - 0.5) + 0) * 2) + 0.05) {
      out.r = P.dark[0] * (1.05);
      out.g = P.dark[1] * (1.05);
      out.b = P.dark[2] * (1.05);
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
    const scale = ((Math.floor(u * 1.7) + Math.floor(av * 1.7)) & 1) ? 0.92 : 1;
    {
      out.r = P.body[0] * ((av > hw * 0.72 ? 0.86 : 1) * scale * side);
      out.g = P.body[1] * ((av > hw * 0.72 ? 0.86 : 1) * scale * side);
      out.b = P.body[2] * ((av > hw * 0.72 ? 0.86 : 1) * scale * side);
      out.a = 1;
      out.ch = null;
      out.shine = 0.05;
      return true;
    };
  }
  // spade at the end of the tail
  if (u < -15.8 && u > -18.6 && av < 1.2 * (1 - ((u + 16.9) < 0 ? -(u + 16.9) : (u + 16.9) + 0) / 1.7)) {
      out.r = P.dark[0];
      out.g = P.dark[1];
      out.b = P.dark[2];
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  // hind legs tucked back, claws showing
  {
    const ea = (u + 2.8) / 1.0, eb = (av - 1.9) / 0.6;
    if (ea * ea + eb * eb < 1) {
      out.r = P.body[0] * (0.82 * side);
      out.g = P.body[1] * (0.82 * side);
      out.b = P.body[2] * (0.82 * side);
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  }
  {
    const ax = -3.4, ay = 2.2, dx = -4.6 + 3.4, dy = 2.4 - 2.2;
    let t = ((u - ax) * dx + (av - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = u - (ax + dx * t), ey = av - (ay + dy * t);
    if (Math.sqrt(ex * ex + ey * ey) < 0.25) {
      out.r = P.horn[0] * (0.85);
      out.g = P.horn[1] * (0.85);
      out.b = P.horn[2] * (0.85);
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  }

  // the wings: the one on the viewer's side a little longer and lighter
  const reach = nearSide ? 1 + 0.08 * tilt : 1 - 0.14 * tilt;
  const fr = e.f * reach;
  const ws = (av - 1.15) / (fr > 0.25 ? fr : 0.25);
  WING_UV[0] = u;
  WING_UV[1] = ws;
  const wh = dragonWingAt();
  if (!wh.kind) return false;
  const shade = (0.72 + 0.28 * e.f) * (nearSide ? 1 : 1 - 0.18 * tilt);
  if (wh.kind === 2) {
      out.r = P.dark[0] * (shade * 1.1);
      out.g = P.dark[1] * (shade * 1.1);
      out.b = P.dark[2] * (shade * 1.1);
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  if (wh.kind === 3) {
      out.r = P.horn[0] * (shade);
      out.g = P.horn[1] * (shade);
      out.b = P.horn[2] * (shade);
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
  // the membrane: lit near the bones, deeper and more see-through toward its edge
  {
      out.r = lerp(P.web[0], P.tip[0], wh.depth * 0.6) * (shade * (1.12 - 0.32 * wh.depth));
      out.g = lerp(P.web[1], P.tip[1], wh.depth * 0.6) * (shade * (1.12 - 0.32 * wh.depth));
      out.b = lerp(P.web[2], P.tip[2], wh.depth * 0.6) * (shade * (1.12 - 0.32 * wh.depth));
      out.a = 1;
      out.ch = null;
      out.shine = 0;
      return true;
    };
}

// the tip of the snout, in screen pixels
function dragonMouth(e) {
  return spritePoint(e, 13.3, dragonSway(13.3, e), DRAGON_PT);
}

// where the fire starts and which way it goes; the stream stops short of any other dragon
function dragonFlame(e, t) {
  const b = e.breath;
  const f = DRAGON_FLAME;
  const m = dragonMouth(e);
  f.mx = m.x;
  f.my = m.y;
  // one direction for the whole breath: the head's, with the small angle it was aimed at
  const dir = e.heading + (b.rel || 0);
  f.c = Math.cos(dir);
  f.s = Math.sin(dir);
  const k = scaleFor(e) * R.cell;
  f.reach = b.range || 24 * k;
  let len = f.reach * Math.min(1, (t - b.fireAt) / 0.4) * Math.min(1, (b.end - t) / 0.5 + 0.2);
  for (const o of entities) {
    if (o === e || o.A !== e.A || o.leaving || o.bokeh) continue;
    const px = o.x - m.x;
    const py = o.y - m.y;
    const along = px * f.c + py * f.s;
    const lat = Math.abs(-px * f.s + py * f.c);
    const ko = scaleFor(o) * R.cell;
    if (along > 0 && lat < 8 * ko) len = Math.min(len, Math.max(0, along - 22 * ko));
  }
  f.len = Math.max(0, len);
  return f;
}

// a rolling jet of fire: a white-hot core, tongues curling off it, sparks at the end
function drawFlame(f, k, t, seed) {
  const L = f.len / R.cell;
  const W = 5 * k;
  const ci = f.mx / R.cell;
  const cj = f.my / R.cell;
  const ex = ci + f.c * L;
  const ey = cj + f.s * L;
  fxGlow(f.mx + f.c * f.len * 0.6, f.my + f.s * f.len * 0.6, (L * 0.75) / R.u, FIRE_COOL, 0.3);
  for (let j = Math.floor(Math.min(cj, ey) - W); j <= Math.max(cj, ey) + W; j++) {
    for (let i = Math.floor(Math.min(ci, ex) - W); i <= Math.max(ci, ex) + W; i++) {
      const dx = i + 0.5 - ci;
      const dy = j + 0.5 - cj;
      const al = dx * f.c + dy * f.s;
      if (al < 0 || al > L) continue;
      const h = al / L;
      const s = al / k;
      let lat = (-dx * f.s + dy * f.c) / k;
      lat += Math.sin(s * 0.55 - t * 13) * 0.9 * h; // the jet snakes a little
      const n = vnoise(s * 0.42 - t * 11, lat * 0.6 + 50, seed & 1023);
      const n2 = vnoise(s * 1.1 - t * 17, lat * 1.3 + 90, seed & 511);
      const w = (0.45 + 4.2 * Math.pow(h, 0.75)) * (h > 0.8 ? Math.sqrt(Math.max(0, 1 - sq((h - 0.8) / 0.2))) : 1);
      const d = Math.abs(lat) / (w * (0.55 + 0.75 * n) + 0.01);
      if (d > 1) continue;
      const heat = 1.15 - 0.72 * h - 0.62 * d * d + 0.3 * (n2 - 0.5);
      if (heat < 0.14) {
        glyphCell(i, j, FIRE_CHARS[(hash2(i, j, (t * 12) | 0) * FIRE_CHARS.length) | 0], FIRE_COOL, 0.85);
        continue;
      }
      const c = heat > 0.8 ? FIRE_CORE : heat > 0.55 ? FIRE_HOT : heat > 0.32 ? FIRE_MID : FIRE_COOL;
      fxCell(i, j, c, Math.min(0.97, 0.5 + heat), true);
    }
  }
}

let dragonNext = null;

 // a tap made while a dragon was already breathing
function dragonAim(s, t) {
  let best = null;
  let bs = Infinity;
  for (const e of liveAnimals()) {
    const k = scaleFor(e) * R.cell;
    const d = hypot2(s.x - e.x, s.y - e.y) / k;
    const off = Math.abs(angleDiff(Math.atan2(s.y - e.y, s.x - e.x), e.heading));
    const score = Math.abs(d - 28) + off * 14;
    if (score < bs) {
      bs = score;
      best = e;
    }
  }
  if (best) best.breath = { x: s.x, y: s.y, tree: s.tree, t0: t, fireAt: Infinity, end: Infinity, rel: 0, range: 0 };
  else if (s.tree && s.tree.at < 0) s.tree.at = t;
}

// one wing faces the moon, the other falls into its own shade; the skin between the
// fingers is thin enough to glow, and every scale has a wet edge
function moonlit(e, u, v) {
  const av = v < 0 ? -v : v;
  const h = e.heading;
  const face = (Math.sin(h) * 0.66 - Math.cos(h) * -0.75) * (v < 0 ? 1 : -1); // how much this side leans to the light
  const far = clamp((av - 1.5) / 11, 0, 1);
  if (av > 1.7) {
    const n = vnoise(u * 0.8 + 40, av * 0.8 + 40, e.seed & 255);
    const fold = 0.5 + 0.5 * Math.sin(av * 1.15 - u * 0.5 + 0.8);
    const k = 0.84 + 0.34 * face * (0.4 + 0.6 * far) + 0.2 * (fold - 0.5) + 0.22 * (n - 0.5) + 0.24 * far * far;
    out.r = out.r * k + 12 * far;
    out.g = out.g * k + 10 * far;
    out.b = out.b * k + 18 * far;
  } else {
    const k = 1.06 + 0.3 * face * (av / 1.7) + 0.22 * Math.exp(-sq((v + 0.5 * face) / 0.6));
    out.r *= k;
    out.g *= k;
    out.b *= k * 1.03;
  }
  return true;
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

 // the lit scene on screen
let MASK = null;

let SOLID = 0;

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

const FOREST_FIRE = [
  [255, 240, 180],
  [255, 200, 80],
  [255, 120, 40],
  [190, 44, 24],
];

const EMBER = [255, 160, 70];

const SMOKE = [90, 84, 90];

const FIRE_GLOW = [255, 96, 30];

const CHAR = [20, 13, 13];

const RIVER_HI = [150, 214, 255];

const FIR_TONES = [
  [[4, 24, 24], [16, 68, 54], [70, 158, 112]],
  [[5, 22, 32], [16, 58, 72], [76, 146, 158]],
];

const OAK_TONES = [
  [[8, 28, 18], [28, 76, 40], [112, 178, 86]],
  [[14, 24, 30], [34, 66, 74], [120, 160, 150]],
];

const FIRE_BURN = 9;

 // seconds a tree burns at full strength
const FIRE_STATE = { f: 0, char: 0 };

function forestFire(tr, t) {
  FIRE_STATE.f = 0;
  FIRE_STATE.char = 0;
  if (tr.at < 0 || t < tr.at) return FIRE_STATE;
  const age = t - tr.at;
  FIRE_STATE.f = clamp(age / 1.2, 0, 1) * clamp(1 - (age - FIRE_BURN) / 3, 0, 1);
  // charred as it burns, then slowly green again
  FIRE_STATE.char = clamp((age - 1.5) / 4, 0, 1) * clamp(1 - (age - FIRE_BURN - 14) / 8, 0, 1);
  if (age > FIRE_BURN + 22) {
    tr.at = -1;
    tr.spread = false;
  }
  return FIRE_STATE;
}

// where the river runs: its middle at column i, and its half width
function riverAt(st, i) {
  const x = i / R.u;
  return st.ry + (Math.sin(x * 0.028 + st.rp) * 15 + Math.sin(x * 0.071 + st.rp * 2) * 5) * R.u;
}

// tree crowns packed over the whole screen, with a river between them. Every
// tree is painted once; `own` remembers which crown shows in each cell.
function makeForest(st) {
  const W = st.cols;
  const H = st.rows;
  const u = R.u;
  st.trees = [];
  st.ry = H * rand(0.6, 0.72);
  st.rp = rand(0, TAU);
  const rw = 5.2 * u;
  const k = (st.k = H / 100);
  const kx = Math.min(k, W / 150);
  const ring = (st.ring = { x: W * 0.5 - 44 * kx, y: 26 * k, r: 13.5 * k, stones: [] });
  st.moonAt = W * 0.5 + 34 * kx;
  const area = (W * H) / (u * u);
  for (let q = 0; q < area / 6 && st.trees.length < area / 22; q++) {
    const r = rand(2.2, 5.6) * u;
    const x = rand(-2, W + 2);
    const y = rand(-2, H + 2);
    if (Math.abs(y - riverAt(st, x)) < rw + r * 0.55) continue;
    if (Math.hypot(x - ring.x, y - ring.y) < ring.r + r * 0.8) continue;
    if (st.trees.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.72)) continue;
    st.trees.push({ x, y, r, pine: vnoise((x / u) * 0.03, (y / u) * 0.03, 9) + rand(-0.2, 0.2) > 0.42, tone: rand(0.34, 0.6) * (0.55 + 1.25 * smooth(0.32, 0.72, vnoise((x / u) * 0.028 + 7, (y / u) * 0.028 + 7, 981))), seed: (Math.random() * 1e6) | 0, at: -1, spread: false, cells: null });
  }
  // the bigger crowns sit on top
  st.trees.sort((a, b) => a.r - b.r);
  st.own = new Int16Array(W * H).fill(-1);
  bake(st, () => {
    // the forest floor, and the river with its pale banks
    for (let i = 0; i < W; i++) {
      const m = riverAt(st, i + 0.5);
      for (let j = 0; j < H; j++) {
        const n = vnoise((i / u) * 0.3, (j / u) * 0.3, 5);
        const d = Math.abs(j + 0.5 - m) / (rw * (0.9 + 0.3 * vnoise((i / u) * 0.12, j < m ? 1 : 8, 6)));
        if (d < 1) lay(i, j, mixInto(SEG_C, [16, 54, 84], [4, 18, 34], d), 1);
        else if (d < 1.16) lay(i, j, [26, 42, 48], 0.8);
        else lay(i, j, mixInto(SEG_C, [1, 5, 7], [5, 18, 17], n), 1);
      }
    }
    // a clearing: turf worn bare in the middle, a ring of standing stones
    for (let j = Math.floor(ring.y - ring.r * 1.2); j < ring.y + ring.r * 1.2; j++) for (let i = Math.floor(ring.x - ring.r * 1.2); i < ring.x + ring.r * 1.2; i++) {
      const d = hypot2(i + 0.5 - ring.x, j + 0.5 - ring.y) / ring.r;
      if (d > 1.15) continue;
      const n = vnoise(i / u * 0.5, j / u * 0.5, 983);
      lay(i, j, mixInto(SEG_C, [16, 44, 40], [44, 72, 70], clamp(n * 0.9 + (Math.abs(d - 0.42) < 0.05 ? 0.4 : 0), 0, 1)), 1 - smooth(0.9, 1.15, d));
    }
    for (let q = 0; q < 11; q++) {
      const a = (q / 11) * TAU + 0.2;
      const x = ring.x + Math.cos(a) * ring.r * 0.74;
      const y = ring.y + Math.sin(a) * ring.r * 0.74;
      const s = (q % 4 === 1 ? 1.25 : 1.75) * k;
      seg(x, y, x + 3.6 * k, y + 4.6 * k, s * 0.9, s * 0.5, [2, 8, 12], [4, 12, 14], 0.8);
      for (let j = Math.floor(y - s); j <= y + s; j++) for (let i = Math.floor(x - s); i <= x + s; i++) {
        const dx = (i + 0.5 - x) * Math.cos(a) + (j + 0.5 - y) * Math.sin(a);
        const dy = -(i + 0.5 - x) * Math.sin(a) + (j + 0.5 - y) * Math.cos(a);
        if (Math.abs(dx) > s * 0.55 || Math.abs(dy) > s * 0.95) continue;
        lay(i, j, mixInto(SEG_C, [44, 60, 76], [186, 206, 214], clamp(0.5 - (i + j - x - y) / (s * 2.4), 0, 1)), 1);
      }
      ring.stones.push({ x, y, a });
    }
    disc(ring.x, ring.y, 2.3 * k, 2.3 * k, [40, 54, 70], 1, [170, 196, 206]);
    disc(ring.x, ring.y, 1.4 * k, 1.4 * k, [8, 24, 40], 1);
    st.trees.forEach((tr, q) => paintCrown(st, tr, q));
  });
  // keep only the cells of each crown that no other tree covers
  for (const tr of st.trees) tr.cells = [];
  for (let k = 0; k < st.own.length; k++) if (st.own[k] >= 0) st.trees[st.own[k]].cells.push(k);
}

function paintCrown(st, tr, q) {
  const { x, y, r } = tr;
  const u = R.u;
  // its shadow, down and to the right
  disc(x + r * 0.3, y + r * 0.34, r * 1.05, r * 1.05, BG, 0.62);
  const T = (tr.pine ? FIR_TONES : OAK_TONES)[tr.seed & 1];
  const pts = 7 + (tr.seed % 3);
  const m = r + 1;
  for (let j = Math.floor(y - m); j <= y + m; j++) {
    for (let i = Math.floor(x - m); i <= x + m; i++) {
      const dx = i + 0.5 - x;
      const dy = j + 0.5 - y;
      const d = hypot2(dx, dy);
      const ang = Math.atan2(dy, dx);
      let k;
      let lit = -(dx + dy) / (1.6 * r);
      if (tr.pine) {
        // a fir from above: branches like a star, stacked in tiers up to the tip
        const b = Math.abs(Math.cos(ang * pts * 0.5 + tr.seed));
        k = d / (r * (0.7 + 0.3 * b));
        if (k > 1) continue;
        const tier = (k * 3.2 + 0.25 * b) % 1;
        lit = lit * 0.55 + 0.32 * b + (tier < 0.35 ? -0.3 : 0.12) + (d < 0.16 * r ? 0.5 : 0);
      } else {
        // a broadleaf: billowing clumps of leaves
        k = d / (r * (0.84 + 0.2 * vnoise(Math.cos(ang) * 2.2 + 5, Math.sin(ang) * 2.2 + 5, tr.seed)));
        if (k > 1) continue;
        const a = vnoise((i / u) * 0.62, (j / u) * 0.62, tr.seed);
        const b = vnoise((i / u) * 0.62 + 0.55, (j / u) * 0.62 + 0.55, tr.seed);
        lit = lit * 0.6 + (a - b) * 1.9 + 0.12;
      }
      lit = clamp(lit + 0.22 - (k > 0.86 ? 0.22 : 0), 0, 1);
      if (lit < 0.5) mixInto(SEG_C, T[0], T[1], lit * 2);
      else mixInto(SEG_C, T[1], T[2], (lit - 0.5) * 1.5);
      SEG_C[0] *= tr.tone;
      SEG_C[1] *= tr.tone;
      SEG_C[2] *= tr.tone;
      lay(i, j, SEG_C, 1);
      if (i >= 0 && j >= 0 && i < st.cols && j < st.rows) st.own[j * st.cols + i] = q;
    }
  }
}

function drawRiver(st, t) {
  const H = 5 * R.u;
  for (let i = 0; i < st.cols; i++) {
    const m = riverAt(st, i + 0.5);
    for (let j = Math.floor(m - H); j < m + H; j++) {
      if (j < 0 || j >= st.rows || st.own[j * st.cols + i] >= 0) continue;
      const d = (j - m) / H;
      const n = vnoise((i / R.u) * 0.16 - t * 0.7, d * 4 + 9, 31);
      const glow = Math.exp(-sq((i - st.moonAt) / (26 * st.k)));
      const a = smooth(0.62 - 0.26 * glow, 0.86 - 0.12 * glow, n) * (1 - d * d) * (0.45 + 0.5 * glow);
      if (a > 0.02) paint(i, j, RIVER_HI, a);
    }
  }
}

const TREE_C = [0, 0, 0];

function drawCrown(st, tr, t, dt) {
  const { f, char } = forestFire(tr, t);
  if (f <= 0 && char <= 0) return;
  const cells = tr.cells;
  const b = st.base;
  const W = st.cols;
  const u = R.u;
  for (let q = 0; q < cells.length; q++) {
    const k = cells[q];
    const i = k % W;
    const j = (k / W) | 0;
    TREE_C[0] = b[k * 3];
    TREE_C[1] = b[k * 3 + 1];
    TREE_C[2] = b[k * 3 + 2];
    let c = mixInto(TREE_C, TREE_C, CHAR, Math.max(char * 0.92, f * 0.7));
    if (f > 0) {
      // tongues of flame rolling up through charring branches
      const x = i / u;
      const y = j / u;
      const d = hypot2(i + 0.5 - tr.x, j + 0.5 - tr.y) / tr.r;
      const n = 0.62 * vnoise(x * 0.75 - t * 1.6, y * 0.75 + t * 2.6, tr.seed) + 0.38 * vnoise(x * 1.7, y * 1.7 + t * 5, tr.seed + 1);
      const heat = n * f * (1.32 - 0.5 * d);
      if (heat > 0.8) c = FOREST_FIRE[0];
      else if (heat > 0.66) c = FOREST_FIRE[1];
      else if (heat > 0.52) c = mixInto(TREE_C, FOREST_FIRE[2], FOREST_FIRE[1], (heat - 0.52) * 7);
      else if (heat > 0.4) c = mixInto(TREE_C, FOREST_FIRE[3], FOREST_FIRE[2], (heat - 0.4) * 8);
      else if (heat > 0.3) c = mixInto(TREE_C, TREE_C, FOREST_FIRE[3], (heat - 0.3) * 8);
    }
    paint(i, j, c, 1);
  }
  if (f <= 0) return;
  // the glow on everything around it
  halo(tr.x, tr.y, tr.r + 3 * u, FIRE_GLOW, 0.2 * f * (0.8 + 0.2 * Math.sin(t * 7 + tr.seed)));
  for (let q = 0; q < 4 * f; q++) {
    const ang = hash2(q, (t * 6) | 0, tr.seed) * TAU;
    const d = hash2(q + 9, (t * 6) | 0, tr.seed) * tr.r * 0.8;
    ink(tr.x + Math.cos(ang) * d, tr.y + Math.sin(ang) * d, FLAME_CHARS[(hash2(q, (t * 9) | 0, 3) * FLAME_CHARS.length) | 0], FOREST_FIRE[q % 3 === 0 ? 0 : 1], 0.95);
  }
  // embers and smoke drifting off
  if (Math.random() < dt * 2.2 * f) spark((tr.x + rand(-0.6, 0.6) * tr.r) * R.cell, (tr.y + rand(-0.6, 0.6) * tr.r) * R.cell, { vx: rand(-14, 14) * R.dpr, vy: -rand(8, 26) * R.dpr, wob: 10 * R.dpr, drag: 0.7, life: rand(1.5, 3), ch: pick(EMBER_CHARS), c: EMBER, a: 0.9, front: false });
  if (Math.random() < dt * 0.8 * f) spark(tr.x * R.cell, tr.y * R.cell, { vx: rand(4, 14) * R.dpr, vy: -rand(4, 12) * R.dpr, wob: 6 * R.dpr, drag: 0.85, life: rand(2.5, 4), ch: "oO°", c: SMOKE, a: 0.4, front: false });
  // the fire spreads to the neighbouring crowns
  if (!tr.spread && t - tr.at > 1.4) {
    tr.spread = true;
    for (const o of st.trees) {
      if (o === tr || o.at >= 0) continue;
      if (Math.hypot(o.x - tr.x, o.y - tr.y) < tr.r + o.r + 3 * u) o.at = t + rand(0.4, 2.2);
    }
  }
}

// the dragon scene's tree under a point, the crown on top first
function forestTreeAt(x, y) {
  const s = scenes.find((q) => q.id === "dragons" && !q.leaving && q.st && q.st.trees);
  if (!s) return null;
  const ci = x / R.cell;
  const cj = y / R.cell;
  for (let q = s.st.trees.length - 1; q >= 0; q--) {
    const tr = s.st.trees[q];
    if (Math.hypot(ci - tr.x, cj - tr.y) < tr.r * 0.95) return { tr, st: s.st };
  }
  return null;
}

const RUNE = [60, 170, 255];

const RUNE_HI = [206, 246, 255];

const WOOD_SHADE = [0, 3, 8];

const MOON_FOG = [104, 150, 196];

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
  dragons: {
    init(st) {
      makeForest(st);
      st.embers = [];
    },
    under(st, t, dt) {
      drawBase(st);
      drawRiver(st, t);
      const k = st.k;
      const W = st.cols;
      // the cold fire on the altar, breathing over the stones around it
      const c = st.ring;
      const f = 0.8 + 0.12 * Math.sin(t * 2.3) + 0.08 * Math.sin(t * 5.9);
      halo(c.x, c.y, c.r * 1.7, RUNE, 0.34 * f);
      halo(c.x, c.y, c.r * 0.6, RUNE_HI, 0.5 * f);
      for (let q = 0; q < 26; q++) {
        const p = (t * 0.7 + hash2(q, 3, 5)) % 1;
        const a = hash2(q, 4, 5) * TAU + t * 0.6;
        const r = (1 - p) * 1.9 * k;
        paint(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r - p * 3.4 * k, p < 0.4 ? RUNE_HI : RUNE, 1 - p);
      }
      for (const s of c.stones) if (Math.sin(t * 0.7 - s.a * 2) > 0.2) paint(s.x, s.y, RUNE_HI, 0.75 * Math.sin(t * 0.7 - s.a * 2));
      for (const tr of st.trees) if (tr.at >= 0) drawCrown(st, tr, t, dt);
      // the dragons' shadows sliding over the canopy
      for (const e of entities) {
        if (e.A.id !== "dragons") continue;
        const z = scaleFor(e);
        const ox = 7 * z;
        const oy = 10 * z;
        const at = (u, v) => {
          const p = spritePoint(e, u, v, DRAGON_PT);
          p.x = p.x / R.cell + ox;
          p.y = p.y / R.cell + oy;
          return p;
        };
        const a = 0.42 * e.fade;
        let p = at(11, 0);
        let px = p.x;
        let py = p.y;
        for (let q = 1; q < 9; q++) {
          p = at(11 - q * 3.4, 0);
          const w = [0.9, 0.9, 1.7, 2.2, 1.9, 1.2, 0.9, 0.7, 0.5][q] * z;
          seg(px, py, p.x, p.y, w, w, WOOD_SHADE, WOOD_SHADE, a);
          px = p.x;
          py = p.y;
        }
        const sp = 11 * (0.4 + 0.6 * Math.abs(e.spread ?? 1));
        for (const s of [-1, 1]) for (let q = 1; q < 7; q++) {
          p = at(1.5 - q * 0.45, (s * sp * q) / 7);
          disc(p.x, p.y, (4.4 - q * 0.4) * z, (4.4 - q * 0.4) * z, WOOD_SHADE, a * 0.62);
        }
      }
      // fog drifting between the crowns; it thins out over the fire
      dappleTick(st, t * 1.6, 30 * k / R.u, 0.47, 0.82, 979);
      for (let j = 0; j < st.rows; j++) for (let i = 0; i < W; i++) {
        const d = dappleAt(st, i, j);
        if (d < 0.05) continue;
        const own = st.own[j * W + i];
        const h = own >= 0 ? st.trees[own].r / (5.6 * R.u) : 0; // tall trees stand clear of it
        const a = d * d * (0.36 - 0.24 * h);
        if (a > 0.02) paint(i, j, MOON_FOG, a);
      }
    },
  },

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
current = "dragons";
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
