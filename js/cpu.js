// Simple computer opponent: chases the nearest rival, jumps up to platforms,
// grabs nearby weapons, and shoots or swings when lined up.
import { mapOf } from "./sim.js";

export function cpuInput(m, slot, memory) {
  const f = m.fighters[slot];
  const inp = { l: false, r: false, u: false, d: false, fire: false, aim: null };
  if (!f || !f.alive || m.phase !== "fight") return inp;
  const mem = memory[slot] || (memory[slot] = { jumpCd: 0, fireGap: 0, think: 0 });

  let target = null;
  let best = Infinity;
  for (const o of m.fighters) {
    if (o.slot === slot || !o.alive) continue;
    const d = Math.hypot(o.x - f.x, o.y - f.y);
    if (d < best) {
      best = d;
      target = o;
    }
  }
  if (!target) return inp;

  let goalX = target.x;
  let goalY = target.y;
  if (!f.weapon) {
    let drop = null;
    let bd = 420;
    for (const d of m.drops) {
      const dist = Math.hypot(d.x - f.x, d.y - f.y);
      if (dist < bd) {
        bd = dist;
        drop = d;
      }
    }
    if (drop) {
      goalX = drop.x;
      goalY = drop.y;
    }
  }

  const dx = goalX - f.x;
  if (dx > 14) inp.r = true;
  else if (dx < -14) inp.l = true;

  // Jump if the goal is above, or if stuck against a wall / at a platform edge.
  const map = mapOf(m);
  const dir = inp.r ? 1 : inp.l ? -1 : 0;
  let edge = false;
  if (dir !== 0 && f.grounded) {
    const ahead = f.x + dir * 34;
    edge = !map.platforms.some((r) => ahead > r.x && ahead < r.x + r.w && f.y >= r.y - 2 && f.y <= r.y + 6);
  }
  mem.still = Math.abs(f.x - (mem.lastX ?? f.x)) < 1.5 ? (mem.still || 0) + 1 : 0;
  mem.lastX = f.x;
  const blocked = dir !== 0 && ((f.grounded && Math.abs(f.vx) < 30) || mem.still > 12);
  mem.jumpCd -= 1 / 60;
  if (mem.jumpCd <= 0 && ((goalY < f.y - 50 && Math.abs(dx) < 260) || edge || blocked || (!f.grounded && f.vy > 50 && goalY < f.y - 20))) {
    inp.u = true;
    mem.jumpCd = f.grounded ? 0.45 : 0.3;
  }

  const tx = target.x - f.x;
  const ty = target.y - 32 - (f.y - 38);
  const aim = Math.atan2(ty, tx);
  inp.aim = aim;

  // Don't shoot through a barrel sitting right next to us if it would blow us up.
  let barrelClose = false;
  for (const b of m.barrels) {
    if (b.alive && Math.hypot(b.x - f.x, b.y - 20 - (f.y - 30)) < 110) barrelClose = true;
  }

  const melee = !f.weapon || f.weapon === "sword" || f.weapon === "hammer";
  mem.fireGap -= 1 / 60;
  if (melee) {
    if (Math.abs(tx) < 64 && Math.abs(ty) < 50 && mem.fireGap <= 0) {
      inp.fire = true;
      mem.fireGap = 0.12;
    }
  } else if (mem.fireGap <= 0 && Math.hypot(tx, ty) < 900) {
    // Check line of sight roughly against platforms.
    let blockedSight = false;
    for (const r of map.platforms) {
      for (let t = 0.1; t < 1; t += 0.1) {
        const px = f.x + tx * t;
        const py = f.y - 38 + ty * t;
        if (px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h) blockedSight = true;
      }
    }
    if (!blockedSight) {
      inp.fire = true;
      mem.fireGap = f.weapon === "uzi" ? 0.05 : 0.18;
    }
  }
  void barrelClose;
  return inp;
}
