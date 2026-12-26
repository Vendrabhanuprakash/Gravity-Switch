import { ControlSize } from './types';

export interface ViewportInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface ViewportMetrics {
  width: number;
  height: number;
  isPortrait: boolean;
  isShortLandscape: boolean;
  isCompact: boolean;
  shouldSuggestRotate: boolean;
  insets: ViewportInsets;
  moveBtnSize: number;
  flipBtnSize: number;
  btnGap: number;
}

/**
 * Feature-detected touch capability check (no user-agent sniffing).
 */
export function supportsTouchInput(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const hasTouchEvent = 'ontouchstart' in window;
    const hasTouchPoints =
      typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
    const hasCoarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const hasNoHover =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: none)').matches;
    return hasTouchEvent || hasTouchPoints || (hasCoarsePointer && hasNoHover);
  } catch {
    return false;
  }
}

/**
 * Feature-detected Vibration API support check.
 */
export function supportsVibration(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled || !supportsVibration()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore browser policies blocking vibration before gesture
  }
}

const SIZE_TABLE: Record<
  ControlSize,
  {
    compactMove: number;
    standardMove: number;
    shortMove: number;
    compactFlip: number;
    standardFlip: number;
    shortFlip: number;
  }
> = {
  compact: {
    compactMove: 54,
    standardMove: 62,
    shortMove: 52,
    compactFlip: 62,
    standardFlip: 70,
    shortFlip: 60,
  },
  standard: {
    compactMove: 62,
    standardMove: 72,
    shortMove: 58,
    compactFlip: 70,
    standardFlip: 80,
    shortFlip: 66,
  },
  large: {
    compactMove: 68,
    standardMove: 80,
    shortMove: 64,
    compactFlip: 78,
    standardFlip: 88,
    shortFlip: 74,
  },
};

/**
 * Compute responsive button sizing and safe arena insets so the full 1280×720
 * puzzle stays readable and uncropped across phones, tablets, and desktops.
 */
export function getViewportMetrics(
  rawWidth: number,
  rawHeight: number,
  showTouchControls: boolean,
  controlSize: ControlSize
): ViewportMetrics {
  const width = Math.max(1, Math.round(rawWidth));
  const height = Math.max(1, Math.round(rawHeight));
  const isPortrait = height > width;
  const isShortLandscape = !isPortrait && height <= 460;
  const isCompact = Math.min(width, height) < 520;
  const shouldSuggestRotate = (isPortrait && width < 600) || (width < 460 && height < 460);

  const preset = SIZE_TABLE[controlSize] ?? SIZE_TABLE.standard;

  let moveBtnSize: number;
  let flipBtnSize: number;
  let btnGap: number;

  if (isShortLandscape) {
    moveBtnSize = preset.shortMove;
    flipBtnSize = preset.shortFlip;
    btnGap = 10;
  } else if (width < 430) {
    moveBtnSize = preset.compactMove;
    flipBtnSize = preset.compactFlip;
    btnGap = 10;
  } else {
    moveBtnSize = preset.standardMove;
    flipBtnSize = preset.standardFlip;
    btnGap = 14;
  }

  // Clamp so two movement buttons + flip button + center thumb clearance always fit horizontally
  const maxMoveFit = Math.floor((width - 48 - flipBtnSize - btnGap) / 2);
  if (maxMoveFit < moveBtnSize) {
    moveBtnSize = Math.max(48, maxMoveFit);
  }
  moveBtnSize = Math.max(48, moveBtnSize);
  flipBtnSize = Math.max(54, flipBtnSize);

  // On desktop/non-touch, the compact HUD sits cleanly over the 36px top bulkhead wall,
  // allowing the full 16:9 puzzle to fill 100% of the viewport with zero wasted side bars.
  const topHudReserve = showTouchControls
    ? isPortrait
      ? 52
      : 42
    : isCompact
    ? 44
    : 0;
  let bottomReserve = 0;
  let sideReserve = 0;

  if (showTouchControls) {
    if (isPortrait) {
      // Generous bottom deck completely outside the centered 16:9 puzzle
      bottomReserve = Math.max(flipBtnSize + 24, 92);
    } else if (isShortLandscape) {
      // Keep nearly full vertical height; thumb controls tuck into outer lower corners
      bottomReserve = 0;
      sideReserve = width >= 780 ? Math.min(64, Math.floor((width - 620) / 2)) : 0;
    } else {
      // Tablet / desktop with touch controls forced on
      bottomReserve = Math.min(flipBtnSize + 12, Math.round(height * 0.12));
    }
  }

  return {
    width,
    height,
    isPortrait,
    isShortLandscape,
    isCompact,
    shouldSuggestRotate,
    insets: {
      top: topHudReserve,
      bottom: bottomReserve,
      left: sideReserve,
      right: sideReserve,
    },
    moveBtnSize,
    flipBtnSize,
    btnGap,
  };
}

/**
 * Independent multi-touch pointer ID tracker ensuring simultaneous left/right/flip
 * inputs and clean release on cancel, lost capture, blur, or orientation changes.
 */
