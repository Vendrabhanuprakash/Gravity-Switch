import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  LevelDef,
  PlatformDef,
  SpikeDef,
  WALL_THICKNESS,
} from './types';
import { CH03_POWER_LEVELS } from './levels/ch03_power';
import { CH04_POLARITY_LEVELS } from './levels/ch04_polarity';
import { CH05_ASSEMBLY_LEVELS } from './levels/ch05_assembly';
import { CH06_FOUNDRY_LEVELS } from './levels/ch06_foundry';
import { CH07_QUANTUM_LEVELS } from './levels/ch07_quantum';
import { CH08_ORBITAL_LEVELS } from './levels/ch08_orbital';
import { CH09_CONTAINMENT_LEVELS } from './levels/ch09_containment';
import { CH10_CORE_LEVELS } from './levels/ch10_core';

const W = ARENA_WIDTH;
const H = ARENA_HEIGHT;
const T = WALL_THICKNESS;
const FLOOR = H - T; // 684
const CEIL = T; // 36
const LEFT = T; // 36
const RIGHT = W - T; // 1244
const PW = 30;
const PH = 38;

/** Outer facility bulkhead walls enclosing every room */
function frameWalls(tone: 'cyan' | 'violet' | 'neutral' = 'neutral'): PlatformDef[] {
  return [
    { id: 'wall-top', x: 0, y: 0, w: W, h: T, tone },
    { id: 'wall-bottom', x: 0, y: FLOOR, w: W, h: T, tone },
    { id: 'wall-left', x: 0, y: T, w: T, h: H - T * 2, tone },
    { id: 'wall-right', x: RIGHT, y: T, w: T, h: H - T * 2, tone },
  ];
}

/** Helper to generate a clean row of spikes across a surface */
function spikeRow(
  x: number,
  y: number,
  count: number,
  dir: SpikeDef['dir'],
  spikeW = 28,
  spikeH = 26
): SpikeDef {
  if (dir === 'up' || dir === 'down') {
    return { x, y, w: count * spikeW, h: spikeH, dir };
  }
  return { x, y, w: spikeH, h: count * spikeW, dir };
}

