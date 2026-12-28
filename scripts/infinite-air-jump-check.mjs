// Headless checks: double jump by default; unlimited air jumps only with god mode.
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

function placeOnSpawn(f, m, slot = 0) {
  const sp = m.map.spawns[slot];
  f.x = sp.x;
  f.y = sp.y;
  f.vx = 0;
  f.vy = 0;
  f.grounded = true;
  f.alive = true;
  f.jumps = 0;
  f.jumpHeld = false;
}

function edgeAirPresses(m, you, n, other = empty()) {
  const results = [];
  for (let i = 0; i < n; i++) {
    step(m, [empty(), other], 1 / 60);
    assert(you.jumpHeld === false, "jumpHeld should clear on release");
    for (let j = 0; j < 8; j++) step(m, [empty(), other], 1 / 60);
    const yBefore = you.y;
    const vyBefore = you.vy;
    const jumpsBefore = you.jumps;
    step(m, [{ ...empty(), u: true }, other], 1 / 60);
    results.push({
      yBefore,
      yAfter: you.y,
      vyBefore,
      vyAfter: you.vy,
      jumpsBefore,
      jumpsAfter: you.jumps,
      boosted: you.vy < vyBefore && you.vy < 0,
    });
  }
  return results;
}

{
  const m = fightMatch();
  m.players[0].godMode = false;
  const you = m.fighters[0];
  placeOnSpawn(you, m);

  step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
  assert(!you.grounded && you.vy < 0, `ground jump failed vy=${you.vy}`);
  assert(you.jumps === 1, `ground jump should set jumps=1, got ${you.jumps}`);

  const air = edgeAirPresses(m, you, 3);
  assert(air[0].boosted, `first air jump should boost (vy ${air[0].vyBefore} -> ${air[0].vyAfter})`);
  assert(air[0].jumpsAfter === 2, `first air jump should set jumps=2, got ${air[0].jumpsAfter}`);
  assert(!air[1].boosted, "second air jump without god should do nothing");
  assert(air[1].jumpsAfter === 2, `jumps should stay 2 after blocked air press, got ${air[1].jumpsAfter}`);
  assert(!air[2].boosted, "third air jump without god should do nothing");
  console.log("ok: without god mode, ground + one air jump only");
}

{
  const m = fightMatch();
  m.players[0].godMode = true;
  const you = m.fighters[0];
  placeOnSpawn(you, m);

  step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
  assert(!you.grounded && you.vy < 0, `god ground jump failed vy=${you.vy}`);

  const air = edgeAirPresses(m, you, 4);
  for (let i = 0; i < air.length; i++) {
    assert(you.alive, `god air jump ${i + 1} left the arena (y=${you.y})`);
    assert(air[i].boosted, `god air jump ${i + 1} did not boost up (vy ${air[i].vyBefore} -> ${air[i].vyAfter})`);
  }
  assert(you.jumps >= 5, `expected many jumps counted with god, got ${you.jumps}`);
  console.log("ok: with god mode, five edge presses jump (ground + 4 air)");
}

{
  const m = fightMatch([
    { kind: "human", name: "A" },
    { kind: "human", name: "B" },
  ]);
  m.players[0].godMode = true;
  m.players[1].godMode = false;
  const a = m.fighters[0];
  const b = m.fighters[1];
  placeOnSpawn(a, m, 0);
  placeOnSpawn(b, m, 1);
  // Separate them so they do not collide while climbing.
  a.x = 180;
  b.x = 980;

  step(m, [{ ...empty(), u: true }, { ...empty(), u: true }], 1 / 60);
  const aAir = [];
  const bAir = [];
  for (let n = 0; n < 3; n++) {
    step(m, [empty(), empty()], 1 / 60);
    for (let i = 0; i < 8; i++) step(m, [empty(), empty()], 1 / 60);
    const aVy = a.vy;
    const bVy = b.vy;
    step(m, [{ ...empty(), u: true }, { ...empty(), u: true }], 1 / 60);
    aAir.push(a.vy < aVy && a.vy < 0);
    bAir.push(b.vy < bVy && b.vy < 0);
  }
  assert(aAir.every(Boolean), `god fighter should keep air jumping: ${aAir}`);
  assert(bAir[0] === true, "non-god fighter should get one air jump");
  assert(bAir[1] === false && bAir[2] === false, `non-god fighter must stay capped: ${bAir}`);
  console.log("ok: god mode air jumps are per fighter");
}

