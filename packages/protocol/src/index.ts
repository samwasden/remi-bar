import { z } from 'zod';
import {
  BAR_ITEM_IDS,
  FOOSBALL_GAME_ID,
  GAME_IDS,
  VITAL_SEGMENTS_PER_BAR,
} from '@hack/shared';

export const PROTOCOL_VERSION = 1 as const;
const teamSchema = z.enum(['home', 'away']);

const roomIdSchema = z.string().regex(/^\d{6}$/);
const playerNameSchema = z.string().min(1).max(24);
const playerIdSchema = z.string().min(1).max(64);
const rodIdSchema = z.string().min(1).max(64);
const reconnectTokenSchema = z.string().min(1).max(128);
const barItemIdSchema = z.enum(BAR_ITEM_IDS);
const gameIdSchema = z.enum(GAME_IDS);
const vitalValueSchema = z.number().int().min(0).max(VITAL_SEGMENTS_PER_BAR);
const phaseSchema = z.enum(['waiting', 'countdown', 'live', 'goal_pause', 'finished']);
const vitalsSchema = z.object({
  beer: vitalValueSchema,
  caffeine: vitalValueSchema,
  nicotine: vitalValueSchema,
  water: vitalValueSchema,
});

const message = <TType extends string, TPayload extends z.ZodTypeAny>(
  type: TType,
  payload: TPayload,
) =>
  z.object({
    type: z.literal(type),
    v: z.literal(PROTOCOL_VERSION),
    ts: z.number().int().nonnegative(),
    payload,
  });

export const helloMessageSchema = message(
  'hello',
  z.object({
    nickname: playerNameSchema,
    preferredGameId: gameIdSchema.default(FOOSBALL_GAME_ID),
    reconnectToken: reconnectTokenSchema.optional(),
  }),
);

export const pingMessageSchema = message(
  'ping',
  z.object({
    nonce: z.string(),
  }),
);

export const createRoomMessageSchema = message(
  'create_room',
  z.object({
    gameId: gameIdSchema.default(FOOSBALL_GAME_ID),
  }),
);

export const listRoomsMessageSchema = message(
  'list_rooms',
  z.object({
    gameId: gameIdSchema.default(FOOSBALL_GAME_ID),
  }),
);

export const joinRoomMessageSchema = message(
  'join_room',
  z.object({
    roomId: roomIdSchema,
    nickname: playerNameSchema,
  }),
);

export const leaveRoomMessageSchema = message(
  'leave_room',
  z.object({
    roomId: roomIdSchema,
  }),
);

export const setReadyMessageSchema = message(
  'set_ready',
  z.object({
    roomId: roomIdSchema,
    ready: z.boolean(),
  }),
);

export const playerInputMessageSchema = message(
  'player_input',
  z.object({
    roomId: roomIdSchema,
    seq: z.number().int().nonnegative(),
    rodId: rodIdSchema,
    slide: z.number().min(-1).max(1),
    spin: z.number().min(-1).max(1),
  }),
);

export const resetBallMessageSchema = message(
  'reset_ball',
  z.object({
    roomId: roomIdSchema,
  }),
);

export const poolShotMessageSchema = message(
  'pool_shot',
  z.object({
    roomId: roomIdSchema,
    seq: z.number().int().nonnegative(),
    angle: z.number(),
    power: z.number().min(0).max(1),
  }),
);

export const poolPlaceCueBallMessageSchema = message(
  'pool_place_cue_ball',
  z.object({
    roomId: roomIdSchema,
    x: z.number(),
    z: z.number(),
  }),
);

export const barPurchaseMessageSchema = message(
  'bar_purchase',
  z.object({
    itemId: barItemIdSchema,
  }),
);

export const clientMessageSchema = z.discriminatedUnion('type', [
  helloMessageSchema,
  pingMessageSchema,
  createRoomMessageSchema,
  listRoomsMessageSchema,
  joinRoomMessageSchema,
  leaveRoomMessageSchema,
  setReadyMessageSchema,
  playerInputMessageSchema,
  resetBallMessageSchema,
  poolShotMessageSchema,
  poolPlaceCueBallMessageSchema,
  barPurchaseMessageSchema,
]);

export const helloAckMessageSchema = message(
  'hello_ack',
  z.object({
    playerId: playerIdSchema,
    protocolVersion: z.literal(PROTOCOL_VERSION),
    reconnectToken: reconnectTokenSchema,
    reconnected: z.boolean(),
  }),
);

export const pongMessageSchema = message(
  'pong',
  z.object({
    nonce: z.string(),
  }),
);

export const roomStateMessageSchema = message(
  'room_state',
  z.object({
    roomId: roomIdSchema,
    gameId: gameIdSchema,
    players: z.array(
      z.object({
        playerId: playerIdSchema,
        nickname: playerNameSchema,
        ready: z.boolean(),
        connected: z.boolean(),
      }),
    ),
    spectators: z.number().int().nonnegative(),
  }),
);

