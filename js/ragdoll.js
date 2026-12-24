// Verlet ragdolls for the stick figures.
// While a fighter is alive the ragdoll is loosely pulled toward an animated
// pose, so limbs trail, swing, and flop when hit. When a fighter dies the
// pull is released and the body tumbles under gravity and bounces off platforms.
import { W, H } from "./maps.js";

// Point order.
export const HEAD = 0, NECK = 1, HIP = 2;
export const LEL = 3, LH = 4, REL = 5, RH = 6;
export const LKN = 7, LF = 8, RKN = 9, RF = 10;
const N = 11;

const BONES = [
  [NECK, HEAD, 14],
  [HIP, NECK, 23],
  [NECK, LEL, 12], [LEL, LH, 12],
  [NECK, REL, 12], [REL, RH, 12],
  [HIP, LKN, 13], [LKN, LF, 13],
  [HIP, RKN, 13], [RKN, RF, 13],
];

const G = 2100;

function pt(x, y) {
  return { x, y, px: x, py: y };
}

// Animated pose in world space, feet at (f.x, f.y).
export function poseFor(f) {
  const walking = Math.abs(f.vx) > 30 && f.grounded;
  const ph = walking ? f.walk : 0;
  const air = !f.grounded;
  const lean = Math.max(-5, Math.min(5, f.vx / 70));
  const dir = Math.cos(f.aim) >= 0 ? 1 : -1;
  const x = f.x, y = f.y;
  const hip = [x, y - 25];
  const neck = [x + lean, y - 48];
  const head = [x + lean * 1.3, y - 61];
  let lk, lf, rk, rf;
  if (air) {
    lk = [x - 9, y - 13]; lf = [x - 4, y - 3];
    rk = [x + 10, y - 14]; rf = [x + 15, y - 7];
  } else {
    const sw = Math.sin(ph) * 11;
    const lift = walking ? Math.max(0, Math.cos(ph)) * 5 : 0;
    const lift2 = walking ? Math.max(0, -Math.cos(ph)) * 5 : 0;
    lk = [x - 6 - sw * 0.5, y - 12 - lift * 0.5]; lf = [x - 8 - sw, y - lift];
    rk = [x + 6 + sw * 0.5, y - 12 - lift2 * 0.5]; rf = [x + 8 + sw, y - lift2];
  }
  const aim = f.aim;
  const sx = neck[0], sy = neck[1] + 2;
  let le, lh, re, rh;
  const melee = !f.weapon || f.weapon === "sword" || f.weapon === "hammer";
  if (f.swing > 0 && melee) {
    const t = 1 - Math.min(1, f.swing / 0.2);
    const a = -1.6 + t * 2.4;
    const hx = sx + Math.cos(a) * 24 * dir;
    const hy = sy + Math.sin(a) * 24;
    lh = [hx, hy]; le = [(sx + hx) / 2, (sy + hy) / 2 + 3];
    rh = [sx - dir * 12, sy + 19]; re = [sx - dir * 7, sy + 10];
  } else if (f.weapon) {
    const hx = sx + Math.cos(aim) * 21;
    const hy = sy + Math.sin(aim) * 21;
    lh = [hx, hy]; le = [(sx + hx) / 2 - Math.sin(aim) * 3, (sy + hy) / 2 + Math.cos(aim) * 3 + 2];
    const hx2 = sx + Math.cos(aim) * 17 - Math.sin(aim) * 4 * dir;
    const hy2 = sy + Math.sin(aim) * 17 + Math.cos(aim) * 4 * dir;
    rh = [hx2, hy2]; re = [(sx + hx2) / 2, (sy + hy2) / 2 + 4];
  } else {
    const hx = sx + Math.cos(aim) * 21;
    const hy = sy + Math.sin(aim) * 21;
    lh = [hx, hy]; le = [(sx + hx) / 2, (sy + hy) / 2 + 3];
    const swingArm = walking ? Math.sin(ph) * 8 : 0;
    rh = [sx - dir * 11 + swingArm, sy + 19]; re = [sx - dir * 7 + swingArm * 0.5, sy + 10];
  }
  const out = [];
  out[HEAD] = head; out[NECK] = neck; out[HIP] = hip;
  out[LEL] = le; out[LH] = lh; out[REL] = re; out[RH] = rh;
  out[LKN] = lk; out[LF] = lf; out[RKN] = rk; out[RF] = rf;
  return out;
}

