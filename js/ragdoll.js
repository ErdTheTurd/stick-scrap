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
  const unarmed = !f.weapon;
  if (unarmed && (f.charging || (f.swing > 0 && f.punchKind != null))) {
    const kind = f.charging ? (f.charge < 0.2 ? 0 : f.charge < 0.45 ? 1 : f.charge < 0.75 ? 2 : 3) : f.punchKind;
    const striking = !f.charging && f.swing > 0;
    // Default arms hang, then the charged body part winds back and strikes forward.
    lh = [sx + dir * 8, sy + 16]; le = [sx + dir * 2, sy + 9];
    rh = [sx - dir * 10, sy + 18]; re = [sx - dir * 6, sy + 10];
    if (kind === 0) {
      // Headbutt: head pulls back, then drives forward.
      if (striking) { head[0] += dir * 36; head[1] += 10; neck[0] += dir * 20; hip[0] += dir * 6; }
      else { head[0] -= dir * 26; head[1] += 8; neck[0] -= dir * 14; hip[0] -= dir * 4; }
    } else if (kind === 1) {
      // Hand punch: fist cocks back beside the head, then reaches straight out.
      if (striking) { lh = [sx + dir * 48, sy - 2]; le = [sx + dir * 26, sy]; rh = [sx - dir * 16, sy + 14]; }
      else { lh = [sx - dir * 30, sy - 10]; le = [sx - dir * 16, sy - 4]; rh = [sx + dir * 8, sy + 16]; }
    } else if (kind === 2) {
      // Belly strike: torso folds back, then slams forward from the stomach.
      if (striking) {
        hip[0] += dir * 24; neck[0] += dir * 32; head[0] += dir * 28; head[1] += 8;
        lh = [sx + dir * 16, sy + 22]; rh = [sx + dir * 6, sy + 24];
        le = [sx + dir * 8, sy + 14]; re = [sx + dir * 2, sy + 14];
      } else {
        neck[0] -= dir * 24; head[0] -= dir * 30; hip[0] -= dir * 10;
        lh = [sx - dir * 4, sy + 24]; rh = [sx - dir * 16, sy + 22];
        le = [sx - dir * 2, sy + 14]; re = [sx - dir * 10, sy + 13];
        lk = [x - dir * 12, y - 16]; rk = [x + dir * 10, y - 14];
      }
    } else {
      // Leg kick: knee lifts back, then the foot snaps forward.
      if (striking) {
        rk = [x + dir * 28, y - 28]; rf = [x + dir * 56, y - 30];
        lk = [x - dir * 10, y - 12]; lf = [x - dir * 16, y];
        neck[0] -= dir * 12; head[0] -= dir * 14;
      } else {
        rk = [x - dir * 8, y - 40]; rf = [x - dir * 32, y - 38];
        lk = [x + dir * 2, y - 12]; lf = [x + dir * 4, y];
        neck[0] += dir * 8; head[0] += dir * 6;
      }
    }
  } else if (f.swing > 0 && melee) {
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


function distToSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const qx = a.x + dx * t, qy = a.y + dy * t;
  return { d: Math.hypot(p.x - qx, p.y - qy), qx, qy, dx, dy };
}

// Push a limb off the torso so a corpse keeps a readable stick shape.
function pushOffTorso(p, a, b, minD, side) {
  const hit = distToSeg(p, a, b);
  if (hit.d >= minD) return;
  let nx, ny;
  if (hit.d > 0.4) {
    nx = (p.x - hit.qx) / hit.d;
    ny = (p.y - hit.qy) / hit.d;
  } else {
    const len = Math.hypot(hit.dx, hit.dy) || 1;
    nx = (-hit.dy / len) * side;
    ny = (hit.dx / len) * side;
  }
  const push = minD - hit.d;
  p.x += nx * push;
  p.y += ny * push;
  // Move the previous position too, otherwise the correction becomes launch speed.
  p.px += nx * push;
  p.py += ny * push;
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
      // Inside the platform: leave through the face the point came from, so a corpse
      // resting on top cannot sink through and get pushed out the bottom.
      if (p.py <= r.y + 1) p.y = r.y - radius;
      else if (p.py >= r.y + r.h - 1) p.y = r.y + r.h + radius;
      else if (p.px <= r.x + 1) p.x = r.x - radius;
      else if (p.px >= r.x + r.w - 1) p.x = r.x + r.w + radius;
      else {
        const left = p.x - r.x, right = r.x + r.w - p.x, top = p.y - r.y, bottom = r.y + r.h - p.y;
        const m = Math.min(left, right, top, bottom);
        if (m === top) p.y = r.y - radius;
        else if (m === left) p.x = r.x - radius;
        else if (m === right) p.x = r.x + r.w + radius;
        else p.y = r.y + r.h + radius;
      }
      p.py = p.y;
    }
  }
}

