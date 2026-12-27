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
      { x: 20, y: 450, w: 90, h: 20, delay: 0.1 }, { x: 250, y: 400, w: 90, h: 20, delay: 0.08 },
      { x: 540, y: 450, w: 90, h: 20, delay: 0.12 }, { x: 680, y: 450, w: 90, h: 20, delay: 0.08 },
      { x: 920, y: 400, w: 90, h: 20, delay: 0.1 }, { x: 1180, y: 400, w: 90, h: 20, delay: 0.08 },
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
    // Twin tree trunks with staggered canopy ledges.
    name: "Woods Canopy",
    theme: "woods",
    platforms: [
      P(80, 620, 220, 100),
      P(980, 620, 220, 100),
      P(160, 460, 160, 22),
      P(960, 460, 160, 22),
      P(360, 380, 180, 22),
      P(740, 380, 180, 22),
      P(520, 260, 240, 22),
      P(200, 180, 140, 22),
      P(940, 180, 140, 22),
    ],
    hazards: [],
    barrels: [{ x: 640, y: 260 }],
    spawns: [{ x: 180, y: 620 }, { x: 1100, y: 620 }, { x: 440, y: 380 }, { x: 840, y: 380 }],
  },
  {
    // Narrow ravine floor with high side shelves and a thin ridge.
    name: "Woods Ravine",
    theme: "woods",
    platforms: [
      P(480, 640, 320, 80),
      P(40, 500, 200, 24),
      P(1040, 500, 200, 24),
      P(220, 380, 160, 22),
      P(900, 380, 160, 22),
      P(420, 280, 140, 22),
      P(720, 280, 140, 22),
      P(560, 160, 160, 22),
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 480, h: 16 }, { type: "spikes", x: 800, y: 704, w: 480, h: 16 }],
    barrels: [],
    spawns: [{ x: 140, y: 500 }, { x: 1140, y: 500 }, { x: 640, y: 640 }, { x: 640, y: 160 }],
  },
  {
    // Stepped desert mesas climbing toward a high plateau.
    name: "Desert Mesa",
    theme: "desert",
    platforms: [
      P(40, 620, 280, 100),
      P(360, 520, 220, 200),
      P(620, 420, 220, 300),
      P(880, 520, 220, 200),
      P(960, 320, 200, 22),
      P(120, 340, 180, 22),
    ],
    crates: [...stack(430, 520, 2), ...stack(700, 420, 3)],
    hazards: [],
    barrels: [],
    spawns: [{ x: 160, y: 620 }, { x: 1080, y: 320 }, { x: 470, y: 432 }, { x: 730, y: 288 }],
  },
  {
    // Broken wall stubs and scattered long crates as footing.
    name: "Desert Ruins",
    theme: "desert",
    platforms: [
      P(60, 600, 180, 120),
      P(1040, 600, 180, 120),
      P(380, 560, 100, 160),
      P(800, 560, 100, 160),
      P(540, 420, 200, 24),
    ],
    crates: [
      { x: 250, y: 556, w: 120, h: 44, long: true },
      { x: 910, y: 556, w: 120, h: 44, long: true },
      { x: 480, y: 376, w: 46, h: 46 },
      { x: 754, y: 376, w: 46, h: 46 },
      ...stack(180, 600, 2),
      ...stack(1100, 600, 2),
    ],
    hazards: [],
    barrels: [{ x: 640, y: 420 }],
    spawns: [{ x: 150, y: 600 }, { x: 1130, y: 600 }, { x: 640, y: 420 }, { x: 430, y: 560 }],
  },
  {
    // Vertical presses and side shelves over a spiked trench.
    name: "Factory Presses",
    theme: "factory",
    platforms: [
      P(0, 640, 280, 80),
      P(1000, 640, 280, 80),
      P(80, 360, 180, 22),
      P(1020, 360, 180, 22),
      P(540, 520, 200, 24),
      P(500, 280, 280, 22),
    ],
    movers: [
      { x: 320, y: 200, w: 140, h: 22, dx: 0, dy: 320, period: 4.5 },
      { x: 820, y: 520, w: 140, h: 22, dx: 0, dy: -320, period: 4.5 },
    ],
    hazards: [{ type: "spikes", x: 280, y: 704, w: 720, h: 16 }],
    barrels: [],
    spawns: [{ x: 120, y: 640 }, { x: 1160, y: 640 }, { x: 170, y: 360 }, { x: 1110, y: 360 }],
  },
  {
    // Parallel treadmills with staggered side docks.
    name: "Factory Rails",
    theme: "factory",
    platforms: [
      P(40, 280, 200, 22),
      P(1040, 280, 200, 22),
      P(40, 520, 160, 22),
      P(1080, 520, 160, 22),
    ],
    belts: [
      { x: 240, y: 420, w: 800, h: 28, speed: 220 },
      { x: 180, y: 600, w: 920, h: 36, speed: -180 },
    ],
    movers: [{ x: 560, y: 200, w: 160, h: 22, dx: 200, dy: 0, period: 5 }],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [],
    spawns: [{ x: 140, y: 280 }, { x: 1140, y: 280 }, { x: 120, y: 520 }, { x: 1160, y: 520 }],
  },
  {
    // Castle wall tops with a broken center span and hanging chain.
    name: "Castle Battlements",
    theme: "castle",
    platforms: [
      P(0, 560, 320, 160),
      P(960, 560, 320, 160),
      P(380, 480, 160, 24),
      P(740, 480, 160, 24),
      P(120, 340, 180, 22),
      P(980, 340, 180, 22),
    ],
    chains: [{ x: 500, y: 300, w: 280, h: 24, top: -10, links: [640], hp: 3 }],
    hazards: [{ type: "spikes", x: 320, y: 704, w: 640, h: 16 }],
    barrels: [{ x: 640, y: 300 }],
    spawns: [{ x: 140, y: 560 }, { x: 1140, y: 560 }, { x: 460, y: 480 }, { x: 820, y: 480 }],
  },
  {
    // Moat crossing on beams and short piers.
    name: "Castle Moat",
    theme: "castle",
    platforms: [
      P(0, 580, 240, 140),
      P(1040, 580, 240, 140),
      P(300, 500, 120, 22),
      P(860, 500, 120, 22),
      P(560, 360, 160, 22),
    ],
    beams: [
      { cx: 420, cy: 420, len: 220 },
      { cx: 860, cy: 420, len: 220 },
      { cx: 640, cy: 240, len: 280 },
    ],
    hazards: [{ type: "spikes", x: 240, y: 680, w: 800, h: 40 }],
    barrels: [],
    spawns: [{ x: 120, y: 580 }, { x: 1160, y: 580 }, { x: 360, y: 500 }, { x: 920, y: 500 }],
  },
  {
    // Tall ice towers with a brittle mid bridge.
    name: "Winter Peaks",
    theme: "winter",
    platforms: [P(40, 640, 200, 80), P(1040, 640, 200, 80)],
    ice: [
      { x: 280, y: 360, w: 90, h: 300, hp: 6 },
      { x: 910, y: 360, w: 90, h: 300, hp: 6 },
      { x: 480, y: 480, w: 320, h: 28, hp: 4 },
      { x: 400, y: 300, w: 180, h: 24, hp: 3 },
      { x: 700, y: 300, w: 180, h: 24, hp: 3 },
      { x: 520, y: 160, w: 240, h: 24, hp: 3 },
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 140, y: 640 }, { x: 1140, y: 640 }, { x: 640, y: 480 }, { x: 640, y: 160 }],
  },
  {
    // Drifting ice floes that blink and crack.
    name: "Winter Floes",
    theme: "winter",
    platforms: [P(40, 560, 180, 24), P(1060, 560, 180, 24)],
    ice: [
      { x: 280, y: 480, w: 160, h: 26, hp: 3 },
      { x: 840, y: 480, w: 160, h: 26, hp: 3 },
      { x: 520, y: 360, w: 240, h: 26, hp: 4 },
    ],
    blinks: [
      { x: 200, y: 300, w: 140, h: 22, period: 4.5, off: 1.4, phase: 0 },
      { x: 940, y: 300, w: 140, h: 22, period: 4.5, off: 1.4, phase: 2.2 },
      { x: 560, y: 200, w: 160, h: 22, period: 5, off: 1.6, phase: 1 },
    ],
    hazards: [{ type: "spikes", x: 220, y: 704, w: 840, h: 16 }],
    barrels: [],
    spawns: [{ x: 130, y: 560 }, { x: 1150, y: 560 }, { x: 360, y: 480 }, { x: 920, y: 480 }],
  },
  {
    // Rafts that sink into a lava lake; side shelves stay solid for spawn safety.
    name: "Magma Rafts",
    theme: "lava",
    platforms: [
      P(40, 500, 180, 28),
      P(1060, 500, 180, 28),
    ],
    sinks: [
      { x: 340, y: 400, w: 160, h: 36 },
      { x: 780, y: 400, w: 160, h: 36 },
      { x: 520, y: 300, w: 240, h: 36 },
      { x: 200, y: 560, w: 140, h: 34 },
      { x: 940, y: 560, w: 140, h: 34 },
    ],
    chains: [{ x: 560, y: 160, w: 160, h: 22, top: -10, links: [640], hp: 3 }],
    hazards: [{ type: "lava", x: 0, y: 640, w: 1280, h: 80 }],
    barrels: [],
    spawns: [{ x: 130, y: 500 }, { x: 1150, y: 500 }, { x: 420, y: 400 }, { x: 860, y: 400 }],
  },
  {
    // Twin chain spans over lava with side shelves.
    name: "Magma Bridge",
    theme: "lava",
    platforms: [
      P(0, 560, 220, 40),
      P(1060, 560, 220, 40),
      P(200, 360, 140, 22),
      P(940, 360, 140, 22),
    ],
    chains: [
      { x: 260, y: 480, w: 300, h: 24, top: 40, links: [320, 460], hp: 2 },
      { x: 720, y: 480, w: 300, h: 24, top: 40, links: [820, 960], hp: 2 },
      { x: 500, y: 280, w: 280, h: 24, top: -10, links: [640], hp: 3 },
    ],
    sinks: [{ x: 560, y: 580, w: 160, h: 30 }],
    hazards: [{ type: "lava", x: 0, y: 660, w: 1280, h: 60 }],
    barrels: [],
    spawns: [{ x: 110, y: 560 }, { x: 1170, y: 560 }, { x: 270, y: 360 }, { x: 1010, y: 360 }],
  },
  {
    // Attic beams that fade, with solid end rafters.
    name: "Spooky Attic",
    theme: "halloween",
    platforms: [
      P(40, 580, 220, 26),
      P(1020, 580, 220, 26),
      P(520, 240, 240, 26),
    ],
    blinks: [
      { x: 300, y: 500, w: 200, h: 22, period: 5, off: 1.8, phase: 0 },
      { x: 780, y: 500, w: 200, h: 22, period: 5, off: 1.8, phase: 2.5 },
      { x: 200, y: 360, w: 180, h: 22, period: 4.5, off: 1.5, phase: 1 },
      { x: 900, y: 360, w: 180, h: 22, period: 4.5, off: 1.5, phase: 3.2 },
      { x: 480, y: 420, w: 160, h: 22, period: 6, off: 2, phase: 0.5 },
    ],
    hazards: [],
    barrels: [{ x: 640, y: 240 }],
    spawns: [{ x: 150, y: 580 }, { x: 1130, y: 580 }, { x: 640, y: 240 }, { x: 400, y: 500 }],
  },
  {
    // Graveyard path of crumbling stones and ghost pads.
    name: "Graveyard Hop",
    theme: "halloween",
    platforms: [P(60, 600, 180, 24), P(1040, 600, 180, 24)],
    steps: [
      { x: 280, y: 540, w: 120, h: 22 },
      { x: 880, y: 540, w: 120, h: 22 },
      { x: 420, y: 420, w: 120, h: 22 },
      { x: 740, y: 420, w: 120, h: 22 },
      { x: 560, y: 300, w: 160, h: 22 },
    ],
    blinks: [
      { x: 360, y: 220, w: 140, h: 22, period: 3.5, off: 1.2, phase: 0 },
      { x: 780, y: 220, w: 140, h: 22, period: 3.5, off: 1.2, phase: 1.7 },
    ],
    hazards: [{ type: "spikes", x: 240, y: 704, w: 800, h: 16 }],
    barrels: [],
    spawns: [{ x: 150, y: 600 }, { x: 1130, y: 600 }, { x: 640, y: 300 }, { x: 340, y: 540 }],
  },
  {
    // Crossing lasers with swingable pivots on a solid floor.
    name: "Neon Cross",
    theme: "sunset",
    platforms: [
      P(0, 640, 1280, 80),
      P(80, 420, 180, 22),
      P(1020, 420, 180, 22),
      P(520, 280, 240, 22),
    ],
    pivots: [
      { cx: 360, cy: 320, len: 220 },
      { cx: 920, cy: 320, len: 220 },
      { cx: 640, cy: 160, len: 260 },
    ],
    hazards: [
      { type: "laser", x: 636, y: 0, w: 8, h: 640, period: 5, on: 1.4, phase: 0 },
      { type: "laser", x: 0, y: 500, w: 1280, h: 8, period: 6, on: 1.2, phase: 2 },
    ],
    barrels: [],
    spawns: [{ x: 160, y: 420 }, { x: 1120, y: 420 }, { x: 200, y: 640 }, { x: 1080, y: 640 }],
  },
  {
    // Long teetering beams over a pit with tiny end pads.
    name: "Dual Beams",
    theme: "castle",
    platforms: [
      P(0, 580, 180, 140),
      P(1100, 580, 180, 140),
      P(560, 560, 160, 24),
    ],
    beams: [
      { cx: 360, cy: 400, len: 340 },
      { cx: 920, cy: 400, len: 340 },
      { cx: 640, cy: 240, len: 400 },
    ],
    hazards: [{ type: "spikes", x: 180, y: 704, w: 920, h: 16 }],
    barrels: [],
    spawns: [{ x: 90, y: 580 }, { x: 1190, y: 580 }, { x: 640, y: 560 }, { x: 640, y: 226 }],
  },
  {
    // Layered cave shelves with a deep center drop.
    name: "Cave Shelves",
    theme: "cave",
    platforms: [
      P(0, 620, 360, 100),
      P(920, 620, 360, 100),
      P(200, 480, 220, 22),
      P(860, 480, 220, 22),
      P(360, 360, 200, 22),
      P(720, 360, 200, 22),
      P(500, 240, 280, 22),
      P(80, 300, 140, 22),
      P(1060, 300, 140, 22),
    ],
    hazards: [{ type: "spikes", x: 360, y: 704, w: 560, h: 16 }],
    barrels: [{ x: 640, y: 240 }],
    spawns: [{ x: 140, y: 620 }, { x: 1140, y: 620 }, { x: 310, y: 480 }, { x: 970, y: 480 }],
  },
  {
    // Crystal pillars and breakable shelves in a dark cave.
    name: "Crystal Break",
    theme: "cave",
    platforms: [P(40, 640, 200, 80), P(1040, 640, 200, 80), P(540, 560, 200, 24)],
    ice: [
      { x: 280, y: 400, w: 70, h: 240, hp: 5 },
      { x: 930, y: 400, w: 70, h: 240, hp: 5 },
      { x: 420, y: 340, w: 200, h: 26, hp: 3 },
      { x: 660, y: 340, w: 200, h: 26, hp: 3 },
      { x: 500, y: 180, w: 280, h: 26, hp: 4 },
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 140, y: 640 }, { x: 1140, y: 640 }, { x: 640, y: 560 }, { x: 640, y: 180 }],
  },
  {
    // Towering crate stacks on a sandy floor.
    name: "Crate Tower",
    theme: "crates",
    platforms: [P(-20, 660, 1320, 60)],
    crates: [
      ...stack(200, 660, 8),
      ...stack(480, 660, 5),
      ...stack(760, 660, 5),
      ...stack(1040, 660, 8),
      { x: 560, y: 400, w: 160, h: 40, long: true },
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 222, y: 308 }, { x: 1062, y: 308 }, { x: 502, y: 440 }, { x: 782, y: 440 }],
  },
  {
    // Maze of long crate walls and corridors.
    name: "Crate Maze",
    theme: "crates",
    crateFloor: 700,
    platforms: [],
    crates: [
      { x: 40, y: 560, w: 220, h: 44, long: true },
      { x: 1020, y: 560, w: 220, h: 44, long: true },
      { x: 300, y: 560, w: 44, h: 140 },
      { x: 936, y: 560, w: 44, h: 140 },
      { x: 400, y: 440, w: 480, h: 44, long: true },
      { x: 200, y: 340, w: 200, h: 40, long: true },
      { x: 880, y: 340, w: 200, h: 40, long: true },
      { x: 500, y: 240, w: 280, h: 40, long: true },
      ...stack(620, 440, 3),
    ],
    hazards: [],
    barrels: [{ x: 640, y: 240 }],
    spawns: [{ x: 150, y: 560 }, { x: 1130, y: 560 }, { x: 300, y: 340 }, { x: 980, y: 340 }],
  },
  {
    // Saw-pit ledges with sliding mid platforms.
    name: "Saw Pit",
    theme: "saws",
    platforms: [
      P(0, 600, 260, 120),
      P(1020, 600, 260, 120),
      P(520, 480, 240, 24),
    ],
    movers: [
      { x: 280, y: 360, w: 160, h: 22, dx: 180, dy: 0, period: 4 },
      { x: 840, y: 360, w: 160, h: 22, dx: -180, dy: 0, period: 4 },
      { x: 480, y: 220, w: 320, h: 22, dx: 0, dy: 80, period: 5 },
    ],
    hazards: [{ type: "spikes", x: 260, y: 690, w: 760, h: 30 }],
    barrels: [],
    spawns: [{ x: 120, y: 600 }, { x: 1160, y: 600 }, { x: 640, y: 480 }, { x: 640, y: 220 }],
  },
  {
    // Rotating gears spanning a spiked trench.
    name: "Spin Alley",
    theme: "factory",
    platforms: [P(0, 620, 220, 100), P(1060, 620, 220, 100)],
    spins: [
      { cx: 360, cy: 460, len: 240, speed: 0.7 },
      { cx: 640, cy: 360, len: 280, speed: -0.5 },
      { cx: 920, cy: 460, len: 240, speed: 0.7 },
      { cx: 640, cy: 200, len: 220, speed: 0.45 },
    ],
    hazards: [{ type: "spikes", x: 220, y: 704, w: 840, h: 16 }],
    barrels: [],
    spawns: [{ x: 110, y: 620 }, { x: 1170, y: 620 }, { x: 360, y: 446 }, { x: 920, y: 446 }],
  },
  {
    // Triple belt highway with end docks.
    name: "Belt Highway",
    theme: "factory",
    platforms: [
      P(0, 300, 160, 22),
      P(1120, 300, 160, 22),
      P(0, 520, 160, 22),
      P(1120, 520, 160, 22),
    ],
    belts: [
      { x: 180, y: 300, w: 920, h: 26, speed: 260 },
      { x: 180, y: 420, w: 920, h: 26, speed: -220 },
      { x: 180, y: 540, w: 920, h: 26, speed: 200 },
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [],
    spawns: [{ x: 80, y: 300 }, { x: 1200, y: 300 }, { x: 80, y: 520 }, { x: 1200, y: 520 }],
  },
  {
    // Lattice of hanging chain platforms.
    name: "Chain Lattice",
    theme: "castle",
    platforms: [P(40, 640, 200, 80), P(1040, 640, 200, 80)],
    chains: [
      { x: 280, y: 520, w: 180, h: 22, top: 80, links: [320, 420], hp: 2 },
      { x: 820, y: 520, w: 180, h: 22, top: 80, links: [860, 960], hp: 2 },
      { x: 460, y: 400, w: 360, h: 22, top: 40, links: [520, 640, 760], hp: 2 },
      { x: 200, y: 280, w: 200, h: 22, top: -10, links: [300], hp: 3 },
      { x: 880, y: 280, w: 200, h: 22, top: -10, links: [980], hp: 3 },
      { x: 520, y: 180, w: 240, h: 22, top: -10, links: [640], hp: 3 },
    ],
    hazards: [{ type: "spikes", x: 240, y: 704, w: 800, h: 16 }],
    barrels: [],
    spawns: [{ x: 140, y: 640 }, { x: 1140, y: 640 }, { x: 370, y: 520 }, { x: 910, y: 520 }],
  },
  {
    // Island sinks around a lava pool.
    name: "Sink Islands",
    theme: "lava",
    platforms: [P(540, 220, 200, 24)],
    sinks: [
      { x: 80, y: 520, w: 200, h: 36 },
      { x: 1000, y: 520, w: 200, h: 36 },
      { x: 300, y: 420, w: 180, h: 36 },
      { x: 800, y: 420, w: 180, h: 36 },
      { x: 480, y: 520, w: 320, h: 36 },
      { x: 200, y: 280, w: 160, h: 32 },
      { x: 920, y: 280, w: 160, h: 32 },
    ],
    hazards: [{ type: "lava", x: 0, y: 640, w: 1280, h: 80 }],
    barrels: [],
    spawns: [{ x: 180, y: 520 }, { x: 1100, y: 520 }, { x: 640, y: 520 }, { x: 640, y: 220 }],
  },
  {
    // Ghost staircase that phases in and out.
    name: "Ghost Stairs",
    theme: "halloween",
    platforms: [P(40, 620, 200, 100), P(1040, 200, 200, 22)],
    blinks: [
      { x: 220, y: 540, w: 140, h: 22, period: 4, off: 1.3, phase: 0 },
      { x: 360, y: 460, w: 140, h: 22, period: 4, off: 1.3, phase: 0.5 },
      { x: 500, y: 380, w: 140, h: 22, period: 4, off: 1.3, phase: 1 },
      { x: 640, y: 300, w: 140, h: 22, period: 4, off: 1.3, phase: 1.5 },
      { x: 780, y: 220, w: 140, h: 22, period: 4, off: 1.3, phase: 2 },
      { x: 900, y: 420, w: 140, h: 22, period: 5, off: 1.6, phase: 0.8 },
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 140, y: 620 }, { x: 1140, y: 200 }, { x: 290, y: 540 }, { x: 710, y: 300 }],
  },
  {
    // Mostly one-time pads — a shatter field with delayed spawn plates.
    name: "Shatter Field",
    theme: "cave",
    platforms: [],
    steps: [
      { x: 80, y: 520, w: 150, h: 22, delay: 1.4 },
      { x: 1050, y: 520, w: 150, h: 22, delay: 1.4 },
      { x: 560, y: 480, w: 160, h: 22, delay: 1.2 },
      { x: 280, y: 400, w: 110, h: 20, delay: 0.15 },
      { x: 890, y: 400, w: 110, h: 20, delay: 0.15 },
      { x: 420, y: 320, w: 100, h: 20, delay: 0.1 },
      { x: 760, y: 320, w: 100, h: 20, delay: 0.1 },
      { x: 180, y: 250, w: 100, h: 20, delay: 0.08 },
      { x: 1000, y: 250, w: 100, h: 20, delay: 0.08 },
      { x: 520, y: 200, w: 240, h: 20, delay: 0.12 },
      { x: 60, y: 360, w: 90, h: 20, delay: 0.08 },
      { x: 1130, y: 360, w: 90, h: 20, delay: 0.08 },
      { x: 340, y: 560, w: 90, h: 20, delay: 0.08 },
      { x: 850, y: 560, w: 90, h: 20, delay: 0.08 },
      { x: 640, y: 360, w: 90, h: 20, delay: 0.06 },
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [],
    spawns: [{ x: 155, y: 520 }, { x: 1125, y: 520 }, { x: 640, y: 480 }, { x: 330, y: 400 }],
  },
  {
    // Grove of laser pivots with corner docks.
    name: "Pivot Grove",
    theme: "sunset",
    platforms: [
      P(40, 600, 200, 120),
      P(1040, 600, 200, 120),
      P(540, 560, 200, 24),
    ],
    pivots: [
      { cx: 320, cy: 380, len: 240 },
      { cx: 640, cy: 300, len: 260 },
      { cx: 960, cy: 380, len: 240 },
      { cx: 480, cy: 180, len: 200 },
      { cx: 800, cy: 180, len: 200 },
    ],
    hazards: [{ type: "spikes", x: 240, y: 704, w: 800, h: 16 }],
    barrels: [],
    spawns: [{ x: 140, y: 600 }, { x: 1140, y: 600 }, { x: 640, y: 560 }, { x: 640, y: 286 }],
  },
  {
    // Two floors split by a central shaft.
    name: "Split Levels",
    theme: "woods",
    platforms: [
      P(0, 600, 520, 120),
      P(760, 600, 520, 120),
      P(0, 320, 420, 24),
      P(860, 320, 420, 24),
      P(480, 420, 320, 24),
      P(560, 200, 160, 22),
    ],
    hazards: [{ type: "spikes", x: 520, y: 704, w: 240, h: 16 }],
    barrels: [{ x: 640, y: 420 }],
    spawns: [{ x: 160, y: 600 }, { x: 1120, y: 600 }, { x: 200, y: 320 }, { x: 1080, y: 320 }],
  },
  {
    // Sparse sky islands — big air gaps.
    name: "Sky Islands",
    theme: "snow",
    platforms: [
      P(60, 560, 200, 26),
      P(1020, 560, 200, 26),
      P(420, 440, 180, 24),
      P(680, 440, 180, 24),
      P(540, 280, 200, 24),
      P(200, 320, 160, 22),
      P(920, 320, 160, 22),
      P(560, 140, 160, 22),
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 160, y: 560 }, { x: 1120, y: 560 }, { x: 510, y: 440 }, { x: 770, y: 440 }],
  },
  {
    // Thin central span between two towers.
    name: "Narrow Bridge",
    theme: "castle",
    platforms: [
      P(0, 520, 260, 200),
      P(1020, 520, 260, 200),
      P(300, 480, 680, 22),
      P(120, 340, 160, 22),
      P(1000, 340, 160, 22),
      P(560, 280, 160, 22),
    ],
    beams: [{ cx: 640, cy: 180, len: 300 }],
    hazards: [{ type: "spikes", x: 260, y: 704, w: 760, h: 16 }],
    barrels: [],
    spawns: [{ x: 130, y: 520 }, { x: 1150, y: 520 }, { x: 400, y: 480 }, { x: 880, y: 480 }],
  },
  {
    // Ring of outer pads around a center stage.
    name: "Arena Ring",
    theme: "desert",
    platforms: [
      P(520, 480, 240, 40),
      P(80, 400, 180, 24),
      P(1020, 400, 180, 24),
      P(200, 560, 180, 24),
      P(900, 560, 180, 24),
      P(360, 280, 160, 22),
      P(760, 280, 160, 22),
      P(540, 180, 200, 22),
    ],
    crates: [...stack(580, 480, 2)],
    hazards: [],
    barrels: [{ x: 640, y: 480 }],
    spawns: [{ x: 170, y: 400 }, { x: 1110, y: 400 }, { x: 290, y: 560 }, { x: 990, y: 560 }],
  },
  {
    // Opposing staircases meeting at a mid arena.
    name: "Staircase Duel",
    theme: "woods",
    platforms: [
      P(40, 620, 200, 100),
      P(1040, 620, 200, 100),
      P(200, 520, 160, 22),
      P(920, 520, 160, 22),
      P(340, 420, 160, 22),
      P(780, 420, 160, 22),
      P(480, 320, 320, 28),
      P(200, 240, 160, 22),
      P(920, 240, 160, 22),
    ],
    hazards: [],
    barrels: [{ x: 640, y: 320 }],
    spawns: [{ x: 140, y: 620 }, { x: 1140, y: 620 }, { x: 280, y: 520 }, { x: 1000, y: 520 }],
  },
  {
    // Grid of delayed trapdoor tiles over spikes.
    name: "Trapdoor Grid",
    theme: "saws",
    platforms: [P(40, 560, 160, 24), P(1080, 560, 160, 24)],
    steps: [
      { x: 240, y: 560, w: 140, h: 22, delay: 0.9 },
      { x: 420, y: 560, w: 140, h: 22, delay: 0.9 },
      { x: 720, y: 560, w: 140, h: 22, delay: 0.9 },
      { x: 900, y: 560, w: 140, h: 22, delay: 0.9 },
      { x: 180, y: 420, w: 140, h: 22, delay: 0.7 },
      { x: 380, y: 420, w: 140, h: 22, delay: 0.7 },
      { x: 760, y: 420, w: 140, h: 22, delay: 0.7 },
      { x: 960, y: 420, w: 140, h: 22, delay: 0.7 },
      { x: 480, y: 300, w: 320, h: 22, delay: 1.0 },
      { x: 300, y: 200, w: 140, h: 22, delay: 0.5 },
      { x: 840, y: 200, w: 140, h: 22, delay: 0.5 },
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [],
    spawns: [{ x: 120, y: 560 }, { x: 1160, y: 560 }, { x: 310, y: 560 }, { x: 970, y: 560 }],
  },
  {
    // Lattice of thin ice platforms.
    name: "Ice Lattice",
    theme: "winter",
    platforms: [P(40, 620, 180, 100), P(1060, 620, 180, 100)],
    ice: [
      { x: 260, y: 520, w: 140, h: 24, hp: 3 },
      { x: 460, y: 520, w: 140, h: 24, hp: 3 },
      { x: 680, y: 520, w: 140, h: 24, hp: 3 },
      { x: 880, y: 520, w: 140, h: 24, hp: 3 },
      { x: 180, y: 380, w: 160, h: 24, hp: 3 },
      { x: 560, y: 380, w: 160, h: 24, hp: 4 },
      { x: 940, y: 380, w: 160, h: 24, hp: 3 },
      { x: 360, y: 260, w: 180, h: 24, hp: 3 },
      { x: 740, y: 260, w: 180, h: 24, hp: 3 },
      { x: 520, y: 140, w: 240, h: 24, hp: 4 },
    ],
    hazards: [],
    barrels: [],
    spawns: [{ x: 130, y: 620 }, { x: 1150, y: 620 }, { x: 330, y: 520 }, { x: 950, y: 520 }],
  },
  {
    // Radial sinking pads around a chain hub.
    name: "Lava Spokes",
    theme: "lava",
    platforms: [],
    sinks: [
      { x: 540, y: 360, w: 200, h: 36 },
      { x: 120, y: 480, w: 160, h: 34 },
      { x: 1000, y: 480, w: 160, h: 34 },
      { x: 200, y: 280, w: 150, h: 34 },
      { x: 930, y: 280, w: 150, h: 34 },
      { x: 420, y: 520, w: 140, h: 34 },
      { x: 720, y: 520, w: 140, h: 34 },
    ],
    chains: [
      { x: 300, y: 160, w: 160, h: 22, top: -10, links: [380], hp: 2 },
      { x: 820, y: 160, w: 160, h: 22, top: -10, links: [900], hp: 2 },
    ],
    hazards: [{ type: "lava", x: 0, y: 640, w: 1280, h: 80 }],
    barrels: [],
    spawns: [{ x: 200, y: 480 }, { x: 1080, y: 480 }, { x: 640, y: 360 }, { x: 275, y: 280 }],
  },
  {
    // Sliding fortress walls and rising floors.
    name: "Moving Fortress",
    theme: "factory",
    platforms: [
      P(0, 620, 240, 100),
      P(1040, 620, 240, 100),
      P(520, 500, 240, 24),
    ],
    movers: [
      { x: 260, y: 480, w: 180, h: 22, dx: 120, dy: 0, period: 5 },
      { x: 840, y: 480, w: 180, h: 22, dx: -120, dy: 0, period: 5 },
      { x: 120, y: 320, w: 160, h: 22, dx: 0, dy: -160, period: 6 },
      { x: 1000, y: 160, w: 160, h: 22, dx: 0, dy: 160, period: 6 },
      { x: 480, y: 280, w: 320, h: 22, dx: 160, dy: 0, period: 7 },
    ],
    hazards: [{ type: "spikes", x: 240, y: 704, w: 800, h: 16 }],
    barrels: [],
    spawns: [{ x: 120, y: 620 }, { x: 1160, y: 620 }, { x: 640, y: 500 }, { x: 200, y: 320 }],
  },
  {
    // Hanging garden platforms in the woods.
    name: "Hanging Gardens",
    theme: "woods",
    platforms: [
      P(40, 600, 200, 120),
      P(1040, 600, 200, 120),
      P(360, 520, 160, 22),
      P(760, 520, 160, 22),
    ],
    chains: [
      { x: 240, y: 360, w: 180, h: 22, top: 40, links: [330], hp: 2 },
      { x: 860, y: 360, w: 180, h: 22, top: 40, links: [950], hp: 2 },
      { x: 480, y: 240, w: 320, h: 22, top: -10, links: [560, 720], hp: 3 },
      { x: 560, y: 120, w: 160, h: 22, top: -20, links: [640], hp: 2 },
    ],
    hazards: [],
    barrels: [{ x: 640, y: 240 }],
    spawns: [{ x: 140, y: 600 }, { x: 1140, y: 600 }, { x: 440, y: 520 }, { x: 840, y: 520 }],
  },
  {
    // Dock piers with pivoting gangplanks at sunset.
    name: "Sunset Docks",
    theme: "sunset",
    platforms: [
      P(0, 580, 280, 140),
      P(1000, 580, 280, 140),
      P(400, 520, 140, 22),
      P(740, 520, 140, 22),
      P(540, 360, 200, 22),
    ],
    pivots: [
      { cx: 360, cy: 400, len: 220 },
      { cx: 920, cy: 400, len: 220 },
      { cx: 640, cy: 240, len: 260 },
    ],
    belts: [{ x: 280, y: 620, w: 720, h: 40, speed: 120 }],
    hazards: [{ type: "spikes", x: 280, y: 704, w: 720, h: 16 }],
    barrels: [],
    spawns: [{ x: 120, y: 580 }, { x: 1160, y: 580 }, { x: 470, y: 520 }, { x: 810, y: 520 }],
  },
  {
    // Unstable corridor of short blinks and glass pads.
    name: "Collapse Corridor",
    theme: "saws",
    platforms: [],
    steps: [
      // Spawn pads hold through intro + a beat of fight time.
      { x: 60, y: 540, w: 160, h: 22, delay: 1.5 },
      { x: 1060, y: 540, w: 160, h: 22, delay: 1.5 },
      { x: 500, y: 420, w: 280, h: 22, delay: 1.35 },
      { x: 300, y: 480, w: 120, h: 22, delay: 1.35 },
      // Everything else is glass once the fight is moving.
      { x: 860, y: 480, w: 120, h: 20, delay: 0.2 },
      { x: 200, y: 320, w: 100, h: 20, delay: 0.1 },
      { x: 980, y: 320, w: 100, h: 20, delay: 0.1 },
      { x: 560, y: 240, w: 160, h: 20, delay: 0.12 },
    ],
    blinks: [
      { x: 220, y: 400, w: 140, h: 22, period: 2.2, off: 1.0, phase: 0 },
      { x: 920, y: 400, w: 140, h: 22, period: 2.2, off: 1.0, phase: 1.1 },
      { x: 400, y: 300, w: 140, h: 22, period: 2.0, off: 0.9, phase: 0.4 },
      { x: 740, y: 300, w: 140, h: 22, period: 2.0, off: 0.9, phase: 1.4 },
      { x: 480, y: 160, w: 320, h: 22, period: 2.8, off: 1.2, phase: 0.2 },
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [],
    spawns: [{ x: 140, y: 540 }, { x: 1140, y: 540 }, { x: 640, y: 420 }, { x: 360, y: 480 }],
  },
  {
    // Snowy ridge with a sliding mid ledge and ice shelf.
    name: "Snow Ridge",
    theme: "snow",
    platforms: [
      P(0, 600, 360, 120),
      P(920, 600, 360, 120),
      P(400, 480, 160, 22),
      P(720, 480, 160, 22),
      P(540, 200, 200, 22),
    ],
    movers: [{ x: 460, y: 340, w: 360, h: 22, dx: 140, dy: 0, period: 6 }],
    ice: [
      { x: 200, y: 360, w: 140, h: 24, hp: 3 },
      { x: 940, y: 360, w: 140, h: 24, hp: 3 },
    ],
    hazards: [{ type: "spikes", x: 360, y: 704, w: 560, h: 16 }],
    barrels: [],
    spawns: [{ x: 140, y: 600 }, { x: 1140, y: 600 }, { x: 480, y: 480 }, { x: 800, y: 480 }],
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
