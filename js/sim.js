// Stick Scrap simulation. Plain data in, plain data out, so the host can
// run it and send snapshots to guests.
import { MAPS, W, H } from "./maps.js";
import { makeRagdoll, stepRagdoll, hitRagdoll, killRagdoll, packRagdoll, unpackRagdoll } from "./ragdoll.js";
import { buildProps, solidBoxes, planks, stepProps, pushCrates, landOnPlanks, bulletHitsProp, packProps, unpackProps } from "./props.js";

export const COLORS = ["#d8452f", "#2f6fd8", "#e0b21c", "#2f9a4a"];
export const COLOR_NAMES = ["Red", "Blue", "Yellow", "Green"];
export const WINS_NEEDED = 5;
// Stick Fight shows its podium about every 30 maps; Stick Scrap matches are
// shorter (first to 5), so the stats level shows every few fight rounds.
export const STATS_EVERY = 4;
export const STATS_DURATION = 10;

export const WEAPONS = {
  pistol: { name: "Pistol", ammo: 12, rate: 0.22, speed: 1250, dmg: 16, spread: 0.02, pellets: 1, kick: 260, recoil: 170 },
  shotgun: { name: "Shotgun", ammo: 6, rate: 0.7, speed: 1050, dmg: 11, spread: 0.22, pellets: 6, kick: 520, recoil: 560 },
  uzi: { name: "Uzi", ammo: 30, rate: 0.075, speed: 1150, dmg: 7, spread: 0.09, pellets: 1, kick: 120, recoil: 110 },
  rifle: { name: "Rifle", ammo: 5, rate: 0.9, speed: 2200, dmg: 48, spread: 0, pellets: 1, kick: 700, recoil: 720 },
  sword: { name: "Sword", ammo: 8, rate: 0.38, melee: true, dmg: 30, kick: 620 },
  hammer: { name: "Hammer", ammo: 5, rate: 0.75, melee: true, dmg: 42, kick: 1100 },
};
const DROP_POOL = ["pistol", "pistol", "shotgun", "shotgun", "uzi", "uzi", "rifle", "sword", "sword", "hammer"];

const GRAV = 2100;
const RUN = 330;
const ACCEL = 3200;
const JUMP = -790;
const PW = 26; // body width
const PH = 62; // body height

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blankStats() {
  return { kills: 0, deaths: 0, falls: 0, shots: 0, pickups: 0 };
}

export function createMatch(players, seed = (Math.random() * 1e9) | 0) {
  const m = {
    seed,
    rng: mulberry(seed),
    players: players.map((p, i) => ({
      slot: i,
      name: p.name || COLOR_NAMES[i],
      kind: p.kind, // "human" | "cpu"
      wins: 0,
      godMode: !!p.godMode,
      ...blankStats(),
    })),
    round: 0,
    phase: "intro",
    phaseT: 0,
    mapIndex: -1,
    winner: null,
    crown: null,
    matchWinner: null,
    events: [],
    time: 0,
    fightsDone: 0,
    wantStats: false,
    factoid: null,
    factoidT: 0,
    callouts: [],
    multiKill: null,
    firstBlood: false,
  };
  startRound(m);
  return m;
}

export function playableMaps() {
  return MAPS.map((map, i) => ({ map, i })).filter(({ map }) => !map.stats);
}

export function statsMapIndex() {
  return MAPS.findIndex((map) => map.stats);
}

function pickMap(m) {
  const pool = playableMaps().map(({ i }) => i);
  if (!pool.length) return 0;
  // Debug: window.__forceMap = "Glass Hop" forces the next arena once.
  const forced = typeof globalThis !== "undefined" ? globalThis.__forceMap : null;
  if (forced != null) {
    const hit = MAPS.findIndex((map) => map.name === forced);
    if (typeof globalThis !== "undefined") globalThis.__forceMap = null;
    if (hit >= 0) return hit;
  }
  let next = pool[Math.floor(m.rng() * pool.length)];
  if (next === m.mapIndex && pool.length > 1) {
    const others = pool.filter((i) => i !== m.mapIndex);
    next = others[Math.floor(m.rng() * others.length)];
  }
  return next;
}

function pickNextArena(m) {
  if (m.wantStats) {
    m.wantStats = false;
    const si = statsMapIndex();
    if (si >= 0) return si;
  }
  return pickMap(m);
}