export function hitRagdoll(f, kx, ky) {
  if (!f.rag) return;
  f.rag.loose = Math.min(1, f.rag.loose + 0.95 + Math.hypot(kx, ky) / 900);
  const s = 1 / 60;
  // The torso takes the hit; limbs lag behind, which is what makes the body flop.
  for (const i of [HIP, NECK, HEAD]) {
    f.rag.p[i].px -= kx * s * 0.85;
    f.rag.p[i].py -= ky * s * 0.85;
  }
  for (const i of [LEL, LH, REL, RH, LKN, LF, RKN, RF]) {
    f.rag.p[i].px += kx * s * 0.7;
    f.rag.p[i].py += ky * s * 0.45;
  }
  f.rag.p[HEAD].px -= kx * s * 0.45;
  f.rag.p[HEAD].py -= (ky - 80) * s * 0.35;
}

export function killRagdoll(f, kx = 0, ky = -200) {
  if (!f.rag) f.rag = makeRagdoll(f);
  f.rag.dead = true;
  const s = 1 / 60;
  const spin = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 160);
  f.rag.p.forEach((p, i) => {
    p.px -= (kx * 0.42 + f.vx * 0.55) * s;
    p.py -= (ky * 0.4 + f.vy * 0.4 - 40) * s;
    // Spin around the hips so the corpse tumbles instead of sliding as a stiff shape.
    const rx = p.x - f.rag.p[HIP].x;
    const ry = p.y - f.rag.p[HIP].y;
    p.px += ry * spin * s * 0.012;
    p.py -= rx * spin * s * 0.012;
    if (i === HEAD) p.py -= 40 * s;
  });
}

function bendSide(a, j, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const cross = dx * (j.y - a.y) - dy * (j.x - a.x);
  return cross >= 0 ? 1 : -1;
}

// Keep a knee or elbow bent toward its natural side, and not folded flat.
function keepBend(a, j, b, sign, minSide) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 0.0001;
  const cross = dx * (j.y - a.y) - dy * (j.x - a.x);
  const side = cross / len;
  if (side * sign >= minSide) return;
  const nx = -dy / len, ny = dx / len;
  const push = (minSide - side * sign) * sign;
  j.x += nx * push;
  j.y += ny * push;
}


function floorUnder(x, y, rects) {
  let best = null;
  for (const r of rects) {
    if (x < r.x - 8 || x > r.x + r.w + 8) continue;
    if (r.y < y - 18) continue;
    if (best == null || r.y < best) best = r.y;
  }
  return best;
}

function nudge(p, tx, ty, k) {
  const dx = (tx - p.x) * k;
  const dy = (ty - p.y) * k;
  p.x += dx; p.y += dy;
  p.px += dx; p.py += dy;
}