export class PointerInputTracker {
  private readonly left = new Set<number>();
  private readonly right = new Set<number>();
  private readonly flip = new Set<number>();

  public press(control: 'left' | 'right' | 'flip', pointerId: number): boolean {
    const set = this.getSet(control);
    const wasEmpty = set.size === 0;
    set.add(pointerId);
    return wasEmpty;
  }

  public release(control: 'left' | 'right' | 'flip', pointerId: number): boolean {
    const set = this.getSet(control);
    if (!set.has(pointerId)) return false;
    set.delete(pointerId);
    return set.size === 0;
  }

  public isActive(control: 'left' | 'right' | 'flip'): boolean {
    return this.getSet(control).size > 0;
  }

  public releaseAll(): { leftReleased: boolean; rightReleased: boolean; flipReleased: boolean } {
    const leftReleased = this.left.size > 0;
    const rightReleased = this.right.size > 0;
    const flipReleased = this.flip.size > 0;
    this.left.clear();
    this.right.clear();
    this.flip.clear();
    return { leftReleased, rightReleased, flipReleased };
  }

  private getSet(control: 'left' | 'right' | 'flip'): Set<number> {
    if (control === 'left') return this.left;
    if (control === 'right') return this.right;
    return this.flip;
  }
}

export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityPreset {
  tier: QualityTier;
  maxDpr: number;
  dustCount: number;
  maxParticles: number;
  trailLength: number;
  animatedGlows: boolean;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  high: {
    tier: 'high',
    maxDpr: 1.75,
    dustCount: 42,
    maxParticles: 160,
    trailLength: 7,
    animatedGlows: true,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.25,
    dustCount: 20,
    maxParticles: 96,
    trailLength: 4,
    animatedGlows: true,
  },
  low: {
    tier: 'low',
    maxDpr: 1.0,
    dustCount: 0,
    maxParticles: 48,
    trailLength: 0,
    animatedGlows: false,
  },
};

/**
 * Rolling frame-time monitor with hysteresis that scales visual fidelity ONLY.
 * Simulation physics, collisions, scoring, and hazard timing remain untouched.
 */
export class AdaptiveQualityTracker {
  private tier: QualityTier = 'high';
  private emaFrameMs = 16.67;
  private warmupFrames = 0;
  private slowAccumSec = 0;
  private fastAccumSec = 0;
  private tierChanges = 0;

  public getTier(): QualityTier {
    return this.tier;
  }

  public getPreset(): QualityPreset {
    return QUALITY_PRESETS[this.tier];
  }

  public getEmaFrameMs(): number {
    return this.emaFrameMs;
  }

  public getTierChangeCount(): number {
    return this.tierChanges;
  }

  public resetTimer(): void {
    this.slowAccumSec = 0;
    this.fastAccumSec = 0;
  }

  /**
   * Record an actual measured frame interval in milliseconds.
   * Returns true if the graphics quality tier changed.
   */
  public sample(frameDeltaMs: number): boolean {
    if (!Number.isFinite(frameDeltaMs) || frameDeltaMs <= 0) return false;
    // Clamp extreme tab-switch pauses out of the moving average
    const clampedMs = Math.min(80, Math.max(4, frameDeltaMs));
    this.emaFrameMs = this.emaFrameMs * 0.92 + clampedMs * 0.08;

    if (this.warmupFrames < 45) {
      this.warmupFrames += 1;
      return false;
    }

    const dtSec = clampedMs / 1000;
    const prevTier = this.tier;

    if (this.tier === 'high') {
      if (this.emaFrameMs > 22.5) {
        this.slowAccumSec += dtSec;
        this.fastAccumSec = 0;
        if (this.slowAccumSec >= 1.5) {
          this.tier = 'medium';
          this.slowAccumSec = 0;
        }
      } else {
        this.slowAccumSec = Math.max(0, this.slowAccumSec - dtSec * 0.5);
      }
    } else if (this.tier === 'medium') {
      if (this.emaFrameMs > 28.5) {
        this.slowAccumSec += dtSec;
        this.fastAccumSec = 0;
        if (this.slowAccumSec >= 1.5) {
          this.tier = 'low';
          this.slowAccumSec = 0;
        }
      } else if (this.emaFrameMs < 17.5) {
        this.fastAccumSec += dtSec;
        this.slowAccumSec = 0;
        if (this.fastAccumSec >= 4.0) {
          this.tier = 'high';
          this.fastAccumSec = 0;
        }
      } else {
        this.slowAccumSec = Math.max(0, this.slowAccumSec - dtSec * 0.5);
        this.fastAccumSec = Math.max(0, this.fastAccumSec - dtSec * 0.5);
      }
    } else {
      if (this.emaFrameMs < 18.5) {
        this.fastAccumSec += dtSec;
        if (this.fastAccumSec >= 4.0) {
          this.tier = 'medium';
          this.fastAccumSec = 0;
        }
      } else {
        this.fastAccumSec = Math.max(0, this.fastAccumSec - dtSec * 0.5);
      }
    }

    if (this.tier !== prevTier) {
      this.tierChanges += 1;
      return true;
    }
    return false;
  }
}