export function makeRagdoll(f) {
  const pose = poseFor(f);
  return { p: pose.map(([x, y]) => pt(x, y)), loose: 0, dead: false };
}

function solveBone(a, b, rest, stiff = 1) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.0001;
  const diff = ((d - rest) / d) * 0.5 * stiff;
  a.x += dx * diff; a.y += dy * diff;
  b.x -= dx * diff; b.y -= dy * diff;
}

// Keep a joint bent the natural way a little, and stop limbs folding through the body.
function minDist(a, b, rest) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.0001;
  if (d >= rest) return;
  const diff = ((d - rest) / d) * 0.5;
  a.x += dx * diff; a.y += dy * diff;
  b.x -= dx * diff; b.y -= dy * diff;
}

function collidePoint(p, rects, radius, bounce, friction) {
  for (const r of rects) {
    if (p.x < r.x - radius || p.x > r.x + r.w + radius || p.y < r.y - radius || p.y > r.y + r.h + radius) continue;
    const cx = Math.max(r.x, Math.min(p.x, r.x + r.w));
    const cy = Math.max(r.y, Math.min(p.y, r.y + r.h));
    let dx = p.x - cx, dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    if (d > radius) continue;
    if (d > 0.001) {
      const push = radius - d;
      p.x += (dx / d) * push;
      p.y += (dy / d) * push;
      // kill velocity into the surface, keep some bounce
      const vx = p.x - p.px, vy = p.y - p.py;
      const nx = dx / d, ny = dy / d;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        p.px = p.x + (vx - vn * nx) * (1 - friction) - vn * nx * bounce;
        p.py = p.y + (vy - vn * ny) * (1 - friction) - vn * ny * bounce;
      }
    } else {
      // center inside: push out the nearest face
      const left = p.x - r.x, right = r.x + r.w - p.x, top = p.y - r.y, bottom = r.y + r.h - p.y;
      const m = Math.min(left, right, top, bottom);
      if (m === top) p.y = r.y - radius;
      else if (m === left) p.x = r.x - radius;
      else if (m === right) p.x = r.x + r.w + radius;
      else p.y = r.y + r.h + radius;
    }
  }
}

export function hitRagdoll(f, kx, ky) {
  if (!f.rag) return;
  f.rag.loose = Math.min(1, f.rag.loose + 0.45 + Math.hypot(kx, ky) / 1400);
  const s = 1 / 60;
  for (const p of f.rag.p) {
    p.px -= kx * s * (0.6 + Math.random() * 0.3);
    p.py -= ky * s * (0.6 + Math.random() * 0.3);
  }
  // whip the head and arms extra so hits look floppy
  for (const i of [HEAD, LH, RH]) {
    f.rag.p[i].px -= kx * s * 0.6;
    f.rag.p[i].py -= (ky - 120) * s * 0.6;
  }
}

export function killRagdoll(f, kx = 0, ky = -200) {
  if (!f.rag) f.rag = makeRagdoll(f);
  f.rag.dead = true;
  const s = 1 / 60;
  const spin = (Math.random() - 0.5) * 500;
  f.rag.p.forEach((p, i) => {
    p.px -= (kx * 0.55 + f.vx * 0.8) * s;
    p.py -= (ky * 0.55 + f.vy * 0.5 - 150) * s;
    if (i === HEAD || i === LH || i === RH) p.px -= spin * s;
    if (i === LF || i === RF) p.px += spin * s;
  });
}