const CH01_02_LEVELS: LevelDef[] = [
  // =========================================================================
  // SECTOR 1: ORIENTATION (Levels 1–3)
  // =========================================================================
  {
    id: 1,
    name: 'First Flip',
    sector: 'Sector I · Orientation',
    parTime: 10,
    accentHue: 'cyan',
    spawn: { x: 96, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1122, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      // Central low divider wall encouraging an upward flip
      { x: 540, y: 492, w: 200, h: 192, tone: 'cyan', hintArrow: 'up' },
      // Overhead guidance beam on ceiling side
      { x: 460, y: CEIL, w: 360, h: 36, tone: 'violet', hintArrow: 'down' },
      // Small landing steps on right
      { x: 920, y: 580, w: 120, h: 24, tone: 'cyan' },
    ],
    crystals: [
      { id: 'l1-c1', x: 300, y: 632 },
      { id: 'l1-c2', x: 640, y: 146 },
      { id: 'l1-c3', x: 980, y: 536 },
    ],
    hints: [
      { x: 205, y: 580, text: 'Move  A / D  or  ← / →', kind: 'move' },
      { x: 425, y: 396, text: 'SPACE  to flip gravity', kind: 'flip' },
      { x: 1152, y: 540, text: 'Exit', kind: 'portal' },
    ],
  },

  {
    id: 2,
    name: 'Dual Deck',
    sector: 'Sector I · Orientation',
    parTime: 12,
    accentHue: 'cyan',
    spawn: { x: 96, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1120, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      // Floor blocker forcing flip up
      { x: 340, y: 440, w: 48, h: FLOOR - 440, tone: 'violet' },
      // Mid upper deck
      { x: 260, y: 240, w: 280, h: 30, tone: 'cyan', hintArrow: 'up' },
      // Ceiling divider forcing flip down
      { x: 640, y: CEIL, w: 48, h: 290, tone: 'violet' },
      // Lower landing deck
      { x: 560, y: 500, w: 280, h: 30, tone: 'cyan', hintArrow: 'up' },
      // Final upper step before ceiling exit
      { x: 920, y: 270, w: 120, h: 28, tone: 'violet' },
    ],
    crystals: [
      { id: 'l2-c1', x: 400, y: 120 },
      { id: 'l2-c2', x: 700, y: 454 },
      { id: 'l2-c3', x: 980, y: 132 },
    ],
    hints: [
      { x: 240, y: 580, text: 'Flip onto the ceiling', kind: 'flip' },
    ],
  },

  {
    id: 3,
    name: 'Step Shift',
    sector: 'Sector I · Orientation',
    parTime: 14,
    accentHue: 'mixed',
    spawn: { x: 96, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1126, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('mixed' === 'mixed' ? 'neutral' : 'cyan'),
      // Tall left pillar
      { x: 260, y: 480, w: 150, h: 32, tone: 'cyan' },
      { x: 260, y: CEIL, w: 36, h: 220, tone: 'violet' },
      // Suspended central gravity box
      { x: 510, y: 310, w: 240, h: 40, tone: 'violet' },
      // Bottom obstacle beneath central box
      { x: 550, y: 540, w: 160, h: FLOOR - 540, tone: 'cyan' },
      // Upper right guide block
      { x: 850, y: 190, w: 210, h: 32, tone: 'violet' },
      // Right floor wall before exit
      { x: 890, y: 500, w: 40, h: FLOOR - 500, tone: 'cyan' },
    ],
    crystals: [
      { id: 'l3-c1', x: 335, y: 432 },
      { id: 'l3-c2', x: 630, y: 116 },
      { id: 'l3-c3', x: 630, y: 406 },
      { id: 'l3-c4', x: 960, y: 136 },
    ],
    hints: [
      { x: 630, y: 265, text: 'Use inner ledges to chain flips', kind: 'flip' },
    ],
  },

  // =========================================================================
  // SECTOR 2: PERIMETER HAZARDS (Levels 4–6)
  // =========================================================================
  {
    id: 4,
    name: 'Iron Teeth',
    sector: 'Sector II · Hazards',
    parTime: 14,
    accentHue: 'cyan',
    spawn: { x: 92, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1126, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      // Safe mid bridge above the second spike bed
      { x: 500, y: 290, w: 220, h: 32, tone: 'violet' },
      // Ceiling safe bumper
      { x: 850, y: CEIL, w: 40, h: 170, tone: 'neutral' },
      // Small landing platform before exit
      { x: 930, y: 530, w: 130, h: 28, tone: 'cyan' },
    ],
    spikes: [
      // First floor spike trench (easy flip to ceiling)
      spikeRow(260, FLOOR - 26, 7, 'up'),
      // Ceiling spikes directly after
      spikeRow(540, CEIL, 7, 'down'),
      // Second floor spike bed under safe right step
      spikeRow(760, FLOOR - 26, 5, 'up'),
    ],
    crystals: [
      { id: 'l4-c1', x: 358, y: 110 },
      { id: 'l4-c2', x: 610, y: 396 },
      { id: 'l4-c3', x: 995, y: 478 },
    ],
    hints: [
      { x: 360, y: 610, text: 'Avoid plasma spikes', kind: 'hazard' },
    ],
  },

  {
    id: 5,
    name: 'Sawtooth Hall',
    sector: 'Sector II · Hazards',
    parTime: 17,
    accentHue: 'violet',
    spawn: { x: 86, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1134, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('violet'),
      // Alternating safe islands
      { x: 240, y: 360, w: 140, h: 30, tone: 'cyan' },
      { x: 470, y: 300, w: 150, h: 30, tone: 'violet' },
      { x: 710, y: 420, w: 150, h: 30, tone: 'cyan' },
      { x: 950, y: 310, w: 140, h: 30, tone: 'violet' },
    ],
    spikes: [
      spikeRow(230, FLOOR - 26, 8, 'up'),
      spikeRow(480, CEIL, 7, 'down'),
      spikeRow(690, FLOOR - 26, 8, 'up'),
      spikeRow(920, FLOOR - 26, 6, 'up'),
      spikeRow(190, CEIL, 5, 'down'),
    ],
    crystals: [
      { id: 'l5-c1', x: 310, y: 314 },
      { id: 'l5-c2', x: 545, y: 396 },
      { id: 'l5-c3', x: 785, y: 120 },
      { id: 'l5-c4', x: 1020, y: 262 },
    ],
  },

  {
    id: 6,
    name: 'Needle Pass',
    sector: 'Sector II · Hazards',
    parTime: 18,
    accentHue: 'mixed',
    spawn: { x: 88, y: CEIL + 2, gravity: -1 },
    exit: { x: 1132, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('neutral'),
      // Vertical gate pillars creating upper/lower weave
      { x: 330, y: CEIL, w: 38, h: 350, tone: 'violet' },
      { x: 580, y: 310, w: 38, h: FLOOR - 310, tone: 'cyan' },
      { x: 830, y: CEIL, w: 38, h: 340, tone: 'violet' },
      // Mid safe ledges
      { x: 190, y: 510, w: 110, h: 28, tone: 'cyan' },
      { x: 430, y: 220, w: 110, h: 28, tone: 'violet' },
      { x: 680, y: 470, w: 110, h: 28, tone: 'cyan' },
      { x: 960, y: 250, w: 130, h: 28, tone: 'violet' },
    ],
    spikes: [
      spikeRow(390, FLOOR - 26, 6, 'up'),
      spikeRow(640, CEIL, 6, 'down'),
      spikeRow(890, FLOOR - 26, 6, 'up'),
      // Side spikes on pillars for readability & challenge
      spikeRow(330 + 38, 130, 5, 'right', 26, 20),
      spikeRow(580 - 20, 410, 5, 'left', 26, 20),
    ],
    crystals: [
      { id: 'l6-c1', x: 245, y: 462 },
      { id: 'l6-c2', x: 485, y: 120 },
      { id: 'l6-c3', x: 735, y: 422 },
      { id: 'l6-c4', x: 1025, y: 136 },
    ],
  },

  // =========================================================================
  // SECTOR 3: OPTICAL & KINETIC (Levels 7–10)
  // =========================================================================
  {
    id: 7,
    name: 'Pulse Beam',
    sector: 'Sector III · Lasers & Lifts',
    parTime: 18,
    accentHue: 'cyan',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1130, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      { x: 300, y: 420, w: 200, h: 32, tone: 'cyan' },
      { x: 640, y: 250, w: 200, h: 32, tone: 'violet' },
      { x: 960, y: 480, w: 120, h: 30, tone: 'cyan' },
    ],
    lasers: [
      // Vertical pulsing lasers dividing the room
      { id: 'l7-las1', x1: 300, y1: CEIL, x2: 300, y2: 420, onDuration: 1.5, offDuration: 1.8, warnDuration: 0.65, phase: 0 },
      { id: 'l7-las2', x1: 590, y1: CEIL, x2: 590, y2: FLOOR, onDuration: 1.4, offDuration: 1.9, warnDuration: 0.65, phase: 1.2 },
      { id: 'l7-las3', x1: 910, y1: 250, x2: 910, y2: FLOOR, onDuration: 1.5, offDuration: 1.8, warnDuration: 0.65, phase: 2.3 },
    ],
    spikes: [
      spikeRow(650, FLOOR - 26, 6, 'up'),
    ],
    crystals: [
      { id: 'l7-c1', x: 400, y: 120 },
      { id: 'l7-c2', x: 740, y: 344 },
      { id: 'l7-c3', x: 1020, y: 432 },
    ],
    hints: [
      { x: 590, y: 180, text: 'Wait for beam cooldown', kind: 'hazard' },
    ],
  },

  {
    id: 8,
    name: 'Carrier Track',
    sector: 'Sector III · Lasers & Lifts',
    parTime: 20,
    accentHue: 'cyan',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1128, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      // Entry dock & exit dock
      { x: LEFT, y: 540, w: 180, h: 32, tone: 'cyan' },
      { x: 1060, y: 540, w: 184, h: 32, tone: 'cyan' },
      // Mid upper rest beam
      { x: 540, y: 200, w: 200, h: 30, tone: 'violet' },
    ],
    movingPlatforms: [
      // Horizontal lower shuttle over spike trench
      { id: 'l8-mp1', x: 250, y: 540, w: 150, h: 28, dx: 290, dy: 0, speed: 120, pause: 0.35, tone: 'cyan' },
      // Horizontal upper shuttle on right
      { id: 'l8-mp2', x: 650, y: 450, w: 150, h: 28, dx: 240, dy: 0, speed: 135, pause: 0.35, tone: 'violet' },
    ],
    spikes: [
      spikeRow(224, FLOOR - 26, 29, 'up'),
      spikeRow(480, CEIL, 10, 'down'),
    ],
    crystals: [
      { id: 'l8-c1', x: 395, y: 486 },
      { id: 'l8-c2', x: 640, y: 282 },
      { id: 'l8-c3', x: 850, y: 392 },
      { id: 'l8-c4', x: 1120, y: 486 },
    ],
  },

  {
    id: 9,
    name: 'Vertical Lift',
    sector: 'Sector III · Lasers & Lifts',
    parTime: 22,
    accentHue: 'violet',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1126, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('violet'),
      { x: 360, y: CEIL, w: 40, h: 410, tone: 'violet' },
      { x: 740, y: 250, w: 40, h: FLOOR - 250, tone: 'cyan' },
      { x: 460, y: 500, w: 140, h: 30, tone: 'cyan' },
      { x: 960, y: 320, w: 150, h: 30, tone: 'violet' },
    ],
    movingPlatforms: [
      { id: 'l9-mp1', x: 185, y: 540, w: 130, h: 28, dx: 0, dy: -280, speed: 115, pause: 0.4, tone: 'cyan' },
      { id: 'l9-mp2', x: 810, y: 520, w: 120, h: 28, dx: 0, dy: -310, speed: 130, pause: 0.35, tone: 'violet' },
    ],
    lasers: [
      { id: 'l9-las1', x1: 400, y1: 160, x2: 740, y2: 160, onDuration: 1.4, offDuration: 2.0, warnDuration: 0.65, phase: 0.4 },
      { id: 'l9-las2', x1: 780, y1: 420, x2: RIGHT, y2: 420, onDuration: 1.2, offDuration: 1.8, warnDuration: 0.65, phase: 1.5 },
    ],
    spikes: [
      spikeRow(400, FLOOR - 26, 12, 'up'),
    ],
    crystals: [
      { id: 'l9-c1', x: 250, y: 205 },
      { id: 'l9-c2', x: 530, y: 454 },
      { id: 'l9-c3', x: 640, y: 100 },
      { id: 'l9-c4', x: 1035, y: 268 },
    ],
  },

  {
    id: 10,
    name: 'Crossfire Lab',
    sector: 'Sector III · Lasers & Lifts',
    parTime: 24,
    accentHue: 'mixed',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1130, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('neutral'),
      { x: 230, y: 310, w: 120, h: 28, tone: 'violet' },
      { x: 580, y: 510, w: 120, h: 28, tone: 'cyan' },
      { x: 890, y: 220, w: 130, h: 28, tone: 'violet' },
    ],
    movingPlatforms: [
      { id: 'l10-mp1', x: 370, y: 360, w: 140, h: 28, dx: 0, dy: -160, speed: 105, pause: 0.3, tone: 'cyan' },
      { id: 'l10-mp2', x: 730, y: 400, w: 140, h: 28, dx: 200, dy: 0, speed: 125, pause: 0.3, tone: 'violet' },
    ],
    lasers: [
      { id: 'l10-las1', x1: 220, y1: CEIL, x2: 220, y2: FLOOR, onDuration: 1.4, offDuration: 1.8, warnDuration: 0.6, phase: 0 },
      { id: 'l10-las2', x1: 540, y1: CEIL, x2: 540, y2: FLOOR, onDuration: 1.4, offDuration: 1.8, warnDuration: 0.6, phase: 1.1 },
      { id: 'l10-las3', x1: 860, y1: 248, x2: 860, y2: FLOOR, onDuration: 1.3, offDuration: 1.7, warnDuration: 0.6, phase: 2.0 },
    ],
    spikes: [
      spikeRow(290, FLOOR - 26, 9, 'up'),
      spikeRow(640, CEIL, 7, 'down'),
    ],
    crystals: [
      { id: 'l10-c1', x: 290, y: 256 },
      { id: 'l10-c2', x: 440, y: 120 },
      { id: 'l10-c3', x: 640, y: 462 },
      { id: 'l10-c4', x: 955, y: 132 },
      { id: 'l10-c5', x: 1040, y: 580 },
    ],
  },

  // =========================================================================
  // SECTOR 4: CONTAINMENT PUZZLES (Levels 11–15)
  // =========================================================================
  {
    id: 11,
    name: 'Drop Hammer',
    sector: 'Sector IV · Containment',
    parTime: 20,
    accentHue: 'cyan',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1130, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      // Safe observation deck right after spawn
      { x: LEFT, y: 550, w: 224, h: 24, tone: 'cyan' },
      // Wide central recovery deck separating the two crushers clearly
      { x: 520, y: 324, w: 230, h: 30, tone: 'violet' },
      // Final safe landing shelf before the Transit Gate
      { x: 960, y: 492, w: 120, h: 26, tone: 'cyan' },
    ],
    fallingHazards: [
      // First single predictable hydraulic crusher (auto-cycles with wide safe window)
      {
        id: 'l11-fh1',
        x: 340,
        y: CEIL,
        w: 84,
        h: 66,
        dir: 'down',
        travel: FLOOR - CEIL - 66,
        autoInterval: 3.6,
        phase: 0.2,
        speed: 420,
      },
      // Second floor-mounted crusher spaced safely past the central deck
      {
        id: 'l11-fh2',
        x: 820,
        y: FLOOR - 66,
        w: 84,
        h: 66,
        dir: 'up',
        travel: FLOOR - CEIL - 66,
        autoInterval: 3.6,
        phase: 1.9,
        speed: 420,
      },
    ],
    crystals: [
      { id: 'l11-c1', x: 382, y: 612 },
      { id: 'l11-c2', x: 635, y: 274 },
      { id: 'l11-c3', x: 1020, y: 444 },
    ],
    hints: [
      { x: 382, y: 176, text: 'Wait for the crusher', kind: 'hazard' },
    ],
  },

  {
    id: 12,
    name: 'Phase Gate',
    sector: 'Sector IV · Containment',
    parTime: 22,
    accentHue: 'violet',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1130, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('violet'),
      // First gate wall with lower opening
      { x: 380, y: CEIL, w: 42, h: 430, tone: 'violet' },
      // Second gate wall with upper opening
      { x: 680, y: 250, w: 42, h: FLOOR - 250, tone: 'cyan' },
      // Third gate wall with middle opening
      { x: 940, y: CEIL, w: 42, h: 260, tone: 'violet' },
      { x: 940, y: 490, w: 42, h: FLOOR - 490, tone: 'cyan' },
      // Helpful ledge
      { x: 780, y: 480, w: 120, h: 28, tone: 'cyan' },
    ],
    barriers: [
      { id: 'l12-b1', x: 387, y: 466, w: 28, h: FLOOR - 466, closedDuration: 2.0, openDuration: 2.2, phase: 0 },
      { id: 'l12-b2', x: 687, y: CEIL, w: 28, h: 250 - CEIL, closedDuration: 2.0, openDuration: 2.2, phase: 1.4 },
      { id: 'l12-b3', x: 947, y: 296, w: 28, h: 194, closedDuration: 1.9, openDuration: 2.2, phase: 2.6 },
    ],
    spikes: [
      spikeRow(480, FLOOR - 26, 6, 'up'),
    ],
    crystals: [
      { id: 'l12-c1', x: 250, y: 120 },
      { id: 'l12-c2', x: 560, y: 120 },
      { id: 'l12-c3', x: 840, y: 432 },
      { id: 'l12-c4', x: 1060, y: 260 },
    ],
    hints: [
      { x: 398, y: 448, text: 'Time the energy gate', kind: 'hazard' },
    ],
  },

  {
    id: 13,
    name: 'Piston Vault',
    sector: 'Sector IV · Containment',
    parTime: 25,
    accentHue: 'mixed',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1130, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('neutral'),
      { x: 240, y: 420, w: 150, h: 30, tone: 'cyan' },
      { x: 550, y: CEIL, w: 40, h: 310, tone: 'violet' },
      { x: 550, y: 490, w: 40, h: FLOOR - 490, tone: 'cyan' },
      { x: 820, y: 310, w: 160, h: 30, tone: 'violet' },
    ],
    fallingHazards: [
      { id: 'l13-fh1', x: 270, y: CEIL, w: 72, h: 64, dir: 'down', travel: 320, autoInterval: 2.9, phase: 0, speed: 640 },
      { id: 'l13-fh2', x: 660, y: CEIL, w: 76, h: 64, dir: 'down', travel: FLOOR - CEIL - 64, autoInterval: 3.1, phase: 1.2, speed: 620 },
      { id: 'l13-fh3', x: 1005, y: FLOOR - 64, w: 76, h: 64, dir: 'up', travel: FLOOR - CEIL - 64, autoInterval: 3.0, phase: 2.1, speed: 620 },
    ],
    barriers: [
      { id: 'l13-b1', x: 556, y: 346, w: 28, h: 144, closedDuration: 1.8, openDuration: 2.0, phase: 0.7 },
    ],
    spikes: [
      spikeRow(400, CEIL, 5, 'down'),
      spikeRow(760, FLOOR - 26, 6, 'up'),
    ],
    crystals: [
      { id: 'l13-c1', x: 315, y: 374 },
      { id: 'l13-c2', x: 470, y: 616 },
      { id: 'l13-c3', x: 700, y: 180 },
      { id: 'l13-c4', x: 900, y: 262 },
      { id: 'l13-c5', x: 1043, y: 140 },
    ],
  },

  {
    id: 14,
    name: 'Transit Array',
    sector: 'Sector IV · Containment',
    parTime: 26,
    accentHue: 'cyan',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1126, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      { x: LEFT, y: 520, w: 150, h: 28, tone: 'cyan' },
      { x: 580, y: 330, w: 130, h: 30, tone: 'violet' },
      { x: 1070, y: 240, w: 174, h: 28, tone: 'violet' },
    ],
    movingPlatforms: [
      { id: 'l14-mp1', x: 210, y: 520, w: 135, h: 28, dx: 220, dy: -90, speed: 125, pause: 0.3, tone: 'cyan' },
      { id: 'l14-mp2', x: 730, y: 320, w: 135, h: 28, dx: 190, dy: -70, speed: 130, pause: 0.3, tone: 'violet' },
    ],
    lasers: [
      { id: 'l14-las1', x1: 420, y1: CEIL, x2: 420, y2: FLOOR, onDuration: 1.5, offDuration: 1.9, warnDuration: 0.65, phase: 0 },
      { id: 'l14-las2', x1: 645, y1: 360, x2: 645, y2: FLOOR, onDuration: 1.3, offDuration: 1.8, warnDuration: 0.6, phase: 1.1 },
      { id: 'l14-las3', x1: 890, y1: CEIL, x2: 890, y2: FLOOR, onDuration: 1.5, offDuration: 1.9, warnDuration: 0.65, phase: 2.0 },
    ],
    spikes: [
      spikeRow(186, FLOOR - 26, 36, 'up'),
      spikeRow(260, CEIL, 9, 'down'),
    ],
    crystals: [
      { id: 'l14-c1', x: 320, y: 405 },
      { id: 'l14-c2', x: 645, y: 120 },
      { id: 'l14-c3', x: 645, y: 282 },
      { id: 'l14-c4', x: 960, y: 190 },
      { id: 'l14-c5', x: 1130, y: 194 },
    ],
  },

  {
    id: 15,
    name: 'Mirror Chamber',
    sector: 'Sector IV · Containment',
    parTime: 26,
    accentHue: 'violet',
    spawn: { x: 88, y: CEIL + 2, gravity: -1 },
    exit: { x: 1130, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('violet'),
      // Symmetric twin chambers
      { x: 340, y: 260, w: 160, h: 30, tone: 'violet' },
      { x: 340, y: 430, w: 160, h: 30, tone: 'cyan' },
      { x: 620, y: CEIL, w: 40, h: 250, tone: 'violet' },
      { x: 620, y: 470, w: 40, h: FLOOR - 470, tone: 'cyan' },
      { x: 780, y: 260, w: 160, h: 30, tone: 'violet' },
      { x: 780, y: 430, w: 160, h: 30, tone: 'cyan' },
    ],
    barriers: [
      { id: 'l15-b1', x: 626, y: 286, w: 28, h: 184, closedDuration: 1.7, openDuration: 2.1, phase: 0 },
    ],
    fallingHazards: [
      { id: 'l15-fh1', x: 210, y: CEIL, w: 68, h: 62, dir: 'down', travel: FLOOR - CEIL - 62, autoInterval: 3.1, phase: 0.4, speed: 630 },
      { id: 'l15-fh2', x: 1000, y: FLOOR - 62, w: 68, h: 62, dir: 'up', travel: FLOOR - CEIL - 62, autoInterval: 3.1, phase: 1.8, speed: 630 },
    ],
    spikes: [
      spikeRow(350, FLOOR - 26, 6, 'up'),
      spikeRow(780, FLOOR - 26, 6, 'up'),
      spikeRow(350, CEIL, 6, 'down'),
      spikeRow(780, CEIL, 6, 'down'),
    ],
    crystals: [
      { id: 'l15-c1', x: 420, y: 360 },
      { id: 'l15-c2', x: 420, y: 616 },
      { id: 'l15-c3', x: 640, y: 360 },
      { id: 'l15-c4', x: 860, y: 360 },
      { id: 'l15-c5', x: 860, y: 120 },
    ],
  },

  // =========================================================================
  // SECTOR 5: ESCAPE PROTOCOL (Levels 16–20)
  // =========================================================================
  {
    id: 16,
    name: 'Relay Run',
    sector: 'Sector V · Escape Protocol',
    parTime: 28,
    accentHue: 'cyan',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1130, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      { x: 240, y: 470, w: 120, h: 28, tone: 'cyan' },
      { x: 460, y: 240, w: 130, h: 28, tone: 'violet' },
      { x: 820, y: 280, w: 130, h: 28, tone: 'violet' },
      { x: 960, y: 500, w: 110, h: 28, tone: 'cyan' },
    ],
    movingPlatforms: [
      { id: 'l16-mp1', x: 625, y: 520, w: 135, h: 28, dx: 0, dy: -260, speed: 140, pause: 0.25, tone: 'cyan' },
    ],
    lasers: [
      { id: 'l16-las1', x1: 210, y1: CEIL, x2: 210, y2: FLOOR, onDuration: 1.3, offDuration: 1.7, warnDuration: 0.55, phase: 0 },
      { id: 'l16-las2', x1: 420, y1: CEIL, x2: 420, y2: FLOOR, onDuration: 1.3, offDuration: 1.7, warnDuration: 0.55, phase: 0.7 },
      { id: 'l16-las3', x1: 790, y1: CEIL, x2: 790, y2: FLOOR, onDuration: 1.3, offDuration: 1.7, warnDuration: 0.55, phase: 1.4 },
      { id: 'l16-las4', x1: 1080, y1: CEIL, x2: 1080, y2: FLOOR - 110, onDuration: 1.4, offDuration: 1.6, warnDuration: 0.55, phase: 2.0 },
    ],
    spikes: [
      spikeRow(260, FLOOR - 26, 8, 'up'),
      spikeRow(580, FLOOR - 26, 10, 'up'),
      spikeRow(620, CEIL, 6, 'down'),
    ],
    crystals: [
      { id: 'l16-c1', x: 300, y: 424 },
      { id: 'l16-c2', x: 525, y: 120 },
      { id: 'l16-c3', x: 692, y: 380 },
      { id: 'l16-c4', x: 885, y: 230 },
      { id: 'l16-c5', x: 1015, y: 454 },
    ],
  },

  {
    id: 17,
    name: 'Heavy Sector',
    sector: 'Sector V · Escape Protocol',
    parTime: 28,
    accentHue: 'violet',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1130, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('violet'),
      { x: 240, y: 340, w: 120, h: 28, tone: 'cyan' },
      { x: 470, y: 480, w: 120, h: 28, tone: 'cyan' },
      { x: 700, y: 260, w: 120, h: 28, tone: 'violet' },
      { x: 960, y: CEIL, w: 40, h: 360, tone: 'violet' },
    ],
    fallingHazards: [
      { id: 'l17-fh1', x: 265, y: CEIL, w: 70, h: 64, dir: 'down', travel: 240, autoInterval: 2.5, phase: 0, speed: 680 },
      { id: 'l17-fh2', x: 495, y: CEIL, w: 70, h: 64, dir: 'down', travel: 380, autoInterval: 2.7, phase: 0.9, speed: 680 },
      { id: 'l17-fh3', x: 725, y: FLOOR - 64, w: 70, h: 64, dir: 'up', travel: 332, autoInterval: 2.6, phase: 1.7, speed: 680 },
      { id: 'l17-fh4', x: 845, y: CEIL, w: 74, h: 64, dir: 'down', travel: FLOOR - CEIL - 64, autoInterval: 2.9, phase: 0.5, speed: 660 },
    ],
    barriers: [
      { id: 'l17-b1', x: 966, y: 396, w: 28, h: FLOOR - 396, closedDuration: 1.6, openDuration: 2.0, phase: 0.8 },
    ],
    spikes: [
      spikeRow(380, FLOOR - 26, 3, 'up'),
      spikeRow(605, FLOOR - 26, 3, 'up'),
    ],
    crystals: [
      { id: 'l17-c1', x: 300, y: 294 },
      { id: 'l17-c2', x: 530, y: 120 },
      { id: 'l17-c3', x: 530, y: 432 },
      { id: 'l17-c4', x: 760, y: 214 },
      { id: 'l17-c5', x: 1060, y: 540 },
    ],
  },

  {
    id: 18,
    name: 'Orbital Lift',
    sector: 'Sector V · Escape Protocol',
    parTime: 30,
    accentHue: 'mixed',
    spawn: { x: 88, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1128, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('neutral'),
      { x: LEFT, y: 520, w: 120, h: 28, tone: 'cyan' },
      { x: 560, y: 180, w: 130, h: 28, tone: 'violet' },
      { x: 1090, y: 520, w: 154, h: 28, tone: 'cyan' },
    ],
    movingPlatforms: [
      { id: 'l18-mp1', x: 190, y: 520, w: 125, h: 26, dx: 0, dy: -260, speed: 125, pause: 0.25, tone: 'cyan' },
      { id: 'l18-mp2', x: 350, y: 310, w: 125, h: 26, dx: 180, dy: 0, speed: 130, pause: 0.25, tone: 'violet' },
      { id: 'l18-mp3', x: 720, y: 300, w: 125, h: 26, dx: 0, dy: 210, speed: 130, pause: 0.25, tone: 'cyan' },
      { id: 'l18-mp4', x: 875, y: 510, w: 125, h: 26, dx: 140, dy: -110, speed: 125, pause: 0.25, tone: 'violet' },
    ],
    lasers: [
      { id: 'l18-las1', x1: 335, y1: CEIL, x2: 335, y2: FLOOR, onDuration: 1.3, offDuration: 1.9, warnDuration: 0.6, phase: 0.2 },
      { id: 'l18-las2', x1: 695, y1: CEIL, x2: 695, y2: FLOOR, onDuration: 1.3, offDuration: 1.9, warnDuration: 0.6, phase: 1.3 },
      { id: 'l18-las3', x1: 1045, y1: 160, x2: 1045, y2: 520, onDuration: 1.3, offDuration: 1.8, warnDuration: 0.6, phase: 2.1 },
    ],
    spikes: [
      spikeRow(188, FLOOR - 26, 32, 'up'),
      spikeRow(400, CEIL, 5, 'down'),
    ],
    crystals: [
      { id: 'l18-c1', x: 252, y: 190 },
      { id: 'l18-c2', x: 460, y: 262 },
      { id: 'l18-c3', x: 625, y: 130 },
      { id: 'l18-c4', x: 782, y: 420 },
      { id: 'l18-c5', x: 960, y: 310 },
    ],
  },

  {
    id: 19,
    name: 'Core Lockdown',
    sector: 'Sector V · Escape Protocol',
    parTime: 32,
    accentHue: 'violet',
    spawn: { x: 88, y: CEIL + 2, gravity: -1 },
    exit: { x: 1130, y: FLOOR - 94, w: 62, h: 94 },
    platforms: [
      ...frameWalls('violet'),
      { x: 300, y: CEIL, w: 40, h: 350, tone: 'violet' },
      { x: 300, y: 520, w: 40, h: FLOOR - 520, tone: 'cyan' },
      { x: 560, y: 320, w: 160, h: 32, tone: 'cyan' },
      { x: 860, y: CEIL, w: 40, h: 240, tone: 'violet' },
      { x: 860, y: 410, w: 40, h: FLOOR - 410, tone: 'cyan' },
      { x: 980, y: 520, w: 110, h: 28, tone: 'cyan' },
    ],
    barriers: [
      { id: 'l19-b1', x: 306, y: 386, w: 28, h: 134, closedDuration: 1.7, openDuration: 2.0, phase: 0 },
      { id: 'l19-b2', x: 866, y: 276, w: 28, h: 134, closedDuration: 1.7, openDuration: 2.0, phase: 1.2 },
    ],
    fallingHazards: [
      { id: 'l19-fh1', x: 430, y: CEIL, w: 72, h: 64, dir: 'down', travel: FLOOR - CEIL - 64, autoInterval: 2.7, phase: 0.3, speed: 690 },
      { id: 'l19-fh2', x: 745, y: FLOOR - 64, w: 72, h: 64, dir: 'up', travel: FLOOR - CEIL - 64, autoInterval: 2.8, phase: 1.5, speed: 690 },
    ],
    lasers: [
      { id: 'l19-las1', x1: 640, y1: CEIL, x2: 640, y2: 320, onDuration: 1.3, offDuration: 1.8, warnDuration: 0.55, phase: 0.6 },
      { id: 'l19-las2', x1: 640, y1: 352, x2: 640, y2: FLOOR, onDuration: 1.3, offDuration: 1.8, warnDuration: 0.55, phase: 2.0 },
      { id: 'l19-las3', x1: 1030, y1: CEIL, x2: 1030, y2: 520, onDuration: 1.2, offDuration: 1.8, warnDuration: 0.55, phase: 1.0 },
    ],
    spikes: [
      spikeRow(160, FLOOR - 26, 4, 'up'),
      spikeRow(560, FLOOR - 26, 5, 'up'),
      spikeRow(940, CEIL, 5, 'down'),
    ],
    crystals: [
      { id: 'l19-c1', x: 200, y: 420 },
      { id: 'l19-c2', x: 465, y: 120 },
      { id: 'l19-c3', x: 600, y: 274 },
      { id: 'l19-c4', x: 685, y: 440 },
      { id: 'l19-c5', x: 780, y: 120 },
      { id: 'l19-c6', x: 1035, y: 472 },
    ],
  },

  {
    id: 20,
    name: 'Apex Escape',
    sector: 'Sector V · Escape Protocol',
    parTime: 36,
    accentHue: 'mixed',
    spawn: { x: 82, y: FLOOR - PH, gravity: 1 },
    exit: { x: 1134, y: CEIL, w: 62, h: 94 },
    platforms: [
      ...frameWalls('cyan'),
      // Stage 1 step
      { x: 230, y: 490, w: 115, h: 28, tone: 'cyan' },
      // Stage 2 upper rest
      { x: 455, y: 240, w: 120, h: 28, tone: 'violet' },
      // Stage 3 central gate wall
      { x: 695, y: CEIL, w: 40, h: 265, tone: 'violet' },
      { x: 695, y: 455, w: 40, h: FLOOR - 455, tone: 'cyan' },
      // Stage 4 exit sprint deck
      { x: 960, y: 315, w: 145, h: 30, tone: 'violet' },
    ],
    movingPlatforms: [
      { id: 'l20-mp1', x: 365, y: 500, w: 125, h: 26, dx: 0, dy: -190, speed: 135, pause: 0.25, tone: 'cyan' },
      { id: 'l20-mp2', x: 785, y: 495, w: 125, h: 26, dx: 155, dy: 0, speed: 135, pause: 0.25, tone: 'violet' },
    ],
    lasers: [
      { id: 'l20-las1', x1: 205, y1: CEIL, x2: 205, y2: FLOOR, onDuration: 1.25, offDuration: 1.75, warnDuration: 0.55, phase: 0 },
      { id: 'l20-las2', x1: 615, y1: CEIL, x2: 615, y2: FLOOR, onDuration: 1.25, offDuration: 1.75, warnDuration: 0.55, phase: 1.1 },
      { id: 'l20-las3', x1: 1030, y1: 345, x2: 1030, y2: FLOOR, onDuration: 1.3, offDuration: 1.7, warnDuration: 0.55, phase: 0.4 },
    ],
    barriers: [
      { id: 'l20-b1', x: 701, y: 301, w: 28, h: 154, closedDuration: 1.6, openDuration: 2.0, phase: 0.6 },
    ],
    fallingHazards: [
      { id: 'l20-fh1', x: 500, y: FLOOR - 62, w: 72, h: 62, dir: 'up', travel: 300, autoInterval: 2.6, phase: 0.3, speed: 690 },
      { id: 'l20-fh2', x: 855, y: CEIL, w: 72, h: 62, dir: 'down', travel: 365, autoInterval: 2.6, phase: 1.4, speed: 690 },
    ],
    spikes: [
      spikeRow(235, FLOOR - 26, 8, 'up'),
      spikeRow(755, FLOOR - 26, 13, 'up'),
      spikeRow(380, CEIL, 7, 'down'),
    ],
    crystals: [
      { id: 'l20-c1', x: 288, y: 444 },
      { id: 'l20-c2', x: 515, y: 120 },
      { id: 'l20-c3', x: 515, y: 380 },
      { id: 'l20-c4', x: 715, y: 378 },
      { id: 'l20-c5', x: 890, y: 446 },
      { id: 'l20-c6', x: 1032, y: 266 },
    ],
  },
];

