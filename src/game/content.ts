import { ChapterKey, RobotSkinId } from './types';

export type { RobotSkinId } from './types';
export type SectorKey = ChapterKey;

export interface RobotSkinDef {
  id: RobotSkinId;
  name: string;
  unlockLabel: string;
  shellTop: string;
  shellMid: string;
  shellBot: string;
  downAccent: string;
  upAccent: string;
  trim: string;
}

/**
 * Original milestone-based cosmetic shells for NOVA-7.
 * Zero loot boxes, zero currency grinding, zero pay-to-unlock mechanics.
 */
export const ROBOT_SKINS: RobotSkinDef[] = [
  {
    id: 'standard',
    name: 'NOVA-7 Standard',
    unlockLabel: 'Unlocked by default',
    shellTop: '#fffbeb',
    shellMid: '#facc15',
    shellBot: '#ca8a04',
    downAccent: '#22d3ee',
    upAccent: '#a78bfa',
    trim: '#1c1917',
  },
  {
    id: 'solar',
    name: 'Arctic Prototype',
    unlockLabel: 'Clear 5 levels',
    shellTop: '#ffffff',
    shellMid: '#e2e8f0',
    shellBot: '#64748b',
    downAccent: '#38bdf8',
    upAccent: '#f59e0b',
    trim: '#0f172a',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Scout',
    unlockLabel: '30 stars, 60 crystals, or 5 flawless',
    shellTop: '#e0e7ff',
    shellMid: '#93c5fd',
    shellBot: '#2563eb',
    downAccent: '#34d399',
    upAccent: '#f472b6',
    trim: '#172554',
  },
  {
    id: 'emerald',
    name: 'Reactor Guard',
    unlockLabel: 'Complete Chapter 2 (Level 20)',
    shellTop: '#ecfdf5',
    shellMid: '#6ee7b7',
    shellBot: '#059669',
    downAccent: '#22d3ee',
    upAccent: '#fcd34d',
    trim: '#064e3b',
  },
  {
    id: 'crimson',
    name: 'Foundry Prime',
    unlockLabel: 'Clear 50 levels',
    shellTop: '#ffe4e6',
    shellMid: '#fda4af',
    shellBot: '#e11d48',
    downAccent: '#fbbf24',
    upAccent: '#38bdf8',
    trim: '#4c0519',
  },
  {
    id: 'nova',
    name: 'Singularity Core',
    unlockLabel: 'Escape Level 100',
    shellTop: '#faf5ff',
    shellMid: '#c4b5fd',
    shellBot: '#6d28d9',
    downAccent: '#67e8f9',
    upAccent: '#f9a8d4',
    trim: '#1e1b4b',
  },
];

export function getRobotSkin(id: RobotSkinId): RobotSkinDef {
  return ROBOT_SKINS.find((s) => s.id === id) ?? ROBOT_SKINS[0];
}

export interface ChapterMeta {
  index: number; // 1..10
  key: ChapterKey;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII' | 'VIII' | 'IX' | 'X';
  name: string;
  shortName: string;
  minLevel: number;
  maxLevel: number;
  accent: string;
  summary: string;
  mechanicTag: string;
}

export type SectorMeta = ChapterMeta;

