import { MAPS, W, H } from "./maps.js";
import { poseFor, HEAD, NECK, HIP, LEL, LH, REL, RH, LKN, LF, RKN, RF } from "./ragdoll.js";
import { COLORS, COLOR_NAMES, WEAPONS, WINS_NEEDED, mapOf } from "./sim.js";

// Visual style follows the flat, painted look of stick-figure platform brawlers:
// dark moody backdrops, chunky unoutlined platforms with a bright top lip,
// and thick single-color stick figures with round heads.
const DISPLAY = "'Bangers', 'Lilita One', Impact, sans-serif";
const UI = "'Lilita One', 'Trebuchet MS', sans-serif";
const INK = "#10131c";

const THEMES = {
  snow: {
    sky: ["#0b1a33", "#13294a"],
    body: "#3f8f98",
    lip: "#eef6f6",
    lipH: 9,
    far: "#0e2240",
  },
  cave: {
    sky: ["#4a4636", "#3a372b"],
    body: "#15162a",
    lip: "#c8323c",
    lipH: 10,
    far: "#2c2a22",
  },
  sunset: {
    sky: ["#2b3440", "#4a4a4e"],
    body: "#141a2a",
    lip: "#3a2a2e",
    lipH: 7,
    far: "#232b36",
  },
  crates: {
    sky: ["#3a3126", "#2a241c"],
    body: "#9a6a2e",
    lip: "#b8843c",
    lipH: 0,
    far: "#1d2630",
  },
  saws: {
    sky: ["#5a5240", "#47402f"],
    body: "#141426",
    lip: "#c8323c",
    lipH: 10,
    far: "#3b3528",
  },
};

function themeOf(map) {
  return THEMES[map.theme] || THEMES.snow;
}

function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function skyFill(ctx, th) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sky[0]);
  g.addColorStop(1, th.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function stars(ctx, n, seed, color = "#ffffff") {
  const r = rand(seed);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.35 + r() * 0.6;
    const s = r() < 0.2 ? 3 : 2;
    ctx.fillRect(r() * W, r() * H, s, s);
  }
  ctx.globalAlpha = 1;
}

function hills(ctx, color, baseY, amp, seed) {
  const r = rand(seed);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  let x = 0;
  ctx.lineTo(0, baseY);
  while (x < W) {
    const w = 140 + r() * 220;
    const peak = baseY - amp * (0.4 + r() * 0.6);
    ctx.quadraticCurveTo(x + w / 2, peak, x + w, baseY + (r() - 0.5) * 30);
    x += w;
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function tree(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 3, y - h * 0.3, 6, h * 0.3);
  for (let i = 0; i < 3; i++) {
    const yy = y - h * 0.25 - i * h * 0.22;
    const ww = h * (0.32 - i * 0.07);
    ctx.beginPath();
    ctx.moveTo(x - ww, yy);
    ctx.lineTo(x, yy - h * 0.32);
    ctx.lineTo(x + ww, yy);
    ctx.closePath();
    ctx.fill();
  }
}

function blob(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.8, y + r * 0.2, r * 0.7, 0, Math.PI * 2);
  ctx.arc(x - r * 0.8, y + r * 0.25, r * 0.65, 0, Math.PI * 2);
  ctx.fill();
}

