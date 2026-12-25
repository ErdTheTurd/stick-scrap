// Dynamic arena pieces: movable crates, balance beams, shootable chains,
// one-time-step blocks, moving platforms, rotating platforms, treadmills,
// breakable ice, sinking lava pillars, blinking ghost platforms, and
// pivoting laser platforms. The host simulates these; guests rebuild them
// from snapshots.

export const KINDS = ["crate", "beam", "chain", "step", "mover", "spin", "belt", "ice", "sink", "blink", "pivot"];

const G = 2100;

export function buildProps(map) {
  const list = [];
  const add = (kind, o) => list.push({ kind, id: list.length, ...o });
  for (const c of map.crates || []) add("crate", { x: c.x, y: c.y, w: c.w, h: c.h, vx: 0, vy: 0, ang: 0, long: !!c.long, grounded: false });
  for (const b of map.beams || []) add("beam", { cx: b.cx, cy: b.cy, len: b.len, ang: 0, av: 0, torque: 0 });
  for (const c of map.chains || []) {
    add("chain", { x: c.x, y: c.y, w: c.w, h: c.h, top: c.top, links: c.links.map((lx) => ({ x: lx, hp: c.hp, max: c.hp })), falling: false, vy: 0, gone: false });
  }
  for (const s of map.steps || []) add("step", { x: s.x, y: s.y, w: s.w, h: s.h, t: -1, gone: false, vy: 0, shake: 0, delay: s.delay ?? 0.9 });
  for (const mv of map.movers || []) add("mover", { x0: mv.x, y0: mv.y, x: mv.x, y: mv.y, w: mv.w, h: mv.h, dx: mv.dx, dy: mv.dy, period: mv.period, t: 0, pvx: 0, pvy: 0 });
  for (const s of map.spins || []) add("spin", { cx: s.cx, cy: s.cy, len: s.len, ang: s.ang || 0, speed: s.speed });
  for (const b of map.belts || []) add("belt", { x: b.x, y: b.y, w: b.w, h: b.h, speed: b.speed, scroll: 0 });
  for (const i of map.ice || []) add("ice", { x: i.x, y: i.y, w: i.w, h: i.h, hp: i.hp, max: i.hp, gone: false });
  for (const s of map.sinks || []) add("sink", { x: s.x, y0: s.y, y: s.y, w: s.w, h: s.h, vy: 0, load: 0 });
  for (const b of map.blinks || []) add("blink", { x: b.x, y: b.y, w: b.w, h: b.h, period: b.period, off: b.off, phase: b.phase, t: 0 });
  for (const p of map.pivots || []) add("pivot", { cx: p.cx, cy: p.cy, len: p.len, ang: 0, av: 0, torque: 0 });
  list.forEach((p, i) => (p.id = i));
  return list;
}

function blinkOn(p) {
  const t = (p.t + p.phase) % p.period;
  return t < p.period - p.off;
}
export function blinkAlpha(p) {
  const t = (p.t + p.phase) % p.period;
  const solid = p.period - p.off;
  if (t < solid) return t > solid - 0.5 && Math.floor(t * 10) % 2 === 0 ? 0.45 : 1;
  return 0.12;
}

// Axis-aligned solids that block players and bullets.
export function solidBoxes(m) {
  const map = m.map;
  const out = map.platforms
    .filter((r) => !r.decor)
    .map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, kind: "static" }));
  for (const p of m.props || []) {
    if (p.kind === "crate") out.push(p);
    else if (p.kind === "chain" && !p.gone && !p.falling) out.push(p);
    else if (p.kind === "step" && !p.gone && p.t < (p.delay ?? 0.9)) out.push(p);
    else if (p.kind === "mover") out.push(p);
    else if (p.kind === "belt") out.push(p);
    else if (p.kind === "ice" && !p.gone) out.push(p);
    else if (p.kind === "sink") out.push(p);
    else if (p.kind === "blink" && blinkOn(p)) out.push(p);
  }
  return out;
}

// Rotated thin platforms: beams, spins, pivots. Local x along the plank.
export function planks(m) {
  return (m.props || []).filter((p) => p.kind === "beam" || p.kind === "spin" || p.kind === "pivot");
}

const THICK = 16;