// Once a corpse has landed and slowed down, ease it into a loose sprawl
// so the head, arms, and legs stay readable instead of piling into a lump.
function sprawlIfResting(rag, rects) {
  const hip = rag.p[HIP];
  const speed = rag.hipWas ? Math.hypot(hip.x - rag.hipWas.x, hip.y - rag.hipWas.y) : 0;
  rag.hipWas = { x: hip.x, y: hip.y };
  // Only settle when the hips are actually over a floor, not beside a wall.
  let floor = null;
  let host = null;
  for (const r of rects) {
    if (hip.x < r.x + 6 || hip.x > r.x + r.w - 6) continue;
    if (r.y < hip.y - 16) continue;
    if (floor == null || r.y < floor) { floor = r.y; host = r; }
  }
  if (floor == null || hip.y < floor - 46 || hip.y > floor + 8) {
    rag.rest = 0;
    return;
  }
  if (speed > 1.6 && (rag.rest || 0) < 0.25) return;
  rag.rest = Math.min(1, (rag.rest || 0) + 0.045);
  const k = 0.34 * rag.rest;
  const dir = rag.p[HEAD].x >= hip.x ? 1 : -1;
  const base = floor - 4;
  // Lie the torso down, and spread the arms and legs so the corpse still reads as a stick figure.
  nudge(hip, hip.x, base - 5, k);
  nudge(rag.p[NECK], hip.x + dir * 22, base - 10, k);
  nudge(rag.p[HEAD], hip.x + dir * 36, base - 12, k);
  nudge(rag.p[LEL], hip.x + dir * 4, base - 22, k);
  nudge(rag.p[LH], hip.x - dir * 8, base - 34, k);
  nudge(rag.p[REL], hip.x + dir * 18, base - 20, k);
  nudge(rag.p[RH], hip.x + dir * 30, base - 30, k);
  nudge(rag.p[LKN], hip.x - dir * 16, base - 7, k);
  nudge(rag.p[LF], hip.x - dir * 30, base - 4, k);
  nudge(rag.p[RKN], hip.x - dir * 10, base - 20, k);
  nudge(rag.p[RF], hip.x - dir * 22, base - 32, k);
  // Kill leftover slide once the body is settling.
  if (rag.rest > 0.4) {
    for (const p of rag.p) {
      p.px += (p.x - p.px) * 0.18;
    }
  }
  void host;
}

function collidePlank(pt, plank, radius) {
  const c = Math.cos(plank.ang), s = Math.sin(plank.ang);
  const dx = pt.x - plank.cx, dy = pt.y - plank.cy;
  let along = dx * c + dy * s;
  let norm = -dx * s + dy * c;
  const halfL = plank.len / 2;
  const halfT = 8;
  const ca = Math.max(-halfL, Math.min(along, halfL));
  const cn = Math.max(-halfT, Math.min(norm, halfT));
  let ox = along - ca, oy = norm - cn;
  const d = Math.hypot(ox, oy);
  if (d > radius) return;
  if (d > 0.001) {
    const push = radius - d;
    along += (ox / d) * push;
    norm += (oy / d) * push;
  } else {
    // Inside: leave through the nearer face, preferring the top if it came from above.
    const prevAlong = (pt.px - plank.cx) * c + (pt.py - plank.cy) * s;
    const prevNorm = -(pt.px - plank.cx) * s + (pt.py - plank.cy) * c;
    if (prevNorm <= -halfT + 1 || Math.abs(norm) < halfT - Math.abs(along) ) {
      if (prevNorm < 0) norm = -halfT - radius;
      else if (prevNorm > 0) norm = halfT + radius;
      else norm = norm < 0 ? -halfT - radius : halfT + radius;
    } else {
      along = along < 0 ? -halfL - radius : halfL + radius;
    }
    void prevAlong;
  }
  pt.x = plank.cx + along * c - norm * s;
  pt.y = plank.cy + along * s + norm * c;
  const vx = pt.x - pt.px, vy = pt.y - pt.py;
  // damp
  pt.px = pt.x - vx * 0.45;
  pt.py = pt.y - vy * 0.35;
}

