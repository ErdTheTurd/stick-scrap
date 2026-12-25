// Headless check: a living fighter hit hard must stand back up and track pose.
import { makeRagdoll, hitRagdoll, stepRagdoll, HEAD, NECK, HIP, LF, RF } from "../js/ragdoll.js";

const floorY = 500;
const rects = [{ x: 40, y: floorY, w: 1200, h: 40 }];

function fighter(x, y) {
  return {
    x, y, vx: 0, vy: 0, aim: 0, grounded: true, alive: true,
    weapon: null, swing: 0, charging: false, charge: 0, punchKind: null, walk: 0,
    rag: null,
  };
}

function distPose(f) {
  const pose = (() => {
    // Mirror the hip/head targets from poseFor without importing the private path.
    return {
      hip: [f.x, f.y - 25],
      head: [f.x, f.y - 61],
      neck: [f.x, f.y - 48],
      lf: [f.x - 8, f.y],
      rf: [f.x + 8, f.y],
    };
  })();
  const d = (i, t) => Math.hypot(f.rag.p[i].x - t[0], f.rag.p[i].y - t[1]);
  return {
    hip: d(HIP, pose.hip),
    head: d(HEAD, pose.head),
    neck: d(NECK, pose.neck),
    feet: (d(LF, pose.lf) + d(RF, pose.rf)) / 2,
    loose: f.rag.loose,
  };
}

function runCase(label, { move = false, jump = false, frames = 90 } = {}) {
  const f = fighter(480, floorY);
  f.rag = makeRagdoll(f);
  // Hard punch knockback — the kind that left players crumpled on the floor.
  hitRagdoll(f, 560, -180);
  f.vx = 180;
  f.vy = -220;
  f.grounded = false;
  const afterHit = distPose(f);
  for (let i = 0; i < frames; i++) {
    if (jump && i < 20) {
      f.y = floorY - 80 - i * 2;
      f.grounded = false;
      f.vy = -120;
    } else if (move) {
      f.x += 4;
      f.vx = 220;
      f.grounded = true;
      f.y = floorY;
      f.vy = 0;
      f.walk += 0.35;
    } else {
      // Land and stand still after a short airborne window.
      if (i > 18) {
        f.y = floorY;
        f.grounded = true;
        f.vx *= 0.9;
        f.vy = 0;
      } else {
        f.y = floorY - 60 + i * 2;
        f.grounded = false;
      }
    }
    stepRagdoll(f, rects, 1 / 60, []);
  }
  const end = distPose(f);
  console.log(`\n=== ${label} ===`);
  console.log(`afterHit loose=${afterHit.loose.toFixed(2)} hipErr=${afterHit.hip.toFixed(1)} headErr=${afterHit.head.toFixed(1)}`);
  console.log(`end      loose=${end.loose.toFixed(2)} hipErr=${end.hip.toFixed(1)} headErr=${end.head.toFixed(1)} feetErr=${end.feet.toFixed(1)}`);
  const bad = [];
  if (afterHit.loose < 0.4) bad.push("hit-not-loose");
  if (end.loose > 0.2) bad.push(`still-loose:${end.loose.toFixed(2)}`);
  if (end.hip > 18) bad.push(`hip-away:${end.hip.toFixed(1)}`);
  if (end.head > 28) bad.push(`head-away:${end.head.toFixed(1)}`);
  if (end.feet > 36) bad.push(`feet-away:${end.feet.toFixed(1)}`);
  // Head must not be crumpled below the hips relative to the fighter.
  const headBelowHips = f.rag.p[HEAD].y - f.rag.p[HIP].y;
  if (headBelowHips > 8) bad.push(`head-below-hips:${headBelowHips.toFixed(1)}`);
  if (bad.length) {
    console.error("FAIL", bad.join(", "));
    return bad;
  }
  console.log("OK recovered upright");
  return [];
}

function runAirJumpAfterHit() {
  const f = fighter(480, floorY);
  f.rag = makeRagdoll(f);
  hitRagdoll(f, 560, -180);
  // First jump while still very loose, then air jump a few frames later.
  f.grounded = false;
  f.y = floorY - 40;
  f.vy = -790;
  f.jumps = 1;
  f.rag.loose = Math.min(f.rag.loose, 0.35);
  for (let i = 0; i < 8; i++) {
    f.y += f.vy / 60;
    f.vy += 2100 / 60;
    stepRagdoll(f, rects, 1 / 60, []);
  }
  // Air jump impulse (matches sim: JUMP * 0.88) + snap loose like sim.js.
  f.vy = -790 * 0.88;
  f.jumps = 2;
  f.rag.loose = Math.min(f.rag.loose, 0.2);
  const y0 = f.y;
  const hip0 = f.rag.p[HIP].y;
  for (let i = 0; i < 12; i++) {
    f.y += f.vy / 60;
    f.vy += 2100 / 60;
    stepRagdoll(f, rects, 1 / 60, []);
  }
  const end = distPose(f);
  const bodyRise = hip0 - f.rag.p[HIP].y;
  const fighterRise = y0 - f.y;
  console.log(`\n=== air jump after hit ===`);
  console.log(`fighterRise=${fighterRise.toFixed(1)} bodyRise=${bodyRise.toFixed(1)} loose=${end.loose.toFixed(2)} hipErr=${end.hip.toFixed(1)} headErr=${end.head.toFixed(1)}`);
  const bad = [];
  if (fighterRise < 40) bad.push("fighter-did-not-rise");
  if (bodyRise < 30) bad.push(`drawn-body-did-not-rise:${bodyRise.toFixed(1)}`);
  if (end.hip > 22) bad.push(`hip-away:${end.hip.toFixed(1)}`);
  if (end.head > 32) bad.push(`head-away:${end.head.toFixed(1)}`);
  if (f.rag.p[HEAD].y - f.rag.p[HIP].y > 8) bad.push("head-below-hips");
  if (bad.length) {
    console.error("FAIL", bad.join(", "));
    return bad;
  }
  console.log("OK air jump drew the stick upward");
  return [];
}

const bad = [
  ...runCase("stand still after hit", { frames: 75 }),
  ...runCase("run after hit", { move: true, frames: 55 }),
  ...runCase("jump after hit", { jump: true, frames: 70 }),
  ...runAirJumpAfterHit(),
];

if (bad.length) {
  console.error("\nFAIL alive recovery", bad);
  process.exit(1);
}
console.log("\nPASS alive recovery");