const CH01_02_META: Record<
  number,
  Pick<LevelDef, 'difficulty' | 'objective' | 'mechanics'>
> = {
  1: { difficulty: 'intro', objective: 'Flip gravity to clear the central divider and reach the exit.', mechanics: ['flip'] },
  2: { difficulty: 'intro', objective: 'Alternate between floor and ceiling decks.', mechanics: ['flip'] },
  3: { difficulty: 'intro', objective: 'Use suspended ledges to chain gravity flips.', mechanics: ['flip'] },
  4: { difficulty: 'easy', objective: 'Avoid plasma spikes by flipping onto the safe ceiling.', mechanics: ['spikes'] },
  5: { difficulty: 'easy', objective: 'Hop across center islands between sawtooth trenches.', mechanics: ['spikes'] },
  6: { difficulty: 'easy', objective: 'Weave past vertical pillars and side spikes.', mechanics: ['spikes'] },
  7: { difficulty: 'easy', objective: 'Time your crossings between pulsing laser cycles.', mechanics: ['lasers', 'spikes'] },
  8: { difficulty: 'easy', objective: 'Ride moving carriers safely across spike trenches.', mechanics: ['moving', 'spikes'] },
  9: { difficulty: 'medium', objective: 'Combine vertical lifts with timed beam passages.', mechanics: ['moving', 'lasers', 'spikes'] },
  10: { difficulty: 'medium', objective: 'Cross all three laser lanes using center rest decks.', mechanics: ['moving', 'lasers', 'spikes'] },
  11: { difficulty: 'medium', objective: 'Trigger and evade vertical drop crushers.', mechanics: ['crushers', 'spikes'] },
  12: { difficulty: 'medium', objective: 'Dash through cycling energy barriers.', mechanics: ['barriers', 'spikes'] },
  13: { difficulty: 'medium', objective: 'Read crusher shafts alongside the central barrier gate.', mechanics: ['crushers', 'barriers', 'spikes'] },
  14: { difficulty: 'medium', objective: 'Ride angled lifts through sequential laser emitters.', mechanics: ['moving', 'lasers', 'spikes'] },
  15: { difficulty: 'medium', objective: 'Clear both symmetric containment bays past the center gate.', mechanics: ['crushers', 'barriers', 'spikes'] },
  16: { difficulty: 'hard', objective: 'Chain fast laser timings across the central lift.', mechanics: ['moving', 'lasers', 'spikes'] },
  17: { difficulty: 'hard', objective: 'Evade synchronized pistons before clearing the exit gate.', mechanics: ['crushers', 'barriers', 'spikes'] },
  18: { difficulty: 'hard', objective: 'Link four reactor lifts through active beam lanes.', mechanics: ['moving', 'lasers', 'spikes'] },
  19: { difficulty: 'hard', objective: 'Escape lockdown past twin barriers, crushers, and lasers.', mechanics: ['crushers', 'barriers', 'lasers', 'spikes'] },
  20: { difficulty: 'hard', objective: 'Complete the Industrial Reactor gauntlet to reach Power Grid.', mechanics: ['moving', 'crushers', 'barriers', 'lasers', 'spikes'] },
};

