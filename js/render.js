import { MAPS, W, H } from "./maps.js";
import { COLORS, COLOR_NAMES, WEAPONS, WINS_NEEDED, mapOf } from "./sim.js";

const INK = "#1f1b17";

function sketchLine(ctx, x1, y1, x2, y2, wobble = 1.2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const mx = (x1 + x2) / 2 + Math.sin(x1 * 0.37 + y1 * 0.11) * wobble;
  const my = (y1 + y2) / 2 + Math.cos(x2 * 0.29 + y2 * 0.17) * wobble;
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
}

function paper(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = "#6b5a3e";
  for (let i = 0; i < 140; i++) {
    const x = (i * 197) % W;
    const y = (i * 89) % H;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawPlatform(ctx, r, ink) {
  ctx.fillStyle = "#d9c9a6";
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.lineWidth = 1.5;
  ctx.save();
  ctx.globalAlpha = 0.45;
  for (let x = r.x + 14; x < r.x + r.w - 8; x += 26) {
    sketchLine(ctx, x, r.y + r.h - 3, x + 9, r.y + 3, 0.8);
  }
  ctx.restore();
}

function drawSpikes(ctx, hz) {
  ctx.fillStyle = "#3a332c";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  const n = Math.floor(hz.w / 20);
  for (let i = 0; i < n; i++) {
    const x = hz.x + i * 20;
    ctx.beginPath();
    ctx.moveTo(x, hz.y + hz.h);
    ctx.lineTo(x + 10, hz.y - 4);
    ctx.lineTo(x + 20, hz.y + hz.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawLaser(ctx, hz, t) {
  const on = ((t + hz.phase) % hz.period) < hz.on;
  const warn = !on && ((t + hz.phase) % hz.period) > hz.period - 0.6;
  ctx.fillStyle = "#4a4038";
  ctx.fillRect(hz.x - 6, hz.y, hz.w + 12, 12);
  ctx.fillRect(hz.x - 6, hz.y + hz.h - 6, hz.w + 12, 10);
  if (on) {
    ctx.fillStyle = "#d8322a";
    ctx.fillRect(hz.x, hz.y + 10, hz.w, hz.h - 14);
    ctx.fillStyle = "#fff1d6";
    ctx.fillRect(hz.x + 2, hz.y + 10, 3, hz.h - 14);
  } else if (warn) {
    ctx.strokeStyle = "#d8322a";
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hz.x + hz.w / 2, hz.y + 10);
    ctx.lineTo(hz.x + hz.w / 2, hz.y + hz.h - 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBarrel(ctx, b) {
  if (!b.alive) return;
  ctx.fillStyle = "#b5432c";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillRect(b.x - 15, b.y - 38, 30, 38);
  ctx.strokeRect(b.x - 15, b.y - 38, 30, 38);
  ctx.lineWidth = 2;
  sketchLine(ctx, b.x - 15, b.y - 28, b.x + 15, b.y - 28, 0.5);
  sketchLine(ctx, b.x - 15, b.y - 10, b.x + 15, b.y - 10, 0.5);
  ctx.fillStyle = INK;
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.fillText("!", b.x, b.y - 14);
}

function drawWeaponShape(ctx, weapon, len = 1) {
  ctx.strokeStyle = INK;
  ctx.fillStyle = "#3b342d";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  if (weapon === "sword") {
    ctx.strokeStyle = "#5d6670";
    ctx.lineWidth = 4;
    sketchLine(ctx, 6, 0, 46 * len, 0, 0.3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    sketchLine(ctx, 6, -7, 6, 7, 0.3);
  } else if (weapon === "hammer") {
    sketchLine(ctx, 4, 0, 34, 0, 0.3);
    ctx.fillRect(30, -12, 16, 24);
    ctx.strokeRect(30, -12, 16, 24);
  } else if (weapon === "shotgun") {
    ctx.fillRect(0, -4, 40, 7);
    ctx.strokeRect(0, -4, 40, 7);
    ctx.fillRect(2, 2, 8, 9);
  } else if (weapon === "rifle") {
    ctx.fillRect(0, -3, 50, 6);
    ctx.strokeRect(0, -3, 50, 6);
    ctx.fillRect(16, 3, 6, 10);
  } else if (weapon === "uzi") {
    ctx.fillRect(0, -4, 26, 8);
    ctx.strokeRect(0, -4, 26, 8);
    ctx.fillRect(8, 4, 6, 12);
  } else {
    ctx.fillRect(0, -4, 22, 7);
    ctx.strokeRect(0, -4, 22, 7);
    ctx.fillRect(3, 3, 6, 8);
  }
}

export function drawStick(ctx, f, opts = {}) {
  const color = COLORS[f.slot];
  const walking = Math.abs(f.vx) > 30 && f.grounded;
  const swingPhase = walking ? Math.sin(f.walk) : 0;
  const air = !f.grounded;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;

  const hipY = -24;
  const shoulderY = -46;
  const headY = -56;

  // Legs
  const legSwing = air ? 8 : swingPhase * 11;
  sketchLine(ctx, 0, hipY, -7 - legSwing, 0, 0.6);
  sketchLine(ctx, 0, hipY, 7 + legSwing, air ? -4 : 0, 0.6);
  // Body
  sketchLine(ctx, 0, hipY, 0, shoulderY, 0.5);

  // Aim arm
  const aim = f.aim;
  const recoil = 0;
  const handX = Math.cos(aim) * 22;
  const handY = shoulderY + 4 + Math.sin(aim) * 22;
  if (f.swing > 0 && (!f.weapon || WEAPONS[f.weapon]?.melee)) {
    const t = 1 - f.swing / 0.2;
    const dir = Math.cos(aim) >= 0 ? 1 : -1;
    const a = -1.4 + t * 2.2;
    const sx = Math.cos(a) * 24 * dir;
    const sy = shoulderY + 4 + Math.sin(a) * 24;
    sketchLine(ctx, 0, shoulderY + 4, sx, sy, 0.4);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(dir > 0 ? a : Math.PI - a);
    if (f.weapon) drawWeaponShape(ctx, f.weapon);
    ctx.restore();
    // other arm
    sketchLine(ctx, 0, shoulderY + 4, -dir * 12, shoulderY + 20, 0.4);
  } else {
    sketchLine(ctx, 0, shoulderY + 4, handX, handY + recoil, 0.4);
    // back arm
    sketchLine(ctx, 0, shoulderY + 4, -f.face * 10 + swingPhase * 4, shoulderY + 22, 0.4);
    if (f.weapon) {
      ctx.save();
      ctx.translate(handX, handY);
      ctx.rotate(aim);
      drawWeaponShape(ctx, f.weapon);
      ctx.restore();
    }
  }

  // Head
  ctx.beginPath();
  ctx.arc(0, headY, 10, 0, Math.PI * 2);
  ctx.fillStyle = f.hurt > 0 ? "#fff4e0" : color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Eyes look along aim
  const ex = Math.cos(aim) * 3;
  const ey = Math.sin(aim) * 2;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-3 + ex + (Math.cos(aim) >= 0 ? 2 : -2), headY - 1 + ey, 1.6, 0, Math.PI * 2);
  ctx.arc(3 + ex + (Math.cos(aim) >= 0 ? 2 : -2), headY - 1 + ey, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (opts.label) {
    ctx.save();
    ctx.font = "bold 15px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.strokeStyle = "#efe6d2";
    ctx.lineWidth = 4;
    ctx.strokeText(opts.label, f.x, f.y - 78);
    ctx.fillText(opts.label, f.x, f.y - 78);
    ctx.restore();
  }
}

function drawDrop(ctx, d, time) {
  ctx.save();
  ctx.translate(d.x, d.y - 6 + Math.sin(time * 4 + d.x) * 2);
  ctx.rotate(-0.25);
  if (d.life < 3 && Math.floor(time * 8) % 2 === 0) ctx.globalAlpha = 0.35;
  drawWeaponShape(ctx, d.weapon);
  ctx.restore();
}

function hud(ctx, m, labels) {
  ctx.save();
  ctx.font = "bold 18px 'Courier New', monospace";
  ctx.textBaseline = "top";
  m.players.forEach((p, i) => {
    const x = 18 + i * 190;
    ctx.fillStyle = COLORS[i];
    ctx.fillRect(x, 16, 16, 16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 16, 16, 16);
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.fillText(labels?.[i] || p.name || COLOR_NAMES[i], x + 24, 15);
    for (let w = 0; w < WINS_NEEDED; w++) {
      ctx.beginPath();
      ctx.arc(x + 28 + w * 16, 44, 5, 0, Math.PI * 2);
      ctx.fillStyle = w < p.wins ? COLORS[i] : "rgba(31,27,23,0.15)";
      ctx.fill();
      ctx.stroke();
    }
    const f = m.fighters[i];
    if (f && f.alive) {
      ctx.fillStyle = "rgba(31,27,23,0.15)";
      ctx.fillRect(x + 24, 56, 90, 7);
      ctx.fillStyle = COLORS[i];
      ctx.fillRect(x + 24, 56, 90 * Math.max(0, f.hp) / 100, 7);
      if (f.weapon) {
        ctx.fillStyle = INK;
        ctx.font = "14px 'Courier New', monospace";
        ctx.fillText(`${WEAPONS[f.weapon].name} ${f.ammo}`, x + 120, 52);
        ctx.font = "bold 18px 'Courier New', monospace";
      }
    }
  });
  ctx.restore();
}

function centerText(ctx, lines) {
  ctx.save();
  ctx.textAlign = "center";
  let y = 150;
  for (const l of lines) {
    ctx.font = l.font || "bold 40px 'Courier New', monospace";
    const w = ctx.measureText(l.text).width;
    ctx.fillStyle = "rgba(239, 230, 210, 0.88)";
    ctx.fillRect(W / 2 - w / 2 - 22, y - 44, w + 44, 60);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#efe6d2";
    ctx.strokeText(l.text, W / 2, y);
    ctx.fillStyle = l.color || INK;
    ctx.fillText(l.text, W / 2, y);
    y += l.gap || 54;
  }
  ctx.restore();
}

export function drawMatch(ctx, m, view = {}) {
  const map = mapOf(m);
  paper(ctx, map.bg);
  for (const r of map.platforms) drawPlatform(ctx, r, INK);
  for (const hz of map.hazards) {
    if (hz.type === "spikes") drawSpikes(ctx, hz);
    if (hz.type === "laser") drawLaser(ctx, hz, m.time);
  }
  for (const b of m.barrels) drawBarrel(ctx, b);
  for (const d of m.drops) drawDrop(ctx, d, m.time);

  ctx.strokeStyle = "#2b2620";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (const b of m.bullets) {
    const sp = Math.hypot(b.vx, b.vy) || 1;
    sketchLine(ctx, b.x, b.y, b.x - (b.vx / sp) * 16, b.y - (b.vy / sp) * 16, 0);
  }

  if ((m.fightT || 0) > 40 && m.phase === "fight") {
    const top = H - (m.fightT - 40) * 22;
    ctx.fillStyle = "rgba(47, 90, 140, 0.55)";
    ctx.fillRect(0, top, W, H - top);
    ctx.strokeStyle = "#1f3f66";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, top + Math.sin(x * 0.05 + m.time * 6) * 4);
    ctx.stroke();
  } else if ((m.fightT || 0) > 34 && m.phase === "fight" && Math.floor(m.time * 3) % 2 === 0) {
    ctx.save();
    ctx.font = "bold 26px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#1f3f66";
    ctx.fillText("Water rising soon!", W / 2, 110);
    ctx.restore();
  }

  m.fighters.forEach((f, i) => {
    if (!f.alive) return;
    drawStick(ctx, f, { label: view.labels?.[i] });
  });

  for (const p of m.parts || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  hud(ctx, m, view.hudNames);

  if (m.phase === "intro") {
    centerText(ctx, [
      { text: `Round ${m.round}`, font: "bold 56px 'Courier New', monospace" },
      { text: map.name, font: "26px 'Courier New', monospace" },
      { text: m.phaseT > 0.6 ? "Ready..." : "FIGHT!", color: "#b5432c" },
    ]);
  } else if (m.phase === "over") {
    const text = m.winner == null ? "Nobody wins that one" : `${COLOR_NAMES[m.winner]} wins the round`;
    centerText(ctx, [{ text, color: m.winner == null ? INK : COLORS[m.winner], font: "bold 48px 'Courier New', monospace" }]);
  } else if (m.phase === "done") {
    const lines = [{ text: `${COLOR_NAMES[m.matchWinner]} wins the match!`, color: COLORS[m.matchWinner], font: "bold 52px 'Courier New', monospace" }];
    if (view.doneHint) lines.push({ text: view.doneHint, font: "24px 'Courier New', monospace" });
    centerText(ctx, lines);
  }
  if (view.banner) {
    ctx.save();
    ctx.font = "bold 22px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#b5432c";
    ctx.fillText(view.banner, W / 2, 100);
    ctx.restore();
  }
}

export { paper, centerText, INK };
