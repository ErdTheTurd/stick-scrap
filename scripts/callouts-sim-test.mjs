// Headless checks for emoji factoids, event callouts, and snapshot sync.
import { createMatch, step, snapshot, fromSnapshot, buildFactoids } from "../js/sim.js";

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

function fightMatch() {
  const m = createMatch([
    { kind: "human", name: "Red" },
    { kind: "cpu", name: "Blue" },
    { kind: "cpu", name: "Yellow" },
  ]);
  m.phase = "fight";
  m.phaseT = 0;
  return m;
}

{
  const m = fightMatch();
  m.players[0].kills = 3;
  m.players[1].falls = 2;
  m.players[2].shots = 40;
  const lines = buildFactoids(m);
  assert(lines.some((l) => l.includes("💀") && l.includes("KILL")), `kills emoji: ${lines.join(" | ")}`);
  assert(lines.some((l) => l.includes("💨") && l.includes("FALLEN")), `falls emoji: ${lines.join(" | ")}`);
  assert(lines.some((l) => l.includes("🔫") && l.includes("SHOTS")), `shots emoji: ${lines.join(" | ")}`);
  console.log("ok: factoids include emojis");
}

{
  const m = createMatch([{ kind: "human", name: "You" }, { kind: "cpu", name: "Computer" }]);
  m.players[0].kills = 2;
  m.players[0].wins = 1;
  const lines = buildFactoids(m);
  assert(lines.some((l) => /YOU HAVE \d+ KILL/.test(l)), `you-have: ${lines.join(" | ")}`);
  assert(lines.some((l) => /YOU LEAD WITH/.test(l)), `you-lead: ${lines.join(" | ")}`);
  console.log("ok: YOU uses second-person verbs");
}

{
  const m = fightMatch();
  const you = m.fighters[0];
  you.y = 900;
  you.alive = true;
  step(m, [{}, {}, {}], 0.016);
  assert(!you.alive, "fall should kill");
  assert(m.callouts.some((c) => /YEETED|FELL/i.test(c.text) && c.text.includes("💨")), `fall callout: ${JSON.stringify(m.callouts)}`);
  console.log("ok: fall callout");
}

{
  const m = fightMatch();
  const a = m.fighters[0];
  const b = m.fighters[1];
  const c = m.fighters[2];
  for (const f of [a, b, c]) {
    f.alive = true;
    f.hp = 100;
    f.grounded = true;
    f.x = 400 + f.slot * 80;
    f.y = 400;
  }
  // Drive kills through damage so multi-kill timing is deterministic.
  b.hp = 1;
  m.bullets.push({ x: b.x, y: b.y - 30, vx: 10, vy: 0, dmg: 50, kick: 100, owner: 0, life: 1 });
  step(m, [{}, {}, {}], 0.016);
  assert(!b.alive, "blue should die");
  assert(m.callouts.some((c) => c.text.includes("FIRST BLOOD")), `first blood: ${JSON.stringify(m.callouts)}`);

  m.time += 0.4;
  c.hp = 1;
  c.alive = true;
  m.bullets.push({ x: c.x, y: c.y - 30, vx: 10, vy: 0, dmg: 50, kick: 100, owner: 0, life: 1 });
  step(m, [{}, {}, {}], 0.016);
  assert(!c.alive, `yellow should die alive=${c.alive} hp=${c.hp} phase=${m.phase}`);
  assert(m.callouts.some((c) => c.text.includes("DOUBLE KILL")), `double kill: ${JSON.stringify(m.callouts)}`);
  console.log("ok: first blood + double kill");
}

{
  const m = fightMatch();
  m.drops.push({
    x: m.fighters[0].x,
    y: m.fighters[0].y - 30,
    weapon: "hammer",
    ammo: 5,
    grounded: true,
    life: 10,
  });
  step(m, [{}, {}, {}], 0.016);
  assert(m.fighters[0].weapon === "hammer", "should pick up hammer");
  assert(m.callouts.some((c) => /HAMMER/i.test(c.text) && c.text.includes("🔨")), `pickup: ${JSON.stringify(m.callouts)}`);
  console.log("ok: weapon pickup callout");
}

{
  const m = fightMatch();
  m.callouts = [{ text: "TEST 💥", life: 2, max: 2, slot: 0 }];
  const s = snapshot(m);
  assert(Array.isArray(s.co) && s.co[0][0] === "TEST 💥", "snapshot packs callouts");
  const m2 = fromSnapshot(s, null);
  assert(m2.callouts?.[0]?.text === "TEST 💥", "fromSnapshot restores callouts");
  assert(m2.callouts[0].slot === 0, "callout slot restored");
  console.log("ok: callouts sync via snapshot");
}

{
  const m = fightMatch();
  // Wipe everyone but Red to force a round win.
  m.fighters[1].alive = false;
  m.fighters[1].hp = 0;
  m.fighters[2].alive = false;
  m.fighters[2].hp = 0;
  step(m, [{}, {}, {}], 0.016);
  assert(m.phase === "over" && m.winner === 0, `want over/winner0 got ${m.phase}/${m.winner}`);
  assert(m.callouts.some((c) => /WINS THE ROUND/i.test(c.text)), `round win: ${JSON.stringify(m.callouts)}`);
  console.log("ok: round win callout");
}

console.log("ALL CALLOUT TESTS PASSED");
