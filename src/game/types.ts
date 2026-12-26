export type GravityDir = 1 | -1; // 1 = DOWN, -1 = UP

export type ChapterKey =
  | 'lab'
  | 'reactor'
  | 'power'
  | 'polarity'
  | 'assembly'
  | 'foundry'
  | 'quantum'
  | 'orbital'
  | 'containment'
  | 'core';

export type DifficultyTier = 'intro' | 'easy' | 'medium' | 'hard' | 'master';

export type ValidationStatus = 'simulation' | 'geometry' | 'manual' | 'unverified';

export type RobotSkinId = 'standard' | 'solar' | 'cobalt' | 'emerald' | 'crimson' | 'nova';

export type GameScreen =
  | 'splash'
  | 'menu'
  | 'levels'
  | 'playing'
  | 'paused'
  | 'complete'
  | 'gameover'
  | 'settings'
  | 'editor';

export type HazardCause =
  | 'spikes'
  | 'laser'
  | 'crusher'
  | 'barrier'
  | 'bounds';

export interface PlatformDef {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tone?: 'cyan' | 'violet' | 'neutral';
  /** Optional subtle visual chevron strip showing a good flip surface */
  hintArrow?: 'up' | 'down';
}

export interface MovingPlatformDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  speed: number; // cycles speed in px/s along the path
  pause?: number; // pause at ends in seconds
  phase?: number; // initial offset 0..1
  tone?: 'cyan' | 'violet';
}

export interface SpikeDef {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: 'up' | 'down' | 'left' | 'right';
}

export interface LaserDef {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Seconds the laser stays ON */
  onDuration: number;
  /** Seconds the laser stays OFF */
  offDuration: number;
  /** Telegraph warning duration before turning ON */
  warnDuration?: number;
  /** Initial phase offset in seconds */
  phase?: number;
  /** Always-on static laser when true */
  alwaysOn?: boolean;
}

export interface FallingHazardDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Direction the hazard slams when triggered */
  dir: 'down' | 'up';
  /** Maximum travel distance in pixels */
  travel: number;
  /** Optional automatic cycle interval in seconds (if omitted, triggers when player enters lane) */
  autoInterval?: number;
  phase?: number;
  speed?: number;
  triggerMargin?: number;
}

export interface EnergyBarrierDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Seconds barrier blocks passage */
  closedDuration: number;
  /** Seconds barrier stays open */
  openDuration: number;
  phase?: number;
}

export interface CrystalDef {
  id: string;
  x: number;
  y: number;
}

export interface LevelHintDef {
  x: number;
  y: number;
  text: string;
  kind?: 'move' | 'flip' | 'hazard' | 'portal' | 'zone';
}

export interface RechargeStationDef {
  id: string;
  x: number;
  y: number;
  /** Number of charges restored (defaults to full refill if omitted) */
  charges?: number;
  /** Seconds before station becomes active again (0 = unlimited instant use) */
  cooldown?: number;
  /** If true, station can only be used once per level attempt */
  oneTime?: boolean;
}

export interface PolarityGateDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Gate opens when player gravity matches this direction */
  openWhen: 'up' | 'down';
}

export interface GravityCrateDef {
  id: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
}

export interface PressureSwitchDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  mount: 'floor' | 'ceiling';
  targetDoorIds: string[];
}

export interface MechanicalDoorDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Default false = closed until a linked pressure switch activates */
  openByDefault?: boolean;
}

/** Localized magnetic / gravity-control field active automatically inside the 3-button control model */
export interface GravityZoneDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 'up' forces upward pull, 'down' forces downward pull, 'low' reduces gravity to 0.42x */
  effect: 'up' | 'down' | 'low';
}

/** Paired quantum transit portal with anti-loop exit cooldown */
export interface PortalDef {
  id: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** Target portal ID inside the same level */
  targetId: string;
  /** Accent pair color */
  color?: 'teal' | 'violet' | 'amber';
  /** Optional small exit nudge direction */
  dir?: 'right' | 'left' | 'up' | 'down';
}

/** Optional mid-chamber checkpoint for longer late-campaign levels */
export interface CheckpointDef {
  id: string;
  x: number;
  y: number;
  gravity: GravityDir;
}

