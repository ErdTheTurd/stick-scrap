// Arena layouts. Coordinates are in the 1280x720 game space.
// Platforms are solid boxes. Hazards kill on touch. Spawns are feet positions.
//
// Special pieces (see props.js):
//   crates:  movable wooden blocks, pushed by players and knocked by bullets
//   beams:   balance beams that tilt toward the side people stand on
//   chains:  platforms hung from chains; shooting a chain drops the platform
//   steps:   one-time-step blocks that crumble after someone lands on them
//            (optional delay, seconds; default 0.9 — use ~0.08 for insta-break)
//   movers:  platforms that slide back and forth or up and down
//   spins:   platforms that rotate
//   belts:   treadmills that carry whoever stands on them
//   ice:     ice blocks that crack and shatter when shot
//   sinks:   lava pillars that sink while someone stands on them
//   blinks:  ghost platforms that fade out and come back
//   pivots:  laser platforms that swing around a pivot when pushed or shot

export const W = 1280;
export const H = 720;

const P = (x, y, w, h, extra = {}) => ({ x, y, w, h, ...extra });

// Stack of small movable crates, bottom at `bottom`.
function stack(x, bottom, n, s = 44) {
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x, y: bottom - (i + 1) * s, w: s, h: s });
  return out;
}

export const MAPS = [
  {
    // Woods 1: long ground, short pillars, a tall center pillar.
    name: "Woods Clearing",
    theme: "woods",
    platforms: [
      P(-40, 600, 1360, 140),
      P(20, 520, 190, 80),
      P(300, 540, 150, 60),
      P(560, 330, 170, 270),
      P(850, 540, 150, 60),
      P(1080, 520, 190, 80),
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 110, y: 520 }, { x: 1170, y: 520 }, { x: 645, y: 330 }, { x: 370, y: 540 }],
  },
  {
    // Woods 3: ground split by a raised block, floating ledges above.
    name: "Woods Rise",
    theme: "woods",
    platforms: [
      P(-40, 600, 560, 140),
      P(760, 600, 560, 140),
      P(520, 520, 240, 200),
      P(150, 420, 190, 22),
      P(420, 330, 170, 22),
      P(690, 330, 170, 22),
      P(940, 420, 190, 22),
      P(40, 250, 120, 22),
      P(1120, 250, 120, 22),
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 120, y: 600 }, { x: 1160, y: 600 }, { x: 640, y: 520 }, { x: 1030, y: 420 }],
  },
  {
    // Desert 1: four pillars, each with a tower of movable crates.
    name: "Desert Pillars",
    theme: "desert",
    platforms: [P(150, 520, 120, 220), P(430, 520, 120, 220), P(730, 520, 120, 220), P(1010, 520, 120, 220)],
    crates: [
      ...stack(188, 520, 6),
      ...stack(468, 520, 6),
      ...stack(768, 520, 6),
      ...stack(1048, 520, 6),
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 210, y: 256 }, { x: 1070, y: 256 }, { x: 490, y: 256 }, { x: 790, y: 256 }],
  },
  {
    // Desert 2: a bridge of long crates held up by stacks.
    name: "Desert Bridge",
    theme: "desert",
    crateFloor: 700,
    platforms: [],
    crates: [
      ...[60, 290, 520, 750, 980].flatMap((x) => stack(x + 60, 700, 3, 46)),
      ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 20 + i * 208, y: 520, w: 204, h: 42, long: true })),
      ...stack(560, 520, 3),
      ...stack(300, 520, 2),
      ...stack(900, 520, 2),
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 120, y: 520 }, { x: 1160, y: 520 }, { x: 330, y: 432 }, { x: 930, y: 432 }],
  },
  {
    // Desert 5: long crate floor on big crates, crate pyramid, hanging crate column.
    name: "Desert Pyramid",
    theme: "desert",
    crateFloor: 670,
    platforms: [],
    crates: [
      { x: 120, y: 560, w: 110, h: 110 }, { x: 585, y: 560, w: 110, h: 110 }, { x: 1050, y: 560, w: 110, h: 110 },
      { x: 40, y: 516, w: 400, h: 44, long: true }, { x: 440, y: 516, w: 400, h: 44, long: true }, { x: 840, y: 516, w: 400, h: 44, long: true },
      { x: 470, y: 470, w: 46, h: 46 }, { x: 520, y: 470, w: 46, h: 46 }, { x: 716, y: 470, w: 46, h: 46 }, { x: 766, y: 470, w: 46, h: 46 },
      { x: 150, y: 470, w: 46, h: 46 }, { x: 196, y: 424, w: 46, h: 46 },
      { x: 1040, y: 470, w: 46, h: 46 }, { x: 1086, y: 424, w: 46, h: 46 },
    ],
    chains: [{ x: 560, y: 40, w: 160, h: 26, top: -20, links: [640], hp: 3 }],
    hazards: [],
    barrels: [],
    spawns: [{ x: 170, y: 470 }, { x: 1110, y: 470 }, { x: 640, y: 516 }, { x: 640, y: 66 }],
  },
  {
    // Factory: moving platforms, a treadmill, spikes.
    name: "Factory Belts",
    theme: "factory",
    platforms: [
      P(0, 640, 330, 80),
      P(950, 640, 330, 80),
      P(520, 560, 240, 24),
      P(80, 300, 200, 22),
      P(1000, 300, 200, 22),
    ],
    movers: [
      { x: 340, y: 470, w: 170, h: 22, dx: 0, dy: -230, period: 5 },
      { x: 770, y: 240, w: 170, h: 22, dx: 0, dy: 230, period: 5 },
      { x: 420, y: 170, w: 180, h: 22, dx: 260, dy: 0, period: 6 },
    ],
    belts: [{ x: 330, y: 640, w: 620, h: 80, speed: 150 }],
    hazards: [{ type: "spikes", x: 560, y: 540, w: 160, h: 20 }],
    barrels: [],
    spawns: [{ x: 120, y: 640 }, { x: 1160, y: 640 }, { x: 160, y: 300 }, { x: 1120, y: 300 }],
  },
  {
    // Factory: rotating platforms over a pit.
    name: "Factory Gears",
    theme: "factory",
    platforms: [P(0, 620, 260, 100), P(1020, 620, 260, 100), P(560, 600, 160, 22)],
    spins: [
      { cx: 440, cy: 420, len: 260, speed: 0.55 },
      { cx: 840, cy: 420, len: 260, speed: -0.55 },
      { cx: 640, cy: 230, len: 300, speed: 0.4 },
    ],
    hazards: [{ type: "spikes", x: 260, y: 704, w: 760, h: 16 }],
    barrels: [],
    spawns: [{ x: 120, y: 620 }, { x: 1160, y: 620 }, { x: 640, y: 600 }, { x: 640, y: 210 }],
  },
  {
    // Castle: platforms hung on shootable chains, spikes below.
    name: "Castle Chains",
    theme: "castle",
    platforms: [P(0, 640, 300, 80), P(980, 640, 300, 80), P(540, 470, 200, 24)],
    chains: [
      { x: 330, y: 400, w: 200, h: 24, top: -10, links: [370, 490], hp: 2 },
      { x: 750, y: 400, w: 200, h: 24, top: -10, links: [790, 910], hp: 2 },
      { x: 520, y: 220, w: 240, h: 24, top: -10, links: [640], hp: 3 },
    ],
    hazards: [{ type: "spikes", x: 300, y: 704, w: 680, h: 16 }],
    barrels: [{ x: 640, y: 470 }],
    spawns: [{ x: 120, y: 640 }, { x: 1160, y: 640 }, { x: 430, y: 400 }, { x: 850, y: 400 }],
  },
  {
    // Balance beams across gaps.
    name: "Balance Yard",
    theme: "castle",
    platforms: [P(0, 600, 260, 120), P(1020, 600, 260, 120), P(560, 640, 160, 80)],
    beams: [
      { cx: 410, cy: 470, len: 300 },
      { cx: 870, cy: 470, len: 300 },
      { cx: 640, cy: 290, len: 380 },
    ],
    hazards: [{ type: "spikes", x: 260, y: 704, w: 760, h: 16 }],
    barrels: [],
    spawns: [{ x: 120, y: 600 }, { x: 1160, y: 600 }, { x: 640, y: 640 }, { x: 640, y: 276 }],
  },
  {
    // Winter: breakable ice pillars and ice ledges.
    name: "Winter Ice",
    theme: "winter",
    platforms: [P(-20, 660, 1320, 80)],
    ice: [
      { x: 180, y: 380, w: 80, h: 280, hp: 5 },
      { x: 1020, y: 380, w: 80, h: 280, hp: 5 },
      { x: 560, y: 470, w: 160, h: 190, hp: 6 },
      { x: 360, y: 300, w: 220, h: 26, hp: 3 },
      { x: 700, y: 300, w: 220, h: 26, hp: 3 },
      { x: 520, y: 150, w: 240, h: 26, hp: 3 },
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 220, y: 380 }, { x: 1060, y: 380 }, { x: 640, y: 150 }, { x: 640, y: 660 }],
  },
  {
    // Lava: pillars that sink while stood on, chains holding a platform.
    name: "Lava Pillars",
    theme: "lava",
    platforms: [P(540, 560, 200, 30)],
    sinks: [
      { x: 80, y: 470, w: 180, h: 40 },
      { x: 320, y: 380, w: 160, h: 40 },
      { x: 800, y: 380, w: 160, h: 40 },
      { x: 1020, y: 470, w: 180, h: 40 },
      { x: 540, y: 250, w: 200, h: 36 },
    ],
    chains: [{ x: 300, y: 170, w: 180, h: 22, top: -10, links: [390], hp: 2 }, { x: 800, y: 170, w: 180, h: 22, top: -10, links: [890], hp: 2 }],
    hazards: [{ type: "lava", x: 0, y: 660, w: 1280, h: 60 }],
    barrels: [],
    spawns: [{ x: 170, y: 470 }, { x: 1110, y: 470 }, { x: 640, y: 250 }, { x: 640, y: 560 }],
  },
  {
    // Halloween: ghost platforms that disappear and return, plus one-time-step blocks.
    name: "Ghost Paths",
    theme: "halloween",
    platforms: [P(40, 560, 260, 26), P(980, 560, 260, 26), P(540, 330, 200, 26)],
    blinks: [
      { x: 330, y: 450, w: 180, h: 22, period: 5, off: 1.6, phase: 0 },
      { x: 770, y: 450, w: 180, h: 22, period: 5, off: 1.6, phase: 2.5 },
      { x: 200, y: 250, w: 180, h: 22, period: 6, off: 2, phase: 1 },
      { x: 900, y: 250, w: 180, h: 22, period: 6, off: 2, phase: 4 },
    ],
    steps: [
      { x: 380, y: 180, w: 140, h: 22 },
      { x: 760, y: 180, w: 140, h: 22 },
      { x: 540, y: 600, w: 200, h: 22 },
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 150, y: 560 }, { x: 1130, y: 560 }, { x: 640, y: 330 }, { x: 640, y: 600 }],
  },
  {
    // Laser: pivot laser platforms and pulsing lasers.
    name: "Laser Pivots",
    theme: "sunset",
    platforms: [P(0, 660, 1280, 60), P(120, 420, 200, 22), P(960, 420, 200, 22)],
    pivots: [
      { cx: 440, cy: 300, len: 240 },
      { cx: 840, cy: 300, len: 240 },
    ],
    hazards: [
      { type: "laser", x: 636, y: 0, w: 8, h: 660, period: 4.5, on: 1.5, phase: 0 },
    ],
    barrels: [{ x: 640, y: 660 }],
    spawns: [{ x: 200, y: 420 }, { x: 1080, y: 420 }, { x: 300, y: 660 }, { x: 980, y: 660 }],
  },
  {
    // One-time-step staircases.
    name: "Crumbling Steps",
    theme: "cave",
    platforms: [P(0, 640, 1280, 80), P(520, 200, 240, 22)],
    steps: [
      { x: 120, y: 520, w: 150, h: 22 }, { x: 300, y: 420, w: 150, h: 22 }, { x: 470, y: 320, w: 140, h: 22 },
      { x: 1010, y: 520, w: 150, h: 22 }, { x: 830, y: 420, w: 150, h: 22 }, { x: 670, y: 320, w: 140, h: 22 },
      { x: 250, y: 250, w: 150, h: 22 }, { x: 880, y: 250, w: 150, h: 22 },
    ],
    hazards: [],
    barrels: [{ x: 640, y: 640 }],
    spawns: [{ x: 120, y: 640 }, { x: 1160, y: 640 }, { x: 640, y: 200 }, { x: 640, y: 640 }],
  },
  {
    // No solid floor: a field of one-time-stand pads that shatter almost instantly.
    // Spawn pads hold a beat so the round can start; everything else is glass.
    name: "Glass Hop",
    theme: "cave",
    platforms: [],
    steps: [
      // Spawn pads — long enough to land the intro, then gone.
      { x: 80, y: 520, w: 150, h: 22, delay: 1.35 },
      { x: 1050, y: 520, w: 150, h: 22, delay: 1.35 },
      { x: 360, y: 360, w: 140, h: 22, delay: 1.2 },
      { x: 780, y: 360, w: 140, h: 22, delay: 1.2 },
      // Mid grid of insta-break tiles.
      { x: 40, y: 620, w: 100, h: 20, delay: 0.08 }, { x: 160, y: 620, w: 100, h: 20, delay: 0.1 },
      { x: 280, y: 620, w: 100, h: 20, delay: 0.08 }, { x: 400, y: 620, w: 100, h: 20, delay: 0.12 },
      { x: 520, y: 620, w: 100, h: 20, delay: 0.08 }, { x: 640, y: 620, w: 100, h: 20, delay: 0.1 },
      { x: 760, y: 620, w: 100, h: 20, delay: 0.08 }, { x: 880, y: 620, w: 100, h: 20, delay: 0.12 },
      { x: 1000, y: 620, w: 100, h: 20, delay: 0.08 }, { x: 1120, y: 620, w: 100, h: 20, delay: 0.1 },
      { x: 100, y: 450, w: 90, h: 20, delay: 0.1 }, { x: 240, y: 450, w: 90, h: 20, delay: 0.08 },
      { x: 540, y: 450, w: 90, h: 20, delay: 0.12 }, { x: 680, y: 450, w: 90, h: 20, delay: 0.08 },
      { x: 920, y: 450, w: 90, h: 20, delay: 0.1 }, { x: 1060, y: 450, w: 90, h: 20, delay: 0.08 },
      { x: 180, y: 300, w: 90, h: 20, delay: 0.08 }, { x: 320, y: 280, w: 90, h: 20, delay: 0.1 },
      { x: 560, y: 260, w: 100, h: 20, delay: 0.08 }, { x: 720, y: 280, w: 90, h: 20, delay: 0.1 },
      { x: 900, y: 300, w: 90, h: 20, delay: 0.08 }, { x: 1040, y: 280, w: 90, h: 20, delay: 0.12 },
      { x: 60, y: 180, w: 110, h: 20, delay: 0.1 }, { x: 250, y: 160, w: 100, h: 20, delay: 0.08 },
      { x: 480, y: 140, w: 120, h: 20, delay: 0.12 }, { x: 700, y: 140, w: 120, h: 20, delay: 0.08 },
      { x: 920, y: 160, w: 100, h: 20, delay: 0.1 }, { x: 1100, y: 180, w: 110, h: 20, delay: 0.08 },
      { x: 400, y: 540, w: 90, h: 20, delay: 0.08 }, { x: 790, y: 540, w: 90, h: 20, delay: 0.1 },
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [],
    spawns: [{ x: 155, y: 520 }, { x: 1125, y: 520 }, { x: 430, y: 360 }, { x: 850, y: 360 }],
  },
  {
    // Footing keeps vanishing: short blinks and glass pads, no safe floor.
    name: "Fall Apart",
    theme: "saws",
    platforms: [],
    steps: [
      { x: 60, y: 560, w: 160, h: 22, delay: 1.4 },
      { x: 1060, y: 560, w: 160, h: 22, delay: 1.4 },
      { x: 540, y: 480, w: 200, h: 22, delay: 1.1 },
      { x: 200, y: 400, w: 120, h: 20, delay: 0.12 },
      { x: 960, y: 400, w: 120, h: 20, delay: 0.12 },
      { x: 420, y: 320, w: 100, h: 20, delay: 0.08 },
      { x: 760, y: 320, w: 100, h: 20, delay: 0.08 },
      { x: 100, y: 240, w: 110, h: 20, delay: 0.1 },
      { x: 1070, y: 240, w: 110, h: 20, delay: 0.1 },
      { x: 560, y: 200, w: 160, h: 20, delay: 0.15 },
      { x: 340, y: 580, w: 90, h: 20, delay: 0.08 },
      { x: 850, y: 580, w: 90, h: 20, delay: 0.08 },
      { x: 40, y: 420, w: 80, h: 20, delay: 0.06 },
      { x: 1160, y: 420, w: 80, h: 20, delay: 0.06 },
    ],
    blinks: [
      { x: 280, y: 500, w: 160, h: 22, period: 2.4, off: 1.1, phase: 0 },
      { x: 840, y: 500, w: 160, h: 22, period: 2.4, off: 1.1, phase: 1.2 },
      { x: 480, y: 380, w: 140, h: 22, period: 2.0, off: 1.0, phase: 0.4 },
      { x: 660, y: 380, w: 140, h: 22, period: 2.0, off: 1.0, phase: 1.4 },
      { x: 220, y: 280, w: 150, h: 22, period: 2.6, off: 1.3, phase: 0.8 },
      { x: 910, y: 280, w: 150, h: 22, period: 2.6, off: 1.3, phase: 2.0 },
      { x: 520, y: 140, w: 240, h: 22, period: 3.0, off: 1.4, phase: 0.2 },
      { x: 380, y: 220, w: 120, h: 22, period: 1.8, off: 0.9, phase: 0.5 },
      { x: 780, y: 220, w: 120, h: 22, period: 1.8, off: 0.9, phase: 1.4 },
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [],
    spawns: [{ x: 140, y: 560 }, { x: 1140, y: 560 }, { x: 640, y: 480 }, { x: 200, y: 560 }],
  },
  {
    // Stick Fight–style stats podium: four colored blocks, factoids in the middle.
    // Never picked by the randomizer; inserted between fights every few rounds.
    name: "Stats",
    theme: "podium",
    stats: true,
    platforms: [
      P(100, 500, 200, 220, { tint: 0 }),
      P(360, 500, 200, 220, { tint: 1 }),
      P(720, 500, 200, 220, { tint: 2 }),
      P(980, 500, 200, 220, { tint: 3 }),
      // Decorative dark frames above, like Stick Fight's podium backdrop.
      P(180, 160, 140, 90, { decor: true }),
      P(420, 120, 160, 100, { decor: true }),
      P(700, 120, 160, 100, { decor: true }),
      P(980, 160, 140, 90, { decor: true }),
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 200, y: 500 }, { x: 460, y: 500 }, { x: 820, y: 500 }, { x: 1080, y: 500 }],
  },
];
