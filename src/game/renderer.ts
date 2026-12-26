import { getRobotSkin, getSectorForLevel, RobotSkinId, SectorKey } from './content';
import {
  CheckpointRuntime,
  GravityCrateRuntime,
  GravityZoneRuntime,
  MechanicalDoorRuntime,
  MechanicsState,
  PolarityGateRuntime,
  PortalRuntime,
  PressureSwitchRuntime,
  RechargeStationRuntime,
} from './mechanics';
import { QUALITY_PRESETS, QualityPreset } from './mobile';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GravityDir,
  LevelDef,
  PlatformDef,
  SpikeDef,
  WALL_THICKNESS,
} from './types';

export interface MovingPlatformRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  tone: 'cyan' | 'violet';
  prevX: number;
  prevY: number;
}

export interface LaserRuntime {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  state: 'off' | 'warn' | 'on';
  progress: number; // 0..1 within current phase
}

export interface FallingHazardRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  originX: number;
  originY: number;
  targetY: number;
  dir: 'down' | 'up';
  state: 'idle' | 'warn' | 'slam' | 'hold' | 'retract';
  timer: number;
  shakeOffset: number;
}

export interface BarrierRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  closed: boolean;
  progress: number; // 0..1 within current state
  warning: boolean;
}

export interface CrystalRuntime {
  id: string;
  x: number;
  y: number;
  collected: boolean;
  bobOffset: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dot' | 'streak' | 'ring' | 'spark';
  gravityScale: number;
}