function spawnOrder(m, map) {
  const order = map.spawns.map((_, i) => i);
  // Stats podium pedestals are colored by slot; keep each player on their own block.
  if (map.stats) return order;
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(m.rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function freshFighter(i, s) {
  return {
    slot: i,
    x: s.x,
    y: s.y,
    vx: 0,
    vy: 0,
    face: s.x < W / 2 ? 1 : -1,
    aim: s.x < W / 2 ? 0 : Math.PI,
    hp: 100,
    alive: true,
    grounded: false,
    weapon: null,
    ammo: 0,
    cool: 0,
    swing: 0,
    hurt: 0,
    walk: 0,
    dropT: 0,
    jumps: 0,
    jumpHeld: false,
    punchSide: 1,
    charge: 0,
    charging: false,
    punchKind: 1,
    fireHeld: false,
    deaths: 0,
    streak: 0,
    rag: null,
    stand: null,
  };
}

const MULTI_WINDOW = 3.2;
const WEAPON_EMOJI = {
  pistol: "🔫",
  shotgun: "💥",
  uzi: "🔫",
  rifle: "🎯",
  sword: "⚔️",
  hammer: "🔨",
};
const CALLABLE_WEAPONS = new Set(["shotgun", "uzi", "rifle", "sword", "hammer"]);

function playerLabel(m, slot) {
  return (m.players[slot]?.name || COLOR_NAMES[slot] || "Someone").toUpperCase();
}

function isYou(name) {
  return String(name).toUpperCase() === "YOU";
}

function hasVerb(name) {
  return isYou(name) ? "HAVE" : "HAS";
}

function leadVerb(name) {
  return isYou(name) ? "LEAD" : "LEADS";
}

function winVerb(name) {
  return isYou(name) ? "WIN" : "WINS";
}

function pushCallout(m, text, opts = {}) {
  if (!m.callouts) m.callouts = [];
  while (m.callouts.length >= 3) m.callouts.shift();
  const life = opts.life ?? 2.3;
  m.callouts.push({
    text,
    life,
    max: life,
    slot: opts.slot ?? null,
  });
}

function ageCallouts(m, dt) {
  if (!m.callouts?.length) return;
  for (const c of m.callouts) c.life -= dt;
  m.callouts = m.callouts.filter((c) => c.life > 0);
}

function multiLabel(n) {
  if (n === 2) return "DOUBLE KILL! 💥";
  if (n === 3) return "TRIPLE KILL! 🔥";
  if (n === 4) return "QUAD KILL! ☠️";
  if (n >= 5) return "MEGA KILL! 😱";
  return null;
}

function streakCallout(name, streak) {
  if (streak === 3) return `${name} IS ON A TEAR! 🔥`;
  if (streak === 5) return `${name} CAN'T BE STOPPED! ⚡`;
  if (streak === 7) return `${name} IS A MENACE! 💀`;
  if (streak >= 10) return `${name} OWNS THIS SCRAP! 👑`;
  return null;
}

function noteKillCallouts(m, victimSlot, killer, cause) {
  if (m.map?.stats) return;
  const victimName = playerLabel(m, victimSlot);
  if (cause === "fall") {
    pushCallout(m, `${victimName} YEETED OFF THE MAP! 💨`, { slot: victimSlot, life: 2.4 });
  }
  const victim = m.fighters[victimSlot];
  if (victim) victim.streak = 0;

  if (killer == null || killer < 0 || killer === victimSlot) return;

  if (!m.firstBlood) {
    m.firstBlood = true;
    pushCallout(m, "FIRST BLOOD! 🩸", { slot: killer, life: 2.0 });
  }

  const killerF = m.fighters[killer];
  if (killerF) killerF.streak = (killerF.streak || 0) + 1;
  const killerName = playerLabel(m, killer);
  const streak = killerF?.streak || 1;
  const streakLine = streakCallout(killerName, streak);
  if (streakLine) pushCallout(m, streakLine, { slot: killer, life: 2.5 });

  const now = m.time || 0;
  if (m.multiKill && m.multiKill.slot === killer && now - m.multiKill.at <= MULTI_WINDOW) {
    m.multiKill.count += 1;
    m.multiKill.at = now;
  } else {
    m.multiKill = { slot: killer, count: 1, at: now };
  }
  const multiLine = multiLabel(m.multiKill.count);
  if (multiLine) pushCallout(m, multiLine, { slot: killer, life: 2.6 });
}

function loadMap(m, index) {
  m.mapIndex = index;
  m.map = MAPS[index];
  m.props = buildProps(m.map);
  m.barrels = m.map.barrels.map((b, i) => ({ id: i, x: b.x, y: b.y, alive: true }));
  m.bullets = [];
  m.drops = [];
  m.dropTimer = 1.4;
  m.fightT = 0;
}

function startRound(m) {
  m.round += 1;
  loadMap(m, pickNextArena(m));
  const map = m.map;
  const order = spawnOrder(m, map);
  m.fighters = m.players.map((p, i) => freshFighter(i, map.spawns[order[i] % map.spawns.length]));
  m.targets = null;
  m.parts = [];
  m.phase = "intro";
  m.phaseT = map.stats ? 1.2 : 2.0;
  m.winner = null;
  m.prevMap = null;
  m.factoid = null;
  m.factoidT = 0;
  m.multiKill = null;
  m.firstBlood = false;
  m.events.push({ t: "round", map: map.name });
}

// After the winner is shown, the old arena slides away and everyone, revived,
// is carried to their spot on the next arena instead of teleporting.
function beginTravel(m) {
  m.prevMap = m.mapIndex;
  m.prevProps = m.props;
  m.prevBarrels = m.barrels;
  const next = pickNextArena(m);
  loadMap(m, next);
  const order = spawnOrder(m, m.map);
  m.travelFrom = m.fighters.map((f) => ({ x: f.x, y: f.y }));
  m.targets = m.players.map((p, i) => {
    const s = m.map.spawns[order[i] % m.map.spawns.length];
    return { x: s.x, y: s.y };
  });
  m.fighters.forEach((f, i) => {
    const t = m.targets[i];
    f.alive = true;
    f.hp = 100;
    f.vx = 0;
    f.vy = 0;
    f.weapon = null;
    f.ammo = 0;
    f.rag = null;
    f.grounded = false;
    f.face = t.x < W / 2 ? 1 : -1;
    f.aim = t.x < W / 2 ? 0 : Math.PI;
  });
  m.phase = "travel";
  m.phaseT = 2.6;
  m.travelDur = 2.6;
  m.factoid = null;
}

function finishTravel(m) {
  m.fighters.forEach((f, i) => {
    const t = m.targets[i];
    Object.assign(f, freshFighter(i, t));
  });
  // Stats is an interstitial, not a fight round.
  if (!m.map?.stats) m.round += 1;
  m.targets = null;
  m.prevMap = null;
  m.prevProps = null;
  m.parts = [];
  m.phase = "intro";
  m.phaseT = m.map.stats ? 1.2 : 1.6;
  m.winner = null;
  m.factoid = null;
  m.factoidT = 0;
  m.multiKill = null;
  m.firstBlood = false;
  m.events.push({ t: "round", map: m.map.name });
}

export function mapOf(m) {
  return m.map || MAPS[m.mapIndex];
}

function solidRects(m) {
  return solidBoxes(m);
}

function overlap(ax, ay, aw, ah, b) {
  return ax < b.x + b.w && ax + aw > b.x && ay < b.y + b.h && ay + ah > b.y;
}

// Move a box with collision against solid platforms. Returns hit flags.
function moveBox(m, o, w, h, dt) {
  const rects = solidRects(m);
  const res = { ground: false, wall: false, ceil: false };
  o.x += o.vx * dt;
  for (const r of rects) {
    if (overlap(o.x - w / 2, o.y - h, w, h, r)) {
      if (o.vx > 0) o.x = r.x - w / 2;
      else if (o.vx < 0) o.x = r.x + r.w + w / 2;
      o.vx = 0;
      res.wall = true;
    }
  }
  const prevBottom = o.y;
  o.y += o.vy * dt;
  for (const r of rects) {
    if (overlap(o.x - w / 2, o.y - h, w, h, r)) {
      if (o.vy > 0) {
        // Briefly ignore thin tops while dropping through (S / Down).
        if ((o.dropT || 0) > 0 && r.h <= 36) continue;
        o.y = r.y;
        res.ground = true;
      } else if (o.vy < 0) {
        o.y = r.y + r.h + h;
        res.ceil = true;
      }
      o.vy = 0;
    }
  }
  void prevBottom;
  return res;
}

function burst(m, x, y, color, n, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = m.rng() * Math.PI * 2;
    const s = speed * (0.3 + m.rng());
    m.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.35 + m.rng() * 0.4, color, size: 2 + m.rng() * 3 });
  }
}