// Surface hit for a falling box bottom. Returns surface y or null.
function plankSurface(p, x, prevFeet, feet, halfW) {
  const c = Math.cos(p.ang), s = Math.sin(p.ang);
  // plank direction (c, s). Top normal points up: (s, -c) if we choose...
  // normal pointing upward: rotate direction by -90 => (s, -c); ensure upward.
  let nx = s, ny = -c;
  if (ny > 0) { nx = -nx; ny = -ny; }
  // For near-vertical planks, skip standing.
  if (ny > -0.35) return null;
  // Solve for feet point: point = center + along*dir + top*normal? Use line: the top surface.
  // Top surface line passes through center + normal * THICK/2.
  const tx = p.cx + nx * THICK * 0.5;
  const ty = p.cy + ny * THICK * 0.5;
  // line: (X - tx) * nx + (Y - ty) * ny = 0 => Y
  const surf = ty - ((x - tx) * nx) / ny;
  // within plank length, measured along direction
  const along = (x - p.cx) * c + (surf - p.cy) * s;
  if (Math.abs(along) > p.len / 2 + halfW * 0.4) return null;
  if (prevFeet <= surf + 14 && feet >= surf - 2) return surf;
  return null;
}

export function landOnPlanks(m, f, prevFeet, halfW) {
  let best = null;
  for (const p of planks(m)) {
    if (f.vy < -20) continue;
    const surf = plankSurface(p, f.x, prevFeet, f.y, halfW);
    if (surf != null && (best == null || surf < best.surf)) best = { surf, p };
  }
  return best;
}

export function stepProps(m, dt) {
  const props = m.props || [];
  const solids = m.map.platforms;
  for (const p of props) {
    if (p.kind === "mover") {
      p.t += dt;
      const k = (1 - Math.cos((p.t / p.period) * Math.PI * 2)) / 2;
      const nx = p.x0 + p.dx * k;
      const ny = p.y0 + p.dy * k;
      p.pvx = (nx - p.x) / dt;
      p.pvy = (ny - p.y) / dt;
      // carry riders
      for (const f of m.fighters) {
        if (!f.alive) continue;
        if (Math.abs(f.y - p.y) < 3 && f.x > p.x - 10 && f.x < p.x + p.w + 10) {
          f.x += nx - p.x;
          f.y += ny - p.y;
        }
      }
      p.x = nx;
      p.y = ny;
    } else if (p.kind === "spin") {
      const prev = p.ang;
      p.ang += p.speed * dt;
      carryPlank(m, p, prev);
    } else if (p.kind === "belt") {
      p.scroll += p.speed * dt;
      for (const f of m.fighters) {
        if (f.alive && Math.abs(f.y - p.y) < 3 && f.x > p.x && f.x < p.x + p.w) f.x += p.speed * dt;
      }
    } else if (p.kind === "blink") {
      p.t += dt;
    } else if (p.kind === "beam" || p.kind === "pivot") {
      // torque from standing fighters
      let tq = p.torque || 0;
      p.torque = 0;
      for (const f of m.fighters) {
        if (!f.alive || f.stand !== p) continue;
        const c = Math.cos(p.ang), s = Math.sin(p.ang);
        const along = (f.x - p.cx) * c + (f.y - p.cy) * s;
        tq += along * 0.0022;
      }
      const spring = p.kind === "pivot" ? 3.2 : 0.25;
      p.av += (tq - p.ang * spring) * dt * 60 * 0.16;
      p.av *= Math.pow(p.kind === "pivot" ? 0.25 : 0.45, dt);
      const prev = p.ang;
      p.ang += p.av * dt;
      const lim = p.kind === "pivot" ? 0.9 : 0.62;
      if (p.ang > lim) { p.ang = lim; p.av = 0; }
      if (p.ang < -lim) { p.ang = -lim; p.av = 0; }
      carryPlank(m, p, prev);
    } else if (p.kind === "sink") {
      const loaded = m.fighters.some((f) => f.alive && Math.abs(f.y - p.y) < 3 && f.x > p.x - 8 && f.x < p.x + p.w + 8);
      const target = loaded ? 1 : 0;
      p.load += (target - p.load) * Math.min(1, dt * 3);
      const prevY = p.y;
      const want = p.y0 + p.load * 230;
      p.y += (want - p.y) * Math.min(1, dt * 2.2);
      for (const f of m.fighters) {
        if (f.alive && Math.abs(f.y - prevY) < 3 && f.x > p.x - 8 && f.x < p.x + p.w + 8) f.y += p.y - prevY;
      }
    } else if (p.kind === "step") {
      if (p.gone) continue;
      const delay = p.delay ?? 0.9;
      if (p.t < 0) {
        const stood = m.fighters.some((f) => f.alive && Math.abs(f.y - p.y) < 3 && f.x > p.x - 6 && f.x < p.x + p.w + 6);
        if (stood) p.t = 0;
      } else {
        p.t += dt;
        if (p.t > delay) {
          p.vy += G * 0.6 * dt;
          p.y += p.vy * dt;
          if (p.y > 900) p.gone = true;
        }
      }
    } else if (p.kind === "chain") {
      if (p.gone) continue;
      if (p.falling) {
        p.vy += G * 0.7 * dt;
        p.y += p.vy * dt;
        if (p.y > 960) p.gone = true;
      }
    }
  }
  stepCrates(m, dt, solids);
  for (const f of m.fighters) f.stand = null;
}

