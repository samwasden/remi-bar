export const SERVER_TICK_RATE_HZ = 60;
export const CLIENT_INPUT_RATE_HZ = 30;
export const SNAPSHOT_RATE_HZ = 20;
export const RECONNECT_GRACE_SECONDS = 20;
export const MAX_MESSAGES_PER_SECOND = 120;
export const MAX_INPUT_MESSAGES_PER_SECOND = 60;
export const MAX_BAR_PURCHASE_MESSAGES_PER_SECOND = 8;
export const MAX_SPECTATORS_PER_ROOM = 8;

export const FOOSBALL_GAME_ID = 'foosball' as const;
export const POOL_GAME_ID = 'pool' as const;
export const GAME_IDS = [FOOSBALL_GAME_ID, POOL_GAME_ID] as const;
export type GameId = (typeof GAME_IDS)[number];

export const FOOSBALL_MVP_SCORE_TO_WIN = 5;

export const STARTING_CASH_CENTS = 1_000;
export const MATCH_WIN_REWARD_CENTS = 1_000;

export const VITAL_SEGMENTS_PER_BAR = 4;
export const STARTING_VITAL_SEGMENTS = 2;
export const VITAL_IDS = ['beer', 'caffeine', 'nicotine', 'water'] as const;
export type VitalId = (typeof VITAL_IDS)[number];

export interface PlayerVitals {
  beer: number;
  caffeine: number;
  nicotine: number;
  water: number;
}

export const VITAL_DECAY_INTERVAL_MS: Record<VitalId, number> = {
  beer: 5 * 60 * 1000,
  caffeine: 3 * 60 * 1000,
  nicotine: 10 * 60 * 1000,
  water: 2 * 60 * 1000,
};

export function createFullVitals(): PlayerVitals {
  const initialValue = Math.max(0, Math.min(VITAL_SEGMENTS_PER_BAR, STARTING_VITAL_SEGMENTS));
  return {
    beer: initialValue,
    caffeine: initialValue,
    nicotine: initialValue,
    water: initialValue,
  };
}

export function createNextDecayAtMs(nowMs: number): Record<VitalId, number> {
  return {
    beer: nowMs + VITAL_DECAY_INTERVAL_MS.beer,
    caffeine: nowMs + VITAL_DECAY_INTERVAL_MS.caffeine,
    nicotine: nowMs + VITAL_DECAY_INTERVAL_MS.nicotine,
    water: nowMs + VITAL_DECAY_INTERVAL_MS.water,
  };
}

export const BAR_ITEM_IDS = [
  'fat_tire_beer',
  'water',
  'coffee',
  'red_bull',
  'cigarettes',
  'zyn',
] as const;
export type BarItemId = (typeof BAR_ITEM_IDS)[number];

export interface BarItemDefinition {
  itemId: BarItemId;
  displayName: string;
  priceCents: number;
  effects: Partial<Record<VitalId, number>>;
}

export const BAR_ITEM_CATALOG: Record<BarItemId, BarItemDefinition> = {
  fat_tire_beer: {
    itemId: 'fat_tire_beer',
    displayName: 'Fat Tire',
    priceCents: 300,
    effects: { beer: 1 },
  },
  water: {
    itemId: 'water',
    displayName: 'Water',
    priceCents: 100,
    effects: { water: 1 },
  },
  coffee: {
    itemId: 'coffee',
    displayName: 'Coffee',
    priceCents: 200,
    effects: { caffeine: 1 },
  },
  red_bull: {
    itemId: 'red_bull',
    displayName: 'Red Bull',
    priceCents: 400,
    effects: { caffeine: 2 },
  },
  cigarettes: {
    itemId: 'cigarettes',
    displayName: 'Cigarettes',
    priceCents: 400,
    effects: { nicotine: 1 },
  },
  zyn: {
    itemId: 'zyn',
    displayName: 'Zyn',
    priceCents: 500,
    effects: { nicotine: 2 },
  },
};
