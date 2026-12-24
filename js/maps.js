// Arena layouts. Coordinates are in the 1280x720 game space.
// Platforms are solid boxes. Hazards kill on touch. Spawns are feet positions.

export const W = 1280;
export const H = 720;

export const MAPS = [
  {
    name: "Scrapyard Steps",
    bg: "#efe6d2",
    platforms: [
      { x: 140, y: 640, w: 1000, h: 26 },
      { x: 120, y: 470, w: 260, h: 20 },
      { x: 900, y: 470, w: 260, h: 20 },
      { x: 490, y: 380, w: 300, h: 20 },
      { x: 540, y: 200, w: 200, h: 18 },
      { x: 250, y: 270, w: 160, h: 18 },
      { x: 870, y: 270, w: 160, h: 18 },
    ],
    hazards: [],
    barrels: [{ x: 640, y: 380 }],
    spawns: [
      { x: 220, y: 470 },
      { x: 1060, y: 470 },
      { x: 640, y: 200 },
      { x: 640, y: 640 },
    ],
  },
  {
    name: "The Gap",
    bg: "#e9e2cf",
    platforms: [
      { x: 60, y: 560, w: 420, h: 24 },
      { x: 800, y: 560, w: 420, h: 24 },
      { x: 520, y: 420, w: 240, h: 20 },
      { x: 200, y: 330, w: 220, h: 18 },
      { x: 860, y: 330, w: 220, h: 18 },
      { x: 470, y: 190, w: 340, h: 18 },
      { x: 560, y: 640, w: 160, h: 18 },
    ],
    hazards: [{ type: "spikes", x: 480, y: 700, w: 320, h: 20 }],
    barrels: [{ x: 300, y: 330 }, { x: 980, y: 330 }],
    spawns: [
      { x: 140, y: 560 },
      { x: 1140, y: 560 },
      { x: 540, y: 190 },
      { x: 740, y: 190 },
    ],
  },
  {
    name: "Laser Loft",
    bg: "#f1e8d6",
    platforms: [
      { x: 0, y: 660, w: 1280, h: 60 },
      { x: 180, y: 500, w: 300, h: 18 },
      { x: 800, y: 500, w: 300, h: 18 },
      { x: 440, y: 340, w: 400, h: 18 },
      { x: 80, y: 220, w: 220, h: 18 },
      { x: 980, y: 220, w: 220, h: 18 },
    ],
    hazards: [
      { type: "laser", x: 636, y: 0, w: 8, h: 340, period: 4.2, on: 1.6, phase: 0 },
      { type: "laser", x: 300, y: 518, w: 8, h: 142, period: 5, on: 1.8, phase: 2 },
      { type: "laser", x: 972, y: 518, w: 8, h: 142, period: 5, on: 1.8, phase: 2 },
    ],
    barrels: [{ x: 640, y: 660 }],
    spawns: [
      { x: 160, y: 220 },
      { x: 1120, y: 220 },
      { x: 260, y: 500 },
      { x: 1020, y: 500 },
    ],
  },
  {
    name: "Stacked Crates",
    bg: "#ece3d0",
    platforms: [
      { x: 100, y: 650, w: 1080, h: 30 },
      { x: 100, y: 520, w: 150, h: 130 },
      { x: 1030, y: 520, w: 150, h: 130 },
      { x: 420, y: 540, w: 120, h: 110 },
      { x: 740, y: 540, w: 120, h: 110 },
      { x: 300, y: 380, w: 200, h: 18 },
      { x: 780, y: 380, w: 200, h: 18 },
      { x: 520, y: 250, w: 240, h: 18 },
      { x: 560, y: 430, w: 160, h: 18 },
    ],
    hazards: [],
    barrels: [{ x: 480, y: 540 }, { x: 800, y: 540 }],
    spawns: [
      { x: 170, y: 520 },
      { x: 1110, y: 520 },
      { x: 640, y: 250 },
      { x: 640, y: 650 },
    ],
  },
  {
    name: "Windmill",
    bg: "#f0e7d4",
    platforms: [
      { x: 340, y: 620, w: 600, h: 24 },
      { x: 60, y: 460, w: 260, h: 20 },
      { x: 960, y: 460, w: 260, h: 20 },
      { x: 360, y: 400, w: 180, h: 18 },
      { x: 740, y: 400, w: 180, h: 18 },
      { x: 540, y: 300, w: 200, h: 18 },
      { x: 520, y: 140, w: 240, h: 18 },
      { x: 140, y: 240, w: 160, h: 18 },
      { x: 980, y: 240, w: 160, h: 18 },
    ],
    hazards: [{ type: "spikes", x: 0, y: 704, w: 1280, h: 16 }],
    barrels: [{ x: 640, y: 620 }],
    spawns: [
      { x: 180, y: 460 },
      { x: 1100, y: 460 },
      { x: 640, y: 140 },
      { x: 640, y: 620 },
    ],
  },
];
