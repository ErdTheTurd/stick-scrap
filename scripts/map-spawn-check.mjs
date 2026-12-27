// Headless check: every fight map loads, has 4 spawns, and fighters can stand.
import { MAPS } from "../js/maps.js";
import { createMatch, step, playableMaps, snapshot, fromSnapshot } from "../js/sim.js";
import { solidBoxes, planks, landOnPlanks } from "../js/props.js";

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

function feetSupported(m, x, y) {
  const solids = solidBoxes(m);
  const halfW = 13;
  for (const s of solids) {
    if (x + halfW > s.x && x - halfW < s.x + s.w && Math.abs(y - s.y) <= 8) return true;
  }
  const fake = { x, y, vy: 40 };
  const hit = landOnPlanks(m, fake, y - 10, halfW);
  return !!hit;
}

function spawnInHazard(map, s) {
  for (const hz of map.hazards || []) {
    if (hz.type === "laser") continue; // pulsed; not instant spawn death
    if (s.x >= hz.x && s.x <= hz.x + hz.w && s.y - 30 >= hz.y && s.y <= hz.y + hz.h) return hz.type;
  }
  return null;
}

const playable = playableMaps();
console.log(`playable fight maps: ${playable.length}`);
assert(playable.length >= 48, `expected >= 48 fight maps, got ${playable.length}`);

const names = new Set();
for (const { map, i } of playable) {
  assert(map.name && !map.stats, `map ${i} missing name or is stats`);
  assert(!names.has(map.name), `duplicate name: ${map.name}`);
  names.add(map.name);
  assert(Array.isArray(map.spawns) && map.spawns.length >= 4, `${map.name}: need >=4 spawns`);
  assert(Array.isArray(map.platforms), `${map.name}: platforms array required`);
  assert(Array.isArray(map.hazards), `${map.name}: hazards array required`);
  assert(Array.isArray(map.barrels), `${map.name}: barrels array required`);
  assert(typeof map.theme === "string", `${map.name}: theme required`);

  for (const hz of map.hazards) {
    assert(["spikes", "lava", "laser"].includes(hz.type), `${map.name}: bad hazard ${hz.type}`);
    assert(hz.w > 0 && hz.h > 0, `${map.name}: hazard size`);
  }

  globalThis.__forceMap = map.name;
  const m = createMatch([
    { kind: "human", name: "P1" },
    { kind: "human", name: "P2" },
    { kind: "cpu", name: "P3" },
    { kind: "cpu", name: "P4" },
  ]);
  assert(m.map.name === map.name, `${map.name}: force-load failed (got ${m.map?.name})`);
  assert(m.mapIndex === i, `${map.name}: index mismatch ${m.mapIndex} vs ${i}`);

  for (let si = 0; si < map.spawns.length; si++) {
    const s = map.spawns[si];
    const bad = spawnInHazard(map, s);
    assert(!bad, `${map.name}: spawn ${si} inside ${bad}`);
    assert(s.x > 10 && s.x < 1270 && s.y > 20 && s.y < 720, `${map.name}: spawn ${si} OOB`);
  }

  // Fight phase runs physics (intro does not).
  m.phase = "fight";
  m.phaseT = 0;
  for (let si = 0; si < 4; si++) {
    const s = map.spawns[si];
    const f = m.fighters[si];
    f.x = s.x;
    f.y = s.y;
    f.vx = 0;
    f.vy = 20;
    f.alive = true;
    f.hp = 100;
    f.grounded = false;
  }

  let grounded = 0;
  for (let t = 0; t < 60; t++) {
    step(m, [{}, {}, {}, {}], 1 / 60);
    grounded = m.fighters.filter((f) => f.alive && f.grounded).length;
    if (grounded === 4) break;
  }

  // Soft check: at least 3 of 4 should stand; plank/spin spawns may need a frame.
  if (grounded < 3) {
    const support = map.spawns.slice(0, 4).map((s, si) => ({
      si,
      supported: feetSupported(m, s.x, s.y),
      alive: m.fighters[si].alive,
      grounded: m.fighters[si].grounded,
      y: m.fighters[si].y,
    }));
    assert(
      support.filter((x) => x.supported || x.grounded).length >= 3,
      `${map.name}: fighters not standing after intro steps ${JSON.stringify(support)}`,
    );
  }

  // Snapshot round-trip keeps map index (online host/guest agree).
  const snap = snapshot(m);
  assert(snap.mi === i, `${map.name}: snapshot mi`);
  const guest = fromSnapshot(snap, null);
  assert(guest.mapIndex === i && guest.map.name === map.name, `${map.name}: guest map sync`);

  console.log(`ok: ${map.name}`);
}

const stats = MAPS.filter((m) => m.stats);
assert(stats.length === 1 && stats[0].name === "Stats", "Stats interstitial missing");
console.log(`ok: Stats interstitial present`);
console.log(`PASS: ${playable.length} fight maps + Stats`);
