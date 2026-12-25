// Verlet ragdolls for the stick figures.
// While a fighter is alive the ragdoll is loosely pulled toward an animated
// pose, so limbs trail, swing, and flop when hit. When a fighter dies the
// pull is released and the body tumbles under gravity and bounces off platforms.
//
// Bodies have mass: heavy hips/torso carry momentum, light hands and feet lag
// and swing. Corpses settle by physics (friction + sag), not by snapping into
// a fixed lying pose.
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

// Relative masses. Heavier points resist constraint pulls and keep more inertia.
const MASS = [];
MASS[HEAD] = 1.35;
MASS[NECK] = 2.4;
MASS[HIP] = 3.2;
MASS[LEL] = 0.85;
MASS[LH] = 0.55;
MASS[REL] = 0.85;
MASS[RH] = 0.55;
MASS[LKN] = 0.95;
MASS[LF] = 0.65;
MASS[RKN] = 0.95;
MASS[RF] = 0.65;

const G = 2650;

function pt(x, y) {
  return { x, y, px: x, py: y, grounded: false };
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
  return { p: pose.map(([x, y]) => pt(x, y)), loose: 0, dead: false, rest: 0 };
}

function solveBone(a, b, rest, ma, mb, stiff = 1) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.0001;
  const diff = (d - rest) / d;
  const inv = 1 / ma + 1 / mb;
  const corr = (diff / inv) * stiff;
  a.x += dx * corr / ma;
  a.y += dy * corr / ma;
  b.x -= dx * corr / mb;
  b.y -= dy * corr / mb;
}

// Keep a joint bent the natural way a little, and stop limbs folding through the body.
function minDist(a, b, rest, ma = 1, mb = 1) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.0001;
  if (d >= rest) return;
  const inv = 1 / ma + 1 / mb;
  const corr = ((d - rest) / d) / inv;
  a.x += dx * corr / ma;
  a.y += dy * corr / ma;
  b.x -= dx * corr / mb;
  b.y -= dy * corr / mb;
}

function distToSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const qx = a.x + dx * t, qy = a.y + dy * t;
  return { d: Math.hypot(p.x - qx, p.y - qy), qx, qy, dx, dy };
}

// Softly push a limb off the torso so limbs don't sink into the spine.
function pushOffTorso(p, a, b, minD, side, mass = 1) {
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
  // Prefer pushing extremities sideways/out, not launching them upward.
  if (ny < -0.35) {
    nx = Math.sign(nx || side);
    ny = 0;
  }
  const push = (minD - hit.d) * (0.55 / Math.max(0.45, mass));
  p.x += nx * push;
  p.y += ny * push;
  // Move the previous position too, otherwise the correction becomes launch speed.
  p.px += nx * push;
  p.py += ny * push;
}

