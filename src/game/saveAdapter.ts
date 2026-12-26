import { computeUnlockedSkins, RobotSkinId } from './content';
import { GameSettings, LevelProgress, SaveData, TOTAL_LEVELS } from './types';

export const SAVE_VERSION = 2;
export const SAVE_KEY = 'gravity_switch_save_v1';

/**
 * Abstract storage adapter prepared for Playgama Bridge integration.
 * Intentionally avoids localStorage so no unapproved persistent browser storage
 * is created for Playgama saves.
 */
export interface SaveAdapter {
  readonly id: string;
  readonly label: string;
  readonly isPersistent: boolean;
  load(): Promise<SaveData | null>;
  save(data: SaveData): Promise<void>;
  clear(): Promise<void>;
  flush?(): Promise<void>;
}

export class MemorySaveAdapter implements SaveAdapter {
  readonly id = 'memory-session';
  readonly label = 'Session memory (Playgama Bridge adapter ready)';
  readonly isPersistent = false;
  private snapshot: SaveData | null = null;

  async load(): Promise<SaveData | null> {
    return this.snapshot ? structuredClone(this.snapshot) : null;
  }

  async save(data: SaveData): Promise<void> {
    this.snapshot = structuredClone(data);
  }

  async clear(): Promise<void> {
    this.snapshot = null;
  }
}

export interface ExternalBridgeStorage {
  get(key: string): Promise<string | null | undefined>;
  set(key: string, value: string): Promise<void>;
  delete?(key: string): Promise<void>;
  flush?(): Promise<void>;
}

export function createExternalBridgeAdapter(
  storage: ExternalBridgeStorage,
  label = 'Playgama Bridge storage'
): SaveAdapter {
  return {
    id: 'playgama-bridge',
    label,
    isPersistent: true,
    async load(): Promise<SaveData | null> {
      try {
        const raw = await storage.get(SAVE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as SaveData;
        return sanitizeSaveData(parsed);
      } catch {
        return null;
      }
    },
    async save(data: SaveData): Promise<void> {
      try {
        await storage.set(SAVE_KEY, JSON.stringify(data));
      } catch {
        // Transient platform storage error must never crash or block gameplay
      }
    },
    async clear(): Promise<void> {
      try {
        if (storage.delete) {
          await storage.delete(SAVE_KEY);
        } else {
          await storage.set(SAVE_KEY, '');
        }
      } catch {
        // Transient platform storage error must never crash or block gameplay
      }
    },
    async flush(): Promise<void> {
      try {
        await storage.flush?.();
      } catch {
        // Transient platform flush error must never crash or block gameplay
      }
    },
  };
}

export function createDefaultSettings(): GameSettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    soundEnabled: true,
    volume: 0.75,
    touchControls: 'auto',
    controlSize: 'standard',
    controlOpacity: 0.85,
    leftHanded: false,
    vibrationEnabled: true,
    screenShake: !prefersReduced,
    reducedMotion: prefersReduced,
    assistMode: false,
    showHints: true,
    autoRetry: true,
  };
}

export function createDefaultSaveData(): SaveData {
  return {
    version: SAVE_VERSION,
    unlockedLevel: 1,
    totalScore: 0,
    levels: {},
    settings: createDefaultSettings(),
    selectedSkin: 'standard',
    unlockedSkins: ['standard'],
  };
}

/**
 * Migrates v1 (20-level) and v2 (100-level) save snapshots safely without
 * resetting any earned stars, collectibles, scores, flawless flags, or skins.
 */