{
  const m = fightMatch();
  m.players[0].godMode = true;
  const you = m.fighters[0];
  placeOnSpawn(you, m);

  // Hold jump for many frames: only one jump (ground), then no further while held.
  step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
  const jumpsAfterPress = you.jumps;
  const vyAfterPress = you.vy;
  for (let i = 0; i < 40; i++) {
    step(m, [{ ...empty(), u: true }, empty()], 1 / 60);
  }
  assert(you.jumps === jumpsAfterPress, `hold spammed jumps: ${jumpsAfterPress} -> ${you.jumps}`);
  assert(you.vy > vyAfterPress, "held jump should not keep resetting vy upward");
  console.log("ok: holding jump does not spam air jumps");
}

{
  // Without god mode, double jump cannot climb forever; top bound still ends rounds
  // if someone somehow leaves (e.g. knockback or god climb while mortal).
  const m = fightMatch([
    { kind: "human", name: "A" },
    { kind: "human", name: "B" },
  ]);
  for (const f of m.fighters) {
    f.grounded = true;
    f.vy = 0;
  }
  // Place both above the top bound: leaving the arena must end the round.
  m.fighters[0].y = -120;
  m.fighters[0].grounded = false;
  m.fighters[1].y = -120;
  m.fighters[1].grounded = false;
  step(m, [empty(), empty()], 1 / 60);
  assert(m.fighters.every((f) => !f.alive), "fighters above the top bound should be knocked out");
  assert(m.phase === "over", `round should end, phase=${m.phase}`);
  console.log("ok: climbing off the top still ends the round");
}

{
  // Leaving the ground without jumping (ledge or knockback) allows one air jump, not two.
  const m = fightMatch();
  const you = m.fighters[0];
  placeOnSpawn(you, m);
  you.y -= 150;
  you.grounded = false;
  const air = edgeAirPresses(m, you, 2);
  assert(air[0].boosted, "first press after leaving a ledge should jump");
  assert(!air[1].boosted, "second press after leaving a ledge should do nothing");
  console.log("ok: walking off a ledge leaves one air jump");
}

{
  // Being put back on the Stats podium restores jumps.
  globalThis.__forceMap = "Stats";
  const m = createMatch([{ kind: "human", name: "A" }, { kind: "human", name: "B" }]);
  assert(m.map.stats, "expected the Stats map");
  m.phase = "fight";
  const you = m.fighters[0];
  you.x = -200;
  you.jumps = 2;
  you.grounded = false;
  step(m, [empty(), empty()], 1 / 60);
  assert(you.jumps === 0, `podium return should reset jumps, got ${you.jumps}`);
  console.log("ok: podium return resets jumps");
}

{
  // CPU inputs go through the same jump gate as humans.
  const m = fightMatch([
    { kind: "human", name: "You" },
    { kind: "cpu", name: "Computer" },
  ]);
  m.players[1].godMode = false;
  const cpu = m.fighters[1];
  placeOnSpawn(cpu, m, 1);
  cpu.x = 400;

  step(m, [empty(), { ...empty(), u: true }], 1 / 60);
  assert(cpu.jumps === 1 && !cpu.grounded, "cpu ground jump");
  const air = [];
  for (let n = 0; n < 3; n++) {
    step(m, [empty(), empty()], 1 / 60);
    for (let i = 0; i < 8; i++) step(m, [empty(), empty()], 1 / 60);
    const vyBefore = cpu.vy;
    step(m, [empty(), { ...empty(), u: true }], 1 / 60);
    air.push(cpu.vy < vyBefore && cpu.vy < 0);
  }
  assert(air[0] === true, "cpu should get one air jump");
  assert(air[1] === false && air[2] === false, `cpu without god must stay capped: ${air}`);
  console.log("ok: computer opponents follow the same jump limit");
}

console.log("\nAll air-jump checks passed.");