const ENRICHED_CH01_02: LevelDef[] = CH01_02_LEVELS.map((lvl) => {
  const isCh1 = lvl.id <= 10;
  const meta = CH01_02_META[lvl.id];
  const slug = lvl.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    ...lvl,
    uid: `ch${isCh1 ? '01' : '02'}-${String(lvl.id).padStart(3, '0')}-${slug}`,
    chapter: isCh1 ? 1 : 2,
    theme: isCh1 ? 'lab' : 'reactor',
    sector: isCh1 ? 'Ch I · Research Laboratory' : 'Ch II · Industrial Reactor',
    difficulty: meta?.difficulty ?? 'medium',
    objective: meta?.objective,
    mechanics: meta?.mechanics ?? ['flip'],
    validationStatus: 'simulation',
    dimensions: { w: ARENA_WIDTH, h: ARENA_HEIGHT },
  };
});

export const LEVELS: LevelDef[] = [
  ...ENRICHED_CH01_02,
  ...CH03_POWER_LEVELS,
  ...CH04_POLARITY_LEVELS,
  ...CH05_ASSEMBLY_LEVELS,
  ...CH06_FOUNDRY_LEVELS,
  ...CH07_QUANTUM_LEVELS,
  ...CH08_ORBITAL_LEVELS,
  ...CH09_CONTAINMENT_LEVELS,
  ...CH10_CORE_LEVELS,
].sort((a, b) => a.id - b.id);

export function getLevelById(id: number): LevelDef {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}
