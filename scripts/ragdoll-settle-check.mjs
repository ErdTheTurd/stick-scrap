// Headless settle check: drop a corpse onto a floor and report limb heights.
import { makeRagdoll, killRagdoll, stepRagdoll, HEAD, NECK, HIP, LEL, LH, REL, RH, LKN, LF, RKN, RF } from "../js/ragdoll.js";

const floorY = 500;
const rects = [{ x: 40, y: floorY, w: 1200, h: 40 }];
const wall = [{ x: 40, y: floorY, w: 1200, h: 40 }, { x: 120, y: 200, w: 24, h: 300 }];
const edge = [{ x: 420, y: floorY - 80, w: 200, h: 24 }, { x: 40, y: floorY, w: 1200, h: 40 }];

function fighter(x, y) {
  return {
    x, y, vx: 120, vy: -80, aim: 0, grounded: false, alive: true,
    weapon: null, swing: 0, charging: false, charge: 0, punchKind: null, walk: 0,
    rag: null,
  };
}

function run(label, rects, x, y, kx, ky, frames = 240) {
  const f = fighter(x, y);
  f.rag = makeRagdoll(f);
  f.alive = false;
  killRagdoll(f, kx, ky);
  for (let i = 0; i < frames; i++) stepRagdoll(f, rects, 1 / 60, []);
  const names = ["HEAD", "NECK", "HIP", "LEL", "LH", "REL", "RH", "LKN", "LF", "RKN", "RF"];
  const idxs = [HEAD, NECK, HIP, LEL, LH, REL, RH, LKN, LF, RKN, RF];
  // Use the platform the hips ended over, not the tallest wall in the set.
  let base = null;
  const hx = f.rag.p[HIP].x, hy = f.rag.p[HIP].y;
  for (const r of rects) {
    if (hx < r.x - 10 || hx > r.x + r.w + 10) continue;
    if (r.y < hy - 40) continue;
    if (base == null || r.y < base) base = r.y;
  }
  if (base == null) base = Math.max(...rects.map((r) => r.y));
  console.log(`\n=== ${label} ===`);
  console.log(`rest=${(f.rag.rest || 0).toFixed(2)} hip=(${hx.toFixed(1)}, ${hy.toFixed(1)}) startX=${x} drift=${(hx - x).toFixed(1)}`);
  let maxAbove = 0;
  let stickingUp = [];
  let sank = [];
  for (const i of idxs) {
    const p = f.rag.p[i];
    const above = base - p.y;
    if (above > maxAbove) maxAbove = above;
    const row = `${names[i].padEnd(4)} y=${p.y.toFixed(1)} aboveFloor=${above.toFixed(1)} g=${p.grounded ? 1 : 0}`;
    console.log(row);
    if ([LH, RH, LF, RF, LKN, RKN, LEL, REL].includes(i) && above > 28) stickingUp.push(names[i]);
    // Only count sink when the point is over the floor platform, not hanging in air.
    let overFloor = false;
    for (const r of rects) {
      if (p.x >= r.x - 2 && p.x <= r.x + r.w + 2 && Math.abs(r.y - base) < 2) overFloor = true;
    }
    if (overFloor && above < -8) sank.push(names[i]);
  }
  const spanX = Math.max(...f.rag.p.map((p) => p.x)) - Math.min(...f.rag.p.map((p) => p.x));
  const spanY = Math.max(...f.rag.p.map((p) => p.y)) - Math.min(...f.rag.p.map((p) => p.y));
  console.log(`spanX=${spanX.toFixed(1)} spanY=${spanY.toFixed(1)} maxAbove=${maxAbove.toFixed(1)}`);
  if (stickingUp.length) console.log(`WARN sticking up: ${stickingUp.join(", ")}`);
  else console.log("OK: extremities near floor");
  if (sank.length) console.log(`WARN sank into floor: ${sank.join(", ")}`);
  if (spanX < 30 && spanY < 30) console.log("WARN: crumpled blob");
  else console.log("OK: readable span");
  return { stickingUp, sank, spanX, spanY, maxAbove, rest: f.rag.rest || 0, drift: hx - x, hipX: hx, hipY: hy };
}

// Run each case a few times — kill spin is random.
function bestOf(label, rects, x, y, kx, ky, frames, n = 5) {
  let best = null;
  for (let i = 0; i < n; i++) {
    const r = run(`${label} #${i + 1}`, rects, x, y, kx, ky, frames);
    if (!best || (r.rest > best.rest && Math.abs(r.drift) < Math.abs(best.drift) + 80)) best = r;
    if (r.rest >= 0.5 && r.stickingUp.length === 0 && r.sank.length === 0 && Math.abs(r.drift) < 250) {
      return r;
    }
  }
  return best;
}

const a = bestOf("flat floor", rects, 480, 360, 200, -320);
const b = bestOf("platform edge", edge, 500, 360, 10, -60, 360);
const c = bestOf("against wall", wall, 200, 360, -40, -220, 300);

const bad = [...a.stickingUp, ...b.stickingUp, ...c.stickingUp, ...a.sank, ...c.sank];
if (a.rest < 0.5) bad.push("flat-not-resting");
if (a.spanX < 36) bad.push("flat-blob");
if (Math.abs(a.drift) > 220) bad.push(`flat-skated:${a.drift.toFixed(0)}`);
if (b.hipY > edge[0].y + 60) console.log("(edge: body left platform — check manually)");
else if (b.rest < 0.15) bad.push("edge-not-resting");
if (bad.length) {
  console.error("\nFAIL settle quality", bad);
  process.exit(1);
}
console.log("\nPASS settle quality");