export function stepRagdoll(f, rects, dt) {
  if (!f.rag) f.rag = makeRagdoll(f);
  const rag = f.rag;
  if (rag.gone) return;
  const steps = 2;
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    const dead = !f.alive || rag.dead;
    rag.loose = Math.max(0, rag.loose - h * 1.6);
    const pose = dead ? null : poseFor(f);
    for (let i = 0; i < N; i++) {
      const p = rag.p[i];
      let vx = (p.x - p.px) * (dead ? 0.992 : 0.86);
      let vy = (p.y - p.py) * (dead ? 0.992 : 0.86);
      const maxV = 40;
      vx = Math.max(-maxV, Math.min(maxV, vx));
      vy = Math.max(-maxV, Math.min(maxV, vy));
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + G * h * h * (dead ? 1 : 0.55);
    }
    if (!dead) {
      // Pull toward the animated pose. Loose bodies (just hit) follow weakly and flop.
      const base = 0.32 * (1 - rag.loose * 0.85);
      const limb = 0.2 * (1 - rag.loose * 0.9);
      for (let i = 0; i < N; i++) {
        const p = rag.p[i];
        let k = i === HIP || i === NECK ? base * 1.5 : i === HEAD ? base : limb;
        if (i === LF || i === RF) k = limb * (f.grounded ? 1.3 : 0.7);
        p.x += (pose[i][0] - p.x) * k;
        p.y += (pose[i][1] - p.y) * k;
      }
      // Anchor the hips to the body so the figure never drifts from its collision box.
      const hip = rag.p[HIP];
      hip.x += (pose[HIP][0] - hip.x) * 0.6;
      hip.y += (pose[HIP][1] - hip.y) * 0.6;
    }
    for (let it = 0; it < 6; it++) {
      for (const [a, b, rest] of BONES) solveBone(rag.p[a], rag.p[b], rest);
      // keep head from sinking into the torso
      minDist(rag.p[HEAD], rag.p[HIP], 30);
      if (dead) {
        // corpses sprawl instead of balling up: limbs stay out away from the torso
        minDist(rag.p[LF], rag.p[NECK], 30);
        minDist(rag.p[RF], rag.p[NECK], 30);
        minDist(rag.p[LF], rag.p[HEAD], 26);
        minDist(rag.p[RF], rag.p[HEAD], 26);
        minDist(rag.p[LH], rag.p[HIP], 18);
        minDist(rag.p[RH], rag.p[HIP], 18);
        minDist(rag.p[LF], rag.p[RF], 10);
        minDist(rag.p[LH], rag.p[RH], 8);
      }
      if (dead) {
        for (const p of rag.p) collidePoint(p, rects, p === rag.p[HEAD] ? 11 : 3.5, 0.25, 0.35);
      } else if (f.grounded) {
        // feet don't sink through the floor
        for (const i of [LF, RF, LKN, RKN]) {
          const p = rag.p[i];
          if (p.y > f.y - 1) {
            p.y = f.y - 1;
            p.py = p.y + (p.py - p.y) * 0.3;
          }
        }
      }
    }
    if (dead) {
      for (const p of rag.p) collidePoint(p, rects, p === rag.p[HEAD] ? 11 : 3.5, 0.2, 0.4);
    }
  }
  // Drop corpses that fell out of the world.
  if (!f.alive && rag.p[HIP].y > H + 200) rag.gone = true;
  void W;
}

export function packRagdoll(f) {
  if (!f.rag) return 0;
  const out = [];
  for (const p of f.rag.p) out.push(Math.round(p.x), Math.round(p.y));
  return out;
}

export function unpackRagdoll(f, arr) {
  if (!arr || !arr.length) return;
  if (!f.rag) f.rag = { p: [], loose: 0, dead: !f.alive };
  for (let i = 0; i < N; i++) {
    const x = arr[i * 2], y = arr[i * 2 + 1];
    const p = f.rag.p[i];
    if (p) { p.x = x; p.y = y; }
    else f.rag.p[i] = pt(x, y);
  }
  f.rag.dead = !f.alive;
}
