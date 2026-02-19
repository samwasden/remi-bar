import { useMemo } from 'react';

import { BAR_COUNTER_HEIGHT, BAR_COUNTER_POSITION, BACK_BAR_DEPTH, BACK_BAR_POSITION } from './constants';

export type BottleProfile = 'classic' | 'longneck' | 'stubby' | 'decanter';

export interface RoundBottleProp {
  key: string;
  x: number;
  y: number;
  z: number;
  liquidColor: string;
  height: number;
  radius: number;
  profile: BottleProfile;
  fill: number;
}

export interface SquareBottleProp {
  key: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  liquidColor: string;
  fill: number;
  neckHeight: number;
}

function seededUnit(seed: number): number {
  const value = Math.sin(seed * 127.1) * 43758.5453123;
  return value - Math.floor(value);
}

export function useBottleProps() {
  return useMemo(() => {
    const liquorPalette = [
      '#7a5a34', '#6f4e2f', '#6a532f', '#6c4630', '#5e422a', '#775632', '#594129', '#83633a', '#715338',
      '#634932', '#66553a', '#754d31', '#5a402d', '#85643b', '#5c3f2b', '#6f5435', '#704831', '#73593a',
      '#65472f', '#7b5a34',
    ] as const;
    const roundProfiles: readonly BottleProfile[] = ['classic', 'longneck', 'stubby', 'decanter'];
    const shelfRows = [
      { key: 'row1', y: 1.22, z: BACK_BAR_POSITION.z + BACK_BAR_DEPTH * 0.5 + 0.06, startX: -3.34, endX: 2.4, count: 30 },
      { key: 'row2', y: 1.69, z: BACK_BAR_POSITION.z + BACK_BAR_DEPTH * 0.5 + 0.07, startX: -3.08, endX: 2.36, count: 27 },
      { key: 'row3', y: 2.17, z: BACK_BAR_POSITION.z + BACK_BAR_DEPTH * 0.5 + 0.06, startX: -2.34, endX: 2.24, count: 21 },
    ] as const;

    const roundProps: RoundBottleProp[] = [];
    const squareProps: SquareBottleProp[] = [];

    shelfRows.forEach((row, rowIndex) => {
      for (let index = 0; index < row.count; index += 1) {
        const progress = row.count > 1 ? index / (row.count - 1) : 0.5;
        const seedBase = rowIndex * 1000 + index * 37 + 11;
        const x = row.startX + (row.endX - row.startX) * progress + (seededUnit(seedBase) - 0.5) * 0.07;
        const y = row.y + (seededUnit(seedBase + 1) - 0.5) * 0.04;
        const z = row.z + (seededUnit(seedBase + 2) - 0.5) * 0.03;
        const liquidColor = liquorPalette[Math.floor(seededUnit(seedBase + 3) * liquorPalette.length)] ?? liquorPalette[0];
        const fill = 0.42 + seededUnit(seedBase + 4) * 0.34;
        const heightBase = rowIndex === 2 ? 0.26 : 0.29;
        const heightRange = rowIndex === 2 ? 0.09 : 0.13;
        const height = heightBase + seededUnit(seedBase + 5) * heightRange;
        const squareChance = 0.45 + rowIndex * 0.04;

        if (seededUnit(seedBase + 6) < squareChance) {
          const width = 0.082 + seededUnit(seedBase + 7) * 0.052;
          const depth = width * (0.72 + seededUnit(seedBase + 8) * 0.34);
          const neckHeight = 0.045 + seededUnit(seedBase + 9) * 0.045;
          squareProps.push({
            key: `${row.key}_square_${index}`,
            x,
            y,
            z,
            width,
            height: height * (0.92 + seededUnit(seedBase + 10) * 0.16),
            depth,
            liquidColor,
            fill,
            neckHeight,
          });
        } else {
          const radius = 0.048 + seededUnit(seedBase + 7) * 0.036;
          const profile = roundProfiles[Math.floor(seededUnit(seedBase + 8) * roundProfiles.length)] ?? 'classic';
          roundProps.push({ key: `${row.key}_round_${index}`, x, y, z, liquidColor, height, radius, profile, fill });
        }
      }
    });

    return { roundProps, squareProps };
  }, []);
}

const counterTopY = BAR_COUNTER_POSITION.y + BAR_COUNTER_HEIGHT * 0.5 + 0.11;

export const CIGARETTE_BOX_PROPS = [
  { key: 'cig_box_counter', x: 1.22, y: counterTopY, z: BAR_COUNTER_POSITION.z + 0.3, color: '#d9d5cd', width: 0.18, height: 0.08, depth: 0.11 },
] as const;

export const PACK_CIGARETTE_OFFSETS = [0] as const;

export const ZYN_TIN_PROPS = [
  { key: 'zyn_1', x: 0.84, y: counterTopY - 0.012, z: BAR_COUNTER_POSITION.z + 0.2, color: '#f4f4f4' },
  { key: 'zyn_2', x: 1.0, y: counterTopY - 0.012, z: BAR_COUNTER_POSITION.z + 0.2, color: '#dce5f8' },
] as const;

export const COUNTER_GLASS_PROPS = [
  { key: 'glass_1', x: -1.52, z: BAR_COUNTER_POSITION.z + 0.18, radius: 0.074, height: 0.19 },
  { key: 'glass_2', x: -1.03, z: BAR_COUNTER_POSITION.z + 0.21, radius: 0.062, height: 0.2 },
] as const;

export const COASTER_PROPS = [{ key: 'coaster_1', x: -1.52, z: BAR_COUNTER_POSITION.z + 0.18, radius: 0.084 }] as const;
export const NAPKIN_PROPS = [{ key: 'napkin_1', x: 1.58, z: BAR_COUNTER_POSITION.z + 0.24, rotationY: -Math.PI * 0.15 }] as const;
export const LOOSE_CIGARETTE_PROPS = [
  { key: 'loose_cig_1', x: 1.54, y: counterTopY + 0.012, z: BAR_COUNTER_POSITION.z + 0.22, rz: Math.PI * 0.12 },
] as const;

export { counterTopY };