export function sanitizeSaveData(raw: Partial<SaveData> | null | undefined): SaveData {
  const base = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return base;

  const unlockedLevel =
    typeof raw.unlockedLevel === 'number' && Number.isFinite(raw.unlockedLevel)
      ? Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(raw.unlockedLevel)))
      : 1;

  const levels: Record<number, LevelProgress> = {};
  if (raw.levels && typeof raw.levels === 'object') {
    for (const [k, v] of Object.entries(raw.levels)) {
      const id = Number(k);
      if (!Number.isInteger(id) || id < 1 || id > TOTAL_LEVELS || !v) continue;
      levels[id] = {
        completed: Boolean(v.completed),
        stars: Math.max(0, Math.min(3, Math.floor(v.stars || 0))),
        bestCrystals: Math.max(0, Math.floor(v.bestCrystals || 0)),
        totalCrystals: Math.max(0, Math.floor(v.totalCrystals || 0)),
        bestTime: typeof v.bestTime === 'number' && v.bestTime > 0 ? v.bestTime : null,
        bestScore: Math.max(0, Math.floor(v.bestScore || 0)),
        attempts: Math.max(0, Math.floor(v.attempts || 0)),
        flawless: Boolean(v.flawless),
        assistedCompleted: Boolean(v.assistedCompleted),
        assistedBestTime:
          typeof v.assistedBestTime === 'number' && v.assistedBestTime > 0
            ? v.assistedBestTime
            : null,
        assistedBestScore:
          typeof v.assistedBestScore === 'number' && v.assistedBestScore > 0
            ? Math.floor(v.assistedBestScore)
            : 0,
      };
    }
  }

  // Upgrade v1 players who cleared level 20 so level 21 unlocks immediately
  const migratedUnlocked =
    levels[20]?.completed || levels[20]?.assistedCompleted
      ? Math.max(unlockedLevel, 21)
      : unlockedLevel;

  const s = raw.settings;
  const defaults = createDefaultSettings();
  const settings: GameSettings = {
    soundEnabled: typeof s?.soundEnabled === 'boolean' ? s.soundEnabled : defaults.soundEnabled,
    volume:
      typeof s?.volume === 'number' && Number.isFinite(s.volume)
        ? Math.max(0, Math.min(1, s.volume))
        : defaults.volume,
    touchControls:
      s?.touchControls === 'always' || s?.touchControls === 'hidden' || s?.touchControls === 'auto'
        ? s.touchControls
        : defaults.touchControls,
    controlSize:
      s?.controlSize === 'compact' || s?.controlSize === 'standard' || s?.controlSize === 'large'
        ? s.controlSize
        : defaults.controlSize,
    controlOpacity:
      typeof s?.controlOpacity === 'number' && Number.isFinite(s.controlOpacity)
        ? Math.max(0.4, Math.min(1, s.controlOpacity))
        : defaults.controlOpacity,
    leftHanded: typeof s?.leftHanded === 'boolean' ? s.leftHanded : defaults.leftHanded,
    vibrationEnabled:
      typeof s?.vibrationEnabled === 'boolean' ? s.vibrationEnabled : defaults.vibrationEnabled,
    screenShake: typeof s?.screenShake === 'boolean' ? s.screenShake : defaults.screenShake,
    reducedMotion:
      typeof s?.reducedMotion === 'boolean' ? s.reducedMotion : defaults.reducedMotion,
    assistMode: typeof s?.assistMode === 'boolean' ? s.assistMode : defaults.assistMode,
    showHints: typeof s?.showHints === 'boolean' ? s.showHints : defaults.showHints,
    autoRetry: typeof s?.autoRetry === 'boolean' ? s.autoRetry : defaults.autoRetry,
  };

  let totalScore = 0;
  let totalStars = 0;
  let totalCrystals = 0;
  let completedLevels = 0;
  let flawlessLevels = 0;
  let clearedChapter2 = false;
  let clearedFinalLevel = false;
  for (const [k, prog] of Object.entries(levels)) {
    totalScore += prog.bestScore;
    totalStars += prog.stars;
    totalCrystals += prog.bestCrystals;
    if (prog.flawless) flawlessLevels += 1;
    if (prog.completed || prog.assistedCompleted) {
      completedLevels += 1;
      const numId = Number(k);
      if (numId === 20) clearedChapter2 = true;
      if (numId === TOTAL_LEVELS) clearedFinalLevel = true;
    }
  }

  const validSkins: RobotSkinId[] = ['standard', 'solar', 'cobalt', 'emerald', 'crimson', 'nova'];
  const earnedSkins = computeUnlockedSkins({
    completedLevels,
    totalStars,
    totalCrystals,
    clearedChapter2,
    clearedFinalLevel,
    flawlessLevels,
  });
  const savedSkins = Array.isArray(raw.unlockedSkins)
    ? raw.unlockedSkins.filter((id): id is RobotSkinId => validSkins.includes(id as RobotSkinId))
    : [];
  const unlockedSkins = Array.from(new Set<RobotSkinId>(['standard', ...savedSkins, ...earnedSkins]));
  const selectedSkin: RobotSkinId =
    raw.selectedSkin && unlockedSkins.includes(raw.selectedSkin)
      ? raw.selectedSkin
      : 'standard';

  return {
    version: SAVE_VERSION,
    unlockedLevel: Math.min(TOTAL_LEVELS, migratedUnlocked),
    totalScore,
    levels,
    settings,
    selectedSkin,
    unlockedSkins,
  };
}