export function stepRagdoll(f, rects, dt, planks = []) {
  if (!f.rag) f.rag = makeRagdoll(f);
  const rag = f.rag;
  if (rag.gone) return;
  if (!rag.bends) {
    rag.bends = {
      lel: bendSide(rag.p[NECK], rag.p[LEL], rag.p[LH]) || 1,
      rel: bendSide(rag.p[NECK], rag.p[REL], rag.p[RH]) || 1,
      lkn: bendSide(rag.p[HIP], rag.p[LKN], rag.p[LF]) || 1,
      rkn: bendSide(rag.p[HIP], rag.p[RKN], rag.p[RF]) || 1,
    };
  }
  const steps = 3;
  const h = Math.min(dt, 0.033) / steps;
  for (let s = 0; s < steps; s++) {
    const dead = !f.alive || rag.dead;
    rag.loose = Math.max(0, rag.loose - h * 0.38);
    const pose = dead ? null : poseFor(f);
    for (let i = 0; i < N; i++) {
      const p = rag.p[i];
      const damp = dead ? 0.985 : 0.965;
      let vx = (p.x - p.px) * damp;
      let vy = (p.y - p.py) * damp;
      const maxV = dead ? 28 : 22;
      vx = Math.max(-maxV, Math.min(maxV, vx));
      vy = Math.max(-maxV, Math.min(maxV, vy));
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + G * h * h * (dead ? 1 : 0.35);
    }
    if (!dead) {
      // Limbs follow loosely so running and hits swing them; the torso stays with the body.
      const follow = 1 - rag.loose * 0.82;
      for (let i = 0; i < N; i++) {
        const p = rag.p[i];
        let k = 0.10 * follow;
        if ((f.charging || f.swing > 0) && !f.weapon) k = Math.max(k, 0.72);
        if (i === HIP) k = 0.55;
        else if (i === NECK) k = 0.38 * follow + 0.08;
        else if (i === HEAD) k = 0.12 * follow;
        else if (i === LF || i === RF) k = (f.grounded ? 0.18 : 0.08) * follow;
        p.x += (pose[i][0] - p.x) * k;
        p.y += (pose[i][1] - p.y) * k;
      }
      const hip = rag.p[HIP];
      hip.x += (pose[HIP][0] - hip.x) * 0.72;
      hip.y += (pose[HIP][1] - hip.y) * 0.72;
    }
    for (let it = 0; it < 8; it++) {
      for (const [a, b, rest] of BONES) solveBone(rag.p[a], rag.p[b], rest, a === HIP && b === NECK ? 1 : 0.92);
      minDist(rag.p[HEAD], rag.p[HIP], 32);
      minDist(rag.p[LH], rag.p[RH], 6);
      keepBend(rag.p[NECK], rag.p[LEL], rag.p[LH], rag.bends.lel, dead ? 4 : 1.2);
      keepBend(rag.p[NECK], rag.p[REL], rag.p[RH], rag.bends.rel, dead ? 4 : 1.2);
      keepBend(rag.p[HIP], rag.p[LKN], rag.p[LF], rag.bends.lkn, dead ? 5 : 1.6);
      keepBend(rag.p[HIP], rag.p[RKN], rag.p[RF], rag.bends.rkn, dead ? 5 : 1.6);
      if (dead) {
        // Keep arms and legs from folding shut, so a corpse stays a loose body
        // instead of collapsing into a ball.
        minDist(rag.p[NECK], rag.p[LH], 20);
        minDist(rag.p[NECK], rag.p[RH], 20);
        minDist(rag.p[HIP], rag.p[LF], 22);
        minDist(rag.p[HIP], rag.p[RF], 22);
        minDist(rag.p[LF], rag.p[RF], 18);
        minDist(rag.p[LH], rag.p[RH], 16);
        minDist(rag.p[LF], rag.p[HEAD], 26);
        minDist(rag.p[RF], rag.p[HEAD], 26);
        minDist(rag.p[LH], rag.p[HIP], 14);
        minDist(rag.p[RH], rag.p[HIP], 14);
        pushOffTorso(rag.p[LH], rag.p[HIP], rag.p[NECK], 16, 1);
        pushOffTorso(rag.p[RH], rag.p[HIP], rag.p[NECK], 16, -1);
        pushOffTorso(rag.p[LEL], rag.p[HIP], rag.p[NECK], 10, 1);
        pushOffTorso(rag.p[REL], rag.p[HIP], rag.p[NECK], 10, -1);
        pushOffTorso(rag.p[LF], rag.p[HIP], rag.p[NECK], 18, 1);
        pushOffTorso(rag.p[RF], rag.p[HIP], rag.p[NECK], 18, -1);
        pushOffTorso(rag.p[LKN], rag.p[HIP], rag.p[NECK], 11, 1);
        pushOffTorso(rag.p[RKN], rag.p[HIP], rag.p[NECK], 11, -1);
        // Don't let the head fold down onto the hips.
        minDist(rag.p[HEAD], rag.p[HIP], 34);
        for (const p of rag.p) {
          collidePoint(p, rects, p === rag.p[HEAD] ? 12 : 4, 0.18, 0.45);
          for (const plank of planks) collidePlank(p, plank, p === rag.p[HEAD] ? 12 : 5);
        }
      } else if (f.grounded) {
        for (const i of [LF, RF]) {
          const p = rag.p[i];
          if (p.y > f.y - 1) {
            p.y = f.y - 1;
            p.py = p.y + (p.py - p.y) * 0.45;
          }
        }
      }
    }
    if (dead) sprawlIfResting(rag, rects);
  }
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