function carryPlank(m, p, prevAng) {
  const d = p.ang - prevAng;
  for (const f of m.fighters) {
    if (!f.alive) continue;
    if (f.stand === p || onPlank(p, f)) {
      // rotate rider around pivot a little and keep feet on surface
      const rx = f.x - p.cx, ry = f.y - p.cy;
      const c = Math.cos(d), s = Math.sin(d);
      f.x = p.cx + rx * c - ry * s;
      f.y = p.cy + rx * s + ry * c;
      const surf = surfaceAt(p, f.x);
      if (surf != null && Math.abs(f.y - surf) < 26) f.y = surf;
    }
  }
}

function surfaceAt(p, x) {
  const c = Math.cos(p.ang), s = Math.sin(p.ang);
  let nx = s, ny = -c;
  if (ny > 0) { nx = -nx; ny = -ny; }
  if (ny > -0.35) return null;
  const tx = p.cx + nx * THICK * 0.5;
  const ty = p.cy + ny * THICK * 0.5;
  const surf = ty - ((x - tx) * nx) / ny;
  const along = (x - p.cx) * c + (surf - p.cy) * s;
  if (Math.abs(along) > p.len / 2 + 10) return null;
  return surf;
}

function onPlank(p, f) {
  const surf = surfaceAt(p, f.x);
  return surf != null && Math.abs(f.y - surf) < 4;
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function stepCrates(m, dt, solids) {
  const crates = (m.props || []).filter((p) => p.kind === "crate");
  for (const c of crates) {
    c.vy += G * dt;
    if (c.vy > 1500) c.vy = 1500;
    c.x += c.vx * dt;
    // horizontal collisions
    for (const s of solids) {
      if (overlap(c, s)) {
        if (c.vx > 0) c.x = s.x - c.w;
        else if (c.vx < 0) c.x = s.x + s.w;
        c.vx *= -0.2;
      }
    }
    c.y += c.vy * dt;
    c.grounded = false;
    const floor = m.map.crateFloor;
    if (floor != null && c.y + c.h > floor) {
      c.y = floor - c.h;
      c.vy = 0;
      c.grounded = true;
    }
    for (const s of solids) {
      if (overlap(c, s)) {
        if (c.vy > 0) { c.y = s.y - c.h; c.grounded = true; }
        else if (c.vy < 0) c.y = s.y + s.h;
        c.vy = 0;
      }
    }
    c.vx *= Math.pow(c.grounded ? 0.05 : 0.6, dt);
    if (Math.abs(c.vx) < 4) c.vx = 0;
  }
  // crate vs crate, a few iterations
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < crates.length; i++) {
      for (let j = i + 1; j < crates.length; j++) {
        const a = crates[i], b = crates[j];
        if (!overlap(a, b)) continue;
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (oy <= ox) {
          const top = a.y < b.y ? a : b;
          const bot = top === a ? b : a;
          const push = oy;
          // stack: lower one supports upper
          top.y -= push;
          if (top.vy > 0) top.vy = 0;
          top.grounded = true;
          // friction share horizontal speed
          const avg = (top.vx + bot.vx) * 0.5;
          top.vx += (avg - top.vx) * 0.5;
        } else {
          const left = a.x < b.x ? a : b;
          const right = left === a ? b : a;
          left.x -= ox / 2;
          right.x += ox / 2;
          const v = left.vx;
          left.vx = right.vx * 0.6;
          right.vx = v * 0.6;
        }
      }
    }
  }
}