export interface LevelDef {
  id: number;
  /** Stable unique slug identifier preserved across updates */
  uid?: string;
  /** Chapter index 1..10 */
  chapter?: number;
  theme?: ChapterKey;
  name: string;
  sector: string;
  difficulty?: DifficultyTier;
  objective?: string;
  mechanics?: string[];
  validationStatus?: ValidationStatus;
  dimensions?: { w: number; h: number };
  parTime: number;
  spawn: { x: number; y: number; gravity: GravityDir };
  exit: { x: number; y: number; w: number; h: number };
  platforms: PlatformDef[];
  movingPlatforms?: MovingPlatformDef[];
  spikes?: SpikeDef[];
  lasers?: LaserDef[];
  fallingHazards?: FallingHazardDef[];
  barriers?: EnergyBarrierDef[];
  /** Optional limited gravity-flip charge supply (omitted = unlimited) */
  gravityCharges?: number;
  rechargeStations?: RechargeStationDef[];
  polarityGates?: PolarityGateDef[];
  gravityCrates?: GravityCrateDef[];
  pressureSwitches?: PressureSwitchDef[];
  mechanicalDoors?: MechanicalDoorDef[];
  gravityZones?: GravityZoneDef[];
  portals?: PortalDef[];
  checkpoints?: CheckpointDef[];
  crystals: CrystalDef[];
  hints?: LevelHintDef[];
  accentHue?: 'cyan' | 'violet' | 'mixed';
}

export interface LevelProgress {
  completed: boolean;
  stars: number; // 0..3 (competitive / standard mode best)
  bestCrystals: number;
  totalCrystals: number;
  bestTime: number | null; // competitive / standard mode best
  bestScore: number; // competitive / standard mode best
  attempts: number;
  flawless?: boolean;
  assistedCompleted?: boolean;
  assistedBestTime?: number | null;
  assistedBestScore?: number;
}

export type TouchControlMode = 'auto' | 'always' | 'hidden';

export type ControlSize = 'compact' | 'standard' | 'large';

export interface GameSettings {
  soundEnabled: boolean;
  volume: number; // 0..1
  touchControls: TouchControlMode;
  controlSize: ControlSize;
  controlOpacity: number; // 0.4..1
  leftHanded: boolean;
  vibrationEnabled: boolean;
  screenShake: boolean;
  reducedMotion: boolean;
  assistMode: boolean;
  showHints: boolean;
  autoRetry: boolean;
}

export interface SaveData {
  version: number;
  unlockedLevel: number; // 1..100
  totalScore: number;
  levels: Record<number, LevelProgress>;
  settings: GameSettings;
  selectedSkin: RobotSkinId;
  unlockedSkins: RobotSkinId[];
}

export interface LevelResult {
  levelId: number;
  levelName: string;
  completed: boolean;
  assisted: boolean;
  crystalsCollected: number;
  totalCrystals: number;
  elapsed: number;
  deathsThisRun: number;
  starsEarned: number;
  score: number;
  scoreBreakdown: {
    base: number;
    crystals: number;
    speed: number;
    noDeath: number;
    perfect: number;
  };
  isNewBestScore: boolean;
  isNewBestTime: boolean;
  unlockedNext: boolean;
  newlyUnlockedSkins?: RobotSkinId[];
  cause?: HazardCause;
}

export interface HudSnapshot {
  levelId: number;
  levelName: string;
  sector: string;
  crystalsCollected: number;
  totalCrystals: number;
  elapsed: number;
  deaths: number;
  gravity: GravityDir;
  canFlip: boolean;
  scorePreview: number;
  /** Current remaining flips (null when level has unlimited gravity flips) */
  gravityCharges: number | null;
  maxGravityCharges: number | null;
  /** Incremented timestamp when player attempts a flip with 0 energy */
  emptyChargeAt: number;
  /** Whether a mid-chamber checkpoint is active */
  checkpointActive?: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  flipPressed: boolean;
}

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const WALL_THICKNESS = 36;
export const TOTAL_LEVELS = 100;