export const roomDirectoryMessageSchema = message(
  'room_directory',
  z.object({
    gameId: gameIdSchema,
    rooms: z.array(
      z.object({
        roomId: roomIdSchema,
        players: z.number().int().min(0).max(2),
        spectators: z.number().int().nonnegative(),
        hasOpenSeat: z.boolean(),
      }),
    ),
  }),
);

export const matchEventMessageSchema = message(
  'match_event',
  z.object({
    roomId: roomIdSchema,
    event: z.enum(['goal', 'reset', 'match_finished']),
    homeScore: z.number().int().nonnegative(),
    awayScore: z.number().int().nonnegative(),
  }),
);

export const poolMatchEventMessageSchema = message(
  'pool_match_event',
  z.object({
    roomId: roomIdSchema,
    event: z.enum([
      'rack_reset',
      'shot_started',
      'ball_pocketed',
      'foul',
      'turn_changed',
      'match_finished',
    ]),
    actingTeam: teamSchema.nullable(),
    winnerTeam: teamSchema.nullable(),
    ballId: z.string().nullable(),
    reason: z.string().nullable(),
  }),
);

export const snapshotMessageSchema = message(
  'snapshot',
  z.object({
    roomId: roomIdSchema,
    serverTick: z.number().int().nonnegative(),
    phase: phaseSchema,
    phaseEndsAtMs: z.number().int().nonnegative().nullable(),
    homeScore: z.number().int().nonnegative(),
    awayScore: z.number().int().nonnegative(),
    ball: z.object({
      x: z.number(),
      z: z.number(),
      vx: z.number(),
      vz: z.number(),
    }),
    rods: z.array(
      z.object({
        rodId: rodIdSchema,
        team: teamSchema,
        z: z.number(),
        slide: z.number(),
        spin: z.number(),
      }),
    ),
    lastProcessedSeqByPlayer: z.record(playerIdSchema, z.number().int().nonnegative()),
  }),
);

export const poolSnapshotMessageSchema = message(
  'pool_snapshot',
  z.object({
    roomId: roomIdSchema,
    serverTick: z.number().int().nonnegative(),
    phase: phaseSchema,
    phaseEndsAtMs: z.number().int().nonnegative().nullable(),
    currentTurn: teamSchema,
    ballInHandTeam: teamSchema.nullable(),
    groups: z.object({
      home: z.enum(['solids', 'stripes']).nullable(),
      away: z.enum(['solids', 'stripes']).nullable(),
    }),
    balls: z.array(
      z.object({
        ballId: z.string().min(1).max(32),
        kind: z.enum(['cue', 'solid', 'stripe', 'eight']),
        number: z.number().int().min(0).max(15).nullable(),
        x: z.number(),
        z: z.number(),
        vx: z.number(),
        vz: z.number(),
        pocketed: z.boolean(),
      }),
    ),
    lastProcessedSeqByPlayer: z.record(playerIdSchema, z.number().int().nonnegative()),
  }),
);

export const playerVitalsMessageSchema = message(
  'player_vitals',
  z.object({
    cashCents: z.number().int().nonnegative(),
    vitals: vitalsSchema,
  }),
);

export const barPurchaseResultMessageSchema = message(
  'bar_purchase_result',
  z.discriminatedUnion('ok', [
    z.object({
      ok: z.literal(true),
      itemId: barItemIdSchema,
      cashCents: z.number().int().nonnegative(),
      vitals: vitalsSchema,
    }),
    z.object({
      ok: z.literal(false),
      itemId: barItemIdSchema,
      reason: z.enum(['insufficient_funds', 'unknown_item']),
      cashCents: z.number().int().nonnegative(),
      vitals: vitalsSchema,
    }),
  ]),
);

export const errorMessageSchema = message(
  'error',
  z.object({
    code: z.string(),
    message: z.string(),
  }),
);

export const serverMessageSchema = z.discriminatedUnion('type', [
  helloAckMessageSchema,
  pongMessageSchema,
  roomStateMessageSchema,
  roomDirectoryMessageSchema,
  matchEventMessageSchema,
  poolMatchEventMessageSchema,
  snapshotMessageSchema,
  poolSnapshotMessageSchema,
  playerVitalsMessageSchema,
  barPurchaseResultMessageSchema,
  errorMessageSchema,
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ServerMessage = z.infer<typeof serverMessageSchema>;

export function parseClientMessage(input: unknown): ClientMessage {
  return clientMessageSchema.parse(input);
}

export function parseServerMessage(input: unknown): ServerMessage {
  return serverMessageSchema.parse(input);
}