function sawDisc(ctx, x, y, r, teeth, fill, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const a2 = a + (Math.PI * 2) / teeth;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
    ctx.lineTo(Math.cos(a + 0.055) * (r + 16), Math.sin(a + 0.055) * (r + 16));
    ctx.lineTo(Math.cos(a2) * r * 0.96, Math.sin(a2) * r * 0.96);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawBackdrop(ctx, map, time = 0) {
  const th = themeOf(map);
  skyFill(ctx, th);
  if (map.theme === "snow") {
    stars(ctx, 150, 11);
    hills(ctx, "#0d2039", 520, 180, 3);
    hills(ctx, "#0a1a30", 640, 120, 9);
    // falling snow
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    const r = rand(5);
    for (let i = 0; i < 70; i++) {
      const x = (r() * W + time * (8 + r() * 14)) % W;
      const y = (r() * H + time * (30 + r() * 30)) % H;
      ctx.fillRect(x, y, 2.5, 2.5);
    }
  } else if (map.theme === "cave") {
    hills(ctx, th.far, 260, 200, 4);
    blob(ctx, 150, 600, 120, "#b8262f");
    blob(ctx, 1130, 590, 130, "#b8262f");
    blob(ctx, 640, 690, 160, "#8f1f2a");
    sawDisc(ctx, 760, 150, 210, 26, "#0d0f1f", time * 0.15);
  } else if (map.theme === "sunset") {
    stars(ctx, 40, 21, "#ffe9b0");
    // diagonal sunbeams
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i++) {
      const off = i * 150;
      ctx.fillStyle = i % 2 ? "rgba(255, 196, 110, 0.16)" : "rgba(255, 214, 140, 0.24)";
      ctx.beginPath();
      ctx.moveTo(W - off + 200, -50);
      ctx.lineTo(W - off + 260, -50);
      ctx.lineTo(W - off - 520, H + 50);
      ctx.lineTo(W - off - 640, H + 50);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#fff1c4";
    ctx.beginPath();
    ctx.arc(1130, 600, 46, Math.PI, 0);
    ctx.fill();
  } else if (map.theme === "crates") {
    // warm glow in the middle of a dark cave
    const g = ctx.createRadialGradient(640, 380, 60, 640, 380, 760);
    g.addColorStop(0, "rgba(214, 160, 80, 0.35)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = th.far;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(260, 0);
    ctx.lineTo(120, 300);
    ctx.lineTo(210, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W, 0);
    ctx.lineTo(W - 240, 0);
    ctx.lineTo(W - 110, 280);
    ctx.lineTo(W - 230, H);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    stars(ctx, 50, 33, "#ffd58a");
  } else if (map.theme === "saws") {
    hills(ctx, th.far, 300, 220, 6);
    blob(ctx, 120, 640, 150, "#a3242e");
    blob(ctx, 1160, 650, 160, "#a3242e");
    tree(ctx, 70, 720, 260, "#23221c");
    tree(ctx, 1210, 720, 240, "#23221c");
  }
}

function crateTile(ctx, x, y, s, th) {
  ctx.fillStyle = th.body;
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(x, y + s - 6, s, 6);
  ctx.fillStyle = th.lip;
  ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
  ctx.strokeStyle = "rgba(70, 42, 14, 0.55)";
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 7, y + 7, s - 14, s - 14);
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 10);
  ctx.lineTo(x + s - 10, y + s - 10);
  ctx.moveTo(x + s - 10, y + 10);
  ctx.lineTo(x + 10, y + s - 10);
  ctx.stroke();
}