export interface ScoreBreakdown {
  base: number;
  crystals: number;
  speed: number;
  noDeath: number;
  perfect: number;
  total: number;
  stars: number;
}

export function calculateLevelScore(params: {
  crystalsCollected: number;
  totalCrystals: number;
  parTime: number;
  elapsed: number;
  deaths: number;
}): ScoreBreakdown {
  const allCollected = params.totalCrystals > 0 && params.crystalsCollected >= params.totalCrystals;
  const ratio = params.totalCrystals > 0 ? params.crystalsCollected / params.totalCrystals : 1;
  const stars = allCollected ? 3 : ratio >= 0.6 ? 2 : 1;
  const base = 500;
  const crystals = params.crystalsCollected * 250;
  const speed = Math.max(0, Math.min(500, Math.round((params.parTime - params.elapsed) * 28)));
  const noDeath = params.deaths === 0 ? 300 : 0;
  const perfect = allCollected ? 400 : 0;
  return {
    base,
    crystals,
    speed,
    noDeath,
    perfect,
    total: base + crystals + speed + noDeath + perfect,
    stars,
  };
}

export class ProgressionStore {
  private adapter: SaveAdapter;
  private data: SaveData = createDefaultSaveData();

  constructor(adapter: SaveAdapter = new MemorySaveAdapter()) {
    this.adapter = adapter;
  }

  getAdapterInfo() {
    return {
      id: this.adapter.id,
      label: this.adapter.label,
      isPersistent: this.adapter.isPersistent,
    };
  }

  async setAdapter(adapter: SaveAdapter): Promise<SaveData> {
    this.adapter = adapter;
    const loaded = await this.adapter.load();
    this.data = loaded ? sanitizeSaveData(loaded) : createDefaultSaveData();
    return this.getSnapshot();
  }

  async init(): Promise<SaveData> {
    const loaded = await this.adapter.load();
    this.data = loaded ? sanitizeSaveData(loaded) : createDefaultSaveData();
    return this.getSnapshot();
  }

  getSnapshot(): SaveData {
    return structuredClone(this.data);
  }

  async flush(): Promise<void> {
    await this.adapter.flush?.();
  }

  getLevelProgress(levelId: number): LevelProgress | undefined {
    return this.data.levels[levelId];
  }

  getTotalStars(): number {
    let total = 0;
    for (const prog of Object.values(this.data.levels)) {
      total += prog.stars;
    }
    return total;
  }

  getTotalCrystals(): number {
    let total = 0;
    for (const prog of Object.values(this.data.levels)) {
      total += prog.bestCrystals;
    }
    return total;
  }

  async recordAttempt(levelId: number, totalCrystals: number): Promise<void> {
    const existing = this.data.levels[levelId];
    this.data.levels[levelId] = {
      completed: existing?.completed ?? false,
      stars: existing?.stars ?? 0,
      bestCrystals: existing?.bestCrystals ?? 0,
      totalCrystals,
      bestTime: existing?.bestTime ?? null,
      bestScore: existing?.bestScore ?? 0,
      attempts: (existing?.attempts ?? 0) + 1,
      flawless: existing?.flawless ?? false,
      assistedCompleted: existing?.assistedCompleted ?? false,
      assistedBestTime: existing?.assistedBestTime ?? null,
      assistedBestScore: existing?.assistedBestScore ?? 0,
    };
    await this.adapter.save(this.data);
  }

