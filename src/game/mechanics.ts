import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GravityDir,
  LevelDef,
  WALL_THICKNESS,
} from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RechargeStationRuntime {
  id: string;
  x: number;
  y: number;
  charges: number | null; // null = full refill
  cooldown: number;
  cooldownTimer: number;
  oneTime: boolean;
  used: boolean;
}

export interface PolarityGateRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  openWhen: 'up' | 'down';
  isOpen: boolean;
}

export interface GravityCrateRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  grounded: boolean;
}

export interface PressureSwitchRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  mount: 'floor' | 'ceiling';
  targetDoorIds: string[];
  active: boolean;
  pressAmount: number; // 0..1 smooth visual depression
}

export interface MechanicalDoorRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  openByDefault: boolean;
  isOpen: boolean;
  openProgress: number; // 0 closed .. 1 open
}

export interface GravityZoneRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  effect: 'up' | 'down' | 'low';
}

export interface PortalRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetId: string;
  color: 'teal' | 'violet' | 'amber';
  dir?: 'right' | 'left' | 'up' | 'down';
}

export interface CheckpointRuntime {
  id: string;
  x: number;
  y: number;
  gravity: GravityDir;
  activated: boolean;
}

export interface MechanicsState {
  gravityCharges: number | null;
  maxGravityCharges: number | null;
  rechargeStations: RechargeStationRuntime[];
  polarityGates: PolarityGateRuntime[];
  gravityCrates: GravityCrateRuntime[];
  pressureSwitches: PressureSwitchRuntime[];
  mechanicalDoors: MechanicalDoorRuntime[];
  gravityZones: GravityZoneRuntime[];
  portals: PortalRuntime[];
  checkpoints: CheckpointRuntime[];
  portalCooldown: number;
  activeCheckpointId: string | null;
}

export const CRATE_GRAVITY = 1550;
export const CRATE_MAX_VY = 580;
export const CRATE_DEFAULT_SIZE = 42;
export const CRATE_PUSH_SPEED = 135;
export const PORTAL_COOLDOWN_SEC = 0.55;
export const PORTAL_DEFAULT_W = 38;
export const PORTAL_DEFAULT_H = 68;

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function initMechanicsState(level: LevelDef): MechanicsState {
  const maxCharges =
    typeof level.gravityCharges === 'number' && Number.isFinite(level.gravityCharges)
      ? Math.max(0, Math.floor(level.gravityCharges))
      : null;

  const spawnGravity = level.spawn.gravity;

  const rechargeStations: RechargeStationRuntime[] = (level.rechargeStations ?? []).map((st) => ({
    id: st.id,
    x: st.x,
    y: st.y,
    charges: typeof st.charges === 'number' ? Math.max(1, Math.floor(st.charges)) : null,
    cooldown: st.cooldown ?? 1.4,
    cooldownTimer: 0,
    oneTime: Boolean(st.oneTime),
    used: false,
  }));

  const polarityGates: PolarityGateRuntime[] = (level.polarityGates ?? []).map((g) => ({
    id: g.id,
    x: g.x,
    y: g.y,
    w: g.w,
    h: g.h,
    openWhen: g.openWhen,
    isOpen:
      (g.openWhen === 'up' && spawnGravity === -1) ||
      (g.openWhen === 'down' && spawnGravity === 1),
  }));

  const gravityCrates: GravityCrateRuntime[] = (level.gravityCrates ?? []).map((c) => ({
    id: c.id,
    x: c.x,
    y: c.y,
    w: c.w ?? CRATE_DEFAULT_SIZE,
    h: c.h ?? CRATE_DEFAULT_SIZE,
    vy: 0,
    grounded: false,
  }));

  const pressureSwitches: PressureSwitchRuntime[] = (level.pressureSwitches ?? []).map((sw) => ({
    id: sw.id,
    x: sw.x,
    y: sw.y,
    w: sw.w,
    h: sw.h,
    mount: sw.mount,
    targetDoorIds: sw.targetDoorIds,
    active: false,
    pressAmount: 0,
  }));

  const mechanicalDoors: MechanicalDoorRuntime[] = (level.mechanicalDoors ?? []).map((d) => ({
    id: d.id,
    x: d.x,
    y: d.y,
    w: d.w,
    h: d.h,
    openByDefault: Boolean(d.openByDefault),
    isOpen: Boolean(d.openByDefault),
    openProgress: d.openByDefault ? 1 : 0,
  }));

  const gravityZones: GravityZoneRuntime[] = (level.gravityZones ?? []).map((z) => ({
    id: z.id,
    x: z.x,
    y: z.y,
    w: z.w,
    h: z.h,
    effect: z.effect,
  }));

  const portals: PortalRuntime[] = (level.portals ?? []).map((p) => ({
    id: p.id,
    x: p.x,
    y: p.y,
    w: p.w ?? PORTAL_DEFAULT_W,
    h: p.h ?? PORTAL_DEFAULT_H,
    targetId: p.targetId,
    color: p.color ?? 'teal',
    dir: p.dir,
  }));

  const checkpoints: CheckpointRuntime[] = (level.checkpoints ?? []).map((cp) => ({
    id: cp.id,
    x: cp.x,
    y: cp.y,
    gravity: cp.gravity,
    activated: false,
  }));

  return {
    gravityCharges: maxCharges,
    maxGravityCharges: maxCharges,
    rechargeStations,
    polarityGates,
    gravityCrates,
    pressureSwitches,
    mechanicalDoors,
    gravityZones,
    portals,
    checkpoints,
    portalCooldown: 0,
    activeCheckpointId: null,
  };
}