function drawPlatform(ctx, r, th, map) {
  if (map.theme === "crates") {
    const s = 50;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    for (let y = r.y; y < r.y + r.h; y += s) {
      for (let x = r.x; x < r.x + r.w; x += s) crateTile(ctx, x, y, s, th);
    }
    ctx.restore();
    return;
  }
  // Slabs look chunky: extend thin platforms downward visually.
  const vh = r.h < 40 && r.y + r.h < H - 4 ? Math.max(r.h, 34) : r.h;
  ctx.fillStyle = th.body;
  ctx.fillRect(r.x, r.y, r.w, vh);
  r = { ...r, h: vh };
  if (th.lipH > 0) {
    ctx.fillStyle = th.lip;
    if (map.theme === "snow") {
      // uneven snow cap
      ctx.beginPath();
      ctx.moveTo(r.x, r.y + th.lipH);
      for (let x = r.x; x <= r.x + r.w; x += 18) {
        ctx.lineTo(x, r.y + 3 + Math.abs(Math.sin(x * 0.21)) * 4);
      }
      ctx.lineTo(r.x + r.w, r.y + th.lipH + 2);
      ctx.lineTo(r.x, r.y + th.lipH + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(r.x, r.y, r.w, 4);
    } else if (map.theme === "cave" || map.theme === "saws") {
      // lumpy red moss
      ctx.beginPath();
      ctx.moveTo(r.x, r.y + th.lipH);
      for (let x = r.x; x <= r.x + r.w; x += 14) {
        ctx.quadraticCurveTo(x + 7, r.y - 5 + Math.sin(x * 0.3) * 3, x + 14, r.y + 2);
      }
      ctx.lineTo(r.x + r.w, r.y + th.lipH);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(r.x, r.y, r.w, th.lipH);
    }
  }
  // subtle underside shade
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(r.x, r.y + r.h - 5, r.w, 5);
}

function drawSpikes(ctx, hz) {
  const n = Math.max(1, Math.floor(hz.w / 22));
  const step = hz.w / n;
  ctx.fillStyle = "#d9dde6";
  for (let i = 0; i < n; i++) {
    const x = hz.x + i * step;
    ctx.beginPath();
    ctx.moveTo(x, hz.y + hz.h);
    ctx.lineTo(x + step / 2, hz.y - 10);
    ctx.lineTo(x + step, hz.y + hz.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#8d93a3";
  for (let i = 0; i < n; i++) {
    const x = hz.x + i * step;
    ctx.beginPath();
    ctx.moveTo(x + step / 2, hz.y - 10);
    ctx.lineTo(x + step, hz.y + hz.h);
    ctx.lineTo(x + step / 2, hz.y + hz.h);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLaser(ctx, hz, t) {
  const on = ((t + hz.phase) % hz.period) < hz.on;
  const warn = !on && ((t + hz.phase) % hz.period) > hz.period - 0.6;
  ctx.fillStyle = "#2a2f3d";
  ctx.fillRect(hz.x - 8, hz.y, hz.w + 16, 14);
  ctx.fillRect(hz.x - 8, hz.y + hz.h - 14, hz.w + 16, 14);
  ctx.fillStyle = on ? "#ff4a3d" : "#6b2a2a";
  ctx.fillRect(hz.x - 2, hz.y + 4, hz.w + 4, 6);
  if (on) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(255, 60, 50, 0.35)";
    ctx.fillRect(hz.x - 8, hz.y + 14, hz.w + 16, hz.h - 28);
    ctx.restore();
    ctx.fillStyle = "#ff3b30";
    ctx.fillRect(hz.x, hz.y + 14, hz.w, hz.h - 28);
    ctx.fillStyle = "#ffd9c9";
    ctx.fillRect(hz.x + 2, hz.y + 14, 3, hz.h - 28);
  } else if (warn && Math.floor(t * 10) % 2 === 0) {
    ctx.fillStyle = "rgba(255, 80, 60, 0.45)";
    ctx.fillRect(hz.x + 2, hz.y + 14, hz.w - 4, hz.h - 28);
  }
}

function drawBarrel(ctx, b) {
  if (!b.alive) return;
  ctx.fillStyle = "#c0392b";
  ctx.beginPath();
  ctx.roundRect(b.x - 16, b.y - 40, 32, 40, 5);
  ctx.fill();
  ctx.fillStyle = "#8e261c";
  ctx.fillRect(b.x - 16, b.y - 31, 32, 5);
  ctx.fillRect(b.x - 16, b.y - 13, 32, 5);
  ctx.fillStyle = "#f3d27a";
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - 27);
  ctx.lineTo(b.x + 7, b.y - 16);
  ctx.lineTo(b.x - 7, b.y - 16);
  ctx.closePath();
  ctx.fill();
}

// Weapons are drawn pointing right from the hand at (0,0).
function drawWeaponShape(ctx, weapon) {
  ctx.lineCap = "round";
  const dark = "#1b1d26";
  const metal = "#3a3f4d";
  if (weapon === "sword") {
    ctx.fillStyle = "#5a3b22";
    ctx.fillRect(-8, -3, 12, 6);
    ctx.fillStyle = "#d8b24a";
    ctx.fillRect(3, -10, 4, 20);
    ctx.fillStyle = "#dfe5ee";
    ctx.beginPath();
    ctx.moveTo(7, -5);
    ctx.lineTo(48, -4);
    ctx.lineTo(56, 0);
    ctx.lineTo(48, 4);
    ctx.lineTo(7, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#a7b0bf";
    ctx.fillRect(8, 1, 40, 3);
  } else if (weapon === "hammer") {
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(-6, -3, 42, 6);
    ctx.fillStyle = metal;
    ctx.beginPath();
    ctx.roundRect(32, -16, 22, 32, 4);
    ctx.fill();
    ctx.fillStyle = "#5a6070";
    ctx.fillRect(36, -16, 5, 32);
  } else if (weapon === "shotgun") {
    ctx.fillStyle = "#6b4426";
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(4, -5);
    ctx.lineTo(4, 6);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(2, -5, 44, 5);
    ctx.fillStyle = metal;
    ctx.fillRect(2, 0, 44, 4);
    ctx.fillStyle = "#6b4426";
    ctx.fillRect(18, 3, 14, 5);
  } else if (weapon === "rifle") {
    ctx.fillStyle = "#6b4426";
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(6, -5);
    ctx.lineTo(6, 5);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(4, -4, 52, 6);
    ctx.fillStyle = metal;
    ctx.fillRect(16, -9, 18, 5);
    ctx.fillStyle = "#6b4426";
    ctx.fillRect(14, 2, 16, 5);
  } else if (weapon === "uzi") {
    ctx.fillStyle = dark;
    ctx.fillRect(-2, -6, 30, 10);
    ctx.fillStyle = metal;
    ctx.fillRect(26, -3, 8, 4);
    ctx.fillStyle = dark;
    ctx.fillRect(6, 4, 8, 14);
  } else {
    ctx.fillStyle = dark;
    ctx.fillRect(-2, -5, 26, 8);
    ctx.fillStyle = metal;
    ctx.fillRect(22, -3, 6, 4);
    ctx.fillStyle = "#2a2d38";
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.lineTo(9, 3);
    ctx.lineTo(6, 14);
    ctx.lineTo(-2, 14);
    ctx.closePath();
    ctx.fill();
  }
}

function limb(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawStick(ctx, f, opts = {}) {
  const color = COLORS[f.slot];
  const walking = Math.abs(f.vx) > 30 && f.grounded;
  const ph = walking ? f.walk : 0;
  const air = !f.grounded;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;

  const hipY = -25;
  const shoulderY = -47;
  const headY = -60;
  const aim = f.aim;
  const dir = Math.cos(aim) >= 0 ? 1 : -1;

  // Legs: bent knees, swinging when walking, tucked in the air.
  const sw = Math.sin(ph) * 12;
  if (air) {
    limb(ctx, 0, hipY, -9, hipY + 13);
    limb(ctx, -9, hipY + 13, -3, -2);
    limb(ctx, 0, hipY, 10, hipY + 11);
    limb(ctx, 10, hipY + 11, 16, -6);
  } else {
    limb(ctx, 0, hipY, -6 - sw * 0.5, hipY + 13);
    limb(ctx, -6 - sw * 0.5, hipY + 13, -8 - sw, 0);
    limb(ctx, 0, hipY, 6 + sw * 0.5, hipY + 13);
    limb(ctx, 6 + sw * 0.5, hipY + 13, 8 + sw, 0);
  }
  // Slight lean toward movement.
  const lean = Math.max(-4, Math.min(4, f.vx / 90));
  limb(ctx, 0, hipY, lean, shoulderY);

  const sx = lean;
  const sy = shoulderY + 3;
  const melee = !f.weapon || WEAPONS[f.weapon]?.melee;
  if (f.swing > 0 && melee) {
    const t = 1 - Math.min(1, f.swing / 0.2);
    const a = -1.6 + t * 2.4;
    const ex = sx + Math.cos(a) * 26 * dir;
    const ey = sy + Math.sin(a) * 26;
    limb(ctx, sx, sy, ex, ey);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(dir > 0 ? a : Math.PI - a);
    if (f.weapon) drawWeaponShape(ctx, f.weapon);
    ctx.restore();
    limb(ctx, sx, sy, sx - dir * 12, sy + 18);
  } else if (f.weapon) {
    const hx = sx + Math.cos(aim) * 20;
    const hy = sy + Math.sin(aim) * 20;
    // two arms reaching to the gun
    limb(ctx, sx, sy, hx, hy);
    limb(ctx, sx, sy, sx + Math.cos(aim) * 14 - Math.sin(aim) * 5 * dir, sy + Math.sin(aim) * 14 + Math.cos(aim) * 5 * dir);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(aim);
    drawWeaponShape(ctx, f.weapon);
    ctx.restore();
  } else {
    const hx = sx + Math.cos(aim) * 20;
    const hy = sy + Math.sin(aim) * 20;
    limb(ctx, sx, sy, hx, hy);
    const swingArm = walking ? Math.sin(ph) * 8 : 0;
    limb(ctx, sx, sy, sx - dir * 12 + swingArm, sy + 19);
  }

  // Head
  ctx.beginPath();
  ctx.arc(lean, headY, 12, 0, Math.PI * 2);
  ctx.fillStyle = f.hurt > 0 ? "#ffffff" : color;
  ctx.fill();

  if (opts.crown) {
    ctx.fillStyle = "#f2c230";
    ctx.beginPath();
    ctx.moveTo(lean - 11, headY - 10);
    ctx.lineTo(lean - 12, headY - 24);
    ctx.lineTo(lean - 5, headY - 17);
    ctx.lineTo(lean, headY - 27);
    ctx.lineTo(lean + 5, headY - 17);
    ctx.lineTo(lean + 12, headY - 24);
    ctx.lineTo(lean + 11, headY - 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (opts.label) {
    ctx.save();
    ctx.font = `22px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(10,12,20,0.8)";
    ctx.strokeText(opts.label, f.x, f.y - 84);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(opts.label, f.x, f.y - 84);
    ctx.restore();
  }
}


function seg(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

// Draws the simulated ragdoll. Falls back to the posed stick on menus.
export function drawRagdollStick(ctx, f, opts = {}) {
  if (!f.rag || !f.rag.p || f.rag.p.length < 11 || f.rag.gone) {
    if (!f.alive) return;
    drawStick(ctx, f, opts);
    return;
  }
  const P = f.rag.p.map((p) => [p.x, p.y]);
  const color = COLORS[f.slot];
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = 9;
  // legs, then torso, then arms
  seg(ctx, P[HIP], P[LKN]); seg(ctx, P[LKN], P[LF]);
  seg(ctx, P[HIP], P[RKN]); seg(ctx, P[RKN], P[RF]);
  seg(ctx, P[HIP], P[NECK]);
  ctx.lineWidth = 8;
  seg(ctx, P[NECK], P[LEL]); seg(ctx, P[LEL], P[LH]);
  seg(ctx, P[NECK], P[REL]); seg(ctx, P[REL], P[RH]);
  seg(ctx, P[NECK], P[HEAD]);

  if (f.alive && f.weapon) {
    const hand = P[LH];
    let ang = f.aim;
    if (f.swing > 0 && (f.weapon === "sword" || f.weapon === "hammer")) {
      ang = Math.atan2(P[LH][1] - P[LEL][1], P[LH][0] - P[LEL][0]);
    }
    ctx.save();
    ctx.translate(hand[0], hand[1]);
    ctx.rotate(ang);
    drawWeaponShape(ctx, f.weapon);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(P[HEAD][0], P[HEAD][1], 13, 0, Math.PI * 2);
  ctx.fillStyle = f.alive && f.hurt > 0 ? "#ffffff" : color;
  ctx.fill();

  if (opts.crown && f.alive) {
    // crown sits on the head, tilted with the neck
    const a = Math.atan2(P[HEAD][1] - P[NECK][1], P[HEAD][0] - P[NECK][0]) + Math.PI / 2;
    ctx.save();
    ctx.translate(P[HEAD][0], P[HEAD][1]);
    ctx.rotate(a);
    ctx.fillStyle = "#f2c230";
    ctx.beginPath();
    ctx.moveTo(-11, -10);
    ctx.lineTo(-12, -24);
    ctx.lineTo(-5, -17);
    ctx.lineTo(0, -27);
    ctx.lineTo(5, -17);
    ctx.lineTo(12, -24);
    ctx.lineTo(11, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  if (opts.label && f.alive) {
    const top = Math.min(P[HEAD][1], f.y - 70) - 22;
    ctx.save();
    ctx.font = `22px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(10,12,20,0.8)";
    ctx.strokeText(opts.label, P[HEAD][0], top);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(opts.label, P[HEAD][0], top);
    ctx.restore();
  }
}

function drawDrop(ctx, d, time) {
  ctx.save();
  ctx.translate(d.x, d.y - 10 + Math.sin(time * 4 + d.x * 0.05) * 3);
  ctx.rotate(-0.2 + Math.sin(time * 2 + d.x) * 0.08);
  if (d.life < 3 && Math.floor(time * 8) % 2 === 0) ctx.globalAlpha = 0.35;
  // soft halo so drops read against dark backgrounds
  ctx.fillStyle = "rgba(255, 236, 170, 0.18)";
  ctx.beginPath();
  ctx.arc(14, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  drawWeaponShape(ctx, d.weapon);
  ctx.restore();
}

function hud(ctx, m, labels) {
  ctx.save();
  ctx.textBaseline = "middle";
  const n = m.players.length;
  m.players.forEach((p, i) => {
    const x = 22 + i * 200;
    const y = 26;
    ctx.fillStyle = COLORS[i];
    ctx.beginPath();
    ctx.arc(x + 10, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `24px ${DISPLAY}`;
    ctx.textAlign = "left";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(8,10,16,0.75)";
    const name = labels?.[i] || p.name || COLOR_NAMES[i];
    ctx.strokeText(name, x + 28, y + 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(name, x + 28, y + 2);
    for (let w = 0; w < WINS_NEEDED; w++) {
      ctx.beginPath();
      ctx.arc(x + 32 + w * 17, y + 24, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = w < p.wins ? COLORS[i] : "rgba(255,255,255,0.18)";
      ctx.fill();
    }
    const f = m.fighters[i];
    if (f && f.alive) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x + 26, y + 37, 92, 7);
      ctx.fillStyle = COLORS[i];
      ctx.fillRect(x + 26, y + 37, 92 * Math.max(0, f.hp) / 100, 7);
      if (f.weapon) {
        ctx.font = `18px ${UI}`;
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fillText(`${WEAPONS[f.weapon].name} ${f.ammo}`, x + 124, y + 40);
      }
    }
  });
  void n;
  ctx.restore();
}

function centerText(ctx, lines) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let y = 170;
  for (const l of lines) {
    ctx.font = l.font || `64px ${DISPLAY}`;
    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(8, 10, 16, 0.85)";
    ctx.strokeText(l.text, W / 2, y);
    ctx.fillStyle = l.color || "#ffffff";
    ctx.fillText(l.text, W / 2, y);
    y += l.gap || 66;
  }
  ctx.restore();
}

export function drawMatch(ctx, m, view = {}) {
  const map = mapOf(m);
  drawBackdrop(ctx, map, m.time);
  const th = themeOf(map);
  for (const r of map.platforms) drawPlatform(ctx, r, th, map);
  for (const hz of map.hazards) {
    if (hz.type === "spikes") drawSpikes(ctx, hz);
    if (hz.type === "laser") drawLaser(ctx, hz, m.time);
  }
  for (const b of m.barrels) drawBarrel(ctx, b);
  for (const d of m.drops) drawDrop(ctx, d, m.time);

  ctx.lineCap = "round";
  for (const b of m.bullets) {
    const sp = Math.hypot(b.vx, b.vy) || 1;
    ctx.strokeStyle = "rgba(255, 226, 140, 0.45)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - (b.vx / sp) * 26, b.y - (b.vy / sp) * 26);
    ctx.stroke();
    ctx.strokeStyle = "#fff4c8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - (b.vx / sp) * 16, b.y - (b.vy / sp) * 16);
    ctx.stroke();
  }

  const leader = Math.max(...m.players.map((p) => p.wins));
  // corpses first, so living fighters draw on top
  m.fighters.forEach((f) => {
    if (!f.alive) drawRagdollStick(ctx, f, {});
  });
  m.fighters.forEach((f, i) => {
    if (!f.alive) return;
    drawRagdollStick(ctx, f, { label: view.labels?.[i], crown: leader > 0 && m.players[i].wins === leader });
  });

  for (const p of m.parts || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
    ctx.fillStyle = p.color === "#5b5146" ? "#d8d2c4" : p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  if ((m.fightT || 0) > 40 && m.phase === "fight") {
    const top = H - (m.fightT - 40) * 22;
    ctx.fillStyle = "rgba(40, 110, 190, 0.6)";
    ctx.fillRect(0, top, W, H - top);
    ctx.strokeStyle = "rgba(200, 230, 255, 0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, top + Math.sin(x * 0.05 + m.time * 6) * 4);
    ctx.stroke();
  } else if ((m.fightT || 0) > 34 && m.phase === "fight" && Math.floor(m.time * 3) % 2 === 0) {
    centerText(ctx, [{ text: "Water rising soon!", font: `40px ${DISPLAY}`, color: "#bfe3ff" }]);
  }

  hud(ctx, m, view.hudNames);

  if (m.phase === "intro") {
    centerText(ctx, [
      { text: `Round ${m.round}`, font: `84px ${DISPLAY}` },
      { text: map.name, font: `38px ${DISPLAY}`, color: "#f2d27a" },
      { text: m.phaseT > 0.6 ? "Ready..." : "FIGHT!", font: `70px ${DISPLAY}`, color: m.phaseT > 0.6 ? "#ffffff" : "#ff5a48" },
    ]);
  } else if (m.phase === "over") {
    const text = m.winner == null ? "Nobody wins that one" : `${COLOR_NAMES[m.winner]} wins the round`;
    centerText(ctx, [{ text, color: m.winner == null ? "#ffffff" : COLORS[m.winner], font: `76px ${DISPLAY}` }]);
  } else if (m.phase === "done") {
    const lines = [{ text: `${COLOR_NAMES[m.matchWinner]} wins the match!`, color: COLORS[m.matchWinner], font: `84px ${DISPLAY}` }];
    if (view.doneHint) lines.push({ text: view.doneHint, font: `30px ${UI}` });
    centerText(ctx, lines);
  }
  if (view.banner) centerText(ctx, [{ text: view.banner, font: `34px ${DISPLAY}`, color: "#ff7a66" }]);
}

function paper(ctx) {
  drawBackdrop(ctx, MAPS[0], performance.now() / 1000);
}

export { paper, centerText, INK, DISPLAY, UI, drawPlatform, themeOf };