function collidePoint(p, rects, radius, bounce, friction) {
  p.grounded = false;
  for (const r of rects) {
    if (p.x < r.x - radius || p.x > r.x + r.w + radius || p.y < r.y - radius || p.y > r.y + r.h + radius) continue;
    const cx = Math.max(r.x, Math.min(p.x, r.x + r.w));
    const cy = Math.max(r.y, Math.min(p.y, r.y + r.h));
    let dx = p.x - cx, dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    if (d > radius) continue;
    if (d > 0.001) {
      const push = radius - d;
      const nx = dx / d, ny = dy / d;
      p.x += nx * push;
      p.y += ny * push;
      const vx = p.x - p.px, vy = p.y - p.py;
      const vn = vx * nx + vy * ny;
      // Contact on a mostly-upward face counts as ground — sticky friction, soft bounce.
      const onFloor = ny < -0.55;
      if (onFloor) p.grounded = true;
      const fr = onFloor ? Math.min(0.92, friction + 0.35) : friction;
      const bo = onFloor ? bounce * 0.35 : bounce;
      if (vn < 0) {
        const tx = vx - vn * nx;
        const ty = vy - vn * ny;
        // Floor contacts dump horizontal speed hard — heavy corpses shouldn't skate.
        // First impact (fast into the floor) kills almost all slide.
        const impact = onFloor && vn < -1.2;
        const slideKeep = onFloor ? (impact ? 0.08 : (1 - Math.min(0.97, fr + 0.25))) : (1 - fr);
        p.px = p.x - tx * slideKeep + vn * nx * (impact ? bo * 0.4 : bo);
        p.py = p.y - ty * (onFloor ? 0.05 : (1 - fr)) + vn * ny * (impact ? bo * 0.4 : bo);
      } else if (onFloor) {
        // Already resting: kill residual slide so heavy bodies stop on platforms.
        p.px = p.x - vx * 0.08;
        p.py = p.y;
      }
    } else {
      // Inside the platform: leave through the face the point came from, so a corpse
      // resting on top cannot sink through and get pushed out the bottom.
      // Prefer the top face when clearly closest, so bodies don't wedge on a lip.
      const left = p.x - r.x, right = r.x + r.w - p.x, top = p.y - r.y, bottom = r.y + r.h - p.y;
      if (p.py <= r.y + 1) {
        p.y = r.y - radius;
        p.grounded = true;
      } else if (p.py >= r.y + r.h - 1) p.y = r.y + r.h + radius;
      else if (p.px <= r.x + 1) p.x = r.x - radius;
      else if (p.px >= r.x + r.w - 1) p.x = r.x + r.w + radius;
      else {
        const m = Math.min(left, right, top, bottom);
        // Within a few px of the top lip, always exit upward — avoids corner wedge freezes.
        if (m === top || (top < 10 && top <= left + 2 && top <= right + 2)) {
          p.y = r.y - radius;
          p.grounded = true;
        } else if (m === left) p.x = r.x - radius;
        else if (m === right) p.x = r.x + r.w + radius;
        else p.y = r.y + r.h + radius;
      }
      if (p.grounded) {
        const vx = p.x - p.px;
        p.px = p.x - vx * 0.15;
        p.py = p.y;
      } else {
        p.px = p.x - (p.x - p.px) * 0.4;
        p.py = p.y;
      }
    }
  }
}

export function hitRagdoll(f, kx, ky) {
  if (!f.rag) return;
  // Brief knock-off-balance (Stick Fight style). Cap so living fighters can
  // stand back up quickly instead of staying crumpled for seconds.
  f.rag.loose = Math.min(0.92, f.rag.loose + 0.55 + Math.hypot(kx, ky) / 900);
  f.rag.rest = 0;
  const s = 1 / 60;
  // Heavy torso takes the hit; light limbs lag and whip, which reads as weight.
  for (const i of [HIP, NECK, HEAD]) {
    const inv = 1 / MASS[i];
    f.rag.p[i].px -= kx * s * 1.1 * inv;
    f.rag.p[i].py -= ky * s * 1.1 * inv;
  }
  for (const i of [LEL, LH, REL, RH, LKN, LF, RKN, RF]) {
    const inv = 1 / MASS[i];
    // Opposite lag so extremities whip behind the torso.
    f.rag.p[i].px += kx * s * 0.75 * inv;
    f.rag.p[i].py += ky * s * 0.4 * inv;
  }
  f.rag.p[HEAD].px -= kx * s * 0.7;
  f.rag.p[HEAD].py -= (ky - 160) * s * 0.5;
}

export function killRagdoll(f, kx = 0, ky = -200) {
  if (!f.rag) f.rag = makeRagdoll(f);
  f.rag.dead = true;
  f.rag.rest = 0;
  f.rag.loose = 1;
  const s = 1 / 60;
  // Mild spin — enough to tumble, not enough to rocket off platforms.
  const spin = (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 110);
  const hip = f.rag.p[HIP];
  f.rag.p.forEach((p, i) => {
    const inv = 1 / MASS[i];
    // Heavier torso keeps death knockback; extremities trail into the tumble.
    // Cap inherited run speed so corpses tumble nearby instead of skating off-stage.
    const inheritX = Math.max(-260, Math.min(260, kx * 0.45 + f.vx * 0.5));
    const inheritY = ky * 0.45 + f.vy * 0.45 - 80;
    p.px -= inheritX * s * (0.55 + 0.45 * inv);
    p.py -= inheritY * s * (0.55 + 0.45 * inv);
    const rx = p.x - hip.x;
    const ry = p.y - hip.y;
    p.px += ry * spin * s * 0.012 * inv;
    p.py -= rx * spin * s * 0.012 * inv;
    if (i === HEAD) p.py -= 55 * s;
  });
}

