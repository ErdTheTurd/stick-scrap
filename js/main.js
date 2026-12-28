import { W, H } from "./maps.js";
import { createMatch, step, snapshot, fromSnapshot, tickParts, spawnPartsFor, rematch, COLORS, COLOR_NAMES } from "./sim.js";
import { cpuInput } from "./cpu.js";
import { drawMatch, drawStick, paper, DISPLAY, UI } from "./render.js";
import { joinRoom, makeCode, cleanCode } from "./net.js";

const canvas = document.getElementById("view");
const ctx = canvas.getContext("2d");
canvas.tabIndex = 0;

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

// ---------- input ----------
const keys = new Set();
const pressed = new Set();
let typed = "";
let lastSlashDown = 0;
const cmdBar = document.getElementById("cmd-bar");
const cmdInput = document.getElementById("cmd-input");
let cmdOpen = false;
let cmdSlot = 0;

function slashIsFireKey() {
  // Slash shoots for arrow-scheme self and for local Player 2.
  if (game.screen !== "play") return false;
  if (game.mode === "local") return true;
  if (game.scheme === "arrows") return true;
  return false;
}

function canOpenCommandBar() {
  if (cmdOpen) return false;
  if (game.screen === "nick") return false;
  if (game.screen === "menu" && game.joining) return false;
  return game.screen === "menu" || game.screen === "controls" || game.screen === "lobby" || game.screen === "play";
}

function defaultCmdSlot() {
  if (game.mode === "guest") return game.mySlot || 0;
  return 0;
}

function openCommandBar(slot) {
  if (!canOpenCommandBar() && !cmdOpen) return;
  cmdOpen = true;
  cmdSlot = slot ?? defaultCmdSlot();
  keys.delete("Slash");
  pressed.delete("Slash");
  cmdBar.hidden = false;
  cmdInput.value = "/";
  // Delay focus so the opening "/" key is not typed twice (Torpedo Riptide pattern).
  setTimeout(() => {
    if (!cmdOpen) return;
    cmdInput.focus();
    const n = cmdInput.value.length;
    cmdInput.setSelectionRange(n, n);
  }, 0);
}

function closeCommandBar() {
  if (!cmdOpen) return;
  cmdOpen = false;
  cmdBar.hidden = true;
  cmdInput.blur();
  canvas.focus();
}

function parseGodModeArgs(args, current) {
  const a = args[0];
  if (a === undefined || a === "toggle") return !current;
  if (a === "on" || a === "1" || a === "true") return true;
  if (a === "off" || a === "0" || a === "false") return false;
  return null;
}

function currentGodForSlot(slot) {
  if (game.mode === "local") return !!(game.localGod && game.localGod[slot]);
  if (game.mode === "guest") return !!game.myGodMode;
  return !!game.myGodMode;
}

function setGodMode(slot, on) {
  const s = Math.max(0, slot | 0);
  if (game.mode === "local") {
    if (!game.localGod) game.localGod = [false, false];
    game.localGod[s] = on;
    if (game.match?.players?.[s]) game.match.players[s].godMode = on;
  } else if (game.mode === "guest") {
    game.myGodMode = on;
    if (game.net) game.net.send({ type: "god", on: !!on });
    if (game.guestMatch?.players?.[game.mySlot]) game.guestMatch.players[game.mySlot].godMode = on;
  } else {
    // solo or host (slot 0), or menu before a match
    game.myGodMode = on;
    const m = game.match;
    if (m?.players?.[0]) m.players[0].godMode = on;
  }
  notice(on ? "God mode on" : "God mode off", 2.4);
}

function syncLocalGodFlags(m) {
  if (!m?.players) return;
  if (game.mode === "local") {
    if (!game.localGod) game.localGod = [false, false];
    m.players.forEach((p, i) => {
      if (p.kind === "human") p.godMode = !!game.localGod[i];
    });
  } else if (game.mode === "solo" || game.mode === "host") {
    if (m.players[0]) m.players[0].godMode = !!game.myGodMode;
  }
}

function runCommand(raw) {
  const text = String(raw || "").trim().replace(/^\/+/, "").trim();
  if (!text) {
    closeCommandBar();
    return;
  }
  const [cmd = "", ...args] = text.toLowerCase().split(/\s+/);
  if (cmd === "god-mode" || cmd === "godmode" || cmd === "god") {
    const cur = currentGodForSlot(cmdSlot);
    const next = parseGodModeArgs(args, cur);
    closeCommandBar();
    if (next === null) {
      notice("Use /god-mode, /god-mode on, or /god-mode off", 2.8);
      return;
    }
    setGodMode(cmdSlot, next);
    return;
  }
  closeCommandBar();
  notice("Unknown command", 2);
}

