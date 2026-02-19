import { z } from 'zod';

export const PROTOCOL_VERSION = 1 as const;
export const FOOSBALL_GAME_ID = 'foosball' as const;
const teamSchema = z.enum(['home', 'away']);

const roomIdSchema = z.string().regex(/^\d{6}$/);
const playerNameSchema = z.string().min(1).max(24);
const playerIdSchema = z.string().min(1).max(64);
const rodIdSchema = z.string().min(1).max(64);
const reconnectTokenSchema = z.string().min(1).max(128);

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
    preferredGameId: z.literal(FOOSBALL_GAME_ID).default(FOOSBALL_GAME_ID),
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
    gameId: z.literal(FOOSBALL_GAME_ID).default(FOOSBALL_GAME_ID),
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

export const clientMessageSchema = z.discriminatedUnion('type', [
  helloMessageSchema,
  pingMessageSchema,
  createRoomMessageSchema,
  joinRoomMessageSchema,
  leaveRoomMessageSchema,
  setReadyMessageSchema,
  playerInputMessageSchema,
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
    gameId: z.literal(FOOSBALL_GAME_ID),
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

export const matchEventMessageSchema = message(
  'match_event',
  z.object({
    roomId: roomIdSchema,
    event: z.enum(['goal', 'reset', 'match_finished']),
    homeScore: z.number().int().nonnegative(),
    awayScore: z.number().int().nonnegative(),
  }),
);

export const snapshotMessageSchema = message(
  'snapshot',
  z.object({
    roomId: roomIdSchema,
    serverTick: z.number().int().nonnegative(),
    phase: z.enum(['waiting', 'countdown', 'live', 'goal_pause', 'finished']),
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
  matchEventMessageSchema,
  snapshotMessageSchema,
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
