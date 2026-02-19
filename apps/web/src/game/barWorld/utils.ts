import {
  FOOSBALL_TABLE_POSITION,
  PLAYFIELD_HALF_LENGTH_WORLD,
  PLAYFIELD_HALF_WIDTH_WORLD,
  SIM_TABLE_HALF_LENGTH,
  SIM_TABLE_HALF_WIDTH,
} from './constants';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function simToWorldX(simX: number): number {
  return FOOSBALL_TABLE_POSITION.x + (simX / SIM_TABLE_HALF_WIDTH) * PLAYFIELD_HALF_WIDTH_WORLD;
}

export function simToWorldZ(simZ: number): number {
  return FOOSBALL_TABLE_POSITION.z + (simZ / SIM_TABLE_HALF_LENGTH) * PLAYFIELD_HALF_LENGTH_WORLD;
}

export function formatScore(value: number): string {
  const clamped = Math.max(0, Math.min(99, Math.floor(value)));
  return clamped.toString().padStart(2, '0');
}

export function toDigitalName(name: string, fallback: string): string {
  const source = name.trim().length === 0 ? fallback : name;
  return source
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '?')
    .slice(0, 8);
}
