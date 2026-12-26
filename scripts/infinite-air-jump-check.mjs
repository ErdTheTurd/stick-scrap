// Headless checks: unlimited air jumps on edge presses; hold does not spam.
import { createMatch, step } from "../js/sim.js";

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

function fightMatch(players) {
  // Woods Clearing: outer spawns sit on open pillars with no ceiling overhead.
  globalThis.__forceMap = "Woods Clearing";
  const m = createMatch(
    players || [
      { kind: "human", name: "You" },
      { kind: "cpu", name: "Computer" },
    ]
  );
  m.phase = "fight";
  m.phaseT = 0;
  return m;
}

function empty() {
  return { l: false, r: false, u: false, d: false, fire: false, aim: null };
}

{
  const m = fightMatch();
  const you = m.fighters[0];
  const sp = m.map.spawns[0];
  you.x = sp.x;
  you.y = sp.y;
  you.vx = 0;
  you.vy = 0;
  you.grounded = true;
  you.alive = true;
  you.jumps = 0;
  you.jumpHeld = false;

  // Ground jump.
  step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
  assert(!you.grounded && you.vy < 0, `ground jump failed vy=${you.vy}`);
  const ys = [you.y];

  // Release, then press four more times in the air.
  for (let n = 0; n < 4; n++) {
    step(m, [empty(), empty()], 1 / 60);
    assert(you.jumpHeld === false, "jumpHeld should clear on release");
    // Fall a bit so the next jump's height gain is obvious.
    for (let i = 0; i < 8; i++) step(m, [empty(), empty()], 1 / 60);
    const yBefore = you.y;
    const vyBefore = you.vy;
    step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
    assert(you.alive, `air jump ${n + 1} left the arena (y=${you.y})`);
    assert(you.vy < vyBefore && you.vy < 0, `air jump ${n + 1} did not boost up (vy ${vyBefore} -> ${you.vy})`);
    assert(you.y <= yBefore + 2, `air jump ${n + 1} should not drop (y ${yBefore} -> ${you.y})`);
    ys.push(you.y);
  }
  assert(you.jumps >= 5, `expected many jumps counted, got ${you.jumps}`);
  console.log("ok: five edge presses jump (ground + 4 air)", ys.map((y) => y.toFixed(1)).join(" -> "));
}

{
  const m = fightMatch();
  const you = m.fighters[0];
  const sp = m.map.spawns[0];
  you.x = sp.x;
  you.y = sp.y;
  you.grounded = true;
  you.alive = true;
  you.jumps = 0;
  you.jumpHeld = false;

  // Hold jump for many frames: only one jump (ground), then no further while held.
  step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
  const jumpsAfterPress = you.jumps;
  const vyAfterPress = you.vy;
  for (let i = 0; i < 40; i++) {
    step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
  }
  assert(you.jumps === jumpsAfterPress, `hold spammed jumps: ${jumpsAfterPress} -> ${you.jumps}`);
  // Still airborne from that one jump; vy should have risen toward gravity (less negative / more positive).
  assert(you.vy > vyAfterPress, "held jump should not keep resetting vy upward");
  console.log("ok: holding jump does not spam air jumps");
}

{
  const m = fightMatch([
    { kind: "human", name: "A" },
    { kind: "human", name: "B" },
  ]);
  for (const f of m.fighters) {
    f.grounded = true;
    f.vy = 0;
  }
  // Mash jump every other frame: without a top bound this climbs forever past the flood.
  let ended = false;
  for (let i = 0; i < 60 * 20; i++) {
    const press = (i % 2) === 0;
    const inp = { ...empty(), u: press };
    step(m, [inp, { ...inp }], 1 / 60);
    if (m.phase !== "fight") {
      ended = true;
      break;
    }
  }
  assert(ended, "mash-jumping above the arena should still end the round");
  assert(m.fighters.every((f) => !f.alive || f.y >= -80), "survivors should not stay above the top bound");
  console.log("ok: climbing off the top still ends the round");
}

console.log("\nAll infinite-air-jump checks passed.");