function isGod(m, f) {
  return !!(m.players?.[f.slot]?.godMode);
}

function godStrike(m, slot, dmg, kx, ky) {
  if (!m.players?.[slot]?.godMode) return { dmg, kx, ky };
  return { dmg: dmg * 2.5, kx: kx * 1.6, ky: ky * 1.6 };
}

function kill(m, f, killer, cause) {
  if (!f.alive) return;
  if (isGod(m, f)) return;
  // The podium is a movement break. A knockout puts the fighter back on their block.
  if (m.map?.stats) {
    const s = m.map.spawns[f.slot % m.map.spawns.length];
    burst(m, f.x, f.y - 30, COLORS[f.slot], 10, 220);
    Object.assign(f, freshFighter(f.slot, s));
    return;
  }
  f.alive = false;
  f.hp = 0;
  killRagdoll(f, f.lastKx || 0, f.lastKy || -200);
  burst(m, f.x, f.y - 30, COLORS[f.slot], 22, 380);
  m.events.push({ t: "die", slot: f.slot, killer, cause: cause || null });
  // Stats podium is not a fight: punches and falls there must not change totals.
  if (!m.map?.stats) {
    const victim = m.players[f.slot];
    if (victim) {
      victim.deaths = (victim.deaths || 0) + 1;
      if (cause === "fall") victim.falls = (victim.falls || 0) + 1;
    }
    if (killer != null && killer >= 0 && killer !== f.slot) {
      const killerP = m.players[killer];
      if (killerP) killerP.kills = (killerP.kills || 0) + 1;
    }
    noteKillCallouts(m, f.slot, killer, cause);
  }
  if (f.weapon) {
    m.drops.push({ x: f.x, y: f.y - 30, vx: (m.rng() - 0.5) * 200, vy: -250, weapon: f.weapon, ammo: f.ammo, grounded: false, life: 14 });
    f.weapon = null;
  }
}

function damage(m, f, amount, kx, ky, from) {
  if (!f.alive) return;
  if (isGod(m, f)) {
    // God mode: no health loss and no death. A light shove still reads as a hit.
    f.vx += kx * 0.35;
    f.vy += ky * 0.35;
    hitRagdoll(f, kx * 0.25, ky * 0.25);
    return;
  }
  f.hp -= amount;
  f.hurt = 0.18;
  f.vx += kx;
  f.vy += ky;
  f.lastKx = kx;
  f.lastKy = ky;
  hitRagdoll(f, kx, ky);
  burst(m, f.x, f.y - 34, COLORS[f.slot], 5, 180);
  if (f.hp <= 0) kill(m, f, from);
  else m.events.push({ t: "hit", slot: f.slot });
}


export function punchStage(charge) {
  if (charge < 0.2) return 0; // head
  if (charge < 0.45) return 1; // hand
  if (charge < 0.75) return 2; // belly
  return 3; // legs
}

const PUNCHES = [
  { dmg: 8, reach: 52, high: -52, low: -28, kx: 300, ky: -220, swing: 0.16 },
  { dmg: 11, reach: 64, high: -46, low: -16, kx: 420, ky: -160, swing: 0.18 },
  { dmg: 15, reach: 70, high: -36, low: -6, kx: 560, ky: -120, swing: 0.22 },
  { dmg: 18, reach: 82, high: -24, low: 6, kx: 700, ky: -80, swing: 0.26 },
];