function bendSide(a, j, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const cross = dx * (j.y - a.y) - dy * (j.x - a.x);
  return cross >= 0 ? 1 : -1;
}

// Soft angle preference: enough to stop folding flat through the joint,
// weak enough that a corpse can lie nearly straight on the ground.
function keepBend(a, j, b, sign, minSide) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 0.0001;
  const cross = dx * (j.y - a.y) - dy * (j.x - a.x);
  const side = cross / len;
  if (side * sign >= minSide) return;
  const nx = -dy / len, ny = dx / len;
  const push = (minSide - side * sign) * sign * 0.65;
  j.x += nx * push;
  j.y += ny * push;
}

// Once a corpse has landed and slowed, gently sag airborne limbs toward the
// floor. This keeps a readable stick shape without snapping into a canned pose.
function sagIfResting(rag, rects) {
  const hip = rag.p[HIP];
  const neck = rag.p[NECK];
  const speed = rag.hipWas ? Math.hypot(hip.x - rag.hipWas.x, hip.y - rag.hipWas.y) : 0;
  rag.hipWas = { x: hip.x, y: hip.y };

  let floor = null;
  for (const r of rects) {
    if (hip.x < r.x + 4 || hip.x > r.x + r.w - 4) continue;
    if (r.y < hip.y - 20) continue;
    if (floor == null || r.y < floor) floor = r.y;
  }
  const groundedCount = rag.p.reduce((n, p) => n + (p.grounded ? 1 : 0), 0);
  const hipNearFloor = floor != null && hip.y > floor - 40 && hip.y < floor + 10;
  if (!hipNearFloor && groundedCount < 2) {
    rag.rest = Math.max(0, (rag.rest || 0) - 0.08);
    return;
  }
  if (speed > 2.4 && (rag.rest || 0) < 0.2) return;

  rag.rest = Math.min(1, (rag.rest || 0) + 0.03);
  const k = 0.14 * rag.rest;
  // Targets sit on the collide surface (floor - radius) so friction can stick.
  const base = floor != null ? floor - 6 : hip.y + 8;

  // Pull the torso down onto the floor with weight — hips first, then neck/head.
  if (hip.y < base + 1) {
    const dy = (base - hip.y) * k * 1.2;
    hip.y += dy; hip.py += dy;
  }
  if (neck.y < base + 1) {
    const dy = (base - neck.y) * k * 0.85;
    neck.y += dy; neck.py += dy;
  }
  const head = rag.p[HEAD];
  if (head.y < base + 1) {
    const dy = (base - head.y) * k * 0.7;
    head.y += dy; head.py += dy;
  }

  // Tip upright "seated" corpses over so they lie down instead of staying a heap.
  // Anchor the side-lie target once; pin the hips so constraints cannot skate.
  const upright = hip.y > base - 18 && (base - head.y) > 22;
  if (upright) {
    if (rag.tipAnchor == null) {
      rag.tipDir = Math.sign(head.x - hip.x) || 1;
      rag.tipAnchor = hip.x;
    }
    const tip = 0.16 * rag.rest;
    const headTx = rag.tipAnchor + rag.tipDir * 34;
    const headTy = base;
    const neckTx = rag.tipAnchor + rag.tipDir * 20;
    const neckTy = base;
    const hdx = (headTx - head.x) * tip;
    const hdy = (headTy - head.y) * tip;
    head.x += hdx; head.y += hdy;
    head.px += hdx; head.py += hdy;
    const ndx = (neckTx - neck.x) * tip;
    const ndy = (neckTy - neck.y) * tip;
    neck.x += ndx; neck.y += ndy;
    neck.px += ndx; neck.py += ndy;
  } else {
    rag.tipAnchor = null;
  }
  // Pin hips once resting so constraint noise cannot creep the corpse.
  if (rag.rest > 0.55) {
    if (rag.pinX == null) rag.pinX = hip.x;
    const hold = (rag.pinX - hip.x) * 0.55;
    hip.x += hold; hip.px += hold;
    neck.x += hold * 0.35; neck.px += hold * 0.35;
    head.x += hold * 0.25; head.px += hold * 0.25;
  } else {
    rag.pinX = null;
  }

  // Extremities that are still in the air sag down under their own light mass.
  // Knees/elbows get an extra tug so they don't sit peaked above a flat body.
  for (const i of [LEL, LH, REL, RH, LKN, LF, RKN, RF]) {
    const p = rag.p[i];
    if (p.grounded) continue;
    if (p.y >= base - 1) continue;
    const jointBoost = (i === LKN || i === RKN || i === LEL || i === REL) ? 1.45 : 1;
    const fall = (base - 1 - p.y) * k * (0.95 / MASS[i]) * jointBoost;
    p.y += fall;
    p.py += fall * 0.85;
  }

  // Kill leftover slide once the body is mostly down — heavy corpses stick.
  if (rag.rest > 0.35) {
    for (const p of rag.p) {
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      p.px = p.x - vx * (1 - 0.22 * rag.rest);
      p.py = p.y - vy * (1 - 0.28 * rag.rest);
    }
  }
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
    if (oy / d < -0.4 || (d < 0.01 && norm < 0)) pt.grounded = true;
  } else {
    // Inside: leave through the nearer face, preferring the top if it came from above.
    const prevNorm = -(pt.px - plank.cx) * s + (pt.py - plank.cy) * c;
    if (prevNorm <= -halfT + 1 || Math.abs(norm) < halfT - Math.abs(along)) {
      if (prevNorm < 0) { norm = -halfT - radius; pt.grounded = true; }
      else if (prevNorm > 0) norm = halfT + radius;
      else {
        norm = norm < 0 ? -halfT - radius : halfT + radius;
        if (norm < 0) pt.grounded = true;
      }
    } else {
      along = along < 0 ? -halfL - radius : halfL + radius;
    }
  }
  pt.x = plank.cx + along * c - norm * s;
  pt.y = plank.cy + along * s + norm * c;
  const vx = pt.x - pt.px, vy = pt.y - pt.py;
  // Heavy damp on planks so bodies don't ping-pong.
  const fr = pt.grounded ? 0.72 : 0.45;
  pt.px = pt.x - vx * (1 - fr);
  pt.py = pt.y - vy * (pt.grounded ? 0.15 : 0.4);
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
    // Corpses stay limp. Living fighters recover fast so controls stay readable.
    let recover = dead ? 0.12 : 1.35;
    if (!dead) {
      // Active input (run / jump / punch) snaps them upright sooner.
      if (Math.abs(f.vx) > 40 || f.charging || f.swing > 0) recover += 0.9;
      if (!f.grounded) recover += 0.55;
      // Rising from a jump / air jump: pull hard so the stick follows upward.
      if (f.vy < -120) recover += 1.1;
    }
    rag.loose = Math.max(0, rag.loose - h * recover);
    const pose = dead ? null : poseFor(f);
    for (let i = 0; i < N; i++) {
      const p = rag.p[i];
      // Dead bodies keep more momentum; light limbs damp a bit more than the torso.
      // Alive+loose: a short whip, then damp so they don't pile onto the floor.
      const damp = dead
        ? (p.grounded ? 0.93 : 0.978 - 0.006 / MASS[i])
        : (rag.loose > 0.45 ? 0.978 : 0.968);
      let vx = (p.x - p.px) * damp;
      let vy = (p.y - p.py) * damp;
      const maxV = dead ? (36 + 4 * MASS[i]) : (rag.loose > 0.45 ? 28 : 24);
      vx = Math.max(-maxV, Math.min(maxV, vx));
      vy = Math.max(-maxV, Math.min(maxV, vy));
      p.px = p.x; p.py = p.y;
      p.x += vx;
      // Full gravity when dead. Living limbs only sag lightly during a hit whip —
      // heavy sag + weak follow was leaving them crumpled on the floor.
      const gScale = dead
        ? 1.05 + 0.12 * MASS[i]
        : 0.2 + rag.loose * 0.28 + (0.08 / MASS[i]);
      p.y += vy + G * h * h * gScale;
    }
    if (!dead) {
      // Limbs trail while running and whip on hit, but the torso always keeps a
      // base pull toward the standing pose so a living fighter never collapses.
      const follow = 1 - rag.loose * 0.78;
      for (let i = 0; i < N; i++) {
        const p = rag.p[i];
        let k = 0.09 * follow;
        if ((f.charging || f.swing > 0) && !f.weapon) k = Math.max(k, 0.72 * (0.35 + 0.65 * follow));
        if (i === HIP) k = 0.22 + 0.48 * follow;
        else if (i === NECK) k = 0.1 + 0.32 * follow;
        else if (i === HEAD) k = 0.05 + 0.12 * follow;
        else if (i === LF || i === RF) k = (f.grounded ? 0.16 : 0.08) * follow;
        else k *= 0.8 / MASS[i]; // light limbs trail harder
        // While rising (jump / air jump), track pose harder so limbs don't lag on the floor.
        if (f.vy < -80) k = Math.max(k, i === HIP || i === NECK || i === HEAD ? 0.55 : 0.28);
        p.x += (pose[i][0] - p.x) * k;
        p.y += (pose[i][1] - p.y) * k;
      }
      // Hip lock strengthens as they recover from the hit.
      {
        const hip = rag.p[HIP];
        const hk = 0.28 + 0.5 * (1 - rag.loose) + (f.vy < -80 ? 0.35 : 0);
        hip.x += (pose[HIP][0] - hip.x) * hk;
        hip.y += (pose[HIP][1] - hip.y) * hk;
      }
    }
    for (let it = 0; it < 8; it++) {
      for (const [a, b, rest] of BONES) {
        const stiff = a === HIP && b === NECK ? 1 : dead ? 0.88 : 0.92;
        solveBone(rag.p[a], rag.p[b], rest, MASS[a], MASS[b], stiff);
      }
      // While settling, allow the spine to fold flatter (weaker head-hip separation).
      const spineMin = dead && (rag.rest || 0) > 0.25 ? 22 : 30;
      minDist(rag.p[HEAD], rag.p[HIP], spineMin, MASS[HEAD], MASS[HIP]);
      minDist(rag.p[LH], rag.p[RH], 5, MASS[LH], MASS[RH]);
      // Alive: soft natural bends. Dead: only a tiny anti-fold while tumbling;
      // once resting, turn bends off so knees/elbows can lie flat instead of
      // peaking upward off the floor.
      if (!dead) {
        keepBend(rag.p[NECK], rag.p[LEL], rag.p[LH], rag.bends.lel, 1.2);
        keepBend(rag.p[NECK], rag.p[REL], rag.p[RH], rag.bends.rel, 1.2);
        keepBend(rag.p[HIP], rag.p[LKN], rag.p[LF], rag.bends.lkn, 1.6);
        keepBend(rag.p[HIP], rag.p[RKN], rag.p[RF], rag.bends.rkn, 1.6);
      } else if ((rag.rest || 0) < 0.35) {
        keepBend(rag.p[NECK], rag.p[LEL], rag.p[LH], rag.bends.lel, 0.8);
        keepBend(rag.p[NECK], rag.p[REL], rag.p[RH], rag.bends.rel, 0.8);
        keepBend(rag.p[HIP], rag.p[LKN], rag.p[LF], rag.bends.lkn, 1.0);
        keepBend(rag.p[HIP], rag.p[RKN], rag.p[RF], rag.bends.rkn, 1.0);
      }
      if (dead) {
        const settling = (rag.rest || 0) > 0.45;
        // Soft anti-collapse while tumbling. Once settling, drop the pushes —
        // they create sideways creep that skates a corpse across the floor.
        if (!settling) {
          minDist(rag.p[NECK], rag.p[LH], 14, MASS[NECK], MASS[LH]);
          minDist(rag.p[NECK], rag.p[RH], 14, MASS[NECK], MASS[RH]);
          minDist(rag.p[HIP], rag.p[LF], 16, MASS[HIP], MASS[LF]);
          minDist(rag.p[HIP], rag.p[RF], 16, MASS[HIP], MASS[RF]);
          minDist(rag.p[LF], rag.p[RF], 10, MASS[LF], MASS[RF]);
          minDist(rag.p[LH], rag.p[RH], 10, MASS[LH], MASS[RH]);
          minDist(rag.p[LF], rag.p[HEAD], 18, MASS[LF], MASS[HEAD]);
          minDist(rag.p[RF], rag.p[HEAD], 18, MASS[RF], MASS[HEAD]);
          pushOffTorso(rag.p[LH], rag.p[HIP], rag.p[NECK], 11, 1, MASS[LH]);
          pushOffTorso(rag.p[RH], rag.p[HIP], rag.p[NECK], 11, -1, MASS[RH]);
          pushOffTorso(rag.p[LEL], rag.p[HIP], rag.p[NECK], 7, 1, MASS[LEL]);
          pushOffTorso(rag.p[REL], rag.p[HIP], rag.p[NECK], 7, -1, MASS[REL]);
          pushOffTorso(rag.p[LF], rag.p[HIP], rag.p[NECK], 12, 1, MASS[LF]);
          pushOffTorso(rag.p[RF], rag.p[HIP], rag.p[NECK], 12, -1, MASS[RF]);
          pushOffTorso(rag.p[LKN], rag.p[HIP], rag.p[NECK], 8, 1, MASS[LKN]);
          pushOffTorso(rag.p[RKN], rag.p[HIP], rag.p[NECK], 8, -1, MASS[RKN]);
        }
        minDist(rag.p[HEAD], rag.p[HIP], settling ? 22 : 32, MASS[HEAD], MASS[HIP]);
        // Soft bounce, high friction — weighty landings, not trampolines.
        // Slightly fat limb radii so resting points stay in contact with the floor.
        for (let i = 0; i < N; i++) {
          const p = rag.p[i];
          const rad = i === HEAD ? 12 : (i === HIP || i === NECK ? 6.5 : 5.5);
          collidePoint(p, rects, rad, settling ? 0.02 : 0.06, settling ? 0.88 : 0.72);
          for (const plank of planks) collidePlank(p, plank, i === HEAD ? 12 : 6);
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
    if (dead) {
      sagIfResting(rag, rects);
      // Sag / bone pulls can dip points into the floor — one more collide pass.
      for (let i = 0; i < N; i++) {
        const p = rag.p[i];
        const rad = i === HEAD ? 12 : (i === HIP || i === NECK ? 6.5 : 5.5);
        collidePoint(p, rects, rad, 0.04, 0.82);
        for (const plank of planks) collidePlank(p, plank, i === HEAD ? 12 : 6);
      }
      // Any planted contact dumps slide across the whole body — heavy corpses
      // should stop on platforms instead of skating away after a bounce.
      const planted = rag.p.reduce((n, p) => n + (p.grounded ? 1 : 0), 0);
      if (planted >= 1) {
        // Once mostly settled, kill horizontal speed entirely — constraint noise
        // otherwise creeps the corpse across the floor forever.
        const settled = (rag.rest || 0) > 0.55 && planted >= 2;
        const stick = settled ? 0 : planted >= 3 ? 0.12 : planted >= 2 ? 0.25 : 0.4;
        for (const p of rag.p) {
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          p.px = settled ? p.x : p.x - vx * stick;
          p.py = p.y - vy * (settled ? 0.1 : planted >= 2 ? 0.18 : 0.4);
        }
      }
    }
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
  if (!f.rag) f.rag = { p: [], loose: 0, dead: !f.alive, rest: 0 };
  for (let i = 0; i < N; i++) {
    const x = arr[i * 2], y = arr[i * 2 + 1];
    const p = f.rag.p[i];
    if (p) { p.x = x; p.y = y; }
    else f.rag.p[i] = pt(x, y);
  }
  f.rag.dead = !f.alive;
}
