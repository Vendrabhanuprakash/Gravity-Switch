import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PlatformDef,
  SpikeDef,
  WALL_THICKNESS,
} from '../types';

export const W = ARENA_WIDTH;
export const H = ARENA_HEIGHT;
export const T = WALL_THICKNESS;
export const FLOOR = H - T; // 684
export const CEIL = T; // 36
export const LEFT = T; // 36
export const RIGHT = W - T; // 1244
export const PW = 30;
export const PH = 38;
export const EXIT_W = 62;
export const EXIT_H = 94;

export function frameWalls(tone: 'cyan' | 'violet' | 'neutral' = 'neutral'): PlatformDef[] {
  return [
    { id: 'wall-top', x: 0, y: 0, w: W, h: T, tone },
    { id: 'wall-bottom', x: 0, y: FLOOR, w: W, h: T, tone },
    { id: 'wall-left', x: 0, y: T, w: T, h: H - T * 2, tone },
    { id: 'wall-right', x: RIGHT, y: T, w: T, h: H - T * 2, tone },
  ];
}

export function spikeRow(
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

export function exitFloor(x = 1130): { x: number; y: number; w: number; h: number } {
  return { x, y: FLOOR - EXIT_H, w: EXIT_W, h: EXIT_H };
}

export function exitCeil(x = 1130): { x: number; y: number; w: number; h: number } {
  return { x, y: CEIL, w: EXIT_W, h: EXIT_H };
}

export function spawnFloor(x = 92) {
  return { x, y: FLOOR - PH, gravity: 1 as const };
}

export function spawnCeil(x = 92) {
  return { x, y: CEIL, gravity: -1 as const };
}