function releasePunch(m, f, charge) {
  if (f.cool > 0) return;
  const kind = punchStage(charge || 0);
  const spec = PUNCHES[kind];
  f.punchKind = kind;
  f.cool = 0.28;
  f.swing = spec.swing;
  f.punchSide *= -1;
  m.events.push({ t: "swing" });
  const dir = Math.cos(f.aim) >= 0 ? 1 : -1;
  // A little lunge in the punch direction, stronger for the lower strikes.
  f.vx += dir * (40 + kind * 35);
  for (const o of m.fighters) {
    if (o === f || !o.alive) continue;
    const dx = o.x - f.x;
    const dy = (o.y - 32) - f.y;
    if (Math.abs(dx) < spec.reach && dy < spec.low + 28 && dy > spec.high - 28 && Math.sign(dx || dir) === dir) {
      const hit = godStrike(m, f.slot, spec.dmg, dir * spec.kx, spec.ky);
      damage(m, o, hit.dmg, hit.kx, hit.ky, f.slot);
    }
  }
  hitBarrelsMelee(m, f, dir, 6 + kind * 4);
}

function shoot(m, f, input) {
  const w = f.weapon ? WEAPONS[f.weapon] : null;
  if (f.cool > 0) return;
  if (!w) {
    releasePunch(m, f, 0);
    return;
  }
  if (w.melee) {
    f.cool = w.rate;
    f.swing = 0.2;
    f.ammo -= 1;
    m.events.push({ t: "swing" });
    const reach = f.weapon === "hammer" ? 84 : 78;
    const dir = Math.cos(f.aim) >= 0 ? 1 : -1;
    for (const o of m.fighters) {
      if (o === f || !o.alive) continue;
      const dx = o.x - f.x;
      const dy = o.y - 30 - (f.y - 34);
      if (Math.abs(dx) < reach && Math.abs(dy) < 60 && Math.sign(dx || dir) === dir) {
        const hit = godStrike(m, f.slot, w.dmg, dir * w.kick, -w.kick * 0.45);
        damage(m, o, hit.dmg, hit.kx, hit.ky, f.slot);
      }
    }
    hitBarrelsMelee(m, f, dir, 40);
    if (f.ammo <= 0) f.weapon = null;
    return;
  }
  f.cool = w.rate;
  f.ammo -= 1;
  const shooter = m.players[f.slot];
  if (shooter && !m.map?.stats) shooter.shots = (shooter.shots || 0) + 1;
  const hx = f.x + Math.cos(f.aim) * 34;
  const hy = f.y - 38 + Math.sin(f.aim) * 34;
  const pellet = godStrike(m, f.slot, w.dmg, w.kick, 0);
  for (let i = 0; i < w.pellets; i++) {
    const a = f.aim + (m.rng() - 0.5) * 2 * w.spread;
    m.bullets.push({
      x: hx,
      y: hy,
      vx: Math.cos(a) * w.speed,
      vy: Math.sin(a) * w.speed,
      dmg: pellet.dmg,
      kick: pellet.kx,
      owner: f.slot,
      life: 1.6,
    });
  }
  // Recoil pushes the shooter opposite the aim, hard enough to move and to lift you when firing down.
  f.vx -= Math.cos(f.aim) * w.recoil;
  f.vy -= Math.sin(f.aim) * w.recoil * 0.9;
  if (f.vy < -40) f.grounded = false;
  m.events.push({ t: "shot", weapon: f.weapon, x: hx, y: hy });
  if (f.ammo <= 0) {
    m.events.push({ t: "empty", x: f.x, y: f.y });
    f.weapon = null;
  }
  void input;
}

function hitBarrelsMelee(m, f, dir, dmg) {
  for (const b of m.barrels) {
    if (!b.alive) continue;
    const dx = b.x - f.x;
    if (Math.abs(dx) < 70 && Math.abs(b.y - 20 - (f.y - 30)) < 60 && Math.sign(dx || dir) === dir) {
      explode(m, b, f.slot);
      void dmg;
    }
  }
}

function explode(m, b, from) {
  if (!b.alive) return;
  b.alive = false;
  burst(m, b.x, b.y - 20, "#e8742a", 30, 520);
  burst(m, b.x, b.y - 20, "#2a2622", 14, 300);
  m.events.push({ t: "boom", x: b.x, y: b.y });
  if (!m.map?.stats) pushCallout(m, "KABOOM! 💥", { life: 1.6 });
  for (const o of m.fighters) {
    if (!o.alive) continue;
    const dx = o.x - b.x;
    const dy = o.y - 30 - (b.y - 20);
    const d = Math.hypot(dx, dy);
    if (d < 150) {
      const k = 1 - d / 170;
      const hit = godStrike(m, from, 70 * k + 10, (dx / (d || 1)) * 900 * k, (dy / (d || 1)) * 700 * k - 300);
      damage(m, o, hit.dmg, hit.kx, hit.ky, from);
    }
  }
  for (const o of m.barrels) {
    if (o.alive && Math.hypot(o.x - b.x, o.y - b.y) < 130) explode(m, o, from);
  }
}

function tryPickup(m, f) {
  for (const d of m.drops) {
    if (d.taken || d.noPickup > 0) continue;
    if (Math.abs(d.x - f.x) < 40 && Math.abs(d.y - (f.y - 30)) < 50) {
      if (f.weapon) {
        // swap: drop current weapon
        m.drops.push({ x: f.x, y: f.y - 40, vx: -f.face * 160, vy: -260, weapon: f.weapon, ammo: f.ammo, grounded: false, life: 12, noPickup: 0.4 });
      }
      f.weapon = d.weapon;
      f.ammo = d.ammo;
      d.taken = true;
      const grabber = m.players[f.slot];
      if (grabber && !m.map?.stats) grabber.pickups = (grabber.pickups || 0) + 1;
      m.events.push({ t: "pickup", slot: f.slot, weapon: d.weapon });
      if (!m.map?.stats && CALLABLE_WEAPONS.has(d.weapon)) {
        const w = WEAPONS[d.weapon];
        const emoji = WEAPON_EMOJI[d.weapon] || "🎁";
        pushCallout(m, `${playerLabel(m, f.slot)} GRABBED A ${w.name.toUpperCase()}! ${emoji}`, {
          slot: f.slot,
          life: 2.0,
        });
      }
      break;
    }
  }
}