export const CHAPTER_META: ChapterMeta[] = [
  {
    index: 1,
    key: 'lab',
    roman: 'I',
    name: 'Research Laboratory',
    shortName: 'Research Lab',
    minLevel: 1,
    maxLevel: 10,
    accent: '#22d3ee',
    summary: 'Restore gravity tether controls and clear initial test bays.',
    mechanicTag: 'Core Flipping',
  },
  {
    index: 2,
    key: 'reactor',
    roman: 'II',
    name: 'Industrial Reactor',
    shortName: 'Reactor',
    minLevel: 11,
    maxLevel: 20,
    accent: '#f59e0b',
    summary: 'Navigate heated conduits, optical beams, lifts, and crushers.',
    mechanicTag: 'Hazards & Lifts',
  },
  {
    index: 3,
    key: 'power',
    roman: 'III',
    name: 'Power Distribution',
    shortName: 'Power Grid',
    minLevel: 21,
    maxLevel: 30,
    accent: '#34d399',
    summary: 'Plan every flip using limited gravity batteries and recharge nodes.',
    mechanicTag: 'Gravity Batteries',
  },
  {
    index: 4,
    key: 'polarity',
    roman: 'IV',
    name: 'Polarity Laboratory',
    shortName: 'Polarity Lab',
    minLevel: 31,
    maxLevel: 40,
    accent: '#a78bfa',
    summary: 'Invert polarity to open matching gates and thread split corridors.',
    mechanicTag: 'Polarity Gates',
  },
  {
    index: 5,
    key: 'assembly',
    roman: 'V',
    name: 'Mechanical Assembly',
    shortName: 'Assembly',
    minLevel: 41,
    maxLevel: 50,
    accent: '#fb923c',
    summary: 'Push and drop gravity crates onto switches to unlock steel doors.',
    mechanicTag: 'Crates & Doors',
  },
  {
    index: 6,
    key: 'foundry',
    roman: 'VI',
    name: 'Magnetic Foundry',
    shortName: 'Foundry',
    minLevel: 51,
    maxLevel: 60,
    accent: '#f97316',
    summary: 'Ride upward, downward, and low-gravity force fields across molten bays.',
    mechanicTag: 'Gravity Zones',
  },
  {
    index: 7,
    key: 'quantum',
    roman: 'VII',
    name: 'Quantum Transit',
    shortName: 'Quantum',
    minLevel: 61,
    maxLevel: 70,
    accent: '#2dd4bf',
    summary: 'Route through paired transit portals without losing momentum.',
    mechanicTag: 'Paired Portals',
  },
  {
    index: 8,
    key: 'orbital',
    roman: 'VIII',
    name: 'Orbital Observatory',
    shortName: 'Orbital',
    minLevel: 71,
    maxLevel: 80,
    accent: '#60a5fa',
    summary: 'Combine high-altitude lifts, zones, portals, and precision flips.',
    mechanicTag: 'Momentum Mix',
  },
  {
    index: 9,
    key: 'containment',
    roman: 'IX',
    name: 'Containment Failure',
    shortName: 'Containment',
    minLevel: 81,
    maxLevel: 90,
    accent: '#fb7185',
    summary: 'Bypass damaged emergency decks while restoring facility relays.',
    mechanicTag: 'Emergency Trial',
  },
  {
    index: 10,
    key: 'core',
    roman: 'X',
    name: 'Singularity Core',
    shortName: 'Core',
    minLevel: 91,
    maxLevel: 100,
    accent: '#c084fc',
    summary: 'Stabilize the singularity core and board the escape shuttle.',
    mechanicTag: 'Final Mastery',
  },
];

export const SECTOR_META = CHAPTER_META;

export function getChapterForLevel(levelId: number): ChapterMeta {
  return (
    CHAPTER_META.find((c) => levelId >= c.minLevel && levelId <= c.maxLevel) ??
    CHAPTER_META[0]
  );
}

export function getSectorForLevel(levelId: number): ChapterMeta {
  return getChapterForLevel(levelId);
}

