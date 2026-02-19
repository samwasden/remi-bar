export const SERVER_TICK_RATE_HZ = 60;
export const CLIENT_INPUT_RATE_HZ = 30;
export const SNAPSHOT_RATE_HZ = 20;
export const RECONNECT_GRACE_SECONDS = 20;
export const MAX_MESSAGES_PER_SECOND = 120;
export const MAX_INPUT_MESSAGES_PER_SECOND = 60;
export const MAX_SPECTATORS_PER_ROOM = 8;

export const FOOSBALL_GAME_ID = 'foosball' as const;
export type GameId = typeof FOOSBALL_GAME_ID;

export const FOOSBALL_MVP_SCORE_TO_WIN = 5;