function spawnDrop(m) {
  const map = mapOf(m);
  const spots = solidBoxes(m).filter((r) => r.w >= 60 && r.y > 80);
  if (!spots.length) return;
  const p = spots[Math.floor(m.rng() * spots.length)];
  const weapon = DROP_POOL[Math.floor(m.rng() * DROP_POOL.length)];
  m.drops.push({
    x: p.x + 30 + m.rng() * Math.max(10, p.w - 60),
    y: -30,
    vx: 0,
    vy: 0,
    weapon,
    ammo: WEAPONS[weapon].ammo,
    grounded: false,
    life: 16,
  });
}

function laserOn(hz, t) {
  return ((t + hz.phase) % hz.period) < hz.on;
}

function stepRagdolls(m, dt) {
  const rects = solidBoxes(m);
  const boards = planks(m);
  for (const f of m.fighters) stepRagdoll(f, rects, dt, boards);
}

// inputs: array indexed by slot: {l, r, u, d, fire, aim|null}
export function step(m, inputs, dt) {
  m.time += dt;
  m.events = m.events.filter((e) => e.fresh === undefined);
  for (const e of m.events) e.fresh = false;
  ageCallouts(m, dt);

  for (const p of m.parts) {
    p.life -= dt;
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  m.parts = m.parts.filter((p) => p.life > 0);

  if (m.phase === "intro") {
    m.phaseT -= dt;
    if (m.phaseT <= 0) {
      m.phase = "fight";
      m.events.push({ t: "fight" });
    }
    stepRagdolls(m, dt);
    return;
  }
  if (m.phase === "over") {
    m.phaseT -= dt;
    if (m.phaseT <= 0) beginTravel(m);
    else stepRagdolls(m, dt);
    return;
  }
  if (m.phase === "travel") {
    m.phaseT -= dt;
    const dur = m.travelDur || 2.6;
    const u = Math.max(0, Math.min(1, 1 - m.phaseT / dur));
    const e = u * u * (3 - 2 * u);
    m.fighters.forEach((f, i) => {
      const a = m.travelFrom[i];
      const b = m.targets[i];
      f.x = a.x + (b.x - a.x) * e;
      f.y = a.y + (b.y - a.y) * e - Math.sin(u * Math.PI) * 150;
      f.vx = (b.x - a.x) * 0.6;
      f.grounded = false;
    });
    if (m.phaseT <= 0) finishTravel(m);
    return;
  }
  if (m.phase === "done") {
    stepRagdolls(m, dt);
    return;
  }

  const map = mapOf(m);
  m.fightT = (m.fightT || 0) + dt;

  stepProps(m, dt);

  m.dropTimer -= dt;
  if (!map.stats && m.dropTimer <= 0) {
    spawnDrop(m);
    m.dropTimer = 2.6 + m.rng() * 2.2;
  }

  m.fighters.forEach((f, i) => {
    if (!f.alive) return;
    if (isGod(m, f)) f.hp = 100;
    const inp = inputs[i] || {};
    f.cool = Math.max(0, f.cool - dt);
    f.swing = Math.max(0, f.swing - dt);
    f.hurt = Math.max(0, f.hurt - dt);
    f.dropT = Math.max(0, f.dropT - dt);

    const move = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    if (move !== 0) {
      f.vx += move * ACCEL * dt;
      f.vx = Math.max(-RUN, Math.min(RUN, f.vx));
      f.face = move;
      f.walk += dt * 12;
    } else {
      const fr = (f.grounded ? 2600 : 700) * dt;
      if (Math.abs(f.vx) <= fr) f.vx = 0;
      else f.vx -= Math.sign(f.vx) * fr;
    }

    if (typeof inp.aim === "number") f.aim = inp.aim;
    else if (move !== 0) f.aim = move > 0 ? 0 : Math.PI;
    if (typeof inp.aim !== "number" && inp.u && move === 0) f.aim = -Math.PI / 2;

    if (inp.d) {
      if (f.grounded) {
        // Drop through thin platforms only (Stick Fight style). Thick ground stays solid.
        const under = solidRects(m).some((r) =>
          r.h <= 36 &&
          f.x > r.x && f.x < r.x + r.w &&
          f.y >= r.y - 2 && f.y <= r.y + 8
        );
        if (under) {
          f.dropT = 0.2;
          f.grounded = false;
          f.vy = Math.max(f.vy, 140);
        }
      } else {
        // Fast fall in air.
        f.vy = Math.min(1400, f.vy + 2400 * dt);
      }
    }
    if (inp.u && !f.jumpHeld) {
      if (f.grounded) {
        f.vy = JUMP;
        f.grounded = false;
        f.jumps = 1;
        // Jumping while reeling from a hit snaps the drawn stick back toward pose
        // so the fighter visibly launches instead of leaving a heap on the floor.
        if (f.rag) f.rag.loose = Math.min(f.rag.loose, 0.35);
        m.events.push({ t: "jump" });
      } else if (isGod(m, f) || f.jumps < 2) {
        // Without god mode: one air jump until landing. With god mode: unlimited.
        // Leaving the ground without jumping (ledge, knockback) still gives a
        // full-strength jump, but it uses up the single air jump.
        const airJump = f.jumps >= 1;
        f.vy = airJump ? JUMP * 0.88 : JUMP;
        f.jumps = Math.max(f.jumps, 1) + 1;
        if (f.rag) f.rag.loose = Math.min(f.rag.loose, airJump ? 0.2 : 0.35);
        if (airJump) burst(m, f.x, f.y, "#8a7f6a", 5, 120);
        m.events.push({ t: "jump" });
      }
    }
    f.jumpHeld = !!inp.u;

    f.vy += GRAV * dt;
    if (f.vy > 1400) f.vy = 1400;
    pushCrates(m, f, PW, PH);
    const prevFeet = f.y;
    const res = moveBox(m, f, PW, PH, dt);
    f.grounded = res.ground;
    if (!f.grounded && !(f.dropT > 0)) {
      const land = landOnPlanks(m, f, prevFeet, PW / 2);
      if (land) {
        f.y = land.surf;
        f.vy = 0;
        f.grounded = true;
        f.stand = land.p;
      }
    }
    if (f.grounded) f.jumps = 0;

    if (!f.weapon) {
      if (inp.fire) {
        f.charging = true;
        f.charge = Math.min(1.4, (f.charge || 0) + dt);
      } else if (f.charging || f.fireHeld) {
        releasePunch(m, f, f.charge || 0);
        f.charging = false;
        f.charge = 0;
      }
    } else {
      f.charging = false;
      f.charge = 0;
      if (inp.fire) shoot(m, f, inp);
    }
    f.fireHeld = !!inp.fire;
    tryPickup(m, f);

    // Hazards
    for (const hz of map.hazards) {
      if (hz.type === "spikes" && overlap(f.x - PW / 2, f.y - PH, PW, PH, hz)) kill(m, f, -1);
      if (hz.type === "laser" && laserOn(hz, m.time) && overlap(f.x - PW / 2, f.y - PH, PW, PH, hz)) kill(m, f, -1);
      if (hz.type === "lava" && overlap(f.x - PW / 2, f.y - PH, PW, PH, hz)) kill(m, f, -1);
    }
    // Leave the arena on any side and you are out — including above the top,
    // so climbing cannot stall a round. God mode ignores this, like any knockout.
    if (f.y > H + 80 || f.y < -80 || f.x < -80 || f.x > W + 80) {
      if (map.stats) {
        // Keep the podium populated: put wanderers back on their colored block.
        const s = map.spawns[f.slot % map.spawns.length];
        f.x = s.x;
        f.y = s.y;
        f.vx = 0;
        f.vy = 0;
        f.grounded = false;
        f.jumps = 0;
      } else {
        kill(m, f, -1, "fall");
      }
    }
  });

  // Bullets
  for (const b of m.bullets) {
    b.life -= dt;
    const steps = 3;
    for (let s = 0; s < steps && b.life > 0; s++) {
      b.x += (b.vx * dt) / steps;
      b.y += (b.vy * dt) / steps;
      let dead = false;
      const propHit = bulletHitsProp(m, b);
      if (propHit) {
        dead = true;
        burst(m, b.x, b.y, propHit.color, 4, 140);
      }
      for (const r of dead ? [] : map.platforms) {
        if (r.decor) continue;
        if (b.x > r.x && b.x < r.x + r.w && b.y > r.y && b.y < r.y + r.h) {
          dead = true;
          burst(m, b.x, b.y, "#5b5146", 3, 120);
          break;
        }
      }
      if (!dead) {
        for (const o of m.fighters) {
          if (!o.alive || o.slot === b.owner) continue;
          if (Math.abs(b.x - o.x) < PW / 2 + 4 && b.y > o.y - PH - 4 && b.y < o.y + 2) {
            const sp = Math.hypot(b.vx, b.vy) || 1;
            damage(m, o, b.dmg, (b.vx / sp) * b.kick, (b.vy / sp) * b.kick * 0.5 - 80, b.owner);
            dead = true;
            break;
          }
        }
      }
      if (!dead) {
        for (const br of m.barrels) {
          if (br.alive && Math.abs(b.x - br.x) < 16 && b.y > br.y - 38 && b.y < br.y) {
            explode(m, br, b.owner);
            dead = true;
            break;
          }
        }
      }
      if (dead || b.x < -20 || b.x > W + 20 || b.y > H + 20 || b.y < -20) {
        b.life = 0;
        break;
      }
    }
  }
  m.bullets = m.bullets.filter((b) => b.life > 0);

  // Weapon drops
  for (const d of m.drops) {
    d.life -= dt;
    if (d.noPickup) d.noPickup -= dt;
    if (!d.grounded) {
      d.vy += GRAV * 0.7 * dt;
      const box = { x: d.x, y: d.y + 8, vx: d.vx, vy: d.vy };
      const res = moveBox(m, box, 26, 16, dt);
      d.x = box.x;
      d.y = box.y - 8;
      d.vx = box.vx * 0.98;
      d.vy = box.vy;
      if (res.ground) {
        d.grounded = true;
        d.vx = 0;
      }
    }
    if (d.y > H + 60) d.life = 0;
  }
  m.drops = m.drops.filter((d) => !d.taken && d.life > 0);

  // Stats podium: no flood, no scoring — just mess around while factoids roll.
  if (m.map?.stats) {
    refreshFactoid(m, dt);
    stepRagdolls(m, dt);
    if (m.fightT >= STATS_DURATION) endStatsRound(m);
    return;
  }

  // Sudden death: after 40 seconds the arena floods from the bottom.
  if (m.fightT > 40) {
    const floodTop = H - (m.fightT - 40) * 22;
    for (const f of m.fighters) if (f.alive && f.y - 10 > floodTop) kill(m, f, -1);
  }

  stepRagdolls(m, dt);

  const alive = m.fighters.filter((f) => f.alive);
  if (alive.length <= 1 && m.fighters.length > 1) {
    m.phase = "over";
    m.phaseT = 2.6;
    noteFightFinished(m);
    if (alive.length === 1) {
      m.winner = alive[0].slot;
      m.crown = m.winner;
      m.players[m.winner].wins += 1;
      m.events.push({ t: "win", slot: m.winner });
      const winName = playerLabel(m, m.winner);
      if (m.players[m.winner].wins >= WINS_NEEDED) {
        m.phase = "done";
        m.matchWinner = m.winner;
        m.wantStats = false;
        pushCallout(m, `${winName} ${winVerb(winName)} THE MATCH! 🏆`, { slot: m.winner, life: 3.2 });
      } else {
        pushCallout(m, `${winName} ${winVerb(winName)} THE ROUND! 👑`, { slot: m.winner, life: 2.6 });
      }
    } else {
      m.winner = null;
      m.events.push({ t: "draw" });
      pushCallout(m, "EVERYBODY LOST! 🙃", { life: 2.2 });
    }
  }
}

export function rematch(m) {
  for (const p of m.players) {
    p.wins = 0;
    Object.assign(p, blankStats());
  }
  m.matchWinner = null;
  m.crown = null;
  m.round = 0;
  m.fightsDone = 0;
  m.wantStats = false;
  m.factoid = null;
  m.factoidT = 0;
  m.callouts = [];
  m.multiKill = null;
  m.firstBlood = false;
  startRound(m);
}

// Stick Fight style: one loud all-caps factoid about a notable player.
export function buildFactoids(m) {
  const lines = [];
  const add = (text) => {
    if (text) lines.push(text);
  };
  const ranked = (key) =>
    [...m.players]
      .map((p, i) => ({ i, v: p[key] || 0, name: playerLabel(m, i) }))
      .sort((a, b) => b.v - a.v);

  const kills = ranked("kills");
  const falls = ranked("falls");
  const deaths = ranked("deaths");
  const shots = ranked("shots");
  const pickups = ranked("pickups");
  const wins = ranked("wins");

  if (kills[0]?.v > 0) add(`💀 ${kills[0].name} ${hasVerb(kills[0].name)} ${kills[0].v} KILL${kills[0].v === 1 ? "" : "S"}. WATCH OUT!`);
  if (falls[0]?.v > 0) add(`💨 ${falls[0].name} ${hasVerb(falls[0].name)} FALLEN OFF THE MAP ${falls[0].v} TIME${falls[0].v === 1 ? "" : "S"}. GET BETTER ${falls[0].name}!`);
  if (shots[0]?.v > 0) add(`🔫 DONT GET INTO A FIRE FIGHT WITH ${shots[0].name} THEY HAVE FIRED ${shots[0].v} SHOTS`);
  if (pickups[0]?.v > 0) add(`🎁 ${pickups[0].name} GRABBED THE MOST WEAPONS (${pickups[0].v})`);
  if (deaths[0]?.v > 0) add(`☠️ ${deaths[0].name} ${hasVerb(deaths[0].name)} DIED ${deaths[0].v} TIME${deaths[0].v === 1 ? "" : "S"}`);
  if (wins[0]?.v > 0) add(`👑 ${wins[0].name} ${leadVerb(wins[0].name)} WITH ${wins[0].v} ROUND WIN${wins[0].v === 1 ? "" : "S"}`);
  if (kills.length > 1 && kills[kills.length - 1].v === 0 && kills[0].v > 0) {
    const zero = kills[kills.length - 1];
    add(`😅 ${zero.name} STILL ${hasVerb(zero.name)} ZERO KILLS`);
  }
  if (!lines.length) {
    add("📊 STATS SO FAR... NOTHING TO BRAG ABOUT YET");
    add("⚔️ KEEP FIGHTING");
  }
  return lines;
}

function refreshFactoid(m, dt) {
  m.factoidT = (m.factoidT || 0) - dt;
  if (m.factoidT > 0 && m.factoid) return;
  const lines = buildFactoids(m);
  if (!lines.length) {
    m.factoid = null;
    return;
  }
  let next = lines[Math.floor(m.rng() * lines.length)];
  if (lines.length > 1 && next === m.factoid) {
    next = lines[(lines.indexOf(next) + 1) % lines.length];
  }
  m.factoid = next;
  m.factoidT = 2.6;
}

function endStatsRound(m) {
  m.phase = "over";
  m.phaseT = 1.1;
  m.winner = null;
  m.events.push({ t: "draw" });
}

function noteFightFinished(m) {
  if (m.map?.stats) return;
  m.fightsDone = (m.fightsDone || 0) + 1;
  if (m.fightsDone > 0 && m.fightsDone % STATS_EVERY === 0) m.wantStats = true;
}

function packPrev(m) {
  const fake = { props: m.prevProps, map: MAPS[m.prevMap] };
  return packProps(fake);
}

function r1(n) {
  return Math.round(n * 10) / 10;
}
function r2(n) {
  return Math.round(n * 100) / 100;
}

export function snapshot(m) {
  return {
    mi: m.mapIndex,
    rd: m.round,
    ph: m.phase,
    pt: r2(m.phaseT),
    tm: r2(m.time),
    ft: r2(m.fightT || 0),
    wn: m.winner,
    cr: m.crown ?? null,
    pm: m.prevMap ?? null,
    td: m.travelDur || 2.6,
    tf: m.travelFrom ? m.travelFrom.map((p) => [r1(p.x), r1(p.y)]) : null,
    tg: m.targets ? m.targets.map((p) => [r1(p.x), r1(p.y)]) : null,
    pp: packProps(m),
    pmProps: m.prevProps ? packPrev(m) : null,
    mw: m.matchWinner,
    sc: m.players.map((p) => p.wins),
    st: m.players.map((p) => [p.kills || 0, p.deaths || 0, p.falls || 0, p.shots || 0, p.pickups || 0]),
    fd: m.fightsDone || 0,
    ws: m.wantStats ? 1 : 0,
    fo: m.factoid || null,
    co: (m.callouts || []).map((c) => [c.text, r2(c.life), r2(c.max), c.slot == null ? -1 : c.slot]),
    kd: m.players.map((p) => [p.name, p.kind]),
    gd: m.players.map((p) => (p.godMode ? 1 : 0)),
    f: m.fighters.map((f) => [r1(f.x), r1(f.y), r1(f.vx), r1(f.vy), f.face, r2(f.aim), Math.max(0, Math.round(f.hp)), f.alive ? 1 : 0, f.weapon || 0, f.ammo, r2(f.swing), r2(f.hurt), r2(f.walk), f.grounded ? 1 : 0, f.punchSide, packRagdoll(f), r2(f.charge || 0), f.charging ? 1 : 0, f.punchKind ?? 1]),
    b: m.bullets.map((b) => [r1(b.x), r1(b.y), Math.round(b.vx), Math.round(b.vy)]),
    d: m.drops.map((d) => [r1(d.x), r1(d.y), d.weapon, r2(d.life)]),
    br: m.barrels.map((b) => (b.alive ? 1 : 0)),
    ev: m.events.filter((e) => e.fresh === false).map((e) => ({ ...e })),
  };
}

export function fromSnapshot(s, prev) {
  const m = prev || { parts: [] };
  m.mapIndex = s.mi;
  m.round = s.rd;
  m.phase = s.ph;
  m.phaseT = s.pt;
  m.time = s.tm;
  m.fightT = s.ft || 0;
  m.winner = s.wn;
  m.crown = s.cr ?? null;
  m.prevMap = s.pm ?? null;
  m.travelDur = s.td || 2.6;
  m.travelFrom = s.tf ? s.tf.map((a) => ({ x: a[0], y: a[1] })) : null;
  m.targets = s.tg ? s.tg.map((a) => ({ x: a[0], y: a[1] })) : null;
  m.matchWinner = s.mw;
  m.fightsDone = s.fd || 0;
  m.wantStats = !!s.ws;
  m.factoid = s.fo || null;
  m.callouts = (s.co || []).map((a) => ({
    text: a[0],
    life: a[1],
    max: a[2] || a[1],
    slot: a[3] < 0 ? null : a[3],
  }));
  m.players = s.kd.map((k, i) => {
    const st = (s.st && s.st[i]) || [0, 0, 0, 0, 0];
    return {
      slot: i,
      name: k[0],
      kind: k[1],
      wins: s.sc[i],
      godMode: !!(s.gd && s.gd[i]),
      kills: st[0] || 0,
      deaths: st[1] || 0,
      falls: st[2] || 0,
      shots: st[3] || 0,
      pickups: st[4] || 0,
    };
  });
  m.fighters = s.f.map((a, i) => ({
    slot: i, x: a[0], y: a[1], vx: a[2], vy: a[3], face: a[4], aim: a[5], hp: a[6], alive: !!a[7],
    weapon: a[8] || null, ammo: a[9], swing: a[10], hurt: a[11], walk: a[12], grounded: !!a[13], punchSide: a[14],
    charge: a[16] || 0, charging: !!a[17], punchKind: a[18] ?? 1,
  }));
  m.fighters.forEach((f, i) => unpackRagdoll(f, s.f[i][15]));
  m.bullets = s.b.map((a) => ({ x: a[0], y: a[1], vx: a[2], vy: a[3] }));
  m.drops = s.d.map((a) => ({ x: a[0], y: a[1], weapon: a[2], life: a[3] }));
  const map = MAPS[s.mi];
  m.map = map;
  unpackProps(m, s.pp);
  if (m.prevMap != null && s.pmProps) {
    const prevMap = { props: null, map: MAPS[m.prevMap] };
    unpackProps(prevMap, s.pmProps);
    m.prevProps = prevMap.props;
  }
  m.barrels = map.barrels.map((b, i) => ({ id: i, x: b.x, y: b.y, alive: !!s.br[i] }));
  m.parts = m.parts || [];
  return m;
}

export function tickParts(m, dt) {
  for (const p of m.parts) {
    p.life -= dt;
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  m.parts = m.parts.filter((p) => p.life > 0);
  ageCallouts(m, dt);
}

export function spawnPartsFor(m, ev) {
  if (!m.parts) m.parts = [];
  if (!m.rng) m.rng = mulberry(7);
  if (ev.t === "die") burst(m, m.fighters[ev.slot]?.x ?? 0, (m.fighters[ev.slot]?.y ?? 0) - 30, COLORS[ev.slot], 18, 380);
  if (ev.t === "boom") {
    burst(m, ev.x, ev.y - 20, "#e8742a", 30, 520);
    burst(m, ev.x, ev.y - 20, "#2a2622", 14, 300);
  }
}