// Player pushes crates horizontally. Called after horizontal move intent, before collision.
export function pushCrates(m, f, w, h) {
  for (const c of m.props || []) {
    if (c.kind !== "crate") continue;
    const px = f.x - w / 2, py = f.y - h;
    if (px < c.x + c.w && px + w > c.x && py < c.y + c.h - 4 && py + h > c.y + 6) {
      if (f.vx > 0 && f.x < c.x + c.w / 2) {
        c.vx = Math.max(c.vx, Math.max(f.vx, 120) * 0.9);
        f.x = c.x - w / 2;
      } else if (f.vx < 0 && f.x > c.x + c.w / 2) {
        c.vx = Math.min(c.vx, Math.min(f.vx, -120) * 0.9);
        f.x = c.x + c.w + w / 2;
      }
    }
  }
}

// Bullet hit on props. Returns true if the bullet is consumed.
export function bulletHitsProp(m, b) {
  for (const p of m.props || []) {
    if (p.kind === "crate") {
      if (b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) {
        const sp = Math.hypot(b.vx, b.vy) || 1;
        p.vx += (b.vx / sp) * 140;
        p.vy += Math.min(0, (b.vy / sp) * 80);
        return { hit: true, color: "#c89a52" };
      }
    } else if (p.kind === "chain" && !p.falling && !p.gone) {
      for (const l of p.links) {
        if (l.hp > 0 && Math.abs(b.x - l.x) < 9 && b.y > p.top && b.y < p.y + 2) {
          l.hp -= 1;
          if (p.links.every((q) => q.hp <= 0)) {
            p.falling = true;
            p.vy = 40;
          }
          return { hit: true, color: "#9aa3b5" };
        }
      }
      if (b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) return { hit: true, color: "#5b5146" };
    } else if (p.kind === "ice" && !p.gone) {
      if (b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) {
        p.hp -= 1;
        if (p.hp <= 0) p.gone = true;
        return { hit: true, color: "#cfeeff" };
      }
    } else if (p.kind === "beam" || p.kind === "pivot") {
      const surf = surfaceAt(p, b.x);
      if (surf != null && Math.abs(b.y - (surf + THICK / 2)) < THICK) {
        const c = Math.cos(p.ang), s = Math.sin(p.ang);
        const along = (b.x - p.cx) * c + (b.y - p.cy) * s;
        p.av += along * (b.vy >= 0 ? 0.004 : -0.002);
        return { hit: true, color: "#8a7a66" };
      }
    } else if (p.kind === "step" && !p.gone && p.t < (p.delay ?? 0.9)) {
      if (b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) return { hit: true, color: "#d8c9a0" };
    } else if (p.kind === "mover" || p.kind === "sink" || (p.kind === "blink" && blinkOn(p)) || p.kind === "belt") {
      if (b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) return { hit: true, color: "#5b5146" };
    } else if (p.kind === "spin") {
      const surf = surfaceAt(p, b.x);
      if (surf != null && Math.abs(b.y - (surf + THICK / 2)) < THICK) return { hit: true, color: "#5b5146" };
    }
  }
  return null;
}

export function packProps(m) {
  return (m.props || []).map((p) => {
    const r = (n) => Math.round(n * 10) / 10;
    switch (p.kind) {
      case "crate": return [r(p.x), r(p.y)];
      case "beam": case "pivot": return [r(p.ang * 100)];
      case "chain": return [r(p.y), p.falling ? 1 : 0, p.gone ? 1 : 0, ...p.links.map((l) => l.hp)];
      case "step": return [r(p.y), Math.round(p.t * 100) / 100, p.gone ? 1 : 0];
      case "mover": return [r(p.x), r(p.y)];
      case "spin": return [r(p.ang * 100)];
      case "belt": return [Math.round(p.scroll)];
      case "ice": return [p.hp, p.gone ? 1 : 0];
      case "sink": return [r(p.y)];
      case "blink": return [r(p.t)];
      default: return [];
    }
  });
}

export function unpackProps(m, data) {
  m.props = buildProps(m.map);
  if (!data) return;
  m.props.forEach((p, i) => {
    const a = data[i];
    if (!a) return;
    switch (p.kind) {
      case "crate": p.x = a[0]; p.y = a[1]; break;
      case "beam": case "pivot": case "spin": p.ang = a[0] / 100; break;
      case "chain": p.y = a[0]; p.falling = !!a[1]; p.gone = !!a[2]; p.links.forEach((l, k) => (l.hp = a[3 + k])); break;
      case "step": p.y = a[0]; p.t = a[1]; p.gone = !!a[2]; break;
      case "mover": p.x = a[0]; p.y = a[1]; break;
      case "belt": p.scroll = a[0]; break;
      case "ice": p.hp = a[0]; p.gone = !!a[1]; break;
      case "sink": p.y = a[0]; break;
      case "blink": p.t = a[0]; break;
    }
  });
}