export interface PlayerRuntime {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  gravity: GravityDir;
  grounded: boolean;
  facing: 1 | -1;
  canFlip: boolean;
  coyoteTimer: number;
  walkCycle: number;
  flipVisualScale: number; // smoothly interpolates -1 <-> 1 for flip animation
  squashX: number;
  squashY: number;
  blinkTimer: number;
  isBlinking: boolean;
  eyeMood: 'normal' | 'flip' | 'happy' | 'hurt' | 'danger';
  dead: boolean;
  winning: boolean;
  winTimer: number;
  trail: Array<{ x: number; y: number; alpha: number; gravity: GravityDir }>;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RenderState {
  level: LevelDef;
  player: PlayerRuntime;
  movingPlatforms: MovingPlatformRuntime[];
  lasers: LaserRuntime[];
  fallingHazards: FallingHazardRuntime[];
  barriers: BarrierRuntime[];
  crystals: CrystalRuntime[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  mechanics?: MechanicsState;
  time: number;
  shakeX: number;
  shakeY: number;
  showHints: boolean;
  deaths?: number;
  respawnFlash: number; // 0..1 crisp focus ring right after respawn
  reducedMotion: boolean;
  isBackgroundDemo?: boolean;
  isTouchDevice?: boolean;
  quality?: QualityPreset;
  skin?: RobotSkinId;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  speedY: number;
  alpha: number;
  hue: 'cyan' | 'violet' | 'white';
}

const DUST_MOTES: DustMote[] = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 197.3) % (ARENA_WIDTH - 80)) + 40,
  y: ((i * 113.7) % (ARENA_HEIGHT - 80)) + 40,
  r: 1 + (i % 3) * 0.75,
  speedY: 8 + (i % 5) * 4.5,
  alpha: 0.14 + (i % 4) * 0.07,
  hue: i % 3 === 0 ? 'cyan' : i % 3 === 1 ? 'violet' : 'white',
}));

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export class GameRenderer {
  private bgCanvas: HTMLCanvasElement | null = null;
  private cachedBackdropKey: string | null = null;
  private platformCanvas: HTMLCanvasElement | null = null;
  private cachedPlatformKey: string | null = null;
  private crystalGlowSprite: HTMLCanvasElement | null = null;
  private portalGlowSprite: HTMLCanvasElement | null = null;
  private robotHaloCyanSprite: HTMLCanvasElement | null = null;
  private robotHaloVioletSprite: HTMLCanvasElement | null = null;

  private createRadialSprite(
    size: number,
    innerR: number,
    stops: Array<[number, string]>
  ): HTMLCanvasElement {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const ctx = off.getContext('2d')!;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, innerR, half, half, half);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return off;
  }

  private ensureGlowSprites(): void {
    if (this.crystalGlowSprite) return;
    this.crystalGlowSprite = this.createRadialSprite(52, 2, [
      [0, 'rgba(34, 211, 238, 0.5)'],
      [0.5, 'rgba(167, 139, 250, 0.2)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    this.portalGlowSprite = this.createRadialSprite(148, 8, [
      [0, 'rgba(52, 211, 153, 0.48)'],
      [0.45, 'rgba(34, 211, 238, 0.22)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    this.robotHaloCyanSprite = this.createRadialSprite(64, 8, [
      [0, 'rgba(34, 211, 238, 0.28)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    this.robotHaloVioletSprite = this.createRadialSprite(64, 8, [
      [0, 'rgba(167, 139, 250, 0.28)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
  }

  /** Pre-render static metallic platforms once per level & chapter for smooth mobile Canvas 2D FPS */
  private ensurePlatformLayer(level: LevelDef, sectorKey: SectorKey): HTMLCanvasElement {
    const cacheKey = `${level.id}:${level.uid ?? ''}:${sectorKey}:${level.platforms.length}`;
    if (this.platformCanvas && this.cachedPlatformKey === cacheKey && level.uid !== 'custom') {
      return this.platformCanvas;
    }
    const off = this.platformCanvas ?? document.createElement('canvas');
    off.width = ARENA_WIDTH;
    off.height = ARENA_HEIGHT;
    const ctx = off.getContext('2d')!;
    ctx.clearRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    for (const plat of level.platforms) {
      this.drawPlatform(ctx, plat, sectorKey);
    }

    this.platformCanvas = off;
    this.cachedPlatformKey = cacheKey;
    return off;
  }

  /** Pre-render distinct layered architectural backdrops with 3 composition variants per chapter */
  private ensureBackdrop(
    sectorKey: SectorKey,
    accent: 'cyan' | 'violet' | 'mixed',
    variant: number
  ): HTMLCanvasElement {
    const v = ((variant % 3) + 3) % 3;
    const cacheKey = `${sectorKey}:${accent}:v${v}`;
    if (this.bgCanvas && this.cachedBackdropKey === cacheKey) {
      return this.bgCanvas;
    }

    const off = this.bgCanvas ?? document.createElement('canvas');
    off.width = ARENA_WIDTH;
    off.height = ARENA_HEIGHT;
    const ctx = off.getContext('2d')!;
    ctx.clearRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    switch (sectorKey) {
      case 'lab':
        this.paintLabBackdrop(ctx, v);
        break;
      case 'reactor':
        this.paintReactorBackdrop(ctx, v);
        break;
      case 'power':
        this.paintPowerBackdrop(ctx, v);
        break;
      case 'polarity':
        this.paintChamberBackdrop(ctx, v);
        break;
      case 'assembly':
        this.paintAssemblyBackdrop(ctx, v);
        break;
      case 'foundry':
        this.paintFoundryBackdrop(ctx, v);
        break;
      case 'quantum':
        this.paintQuantumBackdrop(ctx, v);
        break;
      case 'orbital':
        this.paintOrbitalBackdrop(ctx, v);
        break;
      case 'containment':
        this.paintContainmentBackdrop(ctx, v);
        break;
      case 'core':
      default:
        this.paintCoreBackdrop(ctx, v);
        break;
    }

    // Subtle atmospheric edge grounding washes (low-contrast so gameplay solids pop clearly)
    const topWash = ctx.createLinearGradient(0, WALL_THICKNESS, 0, WALL_THICKNESS + 52);
    topWash.addColorStop(0, 'rgba(7, 10, 18, 0.34)');
    topWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topWash;
    ctx.fillRect(0, WALL_THICKNESS, ARENA_WIDTH, 52);

    const botWash = ctx.createLinearGradient(0, ARENA_HEIGHT - WALL_THICKNESS - 52, 0, ARENA_HEIGHT - WALL_THICKNESS);
    botWash.addColorStop(0, 'rgba(0, 0, 0, 0)');
    botWash.addColorStop(1, 'rgba(7, 10, 18, 0.38)');
    ctx.fillStyle = botWash;
    ctx.fillRect(0, ARENA_HEIGHT - WALL_THICKNESS - 52, ARENA_WIDTH, 52);

    // Subtle radial depth vignette keeping foreground focus crisp
    const vig = ctx.createRadialGradient(
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      ARENA_HEIGHT * 0.44,
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      ARENA_WIDTH * 0.78
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 9, 16, 0.32)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    this.bgCanvas = off;
    this.cachedBackdropKey = cacheKey;
    return off;
  }

  /** Helper: recessed bulkhead steel column with subtle industrial bevel */
  private drawBgPillar(
    ctx: CanvasRenderingContext2D,
    x: number,
    w: number,
    baseColor: string,
    hiColor: string,
    rivetColor: string
  ): void {
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, WALL_THICKNESS, w, ARENA_HEIGHT - WALL_THICKNESS * 2);
    ctx.fillStyle = hiColor;
    ctx.fillRect(x + 2, WALL_THICKNESS, 2, ARENA_HEIGHT - WALL_THICKNESS * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x + w - 4, WALL_THICKNESS, 4, ARENA_HEIGHT - WALL_THICKNESS * 2);
    ctx.fillStyle = rivetColor;
    for (let y = WALL_THICKNESS + 48; y < ARENA_HEIGHT - WALL_THICKNESS - 36; y += 92) {
      ctx.fillRect(x + 8, y, 3, 3);
      ctx.fillRect(x + w - 12, y, 3, 3);
    }
  }

  /** Helper: subtle muted angled diagonal light shaft */
  private drawLightShaft(
    ctx: CanvasRenderingContext2D,
    topX: number,
    topW: number,
    spread: number,
    color: string
  ): void {
    const g = ctx.createLinearGradient(topX, WALL_THICKNESS, topX + spread * 0.25, ARENA_HEIGHT - 120);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(topX, WALL_THICKNESS);
    ctx.lineTo(topX + topW, WALL_THICKNESS);
    ctx.lineTo(topX + topW + spread, ARENA_HEIGHT - 120);
    ctx.lineTo(topX - spread * 0.45, ARENA_HEIGHT - 120);
    ctx.closePath();
    ctx.fill();
  }

  /** CHAPTER I: Research Laboratory — grounded industrial concrete-composite walls, high observation slits, conduits & equipment silhouettes (no overpowering windows!) */
  private paintLabBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    // Muted warm-cool slate industrial studio tone so yellow NOVA-7 & bright platforms pop immediately
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#18222f');
    wallGrad.addColorStop(0.55, '#202c3b');
    wallGrad.addColorStop(1, '#141d29');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle upper/lower composite paneling dado bands
    ctx.fillStyle = 'rgba(226, 232, 240, 0.035)';
    ctx.fillRect(0, 152, ARENA_WIDTH, 360);
    ctx.fillStyle = 'rgba(9, 13, 21, 0.28)';
    ctx.fillRect(0, 512, ARENA_WIDTH, 172);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
    ctx.fillRect(0, 151, ARENA_WIDTH, 2);
    ctx.fillRect(0, 511, ARENA_WIDTH, 2);

    // Vertical acoustic panel seams (asymmetric per variant)
    const seamOffset = variant * 44;
    ctx.strokeStyle = 'rgba(9, 14, 24, 0.48)';
    ctx.lineWidth = 2;
    for (let x = 76 + seamOffset; x < ARENA_WIDTH; x += 144) {
      ctx.beginPath();
      ctx.moveTo(x, WALL_THICKNESS);
      ctx.lineTo(x, ARENA_HEIGHT - WALL_THICKNESS);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.035)';
      ctx.beginPath();
      ctx.moveTo(x + 2, WALL_THICKNESS);
      ctx.lineTo(x + 2, ARENA_HEIGHT - WALL_THICKNESS);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(9, 14, 24, 0.48)';
    }

    // Structural recessed support ribs (varied placement across L1/L2/L3 etc.)
    const pillarSets = [
      [176, 540, 990],
      [250, 720, 1070],
      [140, 440, 860],
    ];
    for (const px of pillarSets[variant]) {
      this.drawBgPillar(ctx, px, 42, '#151f2b', 'rgba(186, 210, 232, 0.09)', 'rgba(148, 163, 184, 0.16)');
    }

    // Distant horizontal catwalk railing & utility pipe bundle
    const railY = variant === 1 ? 268 : 228;
    ctx.fillStyle = '#111824';
    ctx.fillRect(WALL_THICKNESS, railY, ARENA_WIDTH - WALL_THICKNESS * 2, 10);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.fillRect(WALL_THICKNESS, railY - 22, ARENA_WIDTH - WALL_THICKNESS * 2, 2);
    for (let rx = 64; rx < ARENA_WIDTH - 48; rx += 54) {
      ctx.fillRect(rx, railY - 22, 2, 22);
    }

    // Two muted, compact upper observation slits (architectural depth WITHOUT dominating room!)
    const slits = variant === 0 ? [300, 730] : variant === 1 ? [360, 840] : [260, 620];
    for (const sx of slits) {
      ctx.fillStyle = '#0e1622';
      roundRectPath(ctx, sx, 98, 174, 42, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const glassGrad = ctx.createLinearGradient(sx, 98, sx, 140);
      glassGrad.addColorStop(0, '#132738');
      glassGrad.addColorStop(1, '#0d1a26');
      ctx.fillStyle = glassGrad;
      roundRectPath(ctx, sx + 5, 103, 164, 32, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(203, 213, 225, 0.08)';
      ctx.fillRect(sx + 56, 103, 4, 32);
      ctx.fillRect(sx + 114, 103, 4, 32);
    }

    // Asymmetric recessed lab equipment props (storage racks, diagnostic console, specimen tank)
    if (variant === 0) {
      // Left recessed server bay
      ctx.fillStyle = '#121a26';
      roundRectPath(ctx, 260, 520, 120, 164, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      for (let ry = 540; ry < 660; ry += 26) {
        ctx.fillRect(274, ry, 92, 12);
      }
      // Subtle muted containment pod silhouette on right
      ctx.fillStyle = '#121d2b';
      roundRectPath(ctx, 780, 320, 96, 192, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(796, 344, 64, 144);
      ctx.fillStyle = '#1a283b';
      ctx.fillRect(774, 316, 108, 18);
      ctx.fillRect(774, 502, 108, 16);
    } else if (variant === 1) {
      // Overhead suspended robotic crane hook & console rack
      ctx.fillStyle = '#111824';
      ctx.fillRect(490, WALL_THICKNESS, 18, 190);
      ctx.fillRect(470, 216, 58, 14);
      roundRectPath(ctx, 880, 490, 150, 194, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.10)';
      ctx.fillRect(894, 514, 52, 26);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
      ctx.fillRect(958, 514, 56, 26);
    } else {
      // Twin muted vertical pipe columns + industrial crate stack silhouette
      for (const px of [310, 338, 700, 728]) {
        ctx.fillStyle = '#141e2b';
        ctx.fillRect(px, WALL_THICKNESS, 16, ARENA_HEIGHT - WALL_THICKNESS * 2);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.06)';
        ctx.fillRect(px + 3, WALL_THICKNESS, 3, ARENA_HEIGHT - WALL_THICKNESS * 2);
      }
      ctx.fillStyle = '#131b26';
      roundRectPath(ctx, 520, 560, 84, 72, 4);
      ctx.fill();
      roundRectPath(ctx, 610, 584, 62, 48, 4);
      ctx.fill();
    }

    // Soft warm-white overhead fluorescent fixtures casting subtle studio haze cones
    const lamps = variant === 0 ? [380, 840] : variant === 1 ? [320, 640, 960] : [420, 920];
    for (const lx of lamps) {
      this.drawLightShaft(ctx, lx - 40, 80, 70, 'rgba(254, 243, 199, 0.055)');
      ctx.fillStyle = '#0f1621';
      roundRectPath(ctx, lx - 48, WALL_THICKNESS, 96, 12, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 249, 195, 0.42)';
      ctx.fillRect(lx - 38, WALL_THICKNESS + 8, 76, 3);
    }

    // Subtle yellow architectural floor trim stripe
    ctx.fillStyle = 'rgba(250, 204, 21, 0.09)';
    ctx.fillRect(WALL_THICKNESS, ARENA_HEIGHT - WALL_THICKNESS - 10, ARENA_WIDTH - WALL_THICKNESS * 2, 3);

    // Quiet architectural bay stencil
    ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`SECTOR I · RESEARCH LAB · BAY 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER II: Industrial Reactor — muted furnace steel, cooling manifolds, exhaust fans & asymmetric pipe bays */
  private paintReactorBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#1d1613');
    wallGrad.addColorStop(0.5, '#271c17');
    wallGrad.addColorStop(1, '#17110e');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle warm furnace underglow (recessed so foreground yellow NOVA-7 & amber hazards stay crystal clear)
    const heatXs = variant === 0 ? [280, 960] : variant === 1 ? [640] : [220, 740, 1080];
    for (const gx of heatXs) {
      const heat = ctx.createRadialGradient(gx, ARENA_HEIGHT - 60, 20, gx, ARENA_HEIGHT - 120, 290);
      heat.addColorStop(0, 'rgba(217, 119, 6, 0.16)');
      heat.addColorStop(0.55, 'rgba(180, 83, 9, 0.05)');
      heat.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = heat;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    // Distant turbine housing positions vary per room
    const turbXs = variant === 0 ? [360, 920] : variant === 1 ? [640] : [290, 780];
    for (const tx of turbXs) {
      const ty = variant === 1 ? 340 : 356;
      ctx.save();
      ctx.translate(tx, ty);

      // Recessed glowing turbine housing
      ctx.fillStyle = '#140b09';
      ctx.beginPath();
      ctx.arc(0, 0, 138, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.28)';
      ctx.lineWidth = 10;
      ctx.stroke();

      const coreGlow = ctx.createRadialGradient(0, 0, 18, 0, 0, 128);
      coreGlow.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
      coreGlow.addColorStop(0.6, 'rgba(180, 83, 9, 0.14)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 128, 0, Math.PI * 2);
      ctx.fill();

      // Curved fan blades
      ctx.fillStyle = '#2a1a15';
      for (let b = 0; b < 8; b++) {
        ctx.save();
        ctx.rotate((b * Math.PI) / 4 + 0.2);
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(118, -32);
        ctx.lineTo(124, 6);
        ctx.lineTo(14, 18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Protective cross guard & hub
      ctx.strokeStyle = 'rgba(15, 10, 8, 0.72)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(-132, 0);
      ctx.lineTo(132, 0);
      ctx.moveTo(0, -132);
      ctx.lineTo(0, 132);
      ctx.stroke();
      ctx.fillStyle = '#3b241b';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Thick vertical & horizontal coolant pipes with bolted flanges
    const pipeCols = [132, 616, 1100];
    for (const px of pipeCols) {
      const pGrad = ctx.createLinearGradient(px, 0, px + 46, 0);
      pGrad.addColorStop(0, '#2a1a14');
      pGrad.addColorStop(0.35, '#5b3b2c');
      pGrad.addColorStop(0.75, '#3b241b');
      pGrad.addColorStop(1, '#1a0f0b');
      ctx.fillStyle = pGrad;
      ctx.fillRect(px, WALL_THICKNESS, 46, ARENA_HEIGHT - WALL_THICKNESS * 2);

      // Flanges & bolts
      for (let fy = 120; fy < ARENA_HEIGHT - 80; fy += 140) {
        ctx.fillStyle = '#4a3025';
        roundRectPath(ctx, px - 6, fy, 58, 16, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
        ctx.fillRect(px - 4, fy + 2, 54, 2);
      }

      // Red-amber thermal valve wheel
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(px + 23, 280, 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Glowing louvered exhaust vents between pipes
    for (const vx of [210, 495, 725, 1005]) {
      ctx.fillStyle = '#120a08';
      roundRectPath(ctx, vx, 515, 76, 126, 6);
      ctx.fill();
      for (let ly = 528; ly < 630; ly += 16) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
        ctx.fillRect(vx + 8, ly, 60, 6);
        ctx.fillStyle = '#261712';
        ctx.fillRect(vx + 6, ly + 5, 64, 5);
      }
    }

    // Heavy horizontal riveted steel girder across mid-wall
    ctx.fillStyle = 'rgba(26, 16, 12, 0.85)';
    ctx.fillRect(0, 142, ARENA_WIDTH, 22);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.fillRect(0, 162, ARENA_WIDTH, 2);

    ctx.fillStyle = 'rgba(253, 186, 116, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER II · REACTOR · BAY 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER III: Power Distribution — capacitor battery racks, copper busbars & muted emerald control deck */
  private paintPowerBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#111d1c');
    wallGrad.addColorStop(0.5, '#162624');
    wallGrad.addColorStop(1, '#0d1715');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Overhead high-voltage copper/emerald busbars
    for (const by of [88, 108, 128]) {
      ctx.fillStyle = by === 108 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(52, 211, 153, 0.14)';
      ctx.fillRect(40, by, ARENA_WIDTH - 80, 5);
    }

    // Towering capacitor battery bank silhouettes varied per room
    const rackSets = [
      [150, 390, 640, 890, 1130],
      [210, 520, 760, 1050],
      [180, 440, 840, 1090],
    ];
    for (const bx of rackSets[variant]) {
      ctx.fillStyle = '#0e1f1c';
      roundRectPath(ctx, bx - 48, 170, 96, 460, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.18)';
      ctx.lineWidth = 2;
      ctx.stroke();

      for (let row = 0; row < 6; row++) {
        const ry = 198 + row * 64;
        ctx.fillStyle = '#18332f';
        roundRectPath(ctx, bx - 36, ry, 72, 42, 4);
        ctx.fill();
        const lit = (bx + row) % 3 !== 0;
        ctx.fillStyle = lit ? 'rgba(52, 211, 153, 0.42)' : 'rgba(251, 191, 36, 0.34)';
        ctx.fillRect(bx - 26, ry + 14, lit ? 52 : 34, 6);
        ctx.fillStyle = 'rgba(167, 243, 208, 0.16)';
        ctx.fillRect(bx - 26, ry + 26, 40, 3);
      }

      // Vertical conduit connecting rack to overhead busbars
      ctx.fillStyle = '#172e2b';
      ctx.fillRect(bx - 8, 108, 16, 66);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.32)';
      ctx.fillRect(bx - 2, 108, 4, 66);
    }

    ctx.fillStyle = 'rgba(167, 243, 208, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER III · POWER GRID · RACK 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER V: Mechanical Assembly — meshing industrial gears, gantry cranes & caution decking */
  private paintAssemblyBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#1a1e26');
    wallGrad.addColorStop(0.5, '#242933');
    wallGrad.addColorStop(1, '#14181f');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Helper for giant background spur gears
    const drawGear = (cx: number, cy: number, r: number, teeth: number, col: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? r + 14 : r - 4;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#1d222c';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const gearXShift = (variant - 1) * 70;
    drawGear(260 + gearXShift, 410, 128, 14, '#161a22');
    drawGear(445 + gearXShift, 510, 88, 10, '#1b2029');
    drawGear(980 - gearXShift, 320, 146, 16, '#151921');
    drawGear(805 - gearXShift, 455, 76, 10, '#1c212b');

    // Overhead gantry I-beam & robotic assembly arm silhouettes
    ctx.fillStyle = '#12151c';
    ctx.fillRect(0, 86, ARENA_WIDTH, 28);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    for (let hx = 40; hx < ARENA_WIDTH - 40; hx += 48) {
      ctx.fillRect(hx, 108, 24, 6);
    }

    const arms = variant === 0 ? [340, 860] : variant === 1 ? [280, 640, 1000] : [420, 920];
    for (const ax of arms) {
      ctx.fillStyle = '#1c2029';
      ctx.fillRect(ax - 18, 114, 36, 26);
      ctx.strokeStyle = '#14181f';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, 136);
      ctx.lineTo(ax - 55, 250);
      ctx.lineTo(ax + 15, 340);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(253, 186, 116, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER V · ASSEMBLY · LINE 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER VI: Magnetic Foundry — muted slag glow, induction cranes & furnace arches */
  private paintFoundryBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#1c1310');
    wallGrad.addColorStop(0.55, '#271712');
    wallGrad.addColorStop(1, '#311910');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Rising molten furnace glow along lower deck
    const meltGlow = ctx.createLinearGradient(0, ARENA_HEIGHT - 240, 0, ARENA_HEIGHT - WALL_THICKNESS);
    meltGlow.addColorStop(0, 'rgba(249, 115, 22, 0)');
    meltGlow.addColorStop(1, 'rgba(249, 115, 22, 0.34)');
    ctx.fillStyle = meltGlow;
    ctx.fillRect(0, ARENA_HEIGHT - 240, ARENA_WIDTH, 204);

    // Ribbed blast furnace arches & glowing orange grates
    for (const fx of [240, 640, 1040]) {
      ctx.fillStyle = '#140b08';
      roundRectPath(ctx, fx - 120, 180, 240, 460, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.22)';
      ctx.lineWidth = 3;
      ctx.stroke();

      for (let gy = 250; gy < 580; gy += 44) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
        roundRectPath(ctx, fx - 82, gy, 164, 18, 4);
        ctx.fill();
      }

      // Magnetic crane emitter ring above furnace
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.28)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(fx, 146, 72, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(254, 215, 170, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER VI · FOUNDRY · KILN 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER VII: Quantum Transit — concentric transport ring tunnel & braided accelerator beams */
  private paintQuantumBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#0c1a23');
    wallGrad.addColorStop(0.5, '#112530');
    wallGrad.addColorStop(1, '#08151d');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Concentric perspective transport rings (focal center shifts slightly per room variant)
    const cx = ARENA_WIDTH / 2 + (variant - 1) * 110;
    const cy = ARENA_HEIGHT / 2;
    for (let i = 1; i <= 7; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(45, 212, 191, 0.18)' : 'rgba(167, 139, 250, 0.15)';
      ctx.lineWidth = 4 + i * 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, i * 86, i * 48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Twin braided particle accelerator beamlines crossing room horizontally
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = WALL_THICKNESS; x <= ARENA_WIDTH - WALL_THICKNESS; x += 24) {
      const y = cy + Math.sin(x * 0.015) * 34;
      if (x === WALL_THICKNESS) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(167, 139, 250, 0.22)';
    ctx.beginPath();
    for (let x = WALL_THICKNESS; x <= ARENA_WIDTH - WALL_THICKNESS; x += 24) {
      const y = cy - Math.sin(x * 0.015) * 34;
      if (x === WALL_THICKNESS) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(153, 246, 228, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER VII · QUANTUM · GATE 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER IX: Containment Failure — damaged bulkheads, warning washes & fractured conduits */
  private paintContainmentBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#1e1015');
    wallGrad.addColorStop(0.5, '#29151d');
    wallGrad.addColorStop(1, '#140a0e');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Diagonal crimson emergency strobe bands
    ctx.save();
    for (const sx of [160, 560, 960]) {
      const strobe = ctx.createLinearGradient(sx, WALL_THICKNESS, sx + 140, ARENA_HEIGHT);
      strobe.addColorStop(0, 'rgba(244, 63, 94, 0.16)');
      strobe.addColorStop(0.5, 'rgba(244, 63, 94, 0.04)');
      strobe.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = strobe;
      ctx.beginPath();
      ctx.moveTo(sx, WALL_THICKNESS);
      ctx.lineTo(sx + 130, WALL_THICKNESS);
      ctx.lineTo(sx + 250, ARENA_HEIGHT);
      ctx.lineTo(sx + 60, ARENA_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Tilted fractured blast doors
    for (const [bx, by, rot] of [
      [250, 260, -0.09],
      [690, 200, 0.07],
      [1040, 290, -0.06],
    ]) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      ctx.fillStyle = '#180c12';
      ctx.fillRect(-52, 0, 104, 290);
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.28)';
      ctx.lineWidth = 3;
      ctx.strokeRect(-52, 0, 104, 290);
      // Hazard diagonal stripe
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.fillRect(-46, 22, 92, 12);
      ctx.restore();
    }

    // Dangling severed power cables from ceiling
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.30)';
    ctx.lineWidth = 3;
    for (const cx of [180, 480, 820, 1120]) {
      ctx.beginPath();
      ctx.moveTo(cx, WALL_THICKNESS);
      ctx.quadraticCurveTo(cx + 22, 120, cx - 12, 190);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(254, 205, 211, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER IX · CONTAINMENT · BULKHEAD 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER IV: Polarity Laboratory — violet electromagnetic field coils, containment arches & suspended structures */
  private paintChamberBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#161229');
    wallGrad.addColorStop(0.5, '#1f193b');
    wallGrad.addColorStop(1, '#120e22');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Sweeping central violet electromagnetic aura
    const centerGlow = ctx.createRadialGradient(
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      20,
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      460
    );
    centerGlow.addColorStop(0, 'rgba(167, 139, 250, 0.26)');
    centerGlow.addColorStop(0.5, 'rgba(99, 102, 241, 0.10)');
    centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Sweeping gothic-industrial parabolic containment arches
    for (const ax of [320, 640, 960]) {
      ctx.strokeStyle = 'rgba(15, 11, 34, 0.85)';
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.ellipse(ax, ARENA_HEIGHT - 20, 220, 560, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(167, 139, 250, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(ax, ARENA_HEIGHT - 20, 220, 560, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    // Center suspended gyroscopic field generator rings
    ctx.save();
    ctx.translate(ARENA_WIDTH / 2, ARENA_HEIGHT / 2);
    for (const [rx, ry, rot, col] of [
      [185, 185, 0, 'rgba(167, 139, 250, 0.22)'],
      [255, 110, -0.35, 'rgba(34, 211, 238, 0.18)'],
      [255, 110, 0.35, 'rgba(196, 181, 253, 0.18)'],
      [115, 115, 0, 'rgba(167, 139, 250, 0.32)'],
    ] as Array<[number, number, number, string]>) {
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(196, 181, 253, 0.26)';
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Towering electromagnetic field coils flanking both sides
    for (const cx of [140, 340, 940, 1140]) {
      // Heavy iron core pylon
      ctx.fillStyle = '#181433';
      ctx.fillRect(cx - 18, WALL_THICKNESS, 36, ARENA_HEIGHT - WALL_THICKNESS * 2);
      ctx.fillStyle = 'rgba(167, 139, 250, 0.14)';
      ctx.fillRect(cx - 16, WALL_THICKNESS, 4, ARENA_HEIGHT - WALL_THICKNESS * 2);

      // Stacked toroidal copper/violet induction rings
      for (let cy = 96; cy < ARENA_HEIGHT - 80; cy += 48) {
        ctx.fillStyle = '#2d225c';
        roundRectPath(ctx, cx - 32, cy, 64, 14, 5);
        ctx.fill();
        ctx.fillStyle = cy % 96 === 0 ? 'rgba(192, 132, 252, 0.42)' : 'rgba(56, 189, 248, 0.28)';
        ctx.fillRect(cx - 26, cy + 5, 52, 4);
      }
    }

    // Braided catenary energy cables arcing overhead
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(140, 120);
    ctx.quadraticCurveTo(ARENA_WIDTH / 2, 230, 1140, 120);
    ctx.moveTo(340, 100);
    ctx.quadraticCurveTo(ARENA_WIDTH / 2, 190, 940, 100);
    ctx.stroke();

    ctx.fillStyle = 'rgba(221, 214, 254, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER IV · POLARITY LAB · COIL 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER VIII: Orbital Observatory — panoramic reinforced viewport, distant planet & crisp starfield */
  private paintOrbitalBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    // Deep space exterior behind full-width armored observation deck
    const spaceGrad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    spaceGrad.addColorStop(0, '#070d18');
    spaceGrad.addColorStop(0.55, '#0c1729');
    spaceGrad.addColorStop(1, '#101f33');
    ctx.fillStyle = spaceGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Deterministic crisp starfield
    for (let i = 0; i < 110; i++) {
      const sx = ((i * 197.3) % (ARENA_WIDTH - 40)) + 20;
      const sy = ((i * 131.7) % 460) + 30;
      const r = i % 9 === 0 ? 2 : i % 3 === 0 ? 1.4 : 1;
      ctx.fillStyle =
        i % 7 === 0 ? 'rgba(186, 230, 253, 0.72)' : 'rgba(226, 232, 240, 0.5)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweeping illuminated distant planet limb rising behind the station viewport
    const planetCx = 780;
    const planetCy = 1040;
    const planetR = 720;

    // Atmosphere outer rim bloom
    const atmo = ctx.createRadialGradient(
      planetCx,
      planetCy,
      planetR - 20,
      planetCx,
      planetCy,
      planetR + 75
    );
    atmo.addColorStop(0, 'rgba(96, 165, 250, 0.42)');
    atmo.addColorStop(0.4, 'rgba(56, 189, 248, 0.16)');
    atmo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(planetCx, planetCy, planetR + 75, 0, Math.PI * 2);
    ctx.fill();

    // Planet disk
    const planetGrad = ctx.createRadialGradient(
      planetCx - 200,
      planetCy - 600,
      60,
      planetCx,
      planetCy,
      planetR
    );
    planetGrad.addColorStop(0, '#3b82f6');
    planetGrad.addColorStop(0.28, '#1d4ed8');
    planetGrad.addColorStop(0.6, '#0f2547');
    planetGrad.addColorStop(1, '#050b18');
    ctx.fillStyle = planetGrad;
    ctx.beginPath();
    ctx.arc(planetCx, planetCy, planetR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp illuminated orbital ring slicing diagonally across view
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(planetCx - 20, 410, 560, 72, -0.14, Math.PI * 1.05, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();

    // Reinforced titanium station upper/lower framing decks & angled truss ribs
    ctx.fillStyle = '#152236';
    ctx.fillRect(0, WALL_THICKNESS, ARENA_WIDTH, 76);
    ctx.fillRect(0, ARENA_HEIGHT - WALL_THICKNESS - 96, ARENA_WIDTH, 96);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(0, WALL_THICKNESS + 74, ARENA_WIDTH, 2);
    ctx.fillRect(0, ARENA_HEIGHT - WALL_THICKNESS - 96, ARENA_WIDTH, 2);

    // Massive angled viewport bulkhead ribs dividing the panoramic window
    for (const rx of [256, 512, 768, 1024]) {
      ctx.fillStyle = '#121d2f';
      ctx.beginPath();
      ctx.moveTo(rx - 18, WALL_THICKNESS);
      ctx.lineTo(rx + 18, WALL_THICKNESS);
      ctx.lineTo(rx + 32, ARENA_HEIGHT - WALL_THICKNESS);
      ctx.lineTo(rx - 32, ARENA_HEIGHT - WALL_THICKNESS);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Overhead station cool blue-white light strip
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.fillRect(rx - 10, WALL_THICKNESS + 24, 20, 5);
    }

    // Subtle structural steel X-trusses inside lower apron
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 2;
    for (let x = 40; x < ARENA_WIDTH - 40; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA_HEIGHT - WALL_THICKNESS - 92);
      ctx.lineTo(x + 120, ARENA_HEIGHT - WALL_THICKNESS - 6);
      ctx.moveTo(x + 120, ARENA_HEIGHT - WALL_THICKNESS - 92);
      ctx.lineTo(x, ARENA_HEIGHT - WALL_THICKNESS - 6);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER VIII · ORBITAL · DECK 0${variant + 1}`, 54, 64);
  }

  /** CHAPTER X: Singularity Core — fractured structures, unstable reactor orb & containment rings */
  private paintCoreBackdrop(ctx: CanvasRenderingContext2D, variant: number): void {
    const wallGrad = ctx.createLinearGradient(0, WALL_THICKNESS, 0, ARENA_HEIGHT - WALL_THICKNESS);
    wallGrad.addColorStop(0, '#160b21');
    wallGrad.addColorStop(0.5, '#221030');
    wallGrad.addColorStop(1, '#100818');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Emergency crimson side washes
    const leftAlert = ctx.createRadialGradient(80, ARENA_HEIGHT / 2, 20, 80, ARENA_HEIGHT / 2, 340);
    leftAlert.addColorStop(0, 'rgba(244, 63, 94, 0.18)');
    leftAlert.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = leftAlert;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    const rightAlert = ctx.createRadialGradient(ARENA_WIDTH - 80, ARENA_HEIGHT / 2, 20, ARENA_WIDTH - 80, ARENA_HEIGHT / 2, 340);
    rightAlert.addColorStop(0, 'rgba(244, 63, 94, 0.18)');
    rightAlert.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rightAlert;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Massive unstable singularity reactor behind fractured containment halo
    const cx = ARENA_WIDTH / 2;
    const cy = ARENA_HEIGHT / 2;
    const reactorBloom = ctx.createRadialGradient(cx, cy, 42, cx, cy, 340);
    reactorBloom.addColorStop(0, 'rgba(192, 132, 252, 0.42)');
    reactorBloom.addColorStop(0.32, 'rgba(34, 211, 238, 0.22)');
    reactorBloom.addColorStop(0.65, 'rgba(244, 63, 94, 0.10)');
    reactorBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = reactorBloom;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Warped accretion arcs
    ctx.save();
    ctx.translate(cx, cy);
    for (const [rx, ry, rot, col, width] of [
      [250, 74, -0.22, 'rgba(244, 63, 94, 0.36)', 6],
      [220, 62, 0.18, 'rgba(34, 211, 238, 0.36)', 5],
      [180, 180, 0, 'rgba(196, 181, 253, 0.24)', 10],
    ] as Array<[number, number, number, string, number]>) {
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.setLineDash(width === 10 ? [34, 22] : []);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);

    // Dark event-horizon core sphere
    ctx.fillStyle = '#07030c';
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Tilted fractured blast pillars flanking the core
    const shards: Array<[number, number, number, number, number]> = [
      [165, 90, 56, 260, -0.14],
      [210, 420, 62, 230, 0.12],
      [1060, 80, 54, 280, 0.15],
      [1020, 410, 60, 240, -0.11],
      [410, 140, 32, 82, 0.42],
      [850, 500, 38, 70, -0.38],
    ];
    for (const [sx, sy, sw, sh, ang] of shards) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.fillStyle = '#140b20';
      ctx.fillRect(-sw / 2, 0, sw, sh);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-sw / 2, 0, sw, sh);
      // Glowing emergency crack strip
      ctx.fillStyle = 'rgba(251, 113, 133, 0.22)';
      ctx.fillRect(-4, 16, 8, sh - 32);
      ctx.restore();
    }

    // Wall emergency beacon bezels
    for (const bx of [76, ARENA_WIDTH - 96]) {
      for (const by of [180, 460]) {
        ctx.fillStyle = '#1c0c1f';
        roundRectPath(ctx, bx, by, 20, 56, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(251, 113, 133, 0.52)';
        roundRectPath(ctx, bx + 5, by + 10, 10, 36, 3);
        ctx.fill();
      }
    }

    ctx.fillStyle = 'rgba(254, 205, 211, 0.2)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`CHAPTER X · CORE · BAY 0${variant + 1}`, 54, 64);
  }

  /** Lightweight animated environmental details unique to each chapter (low draw cost) */
  private drawAnimatedChapterProps(
    ctx: CanvasRenderingContext2D,
    sectorKey: SectorKey,
    variant: number,
    time: number
  ): void {
    ctx.save();
    if (sectorKey === 'lab') {
      // Subtle scanning oscilloscope line in high observation bay
      const bayX = variant === 1 ? 150 : variant === 2 ? 930 : 540;
      const bayY = 128;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 28; i++) {
        const px = bayX + i * 7;
        const py = bayY + Math.sin(time * 3.8 + i * 0.45) * (i % 6 === 0 ? 9 : 3);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      // Quiet blinking status LED on structural bulkhead
      const blink = 0.3 + 0.55 * Math.max(0, Math.sin(time * 2.4 + variant));
      ctx.fillStyle = `rgba(250, 204, 21, ${blink})`;
      ctx.beginPath();
      ctx.arc(variant === 0 ? 114 : 1166, 178, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (sectorKey === 'reactor') {
      // Slowly spinning distant industrial cooling turbine behind chamber grating
      const fx = variant === 1 ? 320 : variant === 2 ? 960 : 640;
      const fy = 330;
      ctx.translate(fx, fy);
      ctx.rotate(time * 0.35);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.lineWidth = 16;
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(132, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 144, 0, Math.PI * 2);
      ctx.stroke();
    } else if (sectorKey === 'power') {
      // Pulsing server/capacitor bank LEDs
      for (let i = 0; i < 6; i++) {
        const px = 190 + ((i * 185 + variant * 60) % 900);
        const on = Math.sin(time * (2.6 + i * 0.4) + i * 1.7) > 0;
        ctx.fillStyle = on ? 'rgba(52, 211, 153, 0.55)' : 'rgba(16, 185, 129, 0.12)';
        ctx.fillRect(px, 210 + (i % 2) * 140, 10, 4);
      }
    } else if (sectorKey === 'polarity') {
      // Slowly breathing polarity calibration ring
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.6);
      ctx.strokeStyle = `rgba(167, 139, 250, ${0.12 + pulse * 0.12})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -time * 18;
      ctx.beginPath();
      ctx.arc(ARENA_WIDTH / 2 + (variant - 1) * 180, ARENA_HEIGHT / 2, 165, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (sectorKey === 'assembly') {
      // Gentle gantry beacon pulse
      const bx = 260 + variant * 320;
      const pulse = 0.25 + 0.55 * Math.abs(Math.sin(time * 2.2));
      ctx.fillStyle = `rgba(251, 146, 60, ${pulse})`;
      ctx.beginPath();
      ctx.arc(bx, 118, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (sectorKey === 'foundry') {
      // Rising sparse molten embers
      ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
      for (let i = 0; i < 8; i++) {
        const ex = 110 + ((i * 151 + variant * 43) % 1060);
        const ey = ARENA_HEIGHT - 46 - ((time * (28 + (i % 3) * 14) + i * 97) % 580);
        ctx.fillRect(ex + Math.sin(time * 1.8 + i) * 8, ey, 3, 3);
      }
    } else if (sectorKey === 'quantum') {
      // Subtle counter-drifting transit phase arcs
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.16)';
      ctx.lineWidth = 2;
      ctx.setLineDash([24, 28]);
      ctx.lineDashOffset = time * 24;
      ctx.beginPath();
      ctx.ellipse(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 290, 140, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (sectorKey === 'orbital') {
      // Softly twinkling distant orbital stars
      for (let i = 0; i < 8; i++) {
        const sx = 120 + ((i * 143 + variant * 71) % 1040);
        const sy = 100 + ((i * 67) % 340);
        const a = 0.25 + 0.5 * Math.abs(Math.sin(time * 1.7 + i * 2.1));
        ctx.fillStyle = `rgba(224, 242, 254, ${a})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sectorKey === 'containment') {
      // Slow sweeping low-contrast warning light band
      const sweep = ((time * 160) % (ARENA_WIDTH + 240)) - 120;
      const g = ctx.createLinearGradient(sweep - 70, 0, sweep + 70, 0);
      g.addColorStop(0, 'rgba(244, 63, 94, 0)');
      g.addColorStop(0.5, 'rgba(244, 63, 94, 0.08)');
      g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sweep - 70, WALL_THICKNESS, 140, ARENA_HEIGHT - WALL_THICKNESS * 2);
    } else if (sectorKey === 'core') {
      // Slow pulsing core ring shimmer
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.1);
      ctx.strokeStyle = `rgba(196, 181, 253, ${0.14 + pulse * 0.14})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 128 + pulse * 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { level, time, shakeX, shakeY } = state;
    const quality = state.quality ?? QUALITY_PRESETS.high;
    this.ensureGlowSprites();
    ctx.save();

    // Apply micro screen shake during slams/explosions
    ctx.translate(shakeX, shakeY);

    // 1. Pre-rendered facility chamber backdrop (distinct per chapter & 3 room variants)
    const sector = getSectorForLevel(level.id);
    const bg = this.ensureBackdrop(sector.key, level.accentHue ?? 'mixed', level.id % 3);
    ctx.drawImage(bg, 0, 0);

    // 1b. Lightweight animated chapter-specific background accents
    if (!state.reducedMotion && quality.animatedGlows) {
      this.drawAnimatedChapterProps(ctx, sector.key, level.id % 3, time);
    }

    // 2. Subtle animated light motes & non-hue gravity direction cues
    if (quality.dustCount > 0) {
      this.drawAmbientFX(ctx, time, state.player.gravity, state.reducedMotion, Math.min(24, quality.dustCount));
    }
    this.drawGravityCues(ctx, time, state.player.gravity, state.reducedMotion);

    // 3. Moving platform guide tracks (drawn behind platforms)
    for (const mp of state.movingPlatforms) {
      this.drawMovingTrack(ctx, mp);
    }

    // 4. Falling hazard rails & shafts
    for (const fh of state.fallingHazards) {
      this.drawFallingRail(ctx, fh);
    }

    // 5. Compact non-obstructing diegetic onboarding hints (auto-hide after repeated attempts or once passed!)
    if (state.showHints && !state.isBackgroundDemo && level.hints?.length) {
      this.drawHints(
        ctx,
        level,
        time,
        Boolean(state.isTouchDevice),
        state.player.x,
        state.deaths ?? 0
      );
    }

    // 6. Exit portal archway
    this.drawExitPortal(ctx, level.exit, time, quality.animatedGlows);

    // 7. Cached static metallic glowing platforms & outer walls
    const platLayer = this.ensurePlatformLayer(level, sector.key);
    ctx.drawImage(platLayer, 0, 0);
    if (quality.animatedGlows) {
      for (const plat of level.platforms) {
        if (plat.hintArrow) {
          this.drawPlatformHintArrow(ctx, plat, time);
        }
      }
    }

    // 8. Moving platforms
    for (const mp of state.movingPlatforms) {
      this.drawMovingPlatform(ctx, mp, time, quality.animatedGlows);
    }

    // 8a. Localized gravity zones (rendered behind gates/player for clear readability)
    if (state.mechanics && state.mechanics.gravityZones.length > 0) {
      for (const z of state.mechanics.gravityZones) {
        this.drawGravityZone(ctx, z, time);
      }
    }

    // 8b. Signal wires, pressure switches, mechanical doors, polarity gates, portals & checkpoints
    if (state.mechanics) {
      this.drawSwitchWires(ctx, state.mechanics.pressureSwitches, state.mechanics.mechanicalDoors, time);
      for (const sw of state.mechanics.pressureSwitches) {
        this.drawPressureSwitch(ctx, sw);
      }
      for (const door of state.mechanics.mechanicalDoors) {
        this.drawMechanicalDoor(ctx, door);
      }
      for (const gate of state.mechanics.polarityGates) {
        this.drawPolarityGate(ctx, gate, time);
      }
      for (const cp of state.mechanics.checkpoints) {
        this.drawCheckpoint(ctx, cp, time);
      }
      for (const portal of state.mechanics.portals) {
        this.drawPortal(ctx, portal, time);
      }
    }

    // 9. Energy barriers
    for (const b of state.barriers) {
      this.drawBarrier(ctx, b, time);
    }

    // 10. Stationary spikes
    if (level.spikes) {
      for (const s of level.spikes) {
        this.drawSpikes(ctx, s, time);
      }
    }

    // 11. Timed laser barriers
    for (const las of state.lasers) {
      this.drawLaser(ctx, las, time);
    }

    // 12. Falling crush hazards
    for (const fh of state.fallingHazards) {
      this.drawFallingHazard(ctx, fh);
    }

    // 13. Floating animated energy crystals & Phase 03 recharge stations / gravity crates
    if (state.mechanics) {
      for (const st of state.mechanics.rechargeStations) {
        this.drawRechargeStation(ctx, st, time);
      }
      for (const crate of state.mechanics.gravityCrates) {
        this.drawGravityCrate(ctx, crate, state.player.gravity);
      }
    }
    for (const c of state.crystals) {
      if (!c.collected) {
        this.drawCrystal(ctx, c, time, quality.animatedGlows);
      }
    }

    // 14. Player robot trail, spawn ring & character
    if (quality.trailLength > 0 && state.player.trail.length > 0) {
      this.drawPlayerTrail(ctx, state.player);
    }
    if (state.respawnFlash > 0 && !state.player.dead) {
      this.drawRespawnRing(ctx, state.player, state.respawnFlash);
    }
    if (!state.player.dead) {
      this.drawRobot(
        ctx,
        state.player,
        time,
        state.reducedMotion,
        quality.animatedGlows,
        state.skin ?? 'standard'
      );
    }

    // 15. Particles & crisp floating feedback popups
    this.drawParticles(ctx, state.particles);
    this.drawFloatingTexts(ctx, state.floatingTexts);

    ctx.restore();
  }

  private drawAmbientFX(
    ctx: CanvasRenderingContext2D,
    time: number,
    gravity: GravityDir,
    reducedMotion: boolean,
    maxCount: number
  ): void {
    // Soft moving vertical gravity field motes
    const dir = reducedMotion ? 0 : gravity;
    const count = Math.min(DUST_MOTES.length, maxCount);
    ctx.save();
    for (let i = 0; i < count; i++) {
      const m = DUST_MOTES[i];
      const yRange = ARENA_HEIGHT - WALL_THICKNESS * 2;
      const offset = ((m.y + time * m.speedY * dir) % yRange + yRange) % yRange;
      const py = WALL_THICKNESS + offset;
      const pulse = reducedMotion ? 0.75 : 0.7 + 0.3 * Math.sin(time * 2.2 + i);
      ctx.globalAlpha = m.alpha * pulse;
      ctx.fillStyle =
        m.hue === 'cyan' ? '#22d3ee' : m.hue === 'violet' ? '#a78bfa' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(m.x, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Non-color-only gravity direction cues: subtle sliding chevrons along inner
   * side bulkheads and active dashed rim line along the attracting floor/ceiling.
   */
  private drawGravityCues(
    ctx: CanvasRenderingContext2D,
    time: number,
    gravity: GravityDir,
    reducedMotion: boolean
  ): void {
    ctx.save();
    const isDown = gravity === 1;
    const strokeCol = isDown ? 'rgba(224, 242, 254, 0.32)' : 'rgba(237, 233, 254, 0.32)';
    const drift = reducedMotion ? 0 : ((time * 36) % 72) * gravity;
    const chevronSpacing = 72;

    // Sliding side bulkhead chevrons (shape indicates direction without relying on hue)
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const sideX of [WALL_THICKNESS + 14, ARENA_WIDTH - WALL_THICKNESS - 14]) {
      for (let baseY = WALL_THICKNESS + 36; baseY < ARENA_HEIGHT - WALL_THICKNESS - 20; baseY += chevronSpacing) {
        const yRange = ARENA_HEIGHT - WALL_THICKNESS * 2;
        const cy = WALL_THICKNESS + (((baseY - WALL_THICKNESS + drift) % yRange) + yRange) % yRange;
        if (cy < WALL_THICKNESS + 12 || cy > ARENA_HEIGHT - WALL_THICKNESS - 12) continue;
        ctx.beginPath();
        ctx.moveTo(sideX - 5, cy - 3 * gravity);
        ctx.lineTo(sideX, cy + 3 * gravity);
        ctx.lineTo(sideX + 5, cy - 3 * gravity);
        ctx.stroke();
      }
    }

    // Highlight active attracting edge (floor when DOWN, ceiling when UP) with dashed magnetic ticks
    const activeY = isDown ? ARENA_HEIGHT - WALL_THICKNESS - 2 : WALL_THICKNESS + 2;
    ctx.strokeStyle = isDown ? 'rgba(165, 243, 252, 0.55)' : 'rgba(221, 214, 254, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.lineDashOffset = reducedMotion ? 0 : -time * 24 * gravity;
    ctx.beginPath();
    ctx.moveTo(WALL_THICKNESS, activeY);
    ctx.lineTo(ARENA_WIDTH - WALL_THICKNESS, activeY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawHints(
    ctx: CanvasRenderingContext2D,
    level: LevelDef,
    time: number,
    isTouchDevice: boolean,
    playerX = 0,
    deaths = 0
  ): void {
    if (!level.hints) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const drawChip = (
      cx: number,
      cy: number,
      keys: string[],
      caption: string,
      accent: string,
      alpha = 1
    ) => {
      if (alpha <= 0.04) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
      const keyWidths = keys.map((k) => Math.max(22, ctx.measureText(k).width + 11));
      const keysW = keyWidths.reduce((s, w) => s + w, 0) + Math.max(0, keys.length - 1) * 4;
      ctx.font = '600 12.5px system-ui, -apple-system, sans-serif';
      const capW = caption ? ctx.measureText(caption).width : 0;
      const bw = keysW + (capW ? capW + 9 : 0) + 18;
      const bh = 30;
      const bx = Math.max(
        WALL_THICKNESS + 10,
        Math.min(ARENA_WIDTH - WALL_THICKNESS - bw - 10, cx - bw / 2)
      );
      const by = Math.max(WALL_THICKNESS + 44, Math.min(ARENA_HEIGHT - WALL_THICKNESS - bh - 12, cy - bh / 2));

      ctx.fillStyle = 'rgba(10, 16, 28, 0.78)';
      roundRectPath(ctx, bx, by, bw, bh, 7);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      let kx = bx + 9;
      ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
      for (let i = 0; i < keys.length; i++) {
        const kw = keyWidths[i];
        ctx.fillStyle = 'rgba(30, 41, 59, 0.94)';
        roundRectPath(ctx, kx, by + 5, kw, 20, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(keys[i], kx + kw / 2, by + 15.5);
        kx += kw + 4;
      }

      if (caption) {
        ctx.font = '600 12.5px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(caption, kx + 5, by + bh / 2 + 0.5);
        ctx.textAlign = 'center';
      }
      ctx.restore();
    };

    for (const h of level.hints) {
      // Auto-hide hazard/crusher instructions after first retry or once the player passes them
      if (h.kind === 'hazard' && (deaths >= 1 || playerX > h.x + 210)) continue;
      if (h.kind === 'move' && playerX > 360) continue;

      const floatY = Math.sin(time * 2.4 + h.x * 0.01) * 2;
      const distFade =
        h.kind === 'flip' && level.id === 1 && playerX > 650
          ? 0.35
          : h.kind === 'hazard' && playerX > h.x + 120
          ? Math.max(0.2, 1 - (playerX - (h.x + 120)) / 90)
          : 0.95;

      if (h.kind === 'move') {
        if (isTouchDevice) {
          drawChip(h.x, h.y + floatY, ['◄', '►'], 'Move', 'rgba(56, 189, 248, 0.52)', distFade);
        } else {
          drawChip(h.x, h.y + floatY, ['A', 'D'], 'Move', 'rgba(56, 189, 248, 0.52)', distFade);
        }
      } else if (h.kind === 'flip') {
        if (isTouchDevice) {
          drawChip(
            h.x,
            h.y + floatY,
            ['▲ FLIP'],
            level.id === 1 ? 'Flip' : 'Flip up',
            'rgba(167, 139, 250, 0.58)',
            distFade
          );
        } else {
          drawChip(
            h.x,
            h.y + floatY,
            ['SPACE'],
            level.id === 1 ? 'Flip' : 'Flip up',
            'rgba(167, 139, 250, 0.58)',
            distFade
          );
        }
      } else if (h.kind === 'portal') {
        drawChip(h.x, h.y + floatY, ['EXIT'], '', 'rgba(52, 211, 153, 0.68)', 0.9);
      } else {
        drawChip(h.x, h.y + floatY, ['!'], h.text, 'rgba(251, 191, 36, 0.62)', distFade);
      }
    }
    ctx.restore();
  }

  private drawPlatform(
    ctx: CanvasRenderingContext2D,
    p: PlatformDef,
    sectorKey: SectorKey = 'lab'
  ): void {
    const tone = p.tone ?? 'neutral';
    const isOuter = p.id?.startsWith('wall-');

    // Grounded industrial composite steel palettes across all 10 chapters
    const steel: Record<SectorKey, { top: string; mid: string; bot: string; hi: string; seam: string }> = {
      lab: { top: '#41556e', mid: '#29394d', bot: '#182330', hi: '#7390b2', seam: '#0f1722' },
      reactor: { top: '#523b31', mid: '#36251f', bot: '#1f1511', hi: '#8c6655', seam: '#120b09' },
      power: { top: '#31524a', mid: '#1f3732', bot: '#12211e', hi: '#5a8f82', seam: '#0a1412' },
      polarity: { top: '#453b6e', mid: '#2c254a', bot: '#19142b', hi: '#7465b0', seam: '#0f0c1c' },
      assembly: { top: '#505766', mid: '#343945', bot: '#1f232b', hi: '#858fa6', seam: '#12151a' },
      foundry: { top: '#593628', mid: '#3b2218', bot: '#21130d', hi: '#945b44', seam: '#140a07' },
      quantum: { top: '#2b5061', mid: '#1b3542', bot: '#102029', hi: '#5089a3', seam: '#09131a' },
      orbital: { top: '#3e516b', mid: '#273547', bot: '#161f2b', hi: '#6d87ab', seam: '#0e141d' },
      containment: { top: '#592e3b', mid: '#3b1d26', bot: '#211015', hi: '#945064', seam: '#14090d' },
      core: { top: '#473059', mid: '#2e1e3b', bot: '#1a1124', hi: '#7a5596', seam: '#0e0814' },
    };
    const st = steel[sectorKey] ?? steel.lab;
    const isVerticalPillar = !isOuter && p.h >= 90 && p.w <= 96;

    // 1. Grounding 2.5D drop shadow behind floating decks
    if (!isOuter) {
      ctx.fillStyle = 'rgba(3, 6, 12, 0.52)';
      roundRectPath(ctx, p.x + 3, p.y + 6, p.w, p.h, 4);
      ctx.fill();
    }

    // 2. Layered brushed composite chassis gradient
    const grad = isVerticalPillar
      ? ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y)
      : ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    if (isOuter) {
      grad.addColorStop(0, st.mid);
      grad.addColorStop(1, st.seam);
    } else if (tone === 'violet') {
      grad.addColorStop(0, '#4c3d78');
      grad.addColorStop(0.5, '#2b2247');
      grad.addColorStop(1, '#171129');
    } else if (tone === 'cyan') {
      grad.addColorStop(0, '#3a5975');
      grad.addColorStop(0.5, '#22364a');
      grad.addColorStop(1, '#131f2e');
    } else {
      grad.addColorStop(0, st.top);
      grad.addColorStop(0.45, st.mid);
      grad.addColorStop(1, st.bot);
    }

    ctx.fillStyle = grad;
    if (isOuter) {
      ctx.fillRect(p.x, p.y, p.w, p.h);
    } else {
      roundRectPath(ctx, p.x, p.y, p.w, p.h, 4);
      ctx.fill();
    }

    const topStrip = '#22d3ee';
    const botStrip = tone === 'violet' ? '#a78bfa' : sectorKey === 'reactor' || sectorKey === 'foundry' ? '#f59e0b' : '#a78bfa';

    ctx.save();
    if (isOuter) {
      // Heavy bolted perimeter bulkhead plating
      ctx.strokeStyle = 'rgba(2, 6, 14, 0.6)';
      ctx.lineWidth = 2;
      if (p.id === 'wall-bottom' || p.id === 'wall-top') {
        for (let sx = 64; sx < p.w; sx += 64) {
          ctx.beginPath();
          ctx.moveTo(sx, p.y);
          ctx.lineTo(sx, p.y + p.h);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.fillRect(sx + 1, p.y + 3, 2, p.h - 6);
          ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
          ctx.fillRect(sx - 9, p.y + p.h / 2 - 2, 3, 3);
          ctx.fillRect(sx + 6, p.y + p.h / 2 - 2, 3, 3);
        }
        if (p.id === 'wall-bottom') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, p.y, p.w, 8);
          ctx.fillStyle = '#facc15';
          ctx.globalAlpha = 0.2;
          for (let hx = 16; hx < p.w; hx += 64) {
            ctx.fillRect(hx, p.y + 3, 24, 3);
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = topStrip;
          ctx.fillRect(0, p.y, p.w, 3);
          ctx.fillStyle = 'rgba(224, 242, 254, 0.5)';
          ctx.fillRect(0, p.y, p.w, 1);
        } else {
          ctx.fillStyle = '#171029';
          ctx.fillRect(0, p.y + p.h - 8, p.w, 8);
          ctx.fillStyle = botStrip;
          ctx.fillRect(0, p.y + p.h - 3, p.w, 3);
          ctx.fillStyle = 'rgba(237, 233, 254, 0.45)';
          ctx.fillRect(0, p.y + p.h - 1, p.w, 1);
        }
      } else {
        for (let sy = p.y + 64; sy < p.y + p.h; sy += 64) {
          ctx.beginPath();
          ctx.moveTo(p.x, sy);
          ctx.lineTo(p.x + p.w, sy);
          ctx.stroke();
          ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
          ctx.fillRect(p.x + p.w / 2 - 2, sy - 9, 4, 3);
        }
        const rimX = p.id === 'wall-left' ? p.x + p.w - 4 : p.x;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(rimX, p.y, 4, p.h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(p.id === 'wall-left' ? p.x + p.w - 1 : p.x, p.y, 1, p.h);
      }
    } else {
      // Recessed dark steel armor face for genuine 2.5D thickness
      const inset = 5;
      if (p.w > 22 && p.h > 20) {
        ctx.fillStyle = 'rgba(8, 12, 20, 0.42)';
        roundRectPath(ctx, p.x + inset, p.y + inset, p.w - inset * 2, p.h - inset * 2, 2.5);
        ctx.fill();
      }

      // Exposed diagonal structural truss webbing inside tall columns / heavy blocks
      if (isVerticalPillar || (p.w >= 90 && p.h >= 72)) {
        ctx.save();
        roundRectPath(ctx, p.x + 6, p.y + 6, p.w - 12, p.h - 12, 2);
        ctx.clip();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 3;
        const cell = isVerticalPillar ? Math.max(30, p.w - 12) : 58;
        for (let y = p.y + 6; y < p.y + p.h; y += cell) {
          ctx.beginPath();
          ctx.moveTo(p.x + 6, y);
          ctx.lineTo(p.x + p.w - 6, y + cell);
          ctx.moveTo(p.x + p.w - 6, y);
          ctx.lineTo(p.x + 6, y + cell);
          ctx.stroke();
        }
        // Subtle hazard caution band near base of tall ground blocks
        if (p.h >= 120) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
          for (let sx = -16; sx < p.w + 16; sx += 16) {
            ctx.beginPath();
            ctx.moveTo(p.x + sx, p.y + p.h - 8);
            ctx.lineTo(p.x + sx + 8, p.y + p.h - 8);
            ctx.lineTo(p.x + sx + 14, p.y + p.h - 18);
            ctx.lineTo(p.x + sx + 6, p.y + p.h - 18);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      } else if (p.w >= 92) {
        // Segmented heavy modular deck seams + recessed warning stripe
        const segs = Math.max(2, Math.floor(p.w / 62));
        const segW = p.w / segs;
        for (let i = 1; i < segs; i++) {
          const jx = p.x + segW * i;
          ctx.strokeStyle = 'rgba(6, 10, 18, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(jx, p.y + 4);
          ctx.lineTo(jx, p.y + p.h - 4);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(jx + 1.5, p.y + 4);
          ctx.lineTo(jx + 1.5, p.y + p.h - 4);
          ctx.stroke();
        }
      }

      // Lower 2.5D bevel face shadow & warm top-left chamfer highlight
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(p.x + 2, p.y + p.h - 5, Math.max(0, p.w - 4), 5);
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.34)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(p.x + 2, p.y + p.h - 2);
      ctx.lineTo(p.x + 2, p.y + 2);
      ctx.lineTo(p.x + p.w - 2, p.y + 2);
      ctx.stroke();

      // Exact collision border rim
      ctx.strokeStyle = '#090e17';
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1, 4);
      ctx.stroke();

      // High-contrast top magnetic grip rail (exact DOWN walkable surface)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(p.x + 2, p.y, Math.max(0, p.w - 4), 5);
      ctx.fillStyle = topStrip;
      ctx.fillRect(p.x + 4, p.y + 0.75, Math.max(0, p.w - 8), 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fillRect(p.x + 6, p.y + 0.75, Math.max(0, p.w - 12), 1);

      // High-contrast bottom magnetic grip rail (exact UP walkable surface)
      ctx.fillStyle = botStrip;
      ctx.fillRect(p.x + 5, p.y + p.h - 3.2, Math.max(0, p.w - 10), 2.5);

      // Corner structural rivets / bolts
      if (p.w >= 40 && p.h >= 22) {
        const bx1 = p.x + 8;
        const bx2 = p.x + p.w - 8;
        const by1 = p.y + Math.min(9.5, p.h / 2);
        const by2 = p.y + p.h - Math.min(9.5, p.h / 2);
        for (const [bx, by] of [
          [bx1, by1],
          [bx2, by1],
          [bx1, by2],
          [bx2, by2],
        ]) {
          ctx.fillStyle = '#090f1a';
          ctx.beginPath();
          ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(226, 232, 240, 0.5)';
          ctx.beginPath();
          ctx.arc(bx - 0.5, by - 0.5, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  private drawPlatformHintArrow(ctx: CanvasRenderingContext2D, p: PlatformDef, time: number): void {
    if (!p.hintArrow) return;
    const dir = p.hintArrow === 'up' ? -1 : 1;
    const cx = p.x + p.w / 2;
    const baseY = p.hintArrow === 'up' ? p.y - 16 : p.y + p.h + 16;
    const pulse = 0.55 + 0.4 * Math.sin(time * 4.5);
    const drift = Math.sin(time * 4.5) * 4 * dir;

    ctx.save();
    ctx.strokeStyle = p.hintArrow === 'up' ? '#a78bfa' : '#22d3ee';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = pulse;

    for (let i = 0; i < 2; i++) {
      const oy = baseY + drift + i * 10 * dir;
      ctx.beginPath();
      ctx.moveTo(cx - 10, oy - 5 * dir);
      ctx.lineTo(cx, oy + 4 * dir);
      ctx.lineTo(cx + 10, oy - 5 * dir);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMovingTrack(ctx: CanvasRenderingContext2D, mp: MovingPlatformRuntime): void {
    const sx = mp.startX + mp.w / 2;
    const sy = mp.startY + mp.h / 2;
    const ex = mp.endX + mp.w / 2;
    const ey = mp.endY + mp.h / 2;
    const dist = Math.hypot(ex - sx, ey - sy);
    if (dist < 1) return;
    const nx = (-(ey - sy) / dist) * 5;
    const ny = ((ex - sx) / dist) * 5;

    ctx.save();
    // Twin parallel industrial steel rails
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx + nx, sy + ny);
    ctx.lineTo(ex + nx, ey + ny);
    ctx.moveTo(sx - nx, sy - ny);
    ctx.lineTo(ex - nx, ey - ny);
    ctx.stroke();

    // Cross-tie struts along rail
    const ties = Math.max(2, Math.floor(dist / 24));
    ctx.strokeStyle =
      mp.tone === 'cyan' ? 'rgba(34, 211, 238, 0.35)' : 'rgba(167, 139, 250, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 1; i < ties; i++) {
      const f = i / ties;
      const px = sx + (ex - sx) * f;
      const py = sy + (ey - sy) * f;
      ctx.beginPath();
      ctx.moveTo(px + nx * 1.1, py + ny * 1.1);
      ctx.lineTo(px - nx * 1.1, py - ny * 1.1);
      ctx.stroke();
    }

    // Bolted steel end anchor housings
    const accent = mp.tone === 'cyan' ? '#22d3ee' : '#a78bfa';
    for (const [ax, ay] of [
      [sx, sy],
      [ex, ey],
    ]) {
      ctx.fillStyle = '#1e293b';
      roundRectPath(ctx, ax - 8, ay - 8, 16, 16, 3);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(ax, ay, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMovingPlatform(
    ctx: CanvasRenderingContext2D,
    mp: MovingPlatformRuntime,
    time: number,
    animatedGlows: boolean
  ): void {
    const accent = mp.tone === 'cyan' ? '#22d3ee' : '#a78bfa';
    const horiz = Math.abs(mp.endX - mp.startX) >= Math.abs(mp.endY - mp.startY);

    ctx.save();
    // Subtle outer halo
    if (animatedGlows) {
      ctx.strokeStyle = mp.tone === 'cyan' ? 'rgba(34, 211, 238, 0.24)' : 'rgba(167, 139, 250, 0.24)';
      ctx.lineWidth = 5;
      roundRectPath(ctx, mp.x - 1, mp.y - 1, mp.w + 2, mp.h + 2, 6);
      ctx.stroke();
    }

    // Heavy motorized steel carriage body
    const grad = ctx.createLinearGradient(mp.x, mp.y, mp.x, mp.y + mp.h);
    grad.addColorStop(0, mp.tone === 'cyan' ? '#1f536e' : '#3d2a6b');
    grad.addColorStop(0.55, '#132036');
    grad.addColorStop(1, '#0b1220');
    ctx.fillStyle = grad;
    roundRectPath(ctx, mp.x, mp.y, mp.w, mp.h, 5);
    ctx.fill();

    // End bumper drive caps & small wheel bolts
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(mp.x + 2, mp.y + 3, 10, mp.h - 6);
    ctx.fillRect(mp.x + mp.w - 12, mp.y + 3, 10, mp.h - 6);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(mp.x + 4, mp.y + 6, 4, mp.h - 12);
    ctx.fillRect(mp.x + mp.w - 8, mp.y + 6, 4, mp.h - 12);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.75;
    roundRectPath(ctx, mp.x + 0.75, mp.y + 0.75, mp.w - 1.5, mp.h - 1.5, 5);
    ctx.stroke();

    // High-contrast top & bottom magnetic contact strips
    ctx.fillStyle = '#e0f2fe';
    ctx.globalAlpha = 0.75;
    ctx.fillRect(mp.x + 12, mp.y + 1, Math.max(0, mp.w - 24), 2);
    ctx.fillStyle = accent;
    ctx.fillRect(mp.x + 12, mp.y + mp.h - 3, Math.max(0, mp.w - 24), 2);

    // Animated directional indicator chevrons showing movement axis
    const pulse = 0.5 + 0.45 * Math.sin(time * 5.2);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cx = mp.x + mp.w / 2;
    const cy = mp.y + mp.h / 2;
    if (horiz) {
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 4);
      ctx.lineTo(cx - 16, cy);
      ctx.lineTo(cx - 10, cy + 4);
      ctx.moveTo(cx + 10, cy - 4);
      ctx.lineTo(cx + 16, cy);
      ctx.lineTo(cx + 10, cy + 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 2);
      ctx.lineTo(cx, cy - 6);
      ctx.lineTo(cx + 4, cy - 2);
      ctx.moveTo(cx - 4, cy + 2);
      ctx.lineTo(cx, cy + 6);
      ctx.lineTo(cx + 4, cy + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSpikes(ctx: CanvasRenderingContext2D, s: SpikeDef, time: number): void {
    const pulse = 0.8 + 0.2 * Math.sin(time * 4.5 + s.x * 0.02);
    const horizontal = s.dir === 'up' || s.dir === 'down';
    const count = Math.max(1, Math.round((horizontal ? s.w : s.h) / 28));
    const step = (horizontal ? s.w : s.h) / count;

    ctx.save();
    // Subtle dark recessed hazard bay behind teeth
    ctx.fillStyle = 'rgba(225, 29, 72, 0.12)';
    ctx.fillRect(s.x, s.y, s.w, s.h);

    // Heavy bolted retractable hazard flange with alternating yellow/charcoal caution stripes
    const drawFlange = (fx: number, fy: number, fw: number, fh: number, isHoriz: boolean) => {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(fx, fy, fw, fh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx, fy, fw, fh);
      ctx.clip();
      ctx.fillStyle = '#eab308';
      const span = isHoriz ? fw : fh;
      for (let d = -8; d < span + 10; d += 14) {
        if (isHoriz) {
          ctx.beginPath();
          ctx.moveTo(fx + d, fy + fh);
          ctx.lineTo(fx + d + 6, fy + fh);
          ctx.lineTo(fx + d + 11, fy);
          ctx.lineTo(fx + d + 5, fy);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(fx, fy + d);
          ctx.lineTo(fx + fw, fy + d + 5);
          ctx.lineTo(fx + fw, fy + d + 11);
          ctx.lineTo(fx, fy + d + 6);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(fx, fy, fw, fh);
    };

    if (s.dir === 'up') drawFlange(s.x - 1, s.y + s.h - 8, s.w + 2, 8, true);
    else if (s.dir === 'down') drawFlange(s.x - 1, s.y, s.w + 2, 8, true);
    else if (s.dir === 'left') drawFlange(s.x + s.w - 8, s.y - 1, 8, s.h + 2, false);
    else drawFlange(s.x, s.y - 1, 8, s.h + 2, false);

    // 3D double-faceted machined teeth (readable even in grayscale: bright left facet / dark right facet)
    for (let i = 0; i < count; i++) {
      let xTip = 0, yTip = 0, xL = 0, yL = 0, xR = 0, yR = 0, xM = 0, yM = 0;
      if (s.dir === 'up') {
        const bx = s.x + i * step;
        xTip = bx + step / 2; yTip = s.y + 1;
        xL = bx + 2; yL = s.y + s.h - 7;
        xR = bx + step - 2; yR = s.y + s.h - 7;
        xM = xTip; yM = yL;
      } else if (s.dir === 'down') {
        const bx = s.x + i * step;
        xTip = bx + step / 2; yTip = s.y + s.h - 1;
        xL = bx + 2; yL = s.y + 7;
        xR = bx + step - 2; yR = s.y + 7;
        xM = xTip; yM = yL;
      } else if (s.dir === 'left') {
        const by = s.y + i * step;
        xTip = s.x + 1; yTip = by + step / 2;
        xL = s.x + s.w - 7; yL = by + 2;
        xR = s.x + s.w - 7; yR = by + step - 2;
        xM = xL; yM = yTip;
      } else {
        const by = s.y + i * step;
        xTip = s.x + s.w - 1; yTip = by + step / 2;
        xL = s.x + 7; yL = by + 2;
        xR = s.x + 7; yR = by + step - 2;
        xM = xL; yM = yTip;
      }

      // Bright lit facet
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(xL, yL);
      ctx.lineTo(xTip, yTip);
      ctx.lineTo(xM, yM);
      ctx.closePath();
      ctx.fill();

      // Deep shadowed metallic crimson facet
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.moveTo(xM, yM);
      ctx.lineTo(xTip, yTip);
      ctx.lineTo(xR, yR);
      ctx.closePath();
      ctx.fill();

      // Razor silhouette outline + pulsing white tip glint
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xL, yL);
      ctx.lineTo(xTip, yTip);
      ctx.lineTo(xR, yR);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 241, 242, ${0.82 * pulse})`;
      ctx.beginPath();
      ctx.arc(xTip, yTip + (s.dir === 'up' ? 2 : s.dir === 'down' ? -2 : 0), 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLaser(ctx: CanvasRenderingContext2D, las: LaserRuntime, time: number): void {
    ctx.save();

    // Draw beam first behind mechanical emitters
    if (las.state === 'warn') {
      const flicker = 0.5 + 0.5 * Math.abs(Math.sin(time * 28));
      const grow = 2 + las.progress * 7;
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.22 + las.progress * 0.24})`;
      ctx.lineWidth = 10 + grow;
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(254, 240, 138, ${flicker})`;
      ctx.lineWidth = 2.8 + las.progress * 1.6;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -time * 56;
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (las.state === 'on') {
      const jitter = Math.sin(time * 55 + las.x1) * 1.2;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
      ctx.lineWidth = 20 + jitter;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();

      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 9 + jitter * 0.4;
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();

      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 9]);
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Industrial mounted emitter cannon housings with cooling fins & radial charge/cooldown arc
    const ringColor =
      las.state === 'on' ? '#f43f5e' : las.state === 'warn' ? '#fbbf24' : '#38bdf8';
    const angle = Math.atan2(las.y2 - las.y1, las.x2 - las.x1);

    for (const [ex, ey, dir] of [
      [las.x1, las.y1, angle],
      [las.x2, las.y2, angle + Math.PI],
    ] as Array<[number, number, number]>) {
      if (las.state === 'warn') {
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.8 - las.progress * 0.5})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ex, ey, 14 + las.progress * 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(dir);
      // Heavy bolted base housing
      ctx.fillStyle = '#1e293b';
      roundRectPath(ctx, -14, -12, 22, 24, 4);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Focusing lens nozzle barrel
      ctx.fillStyle = '#334155';
      ctx.fillRect(6, -6, 9, 12);
      ctx.fillStyle = ringColor;
      ctx.fillRect(13, -4, 3, 8);
      ctx.restore();

      // Clear radial charge / cooldown gauge ring centered on cannon
      ctx.fillStyle = '#090f1d';
      ctx.beginPath();
      ctx.arc(ex, ey, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 7.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(ex, ey, 7.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - las.progress));
      ctx.stroke();

      ctx.fillStyle = ringColor;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawFallingRail(ctx: CanvasRenderingContext2D, fh: FallingHazardRuntime): void {
    const cx = fh.originX + fh.w / 2;
    const minY = Math.min(fh.originY, fh.targetY) + fh.h / 2;
    const maxY = Math.max(fh.originY, fh.targetY) + fh.h / 2;
    const zoneTop = Math.min(fh.originY, fh.targetY);
    const zoneBot = Math.max(fh.originY + fh.h, fh.targetY + fh.h);
    const active = fh.state === 'warn' || fh.state === 'slam';

    ctx.save();
    // Always show subtle painted floor/ceiling target zone brackets so players read crusher lanes immediately
    const impactY = fh.dir === 'down' ? zoneBot - 3 : zoneTop + 3;
    ctx.strokeStyle = active ? 'rgba(251, 191, 36, 0.8)' : 'rgba(245, 158, 11, 0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fh.originX + 2, impactY - (fh.dir === 'down' ? 10 : -10));
    ctx.lineTo(fh.originX + 2, impactY);
    ctx.lineTo(fh.originX + 18, impactY);
    ctx.moveTo(fh.originX + fh.w - 2, impactY - (fh.dir === 'down' ? 10 : -10));
    ctx.lineTo(fh.originX + fh.w - 2, impactY);
    ctx.lineTo(fh.originX + fh.w - 18, impactY);
    ctx.stroke();

    if (active) {
      ctx.fillStyle =
        fh.state === 'warn' ? 'rgba(251, 191, 36, 0.14)' : 'rgba(244, 63, 94, 0.18)';
      ctx.fillRect(fh.originX + 3, zoneTop, fh.w - 6, zoneBot - zoneTop);

      const dir = fh.dir === 'down' ? 1 : -1;
      ctx.strokeStyle = fh.state === 'warn' ? 'rgba(253, 224, 71, 0.78)' : 'rgba(251, 113, 133, 0.7)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let cy = zoneTop + 34; cy < zoneBot - 28; cy += 48) {
        ctx.beginPath();
        ctx.moveTo(cx - 11, cy - 5 * dir);
        ctx.lineTo(cx, cy + 5 * dir);
        ctx.lineTo(cx + 11, cy - 5 * dir);
        ctx.stroke();
      }
    }

    // Twin hydraulic guide rails
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 18, minY);
    ctx.lineTo(cx - 18, maxY);
    ctx.moveTo(cx + 18, minY);
    ctx.lineTo(cx + 18, maxY);
    ctx.stroke();

    ctx.strokeStyle = active ? 'rgba(254, 240, 138, 0.65)' : 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 18, minY);
    ctx.lineTo(cx - 18, maxY);
    ctx.moveTo(cx + 18, minY);
    ctx.lineTo(cx + 18, maxY);
    ctx.stroke();
    ctx.restore();
  }

  private drawFallingHazard(ctx: CanvasRenderingContext2D, fh: FallingHazardRuntime): void {
    const x = fh.x + fh.shakeOffset;
    const y = fh.y;
    const warning = fh.state === 'warn' || fh.state === 'slam';
    const shaftCx = x + fh.w / 2;

    ctx.save();
    // Heavy bolted ceiling/floor hydraulic cylinder mount & chrome telescoping shaft
    const anchorY = fh.dir === 'down' ? fh.originY : fh.originY + fh.h;
    const bodyEdgeY = fh.dir === 'down' ? y + 4 : y + fh.h - 4;
    const rodTop = Math.min(anchorY, bodyEdgeY);
    const rodH = Math.abs(bodyEdgeY - anchorY);

    if (rodH > 2) {
      const rodGrad = ctx.createLinearGradient(shaftCx - 11, 0, shaftCx + 11, 0);
      rodGrad.addColorStop(0, '#334155');
      rodGrad.addColorStop(0.35, '#cbd5e1');
      rodGrad.addColorStop(0.65, '#94a3b8');
      rodGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = rodGrad;
      ctx.fillRect(shaftCx - 10, rodTop, 20, rodH);
      // Outer cylinder collar ribs
      ctx.fillStyle = '#1e293b';
      for (let ry = rodTop + 12; ry < rodTop + rodH - 8; ry += 28) {
        ctx.fillRect(shaftCx - 13, ry, 26, 4);
      }
    }
    // Mount housing plate
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, shaftCx - 24, anchorY - (fh.dir === 'down' ? 2 : 10), 48, 12, 3);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Heavy beveled steel ram head body
    const grad = ctx.createLinearGradient(x, y, x, y + fh.h);
    grad.addColorStop(0, warning ? '#5e2329' : '#3d4554');
    grad.addColorStop(0.55, warning ? '#381318' : '#252b36');
    grad.addColorStop(1, '#12161f');
    ctx.fillStyle = grad;
    roundRectPath(ctx, x, y, fh.w, fh.h, 6);
    ctx.fill();

    // Industrial yellow/black hazard caution band
    ctx.save();
    roundRectPath(ctx, x + 4, y + 4, fh.w - 8, fh.h - 8, 4);
    ctx.clip();
    ctx.fillStyle = warning ? 'rgba(251, 113, 133, 0.55)' : 'rgba(250, 204, 21, 0.65)';
    const bandY = fh.dir === 'down' ? y + fh.h - 22 : y + 6;
    ctx.fillRect(x, bandY, fh.w, 16);
    ctx.fillStyle = '#111827';
    for (let sx = -16; sx < fh.w + 16; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(x + sx, bandY + 16);
      ctx.lineTo(x + sx + 8, bandY + 16);
      ctx.lineTo(x + sx + 16, bandY);
      ctx.lineTo(x + sx + 8, bandY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Crisp outer rim + corner bolts
    ctx.strokeStyle = warning ? '#fb7185' : '#94a3b8';
    ctx.lineWidth = warning ? 2.5 : 1.75;
    roundRectPath(ctx, x + 1, y + 1, fh.w - 2, fh.h - 2, 6);
    ctx.stroke();

    // Heavy forged impact bumper plate
    const plateY = fh.dir === 'down' ? y + fh.h - 7 : y + 1;
    ctx.fillStyle = warning ? '#ffe4e6' : '#cbd5e1';
    roundRectPath(ctx, x + 3, plateY, fh.w - 6, 6, 2);
    ctx.fill();

    // Glowing hydraulic pressure status beacon
    const eyeY = fh.dir === 'down' ? y + 22 : y + fh.h - 22;
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(shaftCx, eyeY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = warning ? '#f43f5e' : '#facc15';
    ctx.beginPath();
    ctx.arc(shaftCx, eyeY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shaftCx - 1.5, eyeY - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawBarrier(ctx: CanvasRenderingContext2D, b: BarrierRuntime, time: number): void {
    ctx.save();
    // Top & bottom emitter caps
    const capH = 8;
    ctx.fillStyle = '#334155';
    roundRectPath(ctx, b.x - 4, b.y, b.w + 8, capH, 3);
    ctx.fill();
    roundRectPath(ctx, b.x - 4, b.y + b.h - capH, b.w + 8, capH, 3);
    ctx.fill();

    if (b.closed) {
      const flicker = 0.8 + 0.2 * Math.sin(time * 24 + b.x);
      ctx.fillStyle = b.warning
        ? `rgba(251, 191, 36, ${0.35 * flicker})`
        : `rgba(192, 132, 252, ${0.35 * flicker})`;
      ctx.fillRect(b.x + 2, b.y + capH, b.w - 4, b.h - capH * 2);

      // Animated plasma scan bands
      ctx.strokeStyle = b.warning ? '#fbbf24' : '#e879f9';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 2, b.y + capH, b.w - 4, b.h - capH * 2);

      const stripeOffset = (time * 60) % 20;
      ctx.strokeStyle = b.warning ? 'rgba(254,240,138,0.65)' : 'rgba(245,208,254,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let sy = b.y + capH + stripeOffset; sy < b.y + b.h - capH; sy += 20) {
        ctx.moveTo(b.x + 4, sy);
        ctx.lineTo(b.x + b.w - 4, sy - 6);
      }
      ctx.stroke();

      // Remaining active bar indicator on BOTH top and bottom emitter caps
      const rem = 1 - b.progress;
      ctx.fillStyle = b.warning ? '#fbbf24' : '#f0abfc';
      ctx.fillRect(b.x - 2, b.y + 2, (b.w + 4) * rem, 4);
      ctx.fillRect(b.x - 2, b.y + b.h - 6, (b.w + 4) * rem, 4);
    } else {
      // Open phase indicator
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 6]);
      ctx.strokeRect(b.x + 4, b.y + capH, b.w - 8, b.h - capH * 2);
      ctx.setLineDash([]);

      const rem = 1 - b.progress;
      ctx.fillStyle = '#34d399';
      ctx.fillRect(b.x - 2, b.y + 2, (b.w + 4) * rem, 4);
      ctx.fillRect(b.x - 2, b.y + b.h - 6, (b.w + 4) * rem, 4);
    }
    ctx.restore();
  }

  private drawCrystal(
    ctx: CanvasRenderingContext2D,
    c: CrystalRuntime,
    time: number,
    animatedGlows: boolean
  ): void {
    const bob = Math.sin(time * 3.6 + c.bobOffset) * 4.5;
    const cx = c.x;
    const cy = c.y + bob;
    const pulse = animatedGlows ? 0.92 + 0.08 * Math.sin(time * 5 + c.bobOffset) : 1;

    ctx.save();
    ctx.translate(cx, cy);

    if (animatedGlows && this.crystalGlowSprite) {
      const glowSize = 54 * pulse;
      ctx.drawImage(this.crystalGlowSprite, -glowSize / 2, -glowSize / 2, glowSize, glowSize);
    }

    // Industrial hexagonal energy cell with brass/charcoal micro-caps
    const w = 11 * pulse;
    const h = 16.5 * pulse;
    const grad = ctx.createLinearGradient(-w, -h, w, h);
    grad.addColorStop(0, '#ecfeff');
    grad.addColorStop(0.4, '#22d3ee');
    grad.addColorStop(1, '#6366f1');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.36);
    ctx.lineTo(w, h * 0.36);
    ctx.lineTo(0, h);
    ctx.lineTo(-w, h * 0.36);
    ctx.lineTo(-w, -h * 0.36);
    ctx.closePath();
    ctx.fill();

    // Faceted center highlight ridge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, -h + 2.5);
    ctx.lineTo(w * 0.52, -h * 0.25);
    ctx.lineTo(0, h * 0.22);
    ctx.lineTo(-w * 0.26, -h * 0.25);
    ctx.closePath();
    ctx.fill();

    // Crisp dark rim & tiny golden energy cell caps
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.36);
    ctx.lineTo(w, h * 0.36);
    ctx.lineTo(0, h);
    ctx.lineTo(-w, h * 0.36);
    ctx.lineTo(-w, -h * 0.36);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3.8, -h - 1.5, 7.6, 3.2);
    ctx.fillRect(-3.8, h - 1.7, 7.6, 3.2);

    ctx.restore();
  }

  private drawExitPortal(
    ctx: CanvasRenderingContext2D,
    exit: LevelDef['exit'],
    time: number,
    animatedGlows: boolean
  ): void {
    const cx = exit.x + exit.w / 2;
    const cy = exit.y + exit.h / 2;

    ctx.save();
    if (animatedGlows && this.portalGlowSprite) {
      ctx.drawImage(this.portalGlowSprite, cx - 86, cy - 86, 172, 172);
    }

    // Heavy metallic Gravity Transit Gate outer housing & side pylons
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, exit.x - 10, exit.y - 6, exit.w + 20, exit.h + 10, 10);
    ctx.fill();
    ctx.strokeStyle = '#090e17';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Industrial yellow & emerald beacon stripes along flanking pylons
    ctx.fillStyle = '#10b981';
    ctx.fillRect(exit.x - 6, exit.y + 8, 4, exit.h - 16);
    ctx.fillRect(exit.x + exit.w + 2, exit.y + 8, 4, exit.h - 16);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(exit.x - 7, exit.y - 2, 6, 5);
    ctx.fillRect(exit.x + exit.w + 1, exit.y - 2, 6, 5);

    // Metallic bevel trim
    ctx.strokeStyle = 'rgba(209, 250, 229, 0.55)';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, exit.x - 2, exit.y + 1, exit.w + 4, exit.h - 2, 8);
    ctx.stroke();

    // Swirling emerald-gold energy aperture
    const innerGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, exit.h * 0.56);
    innerGrad.addColorStop(0, '#ecfdf5');
    innerGrad.addColorStop(0.28, '#34d399');
    innerGrad.addColorStop(0.68, '#059669');
    innerGrad.addColorStop(1, '#064e3b');
    ctx.fillStyle = innerGrad;
    roundRectPath(ctx, exit.x + 4, exit.y + 6, exit.w - 8, exit.h - 12, 7);
    ctx.fill();

    // Counter-rotating concentric iris rings
    ctx.save();
    roundRectPath(ctx, exit.x + 4, exit.y + 6, exit.w - 8, exit.h - 12, 7);
    ctx.clip();
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.95 + i * 0.33) % 1;
      const rx = exit.w * 0.48 * (0.28 + phase * 0.85);
      const ry = exit.h * 0.46 * (0.28 + phase * 0.85);
      ctx.strokeStyle = i === 1 ? `rgba(254, 240, 138, ${(1 - phase) * 0.72})` : `rgba(236, 253, 245, ${(1 - phase) * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Bold pulsing forward chevron inviting entry
    const pulseX = Math.sin(time * 4.5) * 3;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 7 + pulseX, cy - 11);
    ctx.lineTo(cx + 5 + pulseX, cy);
    ctx.lineTo(cx - 7 + pulseX, cy + 11);
    ctx.stroke();

    // Crisp EXIT LED cap on top arch
    ctx.fillStyle = '#090e17';
    roundRectPath(ctx, cx - 16, exit.y - 12, 32, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#34d399';
    roundRectPath(ctx, cx - 13, exit.y - 10, 26, 5, 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPlayerTrail(ctx: CanvasRenderingContext2D, p: PlayerRuntime): void {
    if (p.trail.length < 2) return;
    ctx.save();
    const ox = p.w / 2;
    const oy = p.h / 2;
    // Tapered directional velocity slipstream ribbon
    for (let i = 1; i < p.trail.length; i++) {
      const a = p.trail[i - 1];
      const b = p.trail[i];
      const t = i / p.trail.length;
      ctx.strokeStyle = b.gravity === 1 ? '#22d3ee' : '#a78bfa';
      ctx.globalAlpha = b.alpha * t * 0.58;
      ctx.lineWidth = Math.max(1.5, (1 - t * 0.5) * 14 * (b.alpha + 0.15));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x + ox, a.y + oy);
      ctx.lineTo(b.x + ox, b.y + oy);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = p.gravity === 1 ? '#fef08a' : '#e9d5ff';
    const last = p.trail[p.trail.length - 1];
    ctx.beginPath();
    ctx.arc(last.x + ox, last.y + oy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawRespawnRing(
    ctx: CanvasRenderingContext2D,
    p: PlayerRuntime,
    progress: number
  ): void {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    ctx.save();
    ctx.strokeStyle = p.gravity === 1 ? '#67e8f9' : '#c4b5fd';
    ctx.globalAlpha = progress * 0.9;
    ctx.lineWidth = 3 * progress + 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 20 + (1 - progress) * 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Iconic NOVA-7 hero robot (~54px visual height, boots flush with exact 30×38 collision surface) */
  private drawRobot(
    ctx: CanvasRenderingContext2D,
    p: PlayerRuntime,
    time: number,
    reducedMotion: boolean,
    animatedGlows: boolean,
    skinId: RobotSkinId = 'standard'
  ): void {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const skin = getRobotSkin(skinId);
    const accent = p.gravity === 1 ? skin.downAccent : skin.upAccent;

    ctx.save();
    ctx.translate(cx, cy);

    // Pre-baked radial backlight halo so NOVA-7 pops effortlessly against every sector palette
    if (animatedGlows) {
      const sprite = p.gravity === 1 ? this.robotHaloCyanSprite : this.robotHaloVioletSprite;
      if (sprite) {
        ctx.drawImage(sprite, -46, -46, 92, 92);
      }
    }

    // Grounded contact shadow / magnetic boot glow flush on exact collision surface
    if (p.canFlip && !p.winning) {
      const footY = p.gravity === 1 ? p.h / 2 + 1.5 : -p.h / 2 - 1.5;
      const pulse = reducedMotion ? 0.85 : 0.68 + 0.32 * Math.sin(time * 7);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, footY, 21, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.56 * pulse;
      ctx.beginPath();
      ctx.ellipse(0, footY, 17 * (0.9 + pulse * 0.1), 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Victory celebration spin & expanding emerald ring
    if (p.winning) {
      const spin = reducedMotion ? 0 : Math.sin(p.winTimer * 12) * 0.22;
      ctx.rotate(spin);
      const scl = reducedMotion ? 1 : 1 + Math.sin(p.winTimer * 10) * 0.08;
      ctx.scale(scl, scl);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.globalAlpha = Math.max(0, 1 - p.winTimer * 0.85);
      ctx.beginPath();
      ctx.arc(0, 0, 28 + p.winTimer * 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Anchor strictly at bottom contact sole (y = p.h / 2) and scale visual presence to ~54px tall
    const idleBob =
      !reducedMotion && p.grounded && Math.abs(p.vx) < 12 ? Math.sin(time * 4.2) * 1.2 : 0;
    const tilt = Math.max(-0.18, Math.min(0.18, p.vx / 1800)) * p.gravity;
    ctx.rotate(tilt);
    ctx.scale(p.squashX, p.flipVisualScale * p.squashY);
    ctx.translate(0, p.h / 2); // local origin is now exact magnetic boot contact line
    ctx.scale(1.16, 1.16);
    ctx.translate(0, -19 + idleBob); // feet rest cleanly at y = +19 in local coords

    // 1. Backpack gravity stabilizer behind torso
    const packX = p.facing === 1 ? -19 : 11.5;
    ctx.fillStyle = '#1c1917';
    roundRectPath(ctx, packX, -10, 7.5, 19, 2.5);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(packX + 2, -6.5, 3.5, 8);
    if (!p.grounded) {
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(packX + 1.5, -10);
      ctx.lineTo(packX + 3.8, -19 - Math.sin(time * 42) * 2.5);
      ctx.lineTo(packX + 6, -10);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 2. Articulated charcoal legs & magnetic industrial boots (bottom strictly at y = +19)
    const isMoving = Math.abs(p.vx) > 20 && p.grounded;
    const stride = isMoving ? Math.sin(p.walkCycle) * 5.6 : 0;
    const liftL = isMoving ? Math.max(0, Math.cos(p.walkCycle)) * 2.2 : !p.grounded ? 2 : 0;
    const liftR = isMoving ? Math.max(0, -Math.cos(p.walkCycle)) * 2.2 : !p.grounded ? 2 : 0;

    for (const [legBase, sx, lift] of [
      [-6.8, stride * 0.72, liftL],
      [6.8, -stride * 0.72, liftR],
    ]) {
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(legBase, 9.5);
      ctx.lineTo(legBase + sx * 0.65, 14.2 - lift * 0.5);
      ctx.stroke();

      const bx = legBase + sx * 0.85 - 4;
      const by = 13.5 - lift;
      ctx.fillStyle = '#292524';
      roundRectPath(ctx, bx, by, 8, 5.5, 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.fillRect(bx + 0.6, by + 3.5, 6.8, 2);
    }

    // 3. Articulated shoulder-jointed hazard-yellow arms
    const armSwing = p.winning ? -12 : isMoving ? -stride * 0.65 : !p.grounded ? -5.5 : 0;
    for (const [ax, swing] of [
      [-18.2, armSwing * 0.45],
      [12.2, p.winning ? armSwing * 0.45 : -armSwing * 0.45],
    ]) {
      ctx.fillStyle = skin.shellMid;
      roundRectPath(ctx, ax, -2.5 + swing, 6, 12.2, 2.8);
      ctx.fill();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#292524';
      ctx.fillRect(ax + 0.8, 6 + swing, 4.4, 2.6);
      ctx.fillStyle = accent;
      ctx.fillRect(ax + 1.2, 6.6 + swing, 3.6, 1.4);
    }

    // 4. Asymmetrical bent NOVA-7 antenna with glowing beacon tip
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -15.5);
    ctx.lineTo(7, -23.5);
    ctx.lineTo(12, -25.5);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(12.5, -25.6, 3.6 + (reducedMotion ? 0 : Math.sin(time * 8) * 0.35), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(11.6, -26.6, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 5. Crisp dark outer silhouette rim
    ctx.fillStyle = '#09090b';
    roundRectPath(ctx, -15.4, -17.4, 30.8, 32.8, 11.5);
    ctx.fill();

    // 6. Iconic warm ivory crown + hazard yellow industrial chassis
    const bodyGrad = ctx.createLinearGradient(-13, -16, 13, 14);
    bodyGrad.addColorStop(0, skin.shellTop);
    bodyGrad.addColorStop(0.32, skin.shellMid);
    bodyGrad.addColorStop(1, skin.shellBot);
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -13.6, -15.6, 27.2, 29.2, 10);
    ctx.fill();

    // Top-left warm specular highlight edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-12.5, 4);
    ctx.lineTo(-12.5, -8);
    ctx.quadraticCurveTo(-12.5, -14.5, -4, -14.5);
    ctx.lineTo(8, -14.5);
    ctx.stroke();

    // Ear stabilizer pods
    ctx.fillStyle = '#1c1917';
    roundRectPath(ctx, -16.8, -7.8, 4.2, 11, 2);
    ctx.fill();
    roundRectPath(ctx, 12.6, -7.8, 4.2, 11, 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-15.5, -5.2, 1.8, 5.8);
    ctx.fillRect(13.7, -5.2, 1.8, 5.8);

    // Chest gravity-control core chevron (strong shape + hue cue)
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.5, 6);
    ctx.lineTo(0, 10.6);
    ctx.lineTo(4.5, 6);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // 7. Curved dark glass face visor
    const eyeShiftX = p.facing * 2;
    ctx.fillStyle = '#090b10';
    roundRectPath(ctx, -11.2, -11.4, 22.4, 15.2, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRectPath(ctx, -9, -9.8, 10.8, 2.8, 1.4);
    ctx.fill();

    // 8. Expressive digital eyes (normal, blink, flip, happy, hurt, danger)
    const eyeCol =
      p.eyeMood === 'happy'
        ? '#34d399'
        : p.eyeMood === 'hurt'
        ? '#fb7185'
        : p.eyeMood === 'danger'
        ? '#fbbf24'
        : accent;
    ctx.fillStyle = eyeCol;
    ctx.strokeStyle = eyeCol;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';

    const leftEyeX = -4.3 + eyeShiftX;
    const rightEyeX = 4.3 + eyeShiftX;
    const eyeY = -3.6;

    if (p.eyeMood === 'hurt') {
      for (const ex of [leftEyeX, rightEyeX]) {
        ctx.beginPath();
        ctx.moveTo(ex - 2.4, eyeY - 2.4);
        ctx.lineTo(ex + 2.4, eyeY + 2.4);
        ctx.moveTo(ex + 2.4, eyeY - 2.4);
        ctx.lineTo(ex - 2.4, eyeY + 2.4);
        ctx.stroke();
      }
    } else if (p.eyeMood === 'happy') {
      ctx.beginPath();
      ctx.arc(leftEyeX, eyeY + 1.8, 3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightEyeX, eyeY + 1.8, 3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (p.eyeMood === 'danger') {
      // Focused narrowed alert eyes near hazards
      ctx.beginPath();
      ctx.moveTo(leftEyeX - 2.8, eyeY - 1.5);
      ctx.lineTo(leftEyeX + 2.4, eyeY + 0.6);
      ctx.moveTo(rightEyeX + 2.8, eyeY - 1.5);
      ctx.lineTo(rightEyeX - 2.4, eyeY + 0.6);
      ctx.stroke();
    } else if (p.eyeMood === 'flip') {
      ctx.beginPath();
      ctx.arc(leftEyeX, eyeY, 3.1, 0, Math.PI * 2);
      ctx.arc(rightEyeX, eyeY, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(leftEyeX - 0.9, eyeY - 1, 1.2, 0, Math.PI * 2);
      ctx.arc(rightEyeX - 0.9, eyeY - 1, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.isBlinking) {
      ctx.fillRect(leftEyeX - 2.8, eyeY - 0.8, 5.6, 1.6);
      ctx.fillRect(rightEyeX - 2.8, eyeY - 0.8, 5.6, 1.6);
    } else {
      const eyeH = 5.4;
      const eyeW = 4.4;
      roundRectPath(ctx, leftEyeX - eyeW / 2, eyeY - eyeH / 2, eyeW, eyeH, 2.2);
      ctx.fill();
      roundRectPath(ctx, rightEyeX - eyeW / 2, eyeY - eyeH / 2, eyeW, eyeH, 2.2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(leftEyeX - 0.9, eyeY - 1.3, 1.1, 0, Math.PI * 2);
      ctx.arc(rightEyeX - 0.9, eyeY - 1.3, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    ctx.save();
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;

      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.2 * alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1 + (1 - alpha) * 2.2), 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'streak') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.2, pt.size);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - pt.vx * 0.045, pt.y - pt.vy * 0.045);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSwitchWires(
    ctx: CanvasRenderingContext2D,
    switches: PressureSwitchRuntime[],
    doors: MechanicalDoorRuntime[],
    time: number
  ): void {
    if (switches.length === 0 || doors.length === 0) return;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    for (const sw of switches) {
      const sx = sw.x + sw.w / 2;
      const sy = sw.y + sw.h / 2;
      ctx.strokeStyle = sw.active ? 'rgba(52, 211, 153, 0.72)' : 'rgba(100, 116, 139, 0.34)';
      ctx.lineDashOffset = sw.active ? -time * 28 : 0;
      for (const doorId of sw.targetDoorIds) {
        const door = doors.find((d) => d.id === doorId);
        if (!door) continue;
        const dx = door.x + door.w / 2;
        const dy = door.y + door.h / 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, dy);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawPressureSwitch(ctx: CanvasRenderingContext2D, sw: PressureSwitchRuntime): void {
    const pressOffset = sw.pressAmount * 6 * (sw.mount === 'floor' ? 1 : -1);
    const padColor = sw.active ? '#34d399' : '#fbbf24';
    ctx.save();

    // Base plate
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sw.x - 4, sw.mount === 'floor' ? sw.y + sw.h - 6 : sw.y, sw.w + 8, 6);

    // Depressible switch cap
    const py = sw.y + pressOffset;
    ctx.fillStyle = sw.active ? '#065f46' : '#451a03';
    roundRectPath(ctx, sw.x + 2, py + 2, sw.w - 4, sw.h - 4, 4);
    ctx.fill();
    ctx.strokeStyle = padColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle miniature crate icon on switch plate indicating crate activation
    const cx = sw.x + sw.w / 2;
    const cy = py + sw.h / 2;
    ctx.strokeStyle = padColor;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(cx - 5, cy - 3.5, 10, 7);
    ctx.restore();
  }

  private drawMechanicalDoor(ctx: CanvasRenderingContext2D, d: MechanicalDoorRuntime): void {
    ctx.save();
    // Recessed doorway frame
    ctx.strokeStyle = d.isOpen ? 'rgba(52, 211, 153, 0.45)' : 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash(d.isOpen ? [5, 5] : []);
    ctx.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
    ctx.setLineDash([]);

    // Retracting armored door panel
    const closedFrac = Math.max(0, 1 - d.openProgress);
    if (closedFrac > 0.04) {
      const panelH = d.h * closedFrac;
      const grad = ctx.createLinearGradient(d.x, d.y, d.x + d.w, d.y);
      grad.addColorStop(0, '#334155');
      grad.addColorStop(0.5, '#1e293b');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(d.x + 2, d.y + 2, d.w - 4, Math.max(0, panelH - 4));

      // Glowing lock indicator line
      ctx.strokeStyle = d.isOpen ? '#34d399' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x + 2, d.y + 2, d.w - 4, Math.max(0, panelH - 4));

      // Cross brace ticks
      if (panelH > 36) {
        const cy = d.y + panelH / 2;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(d.x + d.w / 2, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawPolarityGate(
    ctx: CanvasRenderingContext2D,
    g: PolarityGateRuntime,
    time: number
  ): void {
    const isUp = g.openWhen === 'up';
    const accent = isUp ? '#a78bfa' : '#22d3ee';
    const cx = g.x + g.w / 2;
    const cy = g.y + g.h / 2;

    ctx.save();
    // Gate frame caps
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, g.x - 4, g.y, g.w + 8, 9, 3);
    ctx.fill();
    roundRectPath(ctx, g.x - 4, g.y + g.h - 9, g.w + 8, 9, 3);
    ctx.fill();

    if (g.isOpen) {
      // Open state: translucent dotted doorway so passage is clearly safe
      ctx.fillStyle = isUp ? 'rgba(167, 139, 250, 0.08)' : 'rgba(34, 211, 238, 0.08)';
      ctx.fillRect(g.x + 3, g.y + 9, g.w - 6, g.h - 18);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 7]);
      ctx.strokeRect(g.x + 3, g.y + 9, g.w - 6, g.h - 18);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    } else {
      // Closed state: solid pulsing energy bars
      const pulse = 0.78 + 0.22 * Math.sin(time * 6 + g.x * 0.03);
      ctx.fillStyle = isUp ? 'rgba(124, 58, 237, 0.34)' : 'rgba(8, 145, 178, 0.34)';
      ctx.fillRect(g.x + 2, g.y + 9, g.w - 4, g.h - 18);

      ctx.strokeStyle = accent;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(g.x + 2, g.y + 9, g.w - 4, g.h - 18);

      // Horizontal lock bars
      ctx.lineWidth = 2;
      for (let by = g.y + 24; by < g.y + g.h - 18; by += 22) {
        ctx.beginPath();
        ctx.moveTo(g.x + 4, by);
        ctx.lineTo(g.x + g.w - 4, by);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Center non-hue directional medallion (▲ for UP gate, ▼ for DOWN gate)
    ctx.fillStyle = '#090f1d';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    const dir = isUp ? -1 : 1;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, cy - 2.5 * dir);
    ctx.lineTo(cx, cy + 3.5 * dir);
    ctx.lineTo(cx + 5.5, cy - 2.5 * dir);
    ctx.stroke();

    ctx.restore();
  }

  private drawRechargeStation(
    ctx: CanvasRenderingContext2D,
    st: RechargeStationRuntime,
    time: number
  ): void {
    const ready = !st.used && st.cooldownTimer <= 0;
    const bob = ready ? Math.sin(time * 4 + st.x * 0.02) * 3 : 0;
    const cx = st.x;
    const cy = st.y + bob;

    ctx.save();
    ctx.translate(cx, cy);

    if (ready) {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, 'rgba(52, 211, 153, 0.38)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Battery capsule body
    ctx.fillStyle = ready ? '#064e3b' : '#1e293b';
    roundRectPath(ctx, -11, -15, 22, 30, 6);
    ctx.fill();
    ctx.strokeStyle = ready ? '#34d399' : '#64748b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Battery cap
    ctx.fillStyle = ready ? '#a7f3d0' : '#64748b';
    roundRectPath(ctx, -5, -19, 10, 4, 2);
    ctx.fill();

    // Cooldown progress arc when recharging
    if (!ready && !st.used && st.cooldown > 0) {
      const frac = 1 - st.cooldownTimer / st.cooldown;
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    // Crisp lightning / plus symbol
    ctx.fillStyle = ready ? '#ecfdf5' : '#64748b';
    ctx.fillRect(-5, -1.8, 10, 3.6);
    ctx.fillRect(-1.8, -5, 3.6, 10);

    ctx.restore();
  }

  private drawGravityCrate(
    ctx: CanvasRenderingContext2D,
    c: GravityCrateRuntime,
    gravity: GravityDir
  ): void {
    const accent = gravity === 1 ? '#22d3ee' : '#a78bfa';
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;

    ctx.save();
    // High-contrast dark rim
    ctx.fillStyle = '#090f1d';
    roundRectPath(ctx, c.x - 1, c.y - 1, c.w + 2, c.h + 2, 7);
    ctx.fill();

    // Brushed metallic crate body
    const grad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.5, '#334155');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    roundRectPath(ctx, c.x + 1, c.y + 1, c.w - 2, c.h - 2, 6);
    ctx.fill();

    // Industrial amber/slate corner brackets
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    roundRectPath(ctx, c.x + 2, c.y + 2, c.w - 4, c.h - 4, 5);
    ctx.stroke();

    // Inner recessed core plate with gravity pull chevron
    ctx.fillStyle = '#0f172a';
    roundRectPath(ctx, c.x + 9, c.y + 9, c.w - 18, c.h - 18, 4);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 3 * gravity);
    ctx.lineTo(cx, cy + 4 * gravity);
    ctx.lineTo(cx + 6, cy - 3 * gravity);
    ctx.stroke();

    ctx.restore();
  }

  private drawGravityZone(
    ctx: CanvasRenderingContext2D,
    z: GravityZoneRuntime,
    time: number
  ): void {
    const color =
      z.effect === 'up'
        ? '#a78bfa'
        : z.effect === 'down'
        ? '#22d3ee'
        : '#34d399';
    const bgAlpha = z.effect === 'low' ? 0.10 : 0.13;

    ctx.save();
    roundRectPath(ctx, z.x, z.y, z.w, z.h, 8);
    ctx.fillStyle =
      z.effect === 'up'
        ? `rgba(167, 139, 250, ${bgAlpha})`
        : z.effect === 'down'
        ? `rgba(34, 211, 238, ${bgAlpha})`
        : `rgba(52, 211, 153, ${bgAlpha})`;
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clip animated directional chevrons / low-g rings inside zone
    ctx.beginPath();
    roundRectPath(ctx, z.x + 2, z.y + 2, Math.max(2, z.w - 4), Math.max(2, z.h - 4), 6);
    ctx.clip();

    const cx = z.x + z.w / 2;
    if (z.effect === 'low') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = 0.45;
      const offset = (time * 24) % 44;
      for (let ry = z.y - 20 + offset; ry < z.y + z.h + 20; ry += 44) {
        ctx.beginPath();
        ctx.ellipse(cx, ry, Math.min(24, z.w * 0.3), 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#a7f3d0';
      ctx.globalAlpha = 0.72;
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LOW-G', cx, z.y + 16);
    } else {
      const dir = z.effect === 'up' ? -1 : 1;
      const drift = ((time * 58) % 36) * dir;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.52;
      const cols = Math.max(1, Math.floor(z.w / 68));
      for (let c = 0; c < cols; c++) {
        const px = z.x + ((c + 0.5) * z.w) / cols;
        for (let py = z.y - 18 + drift; py < z.y + z.h + 18; py += 36) {
          ctx.beginPath();
          ctx.moveTo(px - 10, py - 5 * dir);
          ctx.lineTo(px, py + 5 * dir);
          ctx.lineTo(px + 10, py - 5 * dir);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  private drawPortal(
    ctx: CanvasRenderingContext2D,
    p: PortalRuntime,
    time: number
  ): void {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const rx = Math.max(14, p.w * 0.56);
    const ry = Math.max(24, p.h * 0.52);
    const pal =
      p.color === 'violet'
        ? { main: '#a78bfa', hi: '#ede9fe', glow: 'rgba(167, 139, 250, 0.35)' }
        : p.color === 'amber'
        ? { main: '#fbbf24', hi: '#fef3c7', glow: 'rgba(251, 191, 36, 0.35)' }
        : { main: '#2dd4bf', hi: '#ccfbf1', glow: 'rgba(45, 212, 191, 0.35)' };

    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry) * 1.45);
    glow.addColorStop(0, pal.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(rx, ry) * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark dimensional aperture
    ctx.fillStyle = '#040a14';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - 3, ry - 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swirl rings
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pal.hi;
    ctx.lineWidth = 1.8;
    const spin = time * 3.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.68, ry * 0.68, 0, spin, spin + Math.PI * 1.35);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.42, ry * 0.42, 0, -spin * 1.2, -spin * 1.2 + Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  private drawCheckpoint(
    ctx: CanvasRenderingContext2D,
    cp: CheckpointRuntime,
    time: number
  ): void {
    const active = cp.activated;
    const col = active ? '#34d399' : '#fbbf24';
    const pulse = active ? 0.85 + 0.15 * Math.sin(time * 5) : 0.65 + 0.25 * Math.sin(time * 3);

    ctx.save();
    ctx.translate(cp.x, cp.y);
    // Pole
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-3, cp.gravity === 1 ? -18 : -16, 6, 36);
    // Diamond beacon head
    ctx.globalAlpha = pulse;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    if (texts.length === 0) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 16px "Outfit", sans-serif';
    for (const ft of texts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(7, 13, 27, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }
}
