import { soundEngine } from './audio';
import { RobotSkinId } from './content';
import { getLevelById } from './levels';
import {
  initMechanicsState,
  isDoorBlockingEntity,
  isGateBlockingEntity,
  MechanicsState,
  sampleGravityZone,
  stepCheckpoints,
  stepGravityCrates,
  stepPortals,
  stepPressureSwitchesAndDoors,
  stepRechargeStations,
  tryPushCrateX,
  updatePolarityGates,
} from './mechanics';
import {
  AdaptiveQualityTracker,
  QualityTier,
  triggerHaptic,
  ViewportInsets,
} from './mobile';
import {
  BarrierRuntime,
  CrystalRuntime,
  FallingHazardRuntime,
  FloatingText,
  GameRenderer,
  LaserRuntime,
  MovingPlatformRuntime,
  Particle,
  PlayerRuntime,
} from './renderer';
import { calculateLevelScore } from './saveAdapter';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GravityDir,
  HazardCause,
  HudSnapshot,
  InputState,
  LevelDef,
} from './types';

// Physics constants tuned for crisp, responsive, predictable platforming
const GRAVITY = 1750;
const MAX_FALL_SPEED = 680;
const MAX_RUN_SPEED = 290;
const ACCEL_GROUND = 2250;
const ACCEL_AIR = 1600;
const DECEL_GROUND = 2600;
const DECEL_AIR = 980;
const COYOTE_TIME = 0.13;
const FLIP_BUFFER_TIME = 0.14;
const PLAYER_W = 30;
const PLAYER_H = 38;
const FIXED_DT = 1 / 60;
const AUTO_RETRY_DELAY = 0.36; // 360ms snappy instant respawn (250–500ms target)
const MANUAL_RETRY_DELAY = 0.42;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelComplete: (payload: {
    level: LevelDef;
    crystalsCollected: number;
    totalCrystals: number;
    elapsed: number;
    deaths: number;
  }) => void;
  onGameOver: (payload: {
    level: LevelDef;
    cause: HazardCause;
    crystalsCollected: number;
    totalCrystals: number;
    elapsed: number;
    deaths: number;
  }) => void;
  onQuickRetry?: (payload: { cause: HazardCause; deaths: number }) => void;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: Rect
): boolean {
  // Fast axis-aligned laser check (handles vertical, horizontal, and diagonal fallback)
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);

  if (Math.abs(x1 - x2) < 1) {
    return x1 >= r.x && x1 <= r.x + r.w && maxY >= r.y && minY <= r.y + r.h;
  }
  if (Math.abs(y1 - y2) < 1) {
    return y1 >= r.y && y1 <= r.y + r.h && maxX >= r.x && minX <= r.x + r.w;
  }

  // Fallback bounding box check
  return rectsOverlap({ x: minX, y: minY, w: maxX - minX, h: maxY - minY }, r);
}

