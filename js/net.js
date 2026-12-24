// Online rooms over Supabase Realtime broadcast + presence.
// Channels are named stick-scrap:<code>. The host runs the match.
import { createClient } from "../vendor/supabase.js";

export const SUPABASE_URL = "https://vlubgmlvelzqghlotiex.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_nRs2SxPif7sDkQE3kk0tcA_OW2QTHQG";

let shared = null;
function client() {
  if (!shared) {
    shared = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 40 } },
    });
  }
  return shared;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeCode() {
  let s = "";
  for (let i = 0; i < 4; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}
export function cleanCode(s) {
  return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
}

export function joinRoom({ code, role, name, onMessage, onRoster, onStatus }) {
  const supabase = client();
  const id = crypto.randomUUID();
  const channel = supabase.channel(`stick-scrap:${code}`, {
    config: { broadcast: { self: false }, presence: { key: id } },
  });
  let open = false;
  const queue = [];

  function send(payload) {
    const msg = { ...payload, from: id };
    if (!open) {
      queue.push(msg);
      return;
    }
    const p = channel.send({ type: "broadcast", event: "msg", payload: msg });
    if (p && p.catch) p.catch(() => {});
  }

  function roster() {
    const state = channel.presenceState();
    const list = [];
    for (const [key, metas] of Object.entries(state)) {
      const meta = Array.isArray(metas) ? metas[0] : null;
      if (meta) list.push({ id: key, role: meta.role, name: meta.name, joined: meta.joined || 0 });
    }
    list.sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1));
    onRoster(list);
  }

  channel.on("broadcast", { event: "msg" }, ({ payload }) => {
    if (payload && typeof payload === "object") onMessage(payload);
  });
  channel.on("presence", { event: "sync" }, roster);
  channel.on("presence", { event: "leave" }, roster);

  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out connecting")), 10000);
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(timer);
        open = true;
        await channel.track({ role, name, joined: Date.now() });
        for (const msg of queue.splice(0)) channel.send({ type: "broadcast", event: "msg", payload: msg });
        resolve();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timer);
        reject(new Error(status));
      } else if (status === "CLOSED") {
        onStatus && onStatus("closed");
      }
    });
  });

  return {
    id,
    ready,
    send,
    leave() {
      try {
        send({ type: "bye" });
        channel.untrack();
        supabase.removeChannel(channel);
      } catch {}
    },
  };
}