  async recordCompletion(params: {
    levelId: number;
    crystalsCollected: number;
    totalCrystals: number;
    elapsed: number;
    starsEarned: number;
    score: number;
    deaths?: number;
    assisted?: boolean;
  }): Promise<{
    data: SaveData;
    isNewBestScore: boolean;
    isNewBestTime: boolean;
    unlockedNext: boolean;
    newlyUnlockedSkins: RobotSkinId[];
  }> {
    const existing = this.data.levels[params.levelId];
    const assisted = Boolean(params.assisted);

    let isNewBestScore = false;
    let isNewBestTime = false;

    if (assisted) {
      isNewBestScore = !existing?.assistedBestScore || params.score > existing.assistedBestScore;
      isNewBestTime =
        !existing?.assistedBestTime || params.elapsed < existing.assistedBestTime;
      this.data.levels[params.levelId] = {
        completed: existing?.completed ?? false,
        stars: existing?.stars ?? 0,
        bestCrystals: existing?.bestCrystals ?? 0,
        totalCrystals: params.totalCrystals,
        bestTime: existing?.bestTime ?? null,
        bestScore: existing?.bestScore ?? 0,
        attempts: existing?.attempts ?? 1,
        flawless: existing?.flawless ?? false,
        assistedCompleted: true,
        assistedBestTime:
          existing?.assistedBestTime === null || existing?.assistedBestTime === undefined
            ? params.elapsed
            : Math.min(existing.assistedBestTime, params.elapsed),
        assistedBestScore: Math.max(existing?.assistedBestScore ?? 0, params.score),
      };
    } else {
      isNewBestScore = !existing || params.score > existing.bestScore;
      isNewBestTime =
        !existing || existing.bestTime === null || params.elapsed < existing.bestTime;
      const runFlawless = typeof params.deaths === 'number' && params.deaths === 0;
      this.data.levels[params.levelId] = {
        completed: true,
        stars: Math.max(existing?.stars ?? 0, params.starsEarned),
        bestCrystals: Math.max(existing?.bestCrystals ?? 0, params.crystalsCollected),
        totalCrystals: params.totalCrystals,
        bestTime:
          existing?.bestTime === null || existing?.bestTime === undefined
            ? params.elapsed
            : Math.min(existing.bestTime, params.elapsed),
        bestScore: Math.max(existing?.bestScore ?? 0, params.score),
        attempts: existing?.attempts ?? 1,
        flawless: Boolean(existing?.flawless || runFlawless),
        assistedCompleted: existing?.assistedCompleted ?? false,
        assistedBestTime: existing?.assistedBestTime ?? null,
        assistedBestScore: existing?.assistedBestScore ?? 0,
      };
    }

    const prevUnlocked = this.data.unlockedLevel;
    if (params.levelId === this.data.unlockedLevel && params.levelId < TOTAL_LEVELS) {
      this.data.unlockedLevel = params.levelId + 1;
    }
    const unlockedNext = this.data.unlockedLevel > prevUnlocked;

    let totalScore = 0;
    let totalStars = 0;
    let totalCrystals = 0;
    let completedLevels = 0;
    let flawlessLevels = 0;
    let clearedChapter2 = false;
    let clearedFinalLevel = false;
    for (const [k, prog] of Object.entries(this.data.levels)) {
      totalScore += prog.bestScore;
      totalStars += prog.stars;
      totalCrystals += prog.bestCrystals;
      if (prog.flawless) flawlessLevels += 1;
      if (prog.completed || prog.assistedCompleted) {
        completedLevels += 1;
        const numId = Number(k);
        if (numId === 20) clearedChapter2 = true;
        if (numId === TOTAL_LEVELS) clearedFinalLevel = true;
      }
    }
    this.data.totalScore = totalScore;

    const prevSkins = new Set(this.data.unlockedSkins);
    const earned = computeUnlockedSkins({
      completedLevels,
      totalStars,
      totalCrystals,
      clearedChapter2,
      clearedFinalLevel,
      flawlessLevels,
    });
    const newlyUnlockedSkins: RobotSkinId[] = [];
    for (const skin of earned) {
      if (!prevSkins.has(skin)) {
        prevSkins.add(skin);
        newlyUnlockedSkins.push(skin);
      }
    }
    this.data.unlockedSkins = Array.from(prevSkins);

    await this.adapter.save(this.data);
    await this.adapter.flush?.();
    return {
      data: this.getSnapshot(),
      isNewBestScore,
      isNewBestTime,
      unlockedNext,
      newlyUnlockedSkins,
    };
  }

  async selectSkin(skinId: RobotSkinId): Promise<SaveData> {
    if (this.data.unlockedSkins.includes(skinId)) {
      this.data.selectedSkin = skinId;
      await this.adapter.save(this.data);
      await this.adapter.flush?.();
    }
    return this.getSnapshot();
  }

  async updateSettings(patch: Partial<GameSettings>): Promise<SaveData> {
    this.data.settings = {
      ...this.data.settings,
      ...patch,
    };
    await this.adapter.save(this.data);
    return this.getSnapshot();
  }

  async resetProgress(): Promise<SaveData> {
    const keepSettings = this.data.settings;
    await this.adapter.clear();
    this.data = createDefaultSaveData();
    this.data.settings = keepSettings;
    await this.adapter.save(this.data);
    await this.adapter.flush?.();
    return this.getSnapshot();
  }
}

export const progressionStore = new ProgressionStore();