export function updatePolarityGates(gates: PolarityGateRuntime[], gravity: GravityDir): void {
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    g.isOpen = (g.openWhen === 'up' && gravity === -1) || (g.openWhen === 'down' && gravity === 1);
  }
}

/**
 * Anti-trap collision check: a closed gate/door only blocks entities that are NOT
 * already overlapping it, preventing players or crates from ever getting stuck inside geometry.
 */
export function isGateBlockingEntity(gate: PolarityGateRuntime, entity: Rect): boolean {
  if (gate.isOpen) return false;
  return !rectsOverlap(entity, gate);
}

export function isDoorBlockingEntity(door: MechanicalDoorRuntime, entity: Rect): boolean {
  if (door.isOpen) return false;
  return !rectsOverlap(entity, door);
}

/**
 * Returns the active gravity zone effect overlapping the player center, if any.
 */
export function sampleGravityZone(
  zones: GravityZoneRuntime[],
  entity: Rect
): GravityZoneRuntime | null {
  const cx = entity.x + entity.w / 2;
  const cy = entity.y + entity.h / 2;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h) {
      return z;
    }
  }
  return null;
}

/**
 * Checks paired portal teleportation with strict anti-loop exit cooldown.
 */
export function stepPortals(
  state: MechanicsState,
  entity: Rect,
  dt: number
): { from: PortalRuntime; to: PortalRuntime; destX: number; destY: number; nudgeX: number; nudgeY: number } | null {
  if (state.portalCooldown > 0) {
    state.portalCooldown = Math.max(0, state.portalCooldown - dt);
    return null;
  }
  if (state.portals.length < 2) return null;

  for (let i = 0; i < state.portals.length; i++) {
    const p = state.portals[i];
    const pad: Rect = { x: p.x + 3, y: p.y + 4, w: Math.max(6, p.w - 6), h: Math.max(6, p.h - 8) };
    if (!rectsOverlap(entity, pad)) continue;

    const target = state.portals.find((o) => o.id === p.targetId);
    if (!target || target.id === p.id) continue;

    state.portalCooldown = PORTAL_COOLDOWN_SEC;
    let destX = target.x + target.w / 2 - entity.w / 2;
    let destY = target.y + target.h / 2 - entity.h / 2;
    let nudgeX = 0;
    let nudgeY = 0;

    if (target.dir === 'right') {
      destX = target.x + target.w + 6;
      nudgeX = 110;
    } else if (target.dir === 'left') {
      destX = target.x - entity.w - 6;
      nudgeX = -110;
    } else if (target.dir === 'up') {
      destY = target.y - entity.h - 6;
      nudgeY = -120;
    } else if (target.dir === 'down') {
      destY = target.y + target.h + 6;
      nudgeY = 120;
    }

    destX = Math.max(WALL_THICKNESS, Math.min(ARENA_WIDTH - WALL_THICKNESS - entity.w, destX));
    destY = Math.max(WALL_THICKNESS, Math.min(ARENA_HEIGHT - WALL_THICKNESS - entity.h, destY));

    return { from: p, to: target, destX, destY, nudgeX, nudgeY };
  }
  return null;
}

/**
 * Checks optional mid-chamber checkpoints and activates the first time the player enters.
 */
export function stepCheckpoints(
  state: MechanicsState,
  entity: Rect
): CheckpointRuntime | null {
  for (let i = 0; i < state.checkpoints.length; i++) {
    const cp = state.checkpoints[i];
    if (cp.activated) continue;
    const box: Rect = { x: cp.x - 18, y: cp.y - 26, w: 36, h: 52 };
    if (rectsOverlap(entity, box)) {
      cp.activated = true;
      state.activeCheckpointId = cp.id;
      return cp;
    }
  }
  return null;
}