/** Concise contextual recovery tips for levels 1..20 (later levels fall back cleanly to objective) */
export const LEVEL_TIPS: Record<number, string> = {
  1: 'Flip upward before reaching the center block, then flip back down past it.',
  2: 'Alternating walls guide your rhythm: flip up, ride the upper deck, then flip down.',
  3: 'Land on the center suspended block to reset your flip before crossing.',
  4: 'Flip onto the ceiling early before the first spike trench, then drop past the upper spikes.',
  5: 'Aim for the glowing center islands—they give you safe breathing room between spike beds.',
  6: 'Watch the side spikes on vertical pillars and flip early with momentum.',
  7: 'Wait for the pulsing amber laser wire to fade, then cross while the beam is off.',
  8: 'Step onto the moving carrier platform and ride it until the next safe ledge opens.',
  9: 'Flip while the vertical lift is near the top or bottom to clear the divider cleanly.',
  10: 'Pause on safe decks to read the laser cycle before chaining your next flip.',
  11: 'Watch the yellow crusher shudder before it slams—cross right as it retracts, then pause on the center deck.',
  12: 'Check the timing bars on the barrier emitters so you dash through when open.',
  13: 'Time your flip right after a piston retracts to glide safely through the shaft.',
  14: 'Let the moving platform carry you horizontally while lining up your flip exit.',
  15: 'Treat each half of the chamber separately—recover on the center deck before the final run.',
  16: 'Commit to each laser gap as soon as it shuts off; rushing early hits the active beam.',
  17: 'Let the crusher finish slamming while you hold position on the opposite surface.',
  18: 'Stay inside the left safe zone before riding the lift clear of the floor spikes.',
  19: 'Use short hops between decks and wait for the central barrier to drop completely.',
  20: 'Take each beat at a time—land safely, read the next beam, then sprint for the portal.',
};

export function getTipForLevel(levelId: number, objective?: string): string {
  return LEVEL_TIPS[levelId] ?? objective ?? 'Read the chamber layout and flip early to reach a safe deck.';
}

/** Brief environmental storytelling logs shown on chapter openers & finale */
export const SECTOR_LOGS: Record<number, string> = {
  1: 'Ch I · Research Lab — NOVA-7 online. Gravity tether calibrated.',
  11: 'Ch II · Industrial Reactor — Thermal conduits active. Watch beam cycles.',
  21: 'Ch III · Power Distribution — Tether capacitor limited. Use recharge nodes.',
  31: 'Ch IV · Polarity Lab — Matching polarity opens phase gates.',
  41: 'Ch V · Mechanical Assembly — Gravity crates lock pressure switches.',
  51: 'Ch VI · Magnetic Foundry — Local gravity fields active ahead.',
  61: 'Ch VII · Quantum Transit — Paired portals online. Keep moving through exits.',
  71: 'Ch VIII · Orbital Observatory — Hull viewport breached to low orbit.',
  81: 'Ch IX · Containment Failure — Emergency lockdown active. Reach the core.',
  91: 'Ch X · Singularity Core — Final sequence engaged. Restore stability.',
  100: 'Chamber 100 · Stabilize the core and reach the Escape Shuttle!',
};

/**
 * Deterministic daily room selection using UTC date over the campaign.
 */
export function getDailyChallengeInfo(
  date = new Date(),
  totalLevels = 100
): {
  dateKey: string;
  levelId: number;
} {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;

  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const safeTotal = Math.max(1, totalLevels);
  const levelId = (Math.abs(h) % safeTotal) + 1;
  return { dateKey, levelId };
}

export function computeUnlockedSkins(params: {
  completedLevels: number;
  totalStars: number;
  totalCrystals: number;
  clearedFinalLevel: boolean;
  clearedChapter2?: boolean;
  flawlessLevels?: number;
}): RobotSkinId[] {
  const unlocked: RobotSkinId[] = ['standard'];
  if (params.completedLevels >= 5) unlocked.push('solar');
  if (
    params.totalStars >= 30 ||
    params.totalCrystals >= 60 ||
    (params.flawlessLevels ?? 0) >= 5
  ) {
    unlocked.push('cobalt');
  }
  if (params.clearedChapter2 || params.completedLevels >= 20) {
    unlocked.push('emerald');
  }
  if (params.completedLevels >= 50) {
    unlocked.push('crimson');
  }
  if (params.clearedFinalLevel) {
    unlocked.push('nova');
  }
  return unlocked;
}
