// Headless checks for /god-mode: invincibility, stronger hits, snapshot sync.
import { createMatch, step, snapshot, fromSnapshot } from "../js/sim.js";

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

function fightMatch() {
  const m = createMatch([
    { kind: "human", name: "You" },
    { kind: "cpu", name: "Computer" },
  ]);
  m.phase = "fight";
  m.phaseT = 0;
  return m;
}

{
  const m = fightMatch();
  m.players[0].godMode = true;
  const you = m.fighters[0];
  const sp = m.map.spawns[0];
  you.x = sp.x;
  you.y = sp.y;
  you.hp = 100;
  you.alive = true;
  m.bullets.push({ x: you.x, y: you.y - 30, vx: 0, vy: 0, dmg: 90, kick: 100, owner: 1, life: 1 });
  step(m, [{}, {}], 0.016);
  assert(you.hp === 100 && you.alive, `god took damage hp=${you.hp}`);
  console.log("ok: god ignores bullet");
}

{
  const m = fightMatch();
  m.players[0].godMode = true;
  const you = m.fighters[0];
  you.y = 900;
  you.alive = true;
  you.hp = 100;
  step(m, [{}, {}], 0.016);
  assert(you.alive, "god died from fall");
  console.log("ok: god ignores fall");
}

{
  const m = fightMatch();
  m.players[0].godMode = false;
  const you = m.fighters[0];
  you.y = 900;
  you.alive = true;
  you.hp = 100;
  step(m, [{}, {}], 0.016);
  assert(!you.alive, "should have died without god");
  console.log("ok: normal fall kills");
}

{
  const m = fightMatch();
  m.players[0].godMode = true;
  const you = m.fighters[0];
  const cpu = m.fighters[1];
  const sp = m.map.spawns[0];
  you.x = sp.x;
  you.y = sp.y;
  you.alive = true;
  you.hp = 100;
  you.weapon = "pistol";
  you.ammo = 12;
  you.cool = 0;
  you.aim = 0;
  cpu.x = you.x + 50;
  cpu.y = you.y;
  cpu.alive = true;
  cpu.hp = 100;
  step(m, [{ fire: true }, {}], 0.016);
  assert(100 - cpu.hp === 40, `god pistol dmg want 40 got ${100 - cpu.hp}`);
  console.log("ok: god hits harder (40 dmg pistol)");

  m.players[0].godMode = false;
  cpu.hp = 100;
  you.cool = 0;
  you.ammo = 12;
  step(m, [{ fire: true }, {}], 0.016);
  assert(100 - cpu.hp === 16, `normal pistol dmg want 16 got ${100 - cpu.hp}`);
  console.log("ok: normal damage restored");
}

{
  const m = fightMatch();
  m.players[0].godMode = true;
  const s = snapshot(m);
  const m2 = fromSnapshot(s, null);
  assert(!!m2.players[0].godMode && !m2.players[1].godMode, "snapshot god flags");
  console.log("ok: snapshot carries god flag");
}

console.log("ALL SIM TESTS PASSED");