export class GravitySwitchEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private accumulator = 0;
  private mode: 'demo' | 'playing' | 'paused' | 'complete' | 'gameover' = 'demo';

  private level: LevelDef = getLevelById(1);
  private player!: PlayerRuntime;
  private movingPlatforms: MovingPlatformRuntime[] = [];
  private lasers: LaserRuntime[] = [];
  private fallingHazards: FallingHazardRuntime[] = [];
  private barriers: BarrierRuntime[] = [];
  private crystals: CrystalRuntime[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private mechanics: MechanicsState = initMechanicsState(getLevelById(1));
  private emptyChargeAt = 0;
  private activeCheckpoint: { id: string; x: number; y: number; gravity: GravityDir } | null = null;
  private customLevelOverride: LevelDef | null = null;

  private input: InputState = { left: false, right: false, flipPressed: false };
  private flipBufferTimer = 0;

  private time = 0;
  private hazardTime = 0;
  private elapsed = 0;
  private deaths = 0;
  private crystalsCollected = 0;
  private screenShakeEnabled = true;
  private showHints = true;
  private autoRetry = true;
  private reducedMotion = false;
  private assistMode = false;
  private skin: RobotSkinId = 'standard';
  private isTouchDevice = false;
  private vibrationEnabled = true;
  private visibilityPaused = false;
  private respawnFlash = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private deathDelayTimer = 0;
  private happyMoodTimer = 0;
  private pendingDeathCause: HazardCause = 'spikes';
  private lastHudPush = 0;
  private lastHudKey = '';

  // Mobile performance & responsive inset framing state
  private qualityTracker = new AdaptiveQualityTracker();
  private viewportInsets: ViewportInsets = { top: 0, bottom: 0, left: 0, right: 0 };
  private appliedCssW = 0;
  private appliedCssH = 0;
  private appliedDpr = 0;

  // Reusable scratch arrays to avoid per-step GC churn on mobile browsers
  private baseSolidsScratch: Array<Rect & { dx?: number; dy?: number }> = [];
  private solidSolidsScratch: Array<Rect & { dx?: number; dy?: number }> = [];
  private ySolidsScratch: Rect[] = [];

  // Demo AI state so splash/menu has an alive animated background
  private demoFlipTimer = 1.6;
  private demoDir: 1 | -1 = 1;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    this.loadLevelInternal(1, true);
    this.resize();
  }

  public startLoop(): void {
    if (this.rafId !== null || this.visibilityPaused) return;
    this.lastFrameMs = performance.now();
    const tick = (now: number) => {
      if (this.visibilityPaused) {
        this.rafId = null;
        return;
      }
      const frameDeltaMs = Math.max(0, now - this.lastFrameMs);
      const rawDt = Math.min(0.05, frameDeltaMs / 1000);
      this.lastFrameMs = now;

      // Adapt rendering resolution/FX only (physics always runs fixed 60 Hz)
      if (this.mode === 'playing') {
        const tierChanged = this.qualityTracker.sample(frameDeltaMs);
        if (tierChanged) {
          this.resize();
        }
      }

      if (this.mode !== 'paused') {
        this.accumulator += rawDt;
        while (this.accumulator >= FIXED_DT) {
          this.step(FIXED_DT);
          this.accumulator -= FIXED_DT;
        }
      }

      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /** Stop rAF loop & clear timers while tab/app is hidden to save mobile battery */
  public setVisibilityPaused(hidden: boolean): void {
    this.visibilityPaused = hidden;
    if (hidden) {
      this.clearInputs();
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.qualityTracker.resetTimer();
    } else {
      this.lastFrameMs = performance.now();
      this.startLoop();
    }
  }

  public setViewportInsets(insets: ViewportInsets): void {
    const changed =
      this.viewportInsets.top !== insets.top ||
      this.viewportInsets.bottom !== insets.bottom ||
      this.viewportInsets.left !== insets.left ||
      this.viewportInsets.right !== insets.right;
    if (!changed) return;
    this.viewportInsets = insets;
    this.draw();
  }

  public getPerformanceSnapshot(): {
    tier: QualityTier;
    emaFrameMs: number;
    appliedDpr: number;
    tierChanges: number;
    particles: number;
  } {
    return {
      tier: this.qualityTracker.getTier(),
      emaFrameMs: Math.round(this.qualityTracker.getEmaFrameMs() * 100) / 100,
      appliedDpr: this.appliedDpr,
      tierChanges: this.qualityTracker.getTierChangeCount(),
      particles: this.particles.length,
    };
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent
      ? parent.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    const maxDpr = this.qualityTracker.getPreset().maxDpr;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));

    // Only reallocate backing buffer when CSS dimensions or capped DPR change
    if (width !== this.appliedCssW || height !== this.appliedCssH || dpr !== this.appliedDpr) {
      this.appliedCssW = width;
      this.appliedCssH = height;
      this.appliedDpr = dpr;
      this.canvas.width = Math.max(1, Math.floor(width * dpr));
      this.canvas.height = Math.max(1, Math.floor(height * dpr));
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }
    this.draw();
  }

  public setScreenShake(enabled: boolean): void {
    this.screenShakeEnabled = enabled;
  }

  public setShowHints(enabled: boolean): void {
    this.showHints = enabled;
  }

  public setAutoRetry(enabled: boolean): void {
    this.autoRetry = enabled;
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public setAssistMode(enabled: boolean): void {
    this.assistMode = enabled;
  }

  public setSkin(skin: RobotSkinId): void {
    this.skin = skin;
  }

  public setIsTouchDevice(isTouch: boolean): void {
    this.isTouchDevice = isTouch;
  }

  public setVibrationEnabled(enabled: boolean): void {
    this.vibrationEnabled = enabled;
  }

  public setMoveInput(dir: 'left' | 'right', active: boolean): void {
    this.input[dir] = active;
  }

  public clearInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.flipPressed = false;
    this.flipBufferTimer = 0;
  }

  public triggerFlip(): void {
    soundEngine.unlock();
    if (this.mode !== 'playing' || this.player.winning) return;
    if (this.player.dead) {
      // Allow immediate skip-wait retry via flip/Space right after death impact
      if (this.hitstopTimer <= 0) {
        this.retryLevel();
      }
      return;
    }
    this.flipBufferTimer = FLIP_BUFFER_TIME;
  }

  public startDemo(): void {
    this.mode = 'demo';
    this.clearInputs();
    this.loadLevelInternal(1, true);
    this.demoDir = 1;
    this.demoFlipTimer = 1.4;
  }

  public startLevel(levelId: number, resetDeaths = true): void {
    this.customLevelOverride = null;
    this.activeCheckpoint = null;
    this.mode = 'playing';
    this.clearInputs();
    if (resetDeaths) {
      this.deaths = 0;
    }
    this.loadLevelInternal(levelId, false);
    this.pushHud(true);
  }

  public startCustomLevel(level: LevelDef): void {
    this.customLevelOverride = structuredClone(level);
    this.activeCheckpoint = null;
    this.mode = 'playing';
    this.clearInputs();
    this.deaths = 0;
    this.loadLevelInternal(level.id, false, this.customLevelOverride);
    this.pushHud(true);
  }

  public retryLevel(useCheckpoint = false): void {
    this.mode = 'playing';
    this.clearInputs();
    if (!useCheckpoint) {
      this.activeCheckpoint = null;
    }
    this.loadLevelInternal(this.level.id, false, this.customLevelOverride ?? undefined, useCheckpoint);
    this.pushHud(true);
  }

  public pause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.clearInputs();
    }
  }

  public resume(): void {
    if (this.mode === 'paused') {
      this.mode = 'playing';
      this.lastFrameMs = performance.now();
    }
  }

  private loadLevelInternal(
    levelId: number,
    isDemo: boolean,
    override?: LevelDef,
    useCheckpoint = false
  ): void {
    this.level = override ?? getLevelById(levelId);
    const keepCp = useCheckpoint ? this.activeCheckpoint : null;
    this.mechanics = initMechanicsState(this.level);
    if (keepCp) {
      this.mechanics.activeCheckpointId = keepCp.id;
      for (const cp of this.mechanics.checkpoints) {
        if (cp.id === keepCp.id) cp.activated = true;
      }
    }
    this.emptyChargeAt = 0;
    if (!isDemo) {
      // Reset simulation clocks so moving platforms, lasers, and barriers start deterministically on retry
      this.time = 0;
      this.hazardTime = 0;
    }
    this.elapsed = keepCp ? this.elapsed : 0;
    if (!keepCp) {
      this.crystalsCollected = 0;
    }
    this.particles = [];
    this.floatingTexts = [];
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.hitstopTimer = 0;
    this.deathDelayTimer = 0;
    this.flipBufferTimer = 0;
    this.respawnFlash = isDemo ? 0 : 1;
    this.lastHudPush = -1;

    const s = keepCp ?? this.level.spawn;
    this.player = {
      x: isDemo ? 240 : s.x,
      y: isDemo ? 684 - PLAYER_H : s.y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      gravity: s.gravity,
      grounded: true,
      facing: 1,
      canFlip: true,
      coyoteTimer: COYOTE_TIME,
      walkCycle: 0,
      flipVisualScale: s.gravity,
      squashX: 1,
      squashY: 1,
      blinkTimer: 2.2,
      isBlinking: false,
      eyeMood: 'normal',
      dead: false,
      winning: false,
      winTimer: 0,
      trail: [],
    };

    this.movingPlatforms = (this.level.movingPlatforms ?? []).map((mp) => ({
      id: mp.id,
      x: mp.x,
      y: mp.y,
      w: mp.w,
      h: mp.h,
      startX: mp.x,
      startY: mp.y,
      endX: mp.x + mp.dx,
      endY: mp.y + mp.dy,
      tone: mp.tone ?? 'cyan',
      prevX: mp.x,
      prevY: mp.y,
    }));

    this.lasers = (this.level.lasers ?? []).map((l) => ({
      id: l.id,
      x1: l.x1,
      y1: l.y1,
      x2: l.x2,
      y2: l.y2,
      state: l.alwaysOn ? 'on' : 'off',
      progress: 0,
    }));

    this.fallingHazards = (this.level.fallingHazards ?? []).map((fh) => ({
      id: fh.id,
      x: fh.x,
      y: fh.y,
      w: fh.w,
      h: fh.h,
      originX: fh.x,
      originY: fh.y,
      targetY: fh.dir === 'down' ? fh.y + fh.travel : fh.y - fh.travel,
      dir: fh.dir,
      state: 'idle',
      timer: fh.phase ?? 0,
      shakeOffset: 0,
    }));

    this.barriers = (this.level.barriers ?? []).map((b) => ({
      id: b.id,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      closed: true,
      progress: 0,
      warning: false,
    }));

    this.crystals = this.level.crystals.map((c, idx) => ({
      id: c.id,
      x: c.x,
      y: c.y,
      collected: false,
      bobOffset: idx * 0.9,
    }));
  }

  private step(dt: number): void {
    this.time += dt;

    // Update screen shake timer
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.respawnFlash > 0) {
      this.respawnFlash = Math.max(0, this.respawnFlash - dt * 2.8);
    }

    // Brief hitstop freeze-frame on lethal impact for crisp game feel
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      return;
    }

    if (this.mode === 'demo') {
      this.stepDemo(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.mode === 'gameover') {
      this.updateParticles(dt);
      return;
    }

    if (this.mode === 'complete') {
      this.player.winTimer += dt;
      this.updateParticles(dt);
      return;
    }

    // Active gameplay updates (Assist mode slows moving/timed hazards smoothly to 0.78x)
    const hazardScale = this.assistMode ? 0.78 : 1;
    const hazardDt = dt * hazardScale;
    this.hazardTime += hazardDt;
    this.updateMovingPlatforms(hazardDt);
    this.updateLasers();
    this.updateBarriers();
    this.updateFallingHazards(hazardDt);
    updatePolarityGates(this.mechanics.polarityGates, this.player.gravity);

    // Update crates, pressure switches & mechanical doors deterministically
    const crateSolids: Rect[] = this.getBaseSolids();
    if (this.mechanics.gravityCrates.length > 0) {
      stepGravityCrates(
        this.mechanics.gravityCrates,
        crateSolids,
        this.mechanics.polarityGates,
        this.mechanics.mechanicalDoors,
        this.player.gravity,
        dt,
        (crate) => {
          soundEngine.playCrateLand();
          this.spawnImpactSparks(
            crate.x + crate.w / 2,
            this.player.gravity === 1 ? crate.y + crate.h : crate.y,
            '#fbbf24'
          );
        }
      );
    }
    const switchEvent = stepPressureSwitchesAndDoors(
      this.mechanics.pressureSwitches,
      this.mechanics.mechanicalDoors,
      this.mechanics.gravityCrates,
      dt
    );
    if (switchEvent) {
      soundEngine.playSwitchToggle(switchEvent.active);
      this.floatingTexts.push({
        x: switchEvent.toggledSwitch.x + switchEvent.toggledSwitch.w / 2,
        y: switchEvent.toggledSwitch.y - 12,
        vy: -32,
        text: switchEvent.active ? 'OPEN' : 'LOCKED',
        color: switchEvent.active ? '#6ee7b7' : '#fcd34d',
        life: 0.65,
        maxLife: 0.65,
      });
    }

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.player.dead) {
      this.deathDelayTimer -= dt;
      if (this.deathDelayTimer <= 0) {
        if (this.autoRetry) {
          this.retryLevel(Boolean(this.activeCheckpoint));
          this.callbacks.onQuickRetry?.({
            cause: this.pendingDeathCause,
            deaths: this.deaths,
          });
        } else {
          this.mode = 'gameover';
          this.callbacks.onGameOver({
            level: this.level,
            cause: this.pendingDeathCause,
            crystalsCollected: this.crystalsCollected,
            totalCrystals: this.crystals.length,
            elapsed: this.elapsed,
            deaths: this.deaths,
          });
        }
      }
      return;
    }

    if (this.player.winning) {
      this.player.winTimer += dt;
      const exitCx = this.level.exit.x + this.level.exit.w / 2 - this.player.w / 2;
      const exitCy = this.level.exit.y + this.level.exit.h / 2 - this.player.h / 2;
      this.player.x += (exitCx - this.player.x) * Math.min(1, dt * 8);
      this.player.y += (exitCy - this.player.y) * Math.min(1, dt * 8);

      if (this.player.winTimer >= 0.72) {
        this.mode = 'complete';
        this.callbacks.onLevelComplete({
          level: this.level,
          crystalsCollected: this.crystalsCollected,
          totalCrystals: this.crystals.length,
          elapsed: this.elapsed,
          deaths: this.deaths,
        });
      }
      return;
    }

    this.elapsed += dt;
    this.updatePlayer(dt);
    this.checkCollectiblesAndHazards();

    if (this.time - this.lastHudPush >= 0.08) {
      this.pushHud(false);
    }
  }

  private stepDemo(dt: number): void {
    const p = this.player;
    this.demoFlipTimer -= dt;
    p.vx = 135 * this.demoDir;
    p.facing = this.demoDir;
    if (p.x < 110) this.demoDir = 1;
    if (p.x > 460) this.demoDir = -1;

    if (this.demoFlipTimer <= 0 && p.grounded) {
      p.gravity = p.gravity === 1 ? -1 : 1;
      p.grounded = false;
      p.vy = p.gravity * 120;
      p.eyeMood = 'flip';
      this.demoFlipTimer = 1.65;
      this.spawnGravityBurst(p.x + p.w / 2, p.y + p.h / 2, p.gravity);
    }

    p.vy += p.gravity * GRAVITY * dt;
    p.vy = Math.max(-MAX_FALL_SPEED, Math.min(MAX_FALL_SPEED, p.vy));
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.y > 684 - p.h) {
      p.y = 684 - p.h;
      p.vy = 0;
      if (!p.grounded) {
        p.squashX = 1.2;
        p.squashY = 0.8;
      }
      p.grounded = true;
      p.eyeMood = 'normal';
    }
    if (p.y < 36) {
      p.y = 36;
      p.vy = 0;
      if (!p.grounded) {
        p.squashX = 1.2;
        p.squashY = 0.8;
      }
      p.grounded = true;
      p.eyeMood = 'normal';
    }

    this.animatePlayerVisuals(dt);
  }

  private updateMovingPlatforms(dt: number): void {
    const defs = this.level.movingPlatforms ?? [];
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const rt = this.movingPlatforms[i];
      rt.prevX = rt.x;
      rt.prevY = rt.y;

      const dist = Math.hypot(def.dx, def.dy);
      if (dist <= 0.1) continue;

      const travelTime = dist / def.speed;
      const pause = def.pause ?? 0.3;
      const cycle = (travelTime + pause) * 2;
      const phaseOffset = (def.phase ?? 0) * cycle;
      const t = (this.hazardTime + phaseOffset) % cycle;

      let frac = 0;
      if (t < travelTime) {
        frac = this.easeInOutSine(t / travelTime);
      } else if (t < travelTime + pause) {
        frac = 1;
      } else if (t < travelTime * 2 + pause) {
        frac = 1 - this.easeInOutSine((t - travelTime - pause) / travelTime);
      } else {
        frac = 0;
      }

      rt.x = rt.startX + def.dx * frac;
      rt.y = rt.startY + def.dy * frac;
    }
    void dt;
  }

  private easeInOutSine(x: number): number {
    return -(Math.cos(Math.PI * x) - 1) / 2;
  }

  private updateLasers(): void {
    const defs = this.level.lasers ?? [];
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const rt = this.lasers[i];
      if (def.alwaysOn) {
        rt.state = 'on';
        rt.progress = 0;
        continue;
      }

      const warn = def.warnDuration ?? 0.6;
      const cycle = def.offDuration + warn + def.onDuration;
      const t = ((this.hazardTime + (def.phase ?? 0)) % cycle + cycle) % cycle;

      if (t < def.offDuration) {
        rt.state = 'off';
        rt.progress = t / Math.max(0.01, def.offDuration);
      } else if (t < def.offDuration + warn) {
        rt.state = 'warn';
        rt.progress = (t - def.offDuration) / Math.max(0.01, warn);
      } else {
        rt.state = 'on';
        rt.progress = (t - def.offDuration - warn) / Math.max(0.01, def.onDuration);
      }
    }
  }

  private updateBarriers(): void {
    const defs = this.level.barriers ?? [];
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const rt = this.barriers[i];
      const cycle = def.closedDuration + def.openDuration;
      const t = ((this.hazardTime + (def.phase ?? 0)) % cycle + cycle) % cycle;

      if (t < def.closedDuration) {
        rt.closed = true;
        rt.progress = t / Math.max(0.01, def.closedDuration);
        rt.warning = def.closedDuration - t < 0.45;
      } else {
        rt.closed = false;
        rt.progress = (t - def.closedDuration) / Math.max(0.01, def.openDuration);
        rt.warning = false;
      }
    }
  }

  private updateFallingHazards(dt: number): void {
    const defs = this.level.fallingHazards ?? [];
    const p = this.player;

    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const rt = this.fallingHazards[i];
      const slamSpeed = def.speed ?? 620;
      const retractSpeed = 140;

      if (def.autoInterval && def.autoInterval > 0) {
        // Automatic timed crusher cycle (generous warning telegraph & safe crossing window)
        rt.timer += dt;
        const warnDur = 0.72;
        const holdDur = 0.7;
        if (rt.state === 'idle') {
          rt.shakeOffset = 0;
          if (rt.timer >= Math.max(0.45, def.autoInterval - warnDur - holdDur - 1.05)) {
            rt.state = 'warn';
            rt.timer = 0;
          }
        } else if (rt.state === 'warn') {
          rt.shakeOffset = Math.sin(this.time * 55) * 2.5;
          if (rt.timer >= warnDur) {
            rt.state = 'slam';
            rt.shakeOffset = 0;
            rt.timer = 0;
          }
        } else if (rt.state === 'slam') {
          const sign = rt.dir === 'down' ? 1 : -1;
          rt.y += sign * slamSpeed * dt;
          if ((sign === 1 && rt.y >= rt.targetY) || (sign === -1 && rt.y <= rt.targetY)) {
            rt.y = rt.targetY;
            rt.state = 'hold';
            rt.timer = 0;
            this.triggerShake(4.5, 0.14);
            soundEngine.playCrusherSlam();
            this.spawnImpactSparks(rt.x + rt.w / 2, rt.dir === 'down' ? rt.y + rt.h : rt.y, '#fbbf24');
          }
        } else if (rt.state === 'hold') {
          if (rt.timer >= holdDur) {
            rt.state = 'retract';
            rt.timer = 0;
          }
        } else if (rt.state === 'retract') {
          const sign = rt.dir === 'down' ? -1 : 1;
          rt.y += sign * retractSpeed * dt;
          if ((sign === -1 && rt.y <= rt.originY) || (sign === 1 && rt.y >= rt.originY)) {
            rt.y = rt.originY;
            rt.state = 'idle';
            rt.timer = 0;
          }
        }
      } else {
        // Proximity-triggered crusher when robot enters lane
        const margin = def.triggerMargin ?? 30;
        const inLane = p.x + p.w > rt.x - margin && p.x < rt.x + rt.w + margin;
        if (rt.state === 'idle') {
          rt.shakeOffset = 0;
          if (inLane && !p.dead && !p.winning) {
            rt.state = 'warn';
            rt.timer = 0;
          }
        } else if (rt.state === 'warn') {
          rt.timer += dt;
          rt.shakeOffset = Math.sin(this.time * 55) * 3;
          if (rt.timer >= 0.58) {
            rt.state = 'slam';
            rt.shakeOffset = 0;
            rt.timer = 0;
          }
        } else if (rt.state === 'slam') {
          const sign = rt.dir === 'down' ? 1 : -1;
          rt.y += sign * slamSpeed * dt;
          if ((sign === 1 && rt.y >= rt.targetY) || (sign === -1 && rt.y <= rt.targetY)) {
            rt.y = rt.targetY;
            rt.state = 'hold';
            rt.timer = 0;
            this.triggerShake(5.5, 0.16);
            soundEngine.playCrusherSlam();
            this.spawnImpactSparks(rt.x + rt.w / 2, rt.dir === 'down' ? rt.y + rt.h : rt.y, '#fbbf24');
          }
        } else if (rt.state === 'hold') {
          rt.timer += dt;
          if (rt.timer >= 0.65) {
            rt.state = 'retract';
            rt.timer = 0;
          }
        } else if (rt.state === 'retract') {
          const sign = rt.dir === 'down' ? -1 : 1;
          rt.y += sign * retractSpeed * dt;
          if ((sign === -1 && rt.y <= rt.originY) || (sign === 1 && rt.y >= rt.originY)) {
            rt.y = rt.originY;
            rt.state = 'idle';
            rt.timer = 0;
          }
        }
      }
    }
  }

  private getBaseSolids(): Array<Rect & { dx?: number; dy?: number }> {
    const solids = this.baseSolidsScratch;
    solids.length = 0;
    for (const p of this.level.platforms) {
      solids.push(p);
    }
    for (const mp of this.movingPlatforms) {
      solids.push({
        x: mp.x,
        y: mp.y,
        w: mp.w,
        h: mp.h,
        dx: mp.x - mp.prevX,
        dy: mp.y - mp.prevY,
      });
    }
    return solids;
  }

  private getSolidSolids(): Array<Rect & { dx?: number; dy?: number }> {
    const base = this.getBaseSolids();
    const solids = this.solidSolidsScratch;
    solids.length = 0;
    for (let i = 0; i < base.length; i++) {
      solids.push(base[i]);
    }
    for (const g of this.mechanics.polarityGates) {
      if (isGateBlockingEntity(g, this.player)) {
        solids.push(g);
      }
    }
    for (const d of this.mechanics.mechanicalDoors) {
      if (isDoorBlockingEntity(d, this.player)) {
        solids.push(d);
      }
    }
    return solids;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const solids = this.getSolidSolids();

    // Update coyote & input buffer timers
    if (p.grounded) {
      p.coyoteTimer = COYOTE_TIME;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    p.canFlip = p.coyoteTimer > 0;

    if (this.flipBufferTimer > 0) {
      this.flipBufferTimer = Math.max(0, this.flipBufferTimer - dt);
      if (p.canFlip) {
        this.performGravityFlip();
      }
    }

    // Horizontal acceleration & deceleration
    const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const accel = p.grounded ? ACCEL_GROUND : ACCEL_AIR;
    const decel = p.grounded ? DECEL_GROUND : DECEL_AIR;

    if (dir !== 0) {
      p.vx += dir * accel * dt;
      if (Math.abs(p.vx) > MAX_RUN_SPEED) {
        p.vx = dir * MAX_RUN_SPEED;
      }
      p.facing = dir > 0 ? 1 : -1;
      if (p.grounded && Math.abs(p.vx) > 85) {
        soundEngine.playStep();
      }
    } else {
      const sign = Math.sign(p.vx);
      const nextMag = Math.max(0, Math.abs(p.vx) - decel * dt);
      p.vx = sign * nextMag;
    }

    // Gravity acceleration (modulated by any localized gravity zone field)
    const activeZone =
      this.mechanics.gravityZones.length > 0
        ? sampleGravityZone(this.mechanics.gravityZones, p)
        : null;
    if (activeZone?.effect === 'up') {
      p.vy += -1 * GRAVITY * 0.92 * dt;
      if (p.gravity === 1) {
        p.coyoteTimer = Math.max(p.coyoteTimer, COYOTE_TIME * 0.6);
      }
    } else if (activeZone?.effect === 'down') {
      p.vy += 1 * GRAVITY * 0.92 * dt;
      if (p.gravity === -1) {
        p.coyoteTimer = Math.max(p.coyoteTimer, COYOTE_TIME * 0.6);
      }
    } else if (activeZone?.effect === 'low') {
      p.vy += p.gravity * GRAVITY * 0.42 * dt;
      p.coyoteTimer = Math.max(p.coyoteTimer, COYOTE_TIME * 0.5);
    } else {
      p.vy += p.gravity * GRAVITY * dt;
    }
    const maxFall = activeZone?.effect === 'low' ? MAX_FALL_SPEED * 0.55 : MAX_FALL_SPEED;
    p.vy = Math.max(-maxFall, Math.min(maxFall, p.vy));

    // Carry player smoothly if standing on a moving platform
    if (p.grounded) {
      for (const mp of this.movingPlatforms) {
        const dx = mp.x - mp.prevX;
        const dy = mp.y - mp.prevY;
        const onTop = p.gravity === 1 && Math.abs(p.y + p.h - mp.prevY) < 4;
        const onBottom = p.gravity === -1 && Math.abs(p.y - (mp.prevY + mp.h)) < 4;
        const hOverlap = p.x + p.w > mp.prevX + 2 && p.x < mp.prevX + mp.w - 2;
        if (hOverlap && (onTop || onBottom)) {
          p.x += dx;
          p.y += dy;
          break;
        }
      }
    }

    // Move & resolve X axis collisions (including smooth horizontal crate pushing)
    const baseSolids = this.getBaseSolids();
    const crates = this.mechanics.gravityCrates;
    p.x += p.vx * dt;

    for (const c of crates) {
      if (rectsOverlap(p, c)) {
        if (p.vx > 0) {
          const moved = tryPushCrateX(
            c,
            p.x + p.w - c.x,
            crates,
            baseSolids,
            this.mechanics.polarityGates,
            this.mechanics.mechanicalDoors
          );
          p.x = c.x - p.w;
          if (Math.abs(moved) < 0.05) p.vx = 0;
        } else if (p.vx < 0) {
          const moved = tryPushCrateX(
            c,
            p.x - (c.x + c.w),
            crates,
            baseSolids,
            this.mechanics.polarityGates,
            this.mechanics.mechanicalDoors
          );
          p.x = c.x + c.w;
          if (Math.abs(moved) < 0.05) p.vx = 0;
        }
      }
    }

    for (const s of solids) {
      if (rectsOverlap(p, s)) {
        if (p.vx > 0) {
          p.x = s.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = s.x + s.w;
          p.vx = 0;
        } else {
          // If squeezed sideways by a moving platform, push gently out
          const leftDist = Math.abs(p.x + p.w - s.x);
          const rightDist = Math.abs(s.x + s.w - p.x);
          if (leftDist < rightDist) p.x = s.x - p.w;
          else p.x = s.x + s.w;
        }
      }
    }

    // Move & resolve Y axis collisions (including standing on top/under crates)
    const wasGrounded = p.grounded;
    const prevVy = p.vy;
    p.grounded = false;
    p.y += p.vy * dt;

    let ySolids: Rect[] = solids;
    if (crates.length > 0) {
      const scratch = this.ySolidsScratch;
      scratch.length = 0;
      for (let i = 0; i < solids.length; i++) scratch.push(solids[i]);
      for (let i = 0; i < crates.length; i++) scratch.push(crates[i]);
      ySolids = scratch;
    }
    for (const s of ySolids) {
      if (rectsOverlap(p, s)) {
        if (p.vy > 0) {
          p.y = s.y - p.h;
          if (p.gravity === 1) {
            p.grounded = true;
            if (!wasGrounded) {
              this.onLand(Math.abs(prevVy) / MAX_FALL_SPEED);
            }
          }
          p.vy = 0;
        } else if (p.vy < 0) {
          p.y = s.y + s.h;
          if (p.gravity === -1) {
            p.grounded = true;
            if (!wasGrounded) {
              this.onLand(Math.abs(prevVy) / MAX_FALL_SPEED);
            }
          }
          p.vy = 0;
        }
      }
    }

    // Keep within outer arena safety bounds
    if (p.x < 0 || p.x > ARENA_WIDTH || p.y < -60 || p.y > ARENA_HEIGHT + 60) {
      this.killPlayer('bounds');
      return;
    }

    this.animatePlayerVisuals(dt);
  }

  private performGravityFlip(): void {
    const p = this.player;
    // Consume one battery charge ONLY on a valid grounded/coyote flip
    if (this.mechanics.maxGravityCharges !== null && this.mechanics.gravityCharges !== null) {
      if (this.mechanics.gravityCharges <= 0) {
        this.flipBufferTimer = 0;
        this.emptyChargeAt = Date.now();
        soundEngine.playEmptyCharge();
        this.floatingTexts.push({
          x: p.x + p.w / 2,
          y: p.y - 12,
          vy: -36,
          text: 'NO CHARGE',
          color: '#fca5a5',
          life: 0.72,
          maxLife: 0.72,
        });
        this.pushHud(true);
        return;
      }
      this.mechanics.gravityCharges -= 1;
    }

    p.gravity = p.gravity === 1 ? -1 : 1;
    p.grounded = false;
    p.coyoteTimer = 0;
    this.flipBufferTimer = 0;
    // Immediately update polarity gates so passage opens right as player launches
    updatePolarityGates(this.mechanics.polarityGates, p.gravity);
    // Slight initial launch impulse makes flipping feel instantaneous & snappy
    p.vy = p.gravity * 115;
    p.squashX = 0.78;
    p.squashY = 1.28;
    p.eyeMood = 'flip';
    soundEngine.playGravitySwitch(p.gravity);
    triggerHaptic(12, this.vibrationEnabled);
    this.spawnGravityBurst(p.x + p.w / 2, p.y + p.h / 2, p.gravity);
    this.pushHud(true);
  }

  private onLand(impactStrength: number): void {
    const p = this.player;
    p.squashX = 1 + Math.min(0.28, impactStrength * 0.25);
    p.squashY = 1 - Math.min(0.24, impactStrength * 0.22);
    p.eyeMood = 'normal';
    soundEngine.playLand(impactStrength);

    const footY = p.gravity === 1 ? p.y + p.h : p.y;
    const color = p.gravity === 1 ? '#22d3ee' : '#a78bfa';
    for (let i = 0; i < 8; i++) {
      this.pushParticle({
        x: p.x + p.w / 2 + (Math.random() - 0.5) * 22,
        y: footY,
        vx: (Math.random() - 0.5) * 155,
        vy: -p.gravity * (28 + Math.random() * 72),
        size: 2 + Math.random() * 2,
        life: 0.24 + Math.random() * 0.14,
        maxLife: 0.38,
        color: i % 3 === 0 ? '#fef08a' : color,
        kind: 'streak',
        gravityScale: 0,
      });
    }
  }

  private animatePlayerVisuals(dt: number): void {
    const p = this.player;
    // Smoothly interpolate vertical scale for crisp flip animation
    p.flipVisualScale += (p.gravity - p.flipVisualScale) * Math.min(1, dt * 18);
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    if (p.grounded && Math.abs(p.vx) > 20) {
      p.walkCycle += dt * (Math.abs(p.vx) / 24);
    }

    if (this.happyMoodTimer > 0) {
      this.happyMoodTimer = Math.max(0, this.happyMoodTimer - dt);
    }

    // Expressive eyes react to crystal pickup & imminent nearby hazards (visual only)
    if (!p.dead && !p.winning && this.mode === 'playing') {
      if (this.happyMoodTimer > 0) {
        p.eyeMood = 'happy';
      } else if (p.grounded) {
        const cx = p.x + p.w / 2;
        const cy = p.y + p.h / 2;
        let nearDanger = false;
        for (const fh of this.fallingHazards) {
          if ((fh.state === 'warn' || fh.state === 'slam') && Math.abs(cx - (fh.x + fh.w / 2)) < fh.w * 1.15) {
            nearDanger = true;
            break;
          }
        }
        if (!nearDanger) {
          for (const s of this.level.spikes ?? []) {
            if (cx > s.x - 42 && cx < s.x + s.w + 42 && cy > s.y - 42 && cy < s.y + s.h + 42) {
              nearDanger = true;
              break;
            }
          }
        }
        if (!nearDanger) {
          for (const las of this.lasers) {
            if (las.state !== 'off' && segmentIntersectsRect(las.x1, las.y1, las.x2, las.y2, { x: p.x - 28, y: p.y - 28, w: p.w + 56, h: p.h + 56 })) {
              nearDanger = true;
              break;
            }
          }
        }
        p.eyeMood = nearDanger ? 'danger' : 'normal';
      }
    }

    // Natural eye blink timer
    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) {
      if (p.isBlinking) {
        p.isBlinking = false;
        p.blinkTimer = 2.4 + Math.random() * 2.8;
      } else {
        p.isBlinking = true;
        p.blinkTimer = 0.11;
      }
    }

    // Subtle motion afterimage trail scaled by graphics quality tier
    const maxTrail = this.qualityTracker.getPreset().trailLength;
    if (maxTrail > 0 && !p.grounded && Math.abs(p.vy) > 150) {
      p.trail.push({ x: p.x, y: p.y, alpha: 0.75, gravity: p.gravity });
      while (p.trail.length > maxTrail) p.trail.shift();
    } else if (maxTrail === 0 && p.trail.length > 0) {
      p.trail.length = 0;
    }
    for (let i = p.trail.length - 1; i >= 0; i--) {
      p.trail[i].alpha -= dt * 4.5;
      if (p.trail[i].alpha <= 0) p.trail.splice(i, 1);
    }
  }

  private checkCollectiblesAndHazards(): void {
    const p = this.player;

    // 1. Recharge stations, checkpoints, paired portals & crystals
    const refill = stepRechargeStations(this.mechanics, p, FIXED_DT);
    if (refill) {
      soundEngine.playRecharge();
      this.spawnCrystalBurst(refill.station.x, refill.station.y);
      this.floatingTexts.push({
        x: refill.station.x,
        y: refill.station.y - 18,
        vy: -40,
        text: `+${refill.restored} CHARGE`,
        color: '#6ee7b7',
        life: 0.78,
        maxLife: 0.78,
      });
      this.pushHud(true);
    }

    const hitCp = stepCheckpoints(this.mechanics, p);
    if (hitCp) {
      this.activeCheckpoint = {
        id: hitCp.id,
        x: hitCp.x - p.w / 2,
        y: hitCp.y - p.h / 2,
        gravity: hitCp.gravity,
      };
      soundEngine.playCheckpoint();
      this.floatingTexts.push({
        x: hitCp.x,
        y: hitCp.y - 24,
        vy: -36,
        text: 'CHECKPOINT',
        color: '#6ee7b7',
        life: 0.85,
        maxLife: 0.85,
      });
      this.pushHud(true);
    }

    const warp = stepPortals(this.mechanics, p, FIXED_DT);
    if (warp) {
      this.spawnCrystalBurst(warp.from.x + warp.from.w / 2, warp.from.y + warp.from.h / 2);
      p.x = warp.destX;
      p.y = warp.destY;
      if (warp.nudgeX !== 0) p.vx = warp.nudgeX + p.vx * 0.45;
      if (warp.nudgeY !== 0) p.vy = warp.nudgeY;
      p.trail.length = 0;
      p.grounded = false;
      p.coyoteTimer = COYOTE_TIME;
      soundEngine.playPortal();
      this.spawnCrystalBurst(warp.to.x + warp.to.w / 2, warp.to.y + warp.to.h / 2);
      this.floatingTexts.push({
        x: warp.to.x + warp.to.w / 2,
        y: warp.to.y - 10,
        vy: -32,
        text: 'WARP',
        color: '#5eead4',
        life: 0.55,
        maxLife: 0.55,
      });
    }

    const pickupBox: Rect = {
      x: p.x - 6,
      y: p.y - 6,
      w: p.w + 12,
      h: p.h + 12,
    };
    for (const c of this.crystals) {
      if (c.collected) continue;
      if (rectsOverlap(pickupBox, { x: c.x - 16, y: c.y - 18, w: 32, h: 36 })) {
        c.collected = true;
        this.crystalsCollected += 1;
        this.happyMoodTimer = 0.55;
        soundEngine.playCrystal(this.crystalsCollected - 1);
        this.spawnCrystalBurst(c.x, c.y);
        this.floatingTexts.push({
          x: c.x,
          y: c.y - 14,
          vy: -44,
          text: '+250',
          color: '#a5f3fc',
          life: 0.72,
          maxLife: 0.72,
        });
        this.pushHud(true);
      }
    }

    // 2. Exit portal completion
    const exitInner: Rect = {
      x: this.level.exit.x + 8,
      y: this.level.exit.y + 8,
      w: this.level.exit.w - 16,
      h: this.level.exit.h - 16,
    };
    if (rectsOverlap(p, exitInner)) {
      p.winning = true;
      p.winTimer = 0;
      p.eyeMood = 'happy';
      p.vx = 0;
      p.vy = 0;
      soundEngine.playVictory();
      triggerHaptic([16, 40, 24], this.vibrationEnabled);
      this.spawnVictoryBurst(
        this.level.exit.x + this.level.exit.w / 2,
        this.level.exit.y + this.level.exit.h / 2
      );
      return;
    }

    // Forgiving inner player hitbox for hazard fairness
    const hitBox: Rect = {
      x: p.x + 4,
      y: p.y + 4,
      w: p.w - 8,
      h: p.h - 8,
    };

    // 3. Stationary spikes
    for (const s of this.level.spikes ?? []) {
      const spikeHit: Rect = {
        x: s.x + 4,
        y: s.y + 4,
        w: Math.max(4, s.w - 8),
        h: Math.max(4, s.h - 8),
      };
      if (rectsOverlap(hitBox, spikeHit)) {
        this.killPlayer('spikes');
        return;
      }
    }

    // 4. Active lasers
    for (const las of this.lasers) {
      if (las.state === 'on' && segmentIntersectsRect(las.x1, las.y1, las.x2, las.y2, hitBox)) {
        this.killPlayer('laser');
        return;
      }
    }

    // 5. Falling hazards (crushers)
    for (const fh of this.fallingHazards) {
      const fhBox: Rect = {
        x: fh.x + 4,
        y: fh.y + 4,
        w: fh.w - 8,
        h: fh.h - 8,
      };
      if (rectsOverlap(hitBox, fhBox)) {
        this.killPlayer('crusher');
        return;
      }
    }

    // 6. Active energy barriers
    for (const b of this.barriers) {
      if (b.closed) {
        const bBox: Rect = { x: b.x + 3, y: b.y + 8, w: b.w - 6, h: b.h - 16 };
        if (rectsOverlap(hitBox, bBox)) {
          this.killPlayer('barrier');
          return;
        }
      }
    }
  }

  private killPlayer(cause: HazardCause): void {
    if (this.player.dead) return;
    this.player.dead = true;
    this.player.eyeMood = 'hurt';
    this.pendingDeathCause = cause;
    this.deaths += 1;
    this.hitstopTimer = this.reducedMotion ? 0 : 0.05;
    this.deathDelayTimer = this.autoRetry ? AUTO_RETRY_DELAY : MANUAL_RETRY_DELAY;
    this.triggerShake(7.5, 0.2);
    soundEngine.playFail();
    triggerHaptic(28, this.vibrationEnabled);

    const cx = this.player.x + this.player.w / 2;
    const cy = this.player.y + this.player.h / 2;
    // Hazard-specific failure burst palette & dynamics for immediate feedback
    const ringCol =
      cause === 'crusher'
        ? '#facc15'
        : cause === 'laser'
        ? '#67e8f9'
        : cause === 'barrier'
        ? '#e879f9'
        : '#fb7185';
    const altCol =
      cause === 'crusher'
        ? '#94a3b8'
        : cause === 'laser'
        ? '#fb7185'
        : cause === 'barrier'
        ? '#f8fafc'
        : '#facc15';
    this.pushParticle({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: cause === 'crusher' ? 22 : 16,
      life: 0.34,
      maxLife: 0.34,
      color: ringCol,
      kind: 'ring',
      gravityScale: 0,
    });
    for (let i = 0; i < 22; i++) {
      const angle = (Math.PI * 2 * i) / 22 + Math.random() * 0.25;
      const spd = cause === 'laser' ? 160 + Math.random() * 240 : 90 + Math.random() * 220;
      this.pushParticle({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * (cause === 'crusher' ? 0.55 : 1),
        size: 2.2 + Math.random() * 2.8,
        life: 0.32 + Math.random() * 0.28,
        maxLife: 0.6,
        color: i % 3 === 0 ? ringCol : i % 3 === 1 ? altCol : '#f8fafc',
        kind: cause === 'laser' || i % 2 === 0 ? 'streak' : 'dot',
        gravityScale: cause === 'crusher' ? 0.65 : 0.18,
      });
    }
    this.pushHud(true);
  }

  private triggerShake(intensity: number, duration: number): void {
    if (!this.screenShakeEnabled || this.reducedMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnGravityBurst(x: number, y: number, newGravity: GravityDir): void {
    const color = newGravity === 1 ? '#22d3ee' : '#a78bfa';
    this.pushParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 13,
      life: 0.26,
      maxLife: 0.26,
      color,
      kind: 'ring',
      gravityScale: 0,
    });
    this.pushParticle({
      x,
      y: y + newGravity * -14,
      vx: 0,
      vy: 0,
      size: 8,
      life: 0.2,
      maxLife: 0.2,
      color: '#fef08a',
      kind: 'ring',
      gravityScale: 0,
    });
    for (let i = 0; i < 14; i++) {
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 100,
        vy: -newGravity * (120 + Math.random() * 155),
        size: 2 + Math.random() * 1.8,
        life: 0.24 + Math.random() * 0.2,
        maxLife: 0.44,
        color: i % 4 === 0 ? '#fef08a' : i % 2 === 0 ? '#f8fafc' : color,
        kind: 'streak',
        gravityScale: 0,
      });
    }
  }

  private spawnCrystalBurst(x: number, y: number): void {
    this.pushParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 14,
      life: 0.32,
      maxLife: 0.32,
      color: '#67e8f9',
      kind: 'ring',
      gravityScale: 0,
    });
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14;
      const spd = 70 + Math.random() * 140;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 2.5,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        color: i % 2 === 0 ? '#22d3ee' : '#c4b5fd',
        kind: 'dot',
        gravityScale: 0,
      });
    }
  }

  private spawnImpactSparks(x: number, y: number, color: string): void {
    for (let i = 0; i < 10; i++) {
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 44,
        y,
        vx: (Math.random() - 0.5) * 190,
        vy: (Math.random() - 0.5) * 90,
        size: 2.5,
        life: 0.28,
        maxLife: 0.28,
        color,
        kind: 'streak',
        gravityScale: 0,
      });
    }
  }

  private spawnVictoryBurst(x: number, y: number): void {
    for (let i = 0; i < 28; i++) {
      const a = (Math.PI * 2 * i) / 28;
      const spd = 90 + Math.random() * 190;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 2.5,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        color: i % 3 === 0 ? '#34d399' : i % 3 === 1 ? '#22d3ee' : '#a78bfa',
        kind: i % 2 === 0 ? 'streak' : 'dot',
        gravityScale: 0,
      });
    }
  }

  private pushParticle(pt: Particle): void {
    const cap = this.qualityTracker.getPreset().maxParticles;
    while (this.particles.length >= cap) {
      this.particles.shift();
    }
    this.particles.push(pt);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravityScale * 600 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }
  }

  private pushHud(force: boolean): void {
    if (!force && this.time - this.lastHudPush < 0.1) return;
    this.lastHudPush = this.time;

    const preview = calculateLevelScore({
      crystalsCollected: this.crystalsCollected,
      totalCrystals: this.crystals.length,
      parTime: this.level.parTime,
      elapsed: this.elapsed,
      deaths: this.deaths,
    }).total;

    const tenths = Math.floor(this.elapsed * 10);
    const key = `${this.level.id}|${this.crystalsCollected}|${tenths}|${this.deaths}|${this.player.gravity}|${this.player.canFlip ? 1 : 0}|${preview}|${this.mechanics.gravityCharges ?? -1}|${this.emptyChargeAt}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.callbacks.onHudUpdate({
      levelId: this.level.id,
      levelName: this.level.name,
      sector: this.level.sector,
      crystalsCollected: this.crystalsCollected,
      totalCrystals: this.crystals.length,
      elapsed: this.elapsed,
      deaths: this.deaths,
      gravity: this.player.gravity,
      canFlip: this.player.canFlip,
      scorePreview: preview,
      gravityCharges: this.mechanics.gravityCharges,
      maxGravityCharges: this.mechanics.maxGravityCharges,
      emptyChargeAt: this.emptyChargeAt,
      checkpointActive: Boolean(this.activeCheckpoint),
    });
  }

  private draw(): void {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const ctx = this.ctx;
    const dpr = this.appliedDpr || 1;

    // Clear outer letterbox area with seamless deep facility color
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050914';
    ctx.fillRect(0, 0, cw, ch);

    // Frame puzzle inside safe viewport insets (keeping HUD & mobile controls clear)
    const padTop = Math.min(ch * 0.22, this.viewportInsets.top * dpr);
    const padBot = Math.min(ch * 0.32, this.viewportInsets.bottom * dpr);
    const padLeft = Math.min(cw * 0.14, this.viewportInsets.left * dpr);
    const padRight = Math.min(cw * 0.14, this.viewportInsets.right * dpr);
    const availW = Math.max(1, cw - padLeft - padRight);
    const availH = Math.max(1, ch - padTop - padBot);

    const scaleX = availW / ARENA_WIDTH;
    const scaleY = availH / ARENA_HEIGHT;
    const scale = Math.min(scaleX, scaleY);
    const drawW = ARENA_WIDTH * scale;
    const drawH = ARENA_HEIGHT * scale;
    const offsetX = padLeft + (availW - drawW) / 2;
    const offsetY = padTop + (availH - drawH) / 2;

    // Quiet industrial steel seam border when letterboxed (e.g. mobile portrait)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = Math.max(1, 1.25 * scale);
    ctx.strokeRect(offsetX, offsetY, drawW, drawH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, offsetY, drawW, drawH);
    ctx.clip();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const shakeMag = this.shakeTimer > 0 ? this.shakeIntensity * (this.shakeTimer / 0.24) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    this.renderer.render(ctx, {
      level: this.level,
      player: this.player,
      movingPlatforms: this.movingPlatforms,
      lasers: this.lasers,
      fallingHazards: this.fallingHazards,
      barriers: this.barriers,
      crystals: this.crystals,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      mechanics: this.mode === 'demo' ? undefined : this.mechanics,
      time: this.time,
      shakeX,
      shakeY,
      showHints: this.showHints,
      respawnFlash: this.respawnFlash,
      reducedMotion: this.reducedMotion,
      isBackgroundDemo: this.mode === 'demo',
      isTouchDevice: this.isTouchDevice,
      quality: this.qualityTracker.getPreset(),
      skin: this.skin,
      deaths: this.deaths,
    });

    ctx.restore();
  }
}