/**
 * Steps recharge stations and returns refill event info if the player collected energy.
 */
export function stepRechargeStations(
  state: MechanicsState,
  playerRect: Rect,
  dt: number
): { station: RechargeStationRuntime; restored: number } | null {
  if (state.maxGravityCharges === null || state.gravityCharges === null) {
    return null;
  }

  for (let i = 0; i < state.rechargeStations.length; i++) {
    const st = state.rechargeStations[i];
    if (st.cooldownTimer > 0) {
      st.cooldownTimer = Math.max(0, st.cooldownTimer - dt);
    }
    if (st.used || st.cooldownTimer > 0) continue;
    if (state.gravityCharges >= state.maxGravityCharges) continue;

    const triggerBox: Rect = { x: st.x - 18, y: st.y - 22, w: 36, h: 44 };
    if (rectsOverlap(playerRect, triggerBox)) {
      const prev = state.gravityCharges;
      const amount = st.charges === null ? state.maxGravityCharges : st.charges;
      state.gravityCharges = Math.min(state.maxGravityCharges, prev + amount);
      const restored = state.gravityCharges - prev;
      if (st.oneTime) {
        st.used = true;
      } else {
        st.cooldownTimer = st.cooldown;
      }
      if (restored > 0) {
        return { station: st, restored };
      }
    }
  }
  return null;
}

/**
 * Deterministic fixed-timestep gravity crate physics using simple AABB resolution.
 * Prevents overlapping, tunneling (max 9.67 px/step at 60Hz), and infinite velocities.
 */
export function stepGravityCrates(
  crates: GravityCrateRuntime[],
  baseSolids: Rect[],
  gates: PolarityGateRuntime[],
  doors: MechanicalDoorRuntime[],
  gravity: GravityDir,
  dt: number,
  onLand?: (crate: GravityCrateRuntime) => void
): void {
  for (let i = 0; i < crates.length; i++) {
    const c = crates[i];
    const wasGrounded = c.grounded;
    c.grounded = false;

    c.vy += gravity * CRATE_GRAVITY * dt;
    if (c.vy > CRATE_MAX_VY) c.vy = CRATE_MAX_VY;
    if (c.vy < -CRATE_MAX_VY) c.vy = -CRATE_MAX_VY;

    c.y += c.vy * dt;

    for (let j = 0; j < baseSolids.length; j++) {
      const s = baseSolids[j];
      if (!rectsOverlap(c, s)) continue;
      if (c.vy > 0) {
        c.y = s.y - c.h;
        if (gravity === 1) c.grounded = true;
        c.vy = 0;
      } else if (c.vy < 0) {
        c.y = s.y + s.h;
        if (gravity === -1) c.grounded = true;
        c.vy = 0;
      }
    }

    for (let j = 0; j < gates.length; j++) {
      const g = gates[j];
      if (g.isOpen) continue;
      const prevRect: Rect = { x: c.x, y: c.y - c.vy * dt, w: c.w, h: c.h };
      if (rectsOverlap(prevRect, g)) continue;
      if (rectsOverlap(c, g)) {
        if (c.vy > 0) {
          c.y = g.y - c.h;
          if (gravity === 1) c.grounded = true;
          c.vy = 0;
        } else if (c.vy < 0) {
          c.y = g.y + g.h;
          if (gravity === -1) c.grounded = true;
          c.vy = 0;
        }
      }
    }

    for (let j = 0; j < doors.length; j++) {
      const d = doors[j];
      if (d.isOpen) continue;
      const prevRect: Rect = { x: c.x, y: c.y - c.vy * dt, w: c.w, h: c.h };
      if (rectsOverlap(prevRect, d)) continue;
      if (rectsOverlap(c, d)) {
        if (c.vy > 0) {
          c.y = d.y - c.h;
          if (gravity === 1) c.grounded = true;
          c.vy = 0;
        } else if (c.vy < 0) {
          c.y = d.y + d.h;
          if (gravity === -1) c.grounded = true;
          c.vy = 0;
        }
      }
    }

    for (let j = 0; j < crates.length; j++) {
      if (i === j) continue;
      const other = crates[j];
      if (!rectsOverlap(c, other)) continue;
      if (c.vy > 0) {
        c.y = other.y - c.h;
        if (gravity === 1) c.grounded = true;
        c.vy = 0;
      } else if (c.vy < 0) {
        c.y = other.y + other.h;
        if (gravity === -1) c.grounded = true;
        c.vy = 0;
      }
    }

    if (c.y < WALL_THICKNESS) {
      c.y = WALL_THICKNESS;
      c.vy = 0;
      if (gravity === -1) c.grounded = true;
    }
    if (c.y + c.h > ARENA_HEIGHT - WALL_THICKNESS) {
      c.y = ARENA_HEIGHT - WALL_THICKNESS - c.h;
      c.vy = 0;
      if (gravity === 1) c.grounded = true;
    }
    if (c.x < WALL_THICKNESS) c.x = WALL_THICKNESS;
    if (c.x + c.w > ARENA_WIDTH - WALL_THICKNESS) c.x = ARENA_WIDTH - WALL_THICKNESS - c.w;

    if (!wasGrounded && c.grounded && onLand) {
      onLand(c);
    }
  }
}