cmdInput.addEventListener("keydown", (e) => {
  e.stopPropagation();
  if (e.key === "Escape") {
    e.preventDefault();
    closeCommandBar();
    return;
  }
  if (e.key === "Enter") {
    e.preventDefault();
    runCommand(cmdInput.value);
  }
});
cmdInput.addEventListener("keyup", (e) => e.stopPropagation());
cmdBar.addEventListener("mousedown", (e) => e.stopPropagation());

window.addEventListener("keydown", (e) => {
  if (cmdOpen) return;
  const t = e.target;
  if (t && (t === cmdInput || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;

  // Ctrl+/ or Cmd+/ always opens the command box (never steals Slash-as-fire).
  if ((e.ctrlKey || e.metaKey) && (e.key === "/" || e.code === "Slash")) {
    if (canOpenCommandBar()) {
      e.preventDefault();
      openCommandBar(defaultCmdSlot());
    }
    return;
  }

  if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && canOpenCommandBar()) {
    if (!slashIsFireKey()) {
      // WASD schemes: Slash is free, so / opens the box like Torpedo Riptide.
      e.preventDefault();
      openCommandBar(defaultCmdSlot());
      return;
    }
    // Arrow scheme / local P2: Slash still shoots. Double-tap / opens the box.
    const now = performance.now();
    if (now - lastSlashDown < 280) {
      e.preventDefault();
      lastSlashDown = 0;
      openCommandBar(game.mode === "local" ? 1 : defaultCmdSlot());
      return;
    }
    lastSlashDown = now;
  }

  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Slash"].includes(e.code)) e.preventDefault();
  if (!keys.has(e.code)) pressed.add(e.code);
  keys.add(e.code);
  if (e.key.length === 1) typed += e.key;
  if (e.code === "Backspace") typed += "\b";
  sound.unlock();
});
window.addEventListener("keyup", (e) => {
  if (cmdOpen) return;
  keys.delete(e.code);
});
window.addEventListener("blur", () => keys.clear());

const mouse = { x: W / 2, y: H / 2, down: false, clicked: false };
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener("mousemove", (e) => Object.assign(mouse, toGame(e)));
canvas.addEventListener("mousedown", (e) => {
  Object.assign(mouse, toGame(e));
  if (e.button === 0) {
    mouse.down = true;
    mouse.clicked = true;
  }
  sound.unlock();
  canvas.focus();
});
window.addEventListener("mouseup", () => (mouse.down = false));

function wasPressed(...codes) {
  return codes.some((c) => pressed.has(c));
}

// ---------- sound ----------
const sound = {
  ac: null,
  on: true,
  unlock() {
    if (!this.ac) {
      try {
        this.ac = new (window.AudioContext || window.webkitAudioContext)();
      } catch {}
    }
    if (this.ac && this.ac.state === "suspended") this.ac.resume();
  },
  tone(freq, dur, type = "square", vol = 0.06, slide = 0) {
    if (!this.on || !this.ac) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ac.destination);
    o.start(t);
    o.stop(t + dur);
  },
  noise(dur, vol = 0.12) {
    if (!this.on || !this.ac) return;
    const n = Math.floor(this.ac.sampleRate * dur);
    const buf = this.ac.createBuffer(1, n, this.ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ac.createBufferSource();
    const g = this.ac.createGain();
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(g).connect(this.ac.destination);
    src.start();
  },
  event(ev) {
    if (ev.t === "shot") {
      if (ev.weapon === "shotgun") this.noise(0.18, 0.16);
      else if (ev.weapon === "rifle") this.tone(180, 0.16, "sawtooth", 0.08, -120);
      else this.tone(520, 0.07, "square", 0.05, -300);
    } else if (ev.t === "swing") this.tone(300, 0.06, "triangle", 0.05, 200);
    else if (ev.t === "hit") this.tone(140, 0.08, "square", 0.06, -60);
    else if (ev.t === "die") this.tone(220, 0.3, "sawtooth", 0.07, -170);
    else if (ev.t === "boom") this.noise(0.45, 0.25);
    else if (ev.t === "pickup") this.tone(660, 0.08, "triangle", 0.06, 300);
    else if (ev.t === "jump") this.tone(380, 0.05, "sine", 0.03, 120);
    else if (ev.t === "fight") this.tone(880, 0.18, "square", 0.06);
    else if (ev.t === "win") this.tone(520, 0.35, "triangle", 0.08, 400);
  },
};

// ---------- state ----------
const game = {
  screen: "menu", // menu | controls | lobby | play
  mode: null, // solo | local | host | guest
  scheme: "wasd", // wasd | arrows, chosen before every mode except same-keyboard
  controlIndex: 0,
  pendingStart: null, // solo | create | join
  pendingCode: "",
  nickname: "",
  nickDraft: "",
  nickFor: null, // local | create | join
  nickStep: 0,
  localNames: ["", ""],
  menuIndex: 0,
  match: null,
  cpuMem: {},
  labels: [],
  net: null,
  code: "",
  joinCode: "",
  joining: false,
  roster: [],
  slotOf: new Map(),
  mySlot: 0,
  guestMatch: null,
  lastSnap: 0,
  guestInputs: new Map(),
  notice: "",
  noticeT: 0,
  fillCpu: true,
  lobbySel: 0,
  myGodMode: false,
  localGod: [false, false],
  guestGod: new Map(),
};

const MENU = [
  { id: "solo", label: "Play vs Computer" },
  { id: "local", label: "2 Players, One Keyboard" },
  { id: "create", label: "Create Online Room" },
  { id: "join", label: "Join Online Room" },
];

function notice(text, t = 3) {
  game.notice = text;
  game.noticeT = t;
}

function localPlayers(mode) {
  if (mode === "solo") return [{ kind: "human", name: "You" }, { kind: "cpu", name: "Computer" }, { kind: "cpu", name: "Computer 2" }];
  return [
    { kind: "human", name: game.localNames[0] || "Player 1" },
    { kind: "human", name: game.localNames[1] || "Player 2" },
  ];
}

function startLocal(mode) {
  game.mode = mode;
  game.screen = "play";
  game.match = createMatch(localPlayers(mode));
  syncLocalGodFlags(game.match);
  game.cpuMem = {};
  game.labels = mode === "solo" ? ["P1", "", ""] : ["P1", "P2"];
}

function leaveAll() {
  if (game.net) game.net.leave();
  game.net = null;
  game.screen = "menu";
  game.mode = null;
  game.match = null;
  game.guestMatch = null;
  game.joining = false;
  game.joinCode = "";
  game.guestGod.clear();
}

async function createOnline() {
  game.code = makeCode();
  game.mode = "host";
  game.screen = "lobby";
  game.roster = [];
  try {
    const net = joinRoom({
      code: game.code,
      role: "host",
      name: game.nickname || "Host",
      onMessage: hostMessage,
      onRoster: (list) => (game.roster = list.filter((r) => r.role === "host" || r.role === "guest")),
    });
    game.net = net;
    await net.ready;
  } catch (err) {
    leaveAll();
    notice("Could not connect online. Try again.");
  }
}

async function joinOnline(code) {
  game.code = code;
  game.mode = "guest";
  game.screen = "lobby";
  game.roster = [];
  try {
    const net = joinRoom({
      code,
      role: "guest",
      name: game.nickname || "Guest",
      onMessage: guestMessage,
      onRoster: (list) => {
        game.roster = list;
        if (game.screen !== "menu" && game.mode === "guest" && !list.some((r) => r.role === "host") && list.length) {
          // host may not have announced yet; checked later by timeout
        }
      },
    });
    game.net = net;
    await net.ready;
    net.send({ type: "hello" });
    // God mode outlives a room on this side, so a new host has to be told.
    if (game.myGodMode) net.send({ type: "god", on: true });
  } catch (err) {
    leaveAll();
    notice("Could not connect online. Try again.");
  }
}

function hostSlots() {
  // Host is slot 0, guests in join order.
  const guests = game.roster.filter((r) => r.role === "guest").slice(0, 3);
  const map = new Map();
  if (game.net) map.set(game.net.id, 0);
  guests.forEach((g, i) => map.set(g.id, i + 1));
  return map;
}

function hostMessage(msg) {
  if (game.mode !== "host") return;
  if (msg.type === "input" && game.screen === "play") {
    const slot = hostSlots().get(msg.from);
    if (slot) game.guestInputs.set(slot, msg.inp);
  } else if (msg.type === "god") {
    game.guestGod.set(msg.from, !!msg.on);
    const slot = hostSlots().get(msg.from);
    if (slot && game.match?.players?.[slot]) {
      game.match.players[slot].godMode = !!msg.on;
    }
  }
}

function guestMessage(msg) {
  if (game.mode !== "guest") return;
  if (msg.type === "start") {
    game.screen = "play";
    game.mySlot = msg.slots[game.net.id] ?? 1;
  } else if (msg.type === "snap" && msg.s) {
    const prevPhase = game.guestMatch?.phase;
    game.guestMatch = fromSnapshot(msg.s, game.guestMatch);
    game.lastSnap = performance.now();
    for (const ev of msg.s.ev || []) {
      sound.event(ev);
      spawnPartsFor(game.guestMatch, ev);
    }
    if (msg.s.ph === "done" && prevPhase !== "done") game.guestMatch.phase = "done";
  } else if (msg.type === "lobby") {
    game.screen = "lobby";
  } else if (msg.type === "bye") {
    leaveAll();
    notice("The host left the room.");
  } else if (msg.type === "full") {
    leaveAll();
    notice("That room is full.");
  }
}

function startOnlineMatch() {
  const slots = hostSlots();
  const guests = [...slots.values()].filter((s) => s > 0).length;
  const guestList = game.roster.filter((r) => r.role === "guest").slice(0, 3);
  const players = [{ kind: "human", name: game.nickname || "Host" }];
  for (let i = 0; i < guests; i++) players.push({ kind: "human", name: cleanNick(guestList[i]?.name) || `Player ${i + 2}` });
  if (game.fillCpu) while (players.length < 4 && players.length < 3) players.push({ kind: "cpu", name: "Computer" });
  if (players.length < 2) players.push({ kind: "cpu", name: "Computer" });
  game.match = createMatch(players);
  syncLocalGodFlags(game.match);
  for (const [id, on] of game.guestGod) {
    const slot = slots.get(id);
    if (slot && game.match.players[slot]) game.match.players[slot].godMode = !!on;
  }
  game.cpuMem = {};
  game.slotOf = slots;
  game.guestInputs.clear();
  game.screen = "play";
  const slotsObj = {};
  for (const [id, s] of slots) slotsObj[id] = s;
  game.net.send({ type: "start", slots: slotsObj });
}

// ---------- per-frame input readers ----------
function mouseAim(f) {
  return Math.atan2(mouse.y - (f.y - 38), mouse.x - f.x);
}

function p1Input(f, useMouse) {
  return {
    l: keys.has("KeyA"),
    r: keys.has("KeyD"),
    u: keys.has("KeyW"),
    d: keys.has("KeyS"),
    fire: keys.has("KeyF") || keys.has("Space") || (useMouse && mouse.down),
    aim: useMouse && f ? mouseAim(f) : null,
  };
}

function arrowSelfInput(f) {
  return {
    l: keys.has("ArrowLeft"),
    r: keys.has("ArrowRight"),
    u: keys.has("ArrowUp"),
    d: keys.has("ArrowDown"),
    fire: keys.has("KeyF") || keys.has("Space") || keys.has("Slash") || mouse.down,
    aim: f ? mouseAim(f) : null,
  };
}

function selfInput(f, useMouse) {
  if (game.scheme === "arrows") return arrowSelfInput(f);
  const inp = p1Input(f, useMouse);
  // WASD scheme: Up also jumps (solo / online). Local 2P keeps Up exclusive to P2.
  if (keys.has("ArrowUp")) inp.u = true;
  return inp;
}

function p2Input() {
  return {
    l: keys.has("ArrowLeft"),
    r: keys.has("ArrowRight"),
    u: keys.has("ArrowUp"),
    d: keys.has("ArrowDown"),
    fire: keys.has("Slash") || keys.has("Period") || keys.has("Enter") || keys.has("ShiftRight"),
    aim: null,
  };
}

function onlineSelfInput(f) {
  const inp = selfInput(f, true);
  if (!(f && f.alive)) inp.aim = null;
  return inp;
}


const CONTROLS = [
  { id: "wasd", label: "WASD", detail: "A and D move, W or Up jumps (one air jump; /god-mode for unlimited), S drops through / fast falls" },
  { id: "arrows", label: "Arrow Keys", detail: "Left and Right move, Up jumps (one air jump; /god-mode for unlimited), Down drops through / fast falls" },
];

function askControls(pending, code = "") {
  game.pendingStart = pending;
  game.pendingCode = code;
  game.controlIndex = game.scheme === "arrows" ? 1 : 0;
  game.screen = "controls";
}

function finishControls() {
  game.scheme = CONTROLS[game.controlIndex].id;
  const pending = game.pendingStart;
  const code = game.pendingCode;
  game.pendingStart = null;
  game.pendingCode = "";
  if (pending === "solo") startLocal("solo");
  else if (pending === "create") askNickname("create", code);
  else if (pending === "join") askNickname("join", code);
  else game.screen = "menu";
}

function updateControls() {
  if (wasPressed("Escape")) {
    game.pendingStart = null;
    game.pendingCode = "";
    game.screen = "menu";
    return;
  }
  if (wasPressed("KeyW", "ArrowUp", "KeyA", "ArrowLeft")) game.controlIndex = (game.controlIndex + CONTROLS.length - 1) % CONTROLS.length;
  if (wasPressed("KeyS", "ArrowDown", "KeyD", "ArrowRight")) game.controlIndex = (game.controlIndex + 1) % CONTROLS.length;
  let clickPick = false;
  CONTROLS.forEach((_, i) => {
    const y = 340 + i * 90;
    if (Math.abs(mouse.y - (y - 12)) < 36 && Math.abs(mouse.x - W / 2) < 280) {
      if (mouse.clicked) {
        game.controlIndex = i;
        clickPick = true;
      }
    }
  });
  if (wasPressed("Enter", "Space") || clickPick) finishControls();
}

function drawControls() {
  paper(ctx, "#efe6d2");
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `78px ${DISPLAY}`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 12;
  ctx.strokeStyle = "rgba(6, 10, 20, 0.9)";
  ctx.strokeText("HOW DO YOU WANT TO MOVE?", W / 2, 180);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("HOW DO YOU WANT TO MOVE?", W / 2, 180);
  ctx.font = `26px ${UI}`;
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillText("Pick one. You can aim with the mouse either way.", W / 2, 230);

  CONTROLS.forEach((item, i) => {
    const y = 340 + i * 90;
    const sel = i === game.controlIndex;
    ctx.font = sel ? `52px ${DISPLAY}` : `44px ${DISPLAY}`;
    ctx.fillStyle = sel ? "#ffd23f" : "rgba(255,255,255,0.85)";
    ctx.fillText((sel ? "> " : "") + item.label + (sel ? " <" : ""), W / 2, y);
    ctx.font = `22px ${UI}`;
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(item.detail, W / 2, y + 32);
  });
  ctx.font = `22px ${UI}`;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("Choose with W/S or the arrows, Enter to pick. Esc goes back.", W / 2, 640);
  drawNotice();
}


function cleanNick(name) {
  return String(name || "").replace(/[^A-Za-z0-9 '\-]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
}

function askNickname(kind, code = "") {
  game.nickFor = kind;
  game.pendingCode = code || game.pendingCode;
  game.nickStep = 0;
  game.nickDraft = kind === "local" ? (game.localNames[0] || "") : (game.nickname || "");
  game.screen = "nick";
}

function finishNickname() {
  const nick = cleanNick(game.nickDraft);
  if (!nick) return;
  if (game.nickFor === "local") {
    game.localNames[game.nickStep] = nick;
    if (game.nickStep === 0) {
      game.nickStep = 1;
      game.nickDraft = game.localNames[1] || "";
      return;
    }
    game.nickFor = null;
    startLocal("local");
    return;
  }
  game.nickname = nick;
  const kind = game.nickFor;
  const code = game.pendingCode;
  game.nickFor = null;
  game.pendingCode = "";
  if (kind === "create") createOnline();
  else if (kind === "join") joinOnline(code);
  else game.screen = "menu";
}

function updateNickname() {
  if (wasPressed("Escape")) {
    if (game.nickFor === "local" && game.nickStep === 1) {
      game.localNames[1] = cleanNick(game.nickDraft);
      game.nickStep = 0;
      game.nickDraft = game.localNames[0] || "";
      return;
    }
    const kind = game.nickFor;
    game.nickFor = null;
    if (kind === "create" || kind === "join") {
      game.pendingStart = kind;
      game.screen = "controls";
    } else {
      game.pendingCode = "";
      game.screen = "menu";
    }
    return;
  }
  for (const ch of typed) {
    if (ch === "\b") game.nickDraft = game.nickDraft.slice(0, -1);
    else if (/[A-Za-z0-9 '\-]/.test(ch) && game.nickDraft.length < 12) game.nickDraft += ch;
  }
  if (wasPressed("Enter")) finishNickname();
}

function drawNickname() {
  paper(ctx, "#efe6d2");
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `72px ${DISPLAY}`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 12;
  ctx.strokeStyle = "rgba(6, 10, 20, 0.9)";
  const title = game.nickFor === "local"
    ? `PLAYER ${game.nickStep + 1}, WHAT'S YOUR NICKNAME?`
    : "WHAT'S YOUR NICKNAME?";
  ctx.strokeText(title, W / 2, 220);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(title, W / 2, 220);

  const shown = game.nickDraft + "_";
  ctx.font = `84px ${DISPLAY}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(6, 10, 20, 0.9)";
  ctx.strokeText(shown, W / 2, 380);
  ctx.fillStyle = "#ffd23f";
  ctx.fillText(shown, W / 2, 380);

  ctx.font = `24px ${UI}`;
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText("Type a nickname, up to 12 characters, then press Enter.", W / 2, 470);
  ctx.fillText("Esc goes back.", W / 2, 510);
  drawNotice();
}

// ---------- menus ----------
function drawTitle() {
  paper(ctx, "#efe6d2");
  ctx.textAlign = "center";
  ctx.font = `150px ${DISPLAY}`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 16;
  ctx.strokeStyle = "rgba(6, 10, 20, 0.9)";
  ctx.strokeText("STICK SCRAP", W / 2, 170);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("STICK SCRAP", W / 2, 170);
  ctx.font = `28px ${UI}`;
  ctx.fillText("Grab a gun. Knock everyone off the platforms.", W / 2, 215);

  // decorative fighters
  const demo = [
    { slot: 0, x: 250, y: 600, vx: 0, vy: 0, face: 1, aim: -0.2, grounded: true, walk: 0, weapon: "shotgun", swing: 0, hurt: 0 },
    { slot: 1, x: 1030, y: 600, vx: 0, vy: 0, face: -1, aim: Math.PI + 0.2, grounded: true, walk: 0, weapon: "sword", swing: 0, hurt: 0 },
  ];
  ctx.fillStyle = "#3f8f98";
  ctx.fillRect(150, 600, 980, 40);
  ctx.fillStyle = "#eef6f6";
  ctx.fillRect(150, 600, 980, 8);
  demo.forEach((f, i) => drawStick(ctx, f, { crown: i === 0 }));

  MENU.forEach((item, i) => {
    const y = 290 + i * 62;
    const sel = i === game.menuIndex;
    ctx.font = sel ? `44px ${DISPLAY}` : `38px ${DISPLAY}`;
    ctx.fillStyle = sel ? "#ffd23f" : "rgba(255,255,255,0.85)";
    const label = item.id === "join" && game.joining ? `Join Online Room: ${game.joinCode}_` : item.label;
    ctx.fillText((sel ? "> " : "") + label + (sel ? " <" : ""), W / 2, y);
  });
  ctx.font = `22px ${UI}`;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("W/S or arrows to choose, Enter to pick.   M mutes sound.", W / 2, 688);
  drawNotice();
}

function drawNotice() {
  if (game.noticeT > 0 && game.notice) {
    ctx.font = `28px ${UI}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(game.notice, W / 2, 40);
  }
}

function drawLobby() {
  paper(ctx, "#efe6d2");
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `72px ${DISPLAY}`;
  ctx.fillText(game.mode === "host" ? "YOUR ROOM" : "JOINED ROOM", W / 2, 130);
  ctx.font = `150px ${DISPLAY}`;
  ctx.lineWidth = 14;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(6, 10, 20, 0.9)";
  ctx.strokeText(game.code, W / 2, 260);
  ctx.fillStyle = "#ffd23f";
  ctx.fillText(game.code, W / 2, 260);
  ctx.fillStyle = "#ffffff";
  ctx.font = `28px ${UI}`;
  ctx.fillText("Share this code with your friends.", W / 2, 300);

  const guests = game.roster.filter((r) => r.role === "guest");
  const hasHost = game.roster.some((r) => r.role === "host") || game.mode === "host";
  const count = (hasHost ? 1 : 0) + guests.length;
  ctx.font = `32px ${UI}`;
  ctx.fillText(`${count} player${count === 1 ? "" : "s"} in the room (up to 4)`, W / 2, 370);
  for (let i = 0; i < 4; i++) {
    const x = W / 2 - 150 + i * 100;
    ctx.fillStyle = i < count ? COLORS[i] : "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.arc(x, 420, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = `30px ${UI}`;
  if (game.mode === "host") {
    ctx.fillText(`Computers fill empty spots: ${game.fillCpu ? "ON" : "OFF"}   (C to change)`, W / 2, 510);
    ctx.fillText("Press Enter to start", W / 2, 555);
  } else {
    ctx.fillText(hasHost ? "Waiting for the host to start..." : "Looking for the room...", W / 2, 530);
  }
  ctx.font = `22px ${UI}`;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(game.scheme === "arrows" ? "Move with the arrow keys. Aim with the mouse. Click, F, or Space to shoot." : "Move with WASD. Aim with the mouse. Click, F, or Space to shoot.", W / 2, 620);
  ctx.fillText("Esc leaves the room.", W / 2, 655);
  drawNotice();
}

function updateMenu(dt) {
  if (game.joining) {
    for (const ch of typed.toUpperCase()) {
      if (ch === "\b") game.joinCode = game.joinCode.slice(0, -1);
      else if (/[A-Z0-9]/.test(ch) && game.joinCode.length < 4) game.joinCode += ch;
    }
    if (wasPressed("Escape")) game.joining = false;
    else if (wasPressed("Enter") && game.joinCode.length === 4) {
      const code = cleanCode(game.joinCode);
      game.joining = false;
      askControls("join", code);
    }
    return;
  }
  if (wasPressed("KeyW", "ArrowUp")) game.menuIndex = (game.menuIndex + MENU.length - 1) % MENU.length;
  if (wasPressed("KeyS", "ArrowDown")) game.menuIndex = (game.menuIndex + 1) % MENU.length;
  // mouse hover / click
  MENU.forEach((_, i) => {
    const y = 290 + i * 62;
    if (Math.abs(mouse.y - (y - 10)) < 26) {
      if (mouse.clicked) game.menuIndex = i;
    }
  });
  const clickPick = mouse.clicked && MENU.some((_, i) => Math.abs(mouse.y - (290 + i * 62 - 10)) < 26);
  if (wasPressed("Enter", "Space") || clickPick) {
    const id = MENU[game.menuIndex].id;
    if (id === "solo") askControls("solo");
    if (id === "local") askNickname("local");
    if (id === "create") askControls("create");
    if (id === "join") {
      game.joining = true;
      game.joinCode = "";
    }
  }
  void dt;
}

function updateLobby() {
  if (wasPressed("Escape")) {
    leaveAll();
    return;
  }
  if (game.mode === "host") {
    if (wasPressed("KeyC")) game.fillCpu = !game.fillCpu;
    if (wasPressed("Enter")) startOnlineMatch();
  } else if (game.mode === "guest") {
    const hasHost = game.roster.some((r) => r.role === "host");
    game.lobbyWait = (game.lobbyWait || 0) + 1;
    if (!hasHost && game.lobbyWait > 60 * 6) {
      game.lobbyWait = 0;
      leaveAll();
      notice("No room with that code.");
    }
    if (hasHost) game.lobbyWait = 0;
  }
}

// ---------- play ----------
let sendTimer = 0;
let snapTimer = 0;

function updatePlay(dt) {
  if (cmdOpen) return;

  if (wasPressed("Escape")) {
    if (game.mode === "host" && game.net) game.net.send({ type: "lobby" });
    if (game.mode === "host" || game.mode === "guest") leaveAll();
    else {
      game.screen = "menu";
      game.match = null;
    }
    return;
  }

  if (game.mode === "guest") {
    const m = game.guestMatch;
    tickParts(m || { parts: [] }, dt);
    const f = m?.fighters?.[game.mySlot];
    sendTimer += dt;
    if (sendTimer >= 1 / 30 && game.net) {
      sendTimer = 0;
      game.net.send({ type: "input", inp: onlineSelfInput(f) });
    }
    if (m && m.phase === "done" && wasPressed("Enter")) {
      // host decides rematch
    }
    return;
  }

  const m = game.match;
  if (!m) return;
  syncLocalGodFlags(m);
  const inputs = [];
  m.fighters.forEach((f, i) => {
    const p = m.players[i];
    if (p.kind === "cpu") inputs[i] = cpuInput(m, i, game.cpuMem);
    else if (game.mode === "solo") inputs[i] = selfInput(f, true);
    else if (game.mode === "local") inputs[i] = i === 0 ? p1Input(f, false) : p2Input();
    else if (game.mode === "host") inputs[i] = i === 0 ? onlineSelfInput(f) : game.guestInputs.get(i) || {};
  });

  // Drop inputs from guests that left: handled by roster check below.
  if (game.mode === "host") {
    const slots = hostSlots();
    for (const [slot, inp] of game.guestInputs) {
      if (![...slots.values()].includes(slot)) game.guestInputs.delete(slot);
      void inp;
    }
    for (let i = 1; i < m.players.length; i++) {
      if (m.players[i].kind === "human" && ![...slots.values()].includes(i)) {
        m.players[i].kind = "cpu";
        m.players[i].godMode = false;
      }
    }
  }

  if (m.phase === "done" && wasPressed("Enter", "KeyR")) rematch(m);

  const steps = 1;
  for (let s = 0; s < steps; s++) step(m, inputs, dt / steps);
  for (const ev of m.events) sound.event(ev);

  if (game.mode === "host" && game.net) {
    snapTimer += dt;
    if (snapTimer >= 1 / 25) {
      snapTimer = 0;
      game.net.send({ type: "snap", s: snapshot(m) });
    }
  }
}

function drawPlay() {
  const m = game.mode === "guest" ? game.guestMatch : game.match;
  if (!m) {
    paper(ctx, "#efe6d2");
    ctx.fillStyle = "#ffffff";
    ctx.font = `44px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.fillText("Waiting for the match...", W / 2, H / 2);
    return;
  }
  const view = {};
  if (m.phase === "done") {
    if (game.mode === "guest") view.doneHint = "Waiting for the host. Esc leaves.";
    else view.doneHint = "Press Enter for a rematch, Esc for the menu";
  }
  if (game.mode === "guest" && performance.now() - game.lastSnap > 4000) view.banner = "Connection lost?";
  const labels = m.fighters.map((_, i) => {
    if (game.mode === "solo") return i === 0 ? "YOU" : "";
    const p = m.players[i];
    if (!p || p.kind === "cpu") return "";
    return p.name || "";
  });
  view.labels = labels;
  view.hudNames = m.fighters.map((_, i) => {
    if (game.mode === "solo") return i === 0 ? "YOU" : "";
    const p = m.players[i];
    if (!p) return "";
    if (p.kind === "cpu") return "CPU";
    return p.name || "";
  });
  drawMatch(ctx, m, view);

  ctx.save();
  ctx.font = `18px ${UI}`;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.textAlign = "center";
  let hint = "";
  if (game.mode === "local") hint = "P1: A D move, W jump, F shoot     P2: arrows move, Up jump, / or Enter shoot";
  else if (game.scheme === "arrows") hint = "Arrows move, Up jumps (one air jump), mouse aims, click or F shoots";
  else hint = "A D move, W or Up jump (one air jump), mouse aims, click or F shoots";
  if (m.phase === "intro") {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText(hint + "     Esc: menu", W / 2, 112);
  }
  ctx.restore();
  drawNotice();
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  typed = typed;
  if (!cmdOpen) {
    if (wasPressed("KeyM") && game.screen !== "menu") sound.on = !sound.on;
    if (game.screen === "menu" && !game.joining && wasPressed("KeyM")) sound.on = !sound.on;
  }
  game.noticeT -= dt;

  if (!cmdOpen) {
    if (game.screen === "menu") updateMenu(dt);
    else if (game.screen === "controls") updateControls();
    else if (game.screen === "nick") updateNickname();
    else if (game.screen === "lobby") updateLobby();
    else if (game.screen === "play") updatePlay(dt);
  } else if (game.screen === "play") {
    // Keep the match drawing while the local command box is open; freeze local input.
    if (game.mode === "guest") {
      tickParts(game.guestMatch || { parts: [] }, dt);
    } else if (game.match) {
      syncLocalGodFlags(game.match);
      const idle = game.match.fighters.map(() => ({}));
      step(game.match, idle, dt);
      for (const ev of game.match.events) sound.event(ev);
      if (game.mode === "host" && game.net) {
        snapTimer += dt;
        if (snapTimer >= 1 / 25) {
          snapTimer = 0;
          game.net.send({ type: "snap", s: snapshot(game.match) });
        }
      }
    }
  }

  const dpr = canvas.width / W;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  void dpr;
  if (game.screen === "menu") drawTitle();
  else if (game.screen === "controls") drawControls();
  else if (game.screen === "nick") drawNickname();
  else if (game.screen === "lobby") drawLobby();
  else drawPlay();

  pressed.clear();
  typed = "";
  mouse.clicked = false;
  requestAnimationFrame(frame);
}
// Load the display fonts before the first frame so text never flashes in a fallback font.
Promise.all([document.fonts.load("40px 'Bangers'"), document.fonts.load("24px 'Lilita One'")])
  .catch(() => {})
  .finally(() => requestAnimationFrame(frame));

// Debug hooks for testing (force next arena with window.__forceMap = "Glass Hop").
window.__stick = game;
window.__forceMap = null;