export function tryPushCrateX(
  crate: GravityCrateRuntime,
  deltaX: number,
  allCrates: GravityCrateRuntime[],
  baseSolids: Rect[],
  gates: PolarityGateRuntime[],
  doors: MechanicalDoorRuntime[]
): number {
  if (Math.abs(deltaX) < 0.01) return 0;
  const origX = crate.x;
  const maxStep = Math.sign(deltaX) * Math.min(Math.abs(deltaX), CRATE_PUSH_SPEED * (1 / 60));
  crate.x += maxStep;

  for (let i = 0; i < baseSolids.length; i++) {
    const s = baseSolids[i];
    if (!rectsOverlap(crate, s)) continue;
    crate.x = maxStep > 0 ? s.x - crate.w : s.x + s.w;
  }

  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    if (g.isOpen) continue;
    const prev: Rect = { x: origX, y: crate.y, w: crate.w, h: crate.h };
    if (rectsOverlap(prev, g)) continue;
    if (rectsOverlap(crate, g)) {
      crate.x = maxStep > 0 ? g.x - crate.w : g.x + g.w;
    }
  }

  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.isOpen) continue;
    const prev: Rect = { x: origX, y: crate.y, w: crate.w, h: crate.h };
    if (rectsOverlap(prev, d)) continue;
    if (rectsOverlap(crate, d)) {
      crate.x = maxStep > 0 ? d.x - crate.w : d.x + d.w;
    }
  }

  for (let i = 0; i < allCrates.length; i++) {
    const other = allCrates[i];
    if (other === crate) continue;
    if (!rectsOverlap(crate, other)) continue;
    crate.x = maxStep > 0 ? other.x - crate.w : other.x + other.w;
  }

  if (crate.x < WALL_THICKNESS) crate.x = WALL_THICKNESS;
  if (crate.x + crate.w > ARENA_WIDTH - WALL_THICKNESS) {
    crate.x = ARENA_WIDTH - WALL_THICKNESS - crate.w;
  }

  return crate.x - origX;
}

export function stepPressureSwitchesAndDoors(
  switches: PressureSwitchRuntime[],
  doors: MechanicalDoorRuntime[],
  crates: GravityCrateRuntime[],
  dt: number
): { toggledSwitch: PressureSwitchRuntime; active: boolean } | null {
  let changed: { toggledSwitch: PressureSwitchRuntime; active: boolean } | null = null;
  const activeDoorIds = new Set<string>();

  for (let i = 0; i < switches.length; i++) {
    const sw = switches[i];
    const padZone: Rect =
      sw.mount === 'floor'
        ? { x: sw.x + 2, y: sw.y - 6, w: sw.w - 4, h: sw.h + 8 }
        : { x: sw.x + 2, y: sw.y - 2, w: sw.w - 4, h: sw.h + 8 };

    let pressed = false;
    for (let j = 0; j < crates.length; j++) {
      if (rectsOverlap(crates[j], padZone)) {
        pressed = true;
        break;
      }
    }

    if (pressed !== sw.active) {
      sw.active = pressed;
      changed = { toggledSwitch: sw, active: pressed };
    }

    const target = sw.active ? 1 : 0;
    sw.pressAmount += (target - sw.pressAmount) * Math.min(1, dt * 16);

    if (sw.active) {
      for (let d = 0; d < sw.targetDoorIds.length; d++) {
        activeDoorIds.add(sw.targetDoorIds[d]);
      }
    }
  }

  for (let i = 0; i < doors.length; i++) {
    const door = doors[i];
    const triggered = activeDoorIds.has(door.id);
    door.isOpen = door.openByDefault ? !triggered : triggered;
    const target = door.isOpen ? 1 : 0;
    door.openProgress += (target - door.openProgress) * Math.min(1, dt * 14);
  }

  return changed;
}
