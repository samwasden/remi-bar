import type { AddressInfo } from 'node:net';

import { PROTOCOL_VERSION, parseServerMessage, type ClientMessage, type ServerMessage } from '@hack/protocol';
import { CLIENT_INPUT_RATE_HZ, FOOSBALL_GAME_ID } from '@hack/shared';
import { WebSocket, type RawData, type WebSocketServer } from 'ws';

import { startServer } from './index';

const HOME_ROD_IDS = ['home_goalie', 'home_defense', 'home_midfield', 'home_striker'] as const;
const AWAY_ROD_IDS = ['away_goalie', 'away_defense', 'away_midfield', 'away_striker'] as const;
const textDecoder = new TextDecoder();

interface WaitForMessageOptions<TType extends ServerMessage['type']> {
  predicate?: (message: Extract<ServerMessage, { type: TType }>) => boolean;
  timeoutMs?: number;
}

interface BotStats {
  messagesReceived: number;
  snapshotsReceived: number;
  matchFinishedEvents: number;
  errorsReceived: number;
  rateLimitErrors: number;
  unexpectedDisconnects: number;
}

interface SoakPair {
  roomId: string;
  homeBot: SoakBot;
  awayBot: SoakBot;
}

function rawToText(raw: RawData): string {
  if (typeof raw === 'string') {
    return raw;
  }
  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString('utf8');
  }
  return textDecoder.decode(raw);
}

function envNumber(name: string, fallback: number, min = 0): number {
  const raw = process.env[name];
  if (raw === undefined) {
    return fallback;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(min, parsed);
}

function sendMessage<TType extends ClientMessage['type']>(
  socket: WebSocket,
  type: TType,
  payload: Extract<ClientMessage, { type: TType }>['payload'],
): void {
  if (socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(
    JSON.stringify({
      type,
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload,
    }),
  );
}

class SoakBot {
  readonly name: string;
  readonly nickname: string;
  readonly stats: BotStats = {
    messagesReceived: 0,
    snapshotsReceived: 0,
    matchFinishedEvents: 0,
    errorsReceived: 0,
    rateLimitErrors: 0,
    unexpectedDisconnects: 0,
  };

  playerId: string | null = null;
  roomId: string | null = null;

  private readonly wsUrl: string;
  private socket: WebSocket | null = null;
  private seq = 0;
  private closeIntentional = false;
  private inputInterval: ReturnType<typeof setInterval> | null = null;
  private readonly listeners = new Set<(message: ServerMessage) => void>();

  constructor(name: string, wsUrl: string) {
    this.name = name;
    this.nickname = name;
    this.wsUrl = wsUrl;
  }

  async connect(): Promise<void> {
    const socket = new WebSocket(this.wsUrl);
    this.socket = socket;
    this.closeIntentional = false;

    socket.on('message', (raw) => {
      try {
        const parsed = parseServerMessage(JSON.parse(rawToText(raw)));
        this.onMessage(parsed);
      } catch {
        this.stats.errorsReceived += 1;
      }
    });

    socket.on('close', () => {
      if (!this.closeIntentional) {
        this.stats.unexpectedDisconnects += 1;
      }
    });

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`[soak] ${this.name}: timed out waiting for websocket open.`));
      }, 6_000);

      socket.once('open', () => {
        clearTimeout(timer);
        resolve();
      });
      socket.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  sendHello(): void {
    if (this.socket === null) {
      return;
    }

    sendMessage(this.socket, 'hello', {
      nickname: this.nickname,
      preferredGameId: FOOSBALL_GAME_ID,
    });
  }

  sendCreateRoom(): void {
    if (this.socket === null) {
      return;
    }

    sendMessage(this.socket, 'create_room', {
      gameId: FOOSBALL_GAME_ID,
    });
  }

  sendJoinRoom(roomId: string): void {
    if (this.socket === null) {
      return;
    }

    sendMessage(this.socket, 'join_room', {
      roomId,
      nickname: this.nickname,
    });
  }

  sendReady(roomId: string): void {
    if (this.socket === null) {
      return;
    }

    sendMessage(this.socket, 'set_ready', {
      roomId,
      ready: true,
    });
  }

  startInput(rodIds: readonly string[]): void {
    if (this.socket === null || this.roomId === null || this.inputInterval !== null) {
      return;
    }

    const socket = this.socket;
    const roomId = this.roomId;
    let rodIndex = 0;

    this.inputInterval = setInterval(() => {
      if (socket.readyState !== WebSocket.OPEN) {
        return;
      }

      const rodId = rodIds[rodIndex % rodIds.length];
      rodIndex += 1;
      if (rodId === undefined) {
        return;
      }

      this.seq += 1;
      sendMessage(socket, 'player_input', {
        roomId,
        seq: this.seq,
        rodId,
        slide: Math.sin(this.seq * 0.11),
        spin: Math.cos(this.seq * 0.09),
      });
    }, 1000 / CLIENT_INPUT_RATE_HZ);
  }

  stopInput(): void {
    if (this.inputInterval !== null) {
      clearInterval(this.inputInterval);
      this.inputInterval = null;
    }
  }

  async close(): Promise<void> {
    this.stopInput();
    const socket = this.socket;
    this.socket = null;
    if (socket === null) {
      return;
    }

    this.closeIntentional = true;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        socket.terminate();
        resolve();
      }, 2_000);

      socket.once('close', () => {
        clearTimeout(timer);
        resolve();
      });

      socket.close();
    });
  }

  async waitForMessage<TType extends ServerMessage['type']>(
    type: TType,
    options: WaitForMessageOptions<TType> = {},
  ): Promise<Extract<ServerMessage, { type: TType }>> {
    const predicate = options.predicate ?? (() => true);
    const timeoutMs = options.timeoutMs ?? 5_000;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error(`[soak] ${this.name}: timed out waiting for ${type}.`));
      }, timeoutMs);

      const listener = (message: ServerMessage) => {
        if (message.type !== type) {
          return;
        }

        const typed = message as Extract<ServerMessage, { type: TType }>;
        if (!predicate(typed)) {
          return;
        }

        clearTimeout(timer);
        this.listeners.delete(listener);
        resolve(typed);
      };

      this.listeners.add(listener);
    });
  }

  private onMessage(message: ServerMessage): void {
    this.stats.messagesReceived += 1;

    switch (message.type) {
      case 'hello_ack':
        this.playerId = message.payload.playerId;
        break;
      case 'room_state': {
        this.roomId = message.payload.roomId;
        const self = this.playerId === null
          ? undefined
          : message.payload.players.find((player) => player.playerId === this.playerId);
        if (self !== undefined && message.payload.players.length === 2 && !self.ready) {
          this.sendReady(message.payload.roomId);
        }
        break;
      }
      case 'snapshot':
        this.stats.snapshotsReceived += 1;
        break;
      case 'match_event':
        if (message.payload.event === 'match_finished') {
          this.stats.matchFinishedEvents += 1;
        }
        break;
      case 'error':
        this.stats.errorsReceived += 1;
        if (
          message.payload.code === 'rate_limited' ||
          message.payload.code === 'input_rate_limited'
        ) {
          this.stats.rateLimitErrors += 1;
        }
        break;
      default:
        break;
    }

    for (const listener of this.listeners) {
      listener(message);
    }
  }
}

async function setupPair(pairIndex: number, wsUrl: string): Promise<SoakPair> {
  const homeBot = new SoakBot(`pair-${pairIndex}-home`, wsUrl);
  const awayBot = new SoakBot(`pair-${pairIndex}-away`, wsUrl);

  await Promise.all([homeBot.connect(), awayBot.connect()]);

  const homeAck = homeBot.waitForMessage('hello_ack');
  const awayAck = awayBot.waitForMessage('hello_ack');
  homeBot.sendHello();
  awayBot.sendHello();
  await Promise.all([homeAck, awayAck]);

  const roomCreated = homeBot.waitForMessage('room_state', {
    predicate: (message) => message.payload.players.length >= 1,
    timeoutMs: 8_000,
  });
  homeBot.sendCreateRoom();
  const roomId = (await roomCreated).payload.roomId;

  const joinSeenByHome = homeBot.waitForMessage('room_state', {
    predicate: (message) => message.payload.roomId === roomId && message.payload.players.length === 2,
    timeoutMs: 8_000,
  });
  const joinSeenByAway = awayBot.waitForMessage('room_state', {
    predicate: (message) => message.payload.roomId === roomId && message.payload.players.length === 2,
    timeoutMs: 8_000,
  });
  awayBot.sendJoinRoom(roomId);
  await Promise.all([joinSeenByHome, joinSeenByAway]);

  homeBot.sendReady(roomId);
  awayBot.sendReady(roomId);
  homeBot.startInput(HOME_ROD_IDS);
  awayBot.startInput(AWAY_ROD_IDS);

  return {
    roomId,
    homeBot,
    awayBot,
  };
}

function summarizePairs(pairs: SoakPair[]): BotStats {
  const summary: BotStats = {
    messagesReceived: 0,
    snapshotsReceived: 0,
    matchFinishedEvents: 0,
    errorsReceived: 0,
    rateLimitErrors: 0,
    unexpectedDisconnects: 0,
  };

  for (const pair of pairs) {
    const bots = [pair.homeBot, pair.awayBot];
    for (const bot of bots) {
      summary.messagesReceived += bot.stats.messagesReceived;
      summary.snapshotsReceived += bot.stats.snapshotsReceived;
      summary.matchFinishedEvents += bot.stats.matchFinishedEvents;
      summary.errorsReceived += bot.stats.errorsReceived;
      summary.rateLimitErrors += bot.stats.rateLimitErrors;
      summary.unexpectedDisconnects += bot.stats.unexpectedDisconnects;
    }
  }

  return summary;
}

async function closePair(pair: SoakPair): Promise<void> {
  await Promise.all([pair.homeBot.close(), pair.awayBot.close()]);
}

async function closeServer(server: WebSocketServer): Promise<void> {
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
}

async function runSoak(): Promise<void> {
  const durationSeconds = envNumber('SOAK_DURATION_SECONDS', 1_800, 1);
  const pairCount = envNumber('SOAK_PAIR_COUNT', 2, 1);
  const reportIntervalSeconds = envNumber('SOAK_REPORT_INTERVAL_SECONDS', 15, 1);
  const port = envNumber('SOAK_PORT', 3011, 1);

  const server = startServer(port);
  const address = server.address();
  if (address === null || typeof address === 'string') {
    await closeServer(server);
    throw new Error('[soak] failed to resolve server listening address.');
  }

  const wsUrl = `ws://127.0.0.1:${(address as AddressInfo).port}`;
  const pairs: SoakPair[] = [];

  console.log(
    `[soak] starting: duration=${durationSeconds}s pairCount=${pairCount} reportInterval=${reportIntervalSeconds}s url=${wsUrl}`,
  );

  try {
    for (let index = 1; index <= pairCount; index += 1) {
      const pair = await setupPair(index, wsUrl);
      pairs.push(pair);
      console.log(`[soak] pair ${index} ready in room ${pair.roomId}`);
    }

    const startedAt = Date.now();
    const reporter = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
      const summary = summarizePairs(pairs);
      console.log(
        `[soak] t=${elapsedSeconds}s snapshots=${summary.snapshotsReceived} matchFinished=${summary.matchFinishedEvents} errors=${summary.errorsReceived} disconnects=${summary.unexpectedDisconnects}`,
      );
    }, reportIntervalSeconds * 1000);

    await new Promise<void>((resolve) => {
      const onSignal = () => resolve();
      process.once('SIGINT', onSignal);
      process.once('SIGTERM', onSignal);
      setTimeout(resolve, durationSeconds * 1000);
    });
    clearInterval(reporter);

    const summary = summarizePairs(pairs);
    const failed = summary.errorsReceived > 0 || summary.unexpectedDisconnects > 0;

    console.log(
      `[soak] complete: snapshots=${summary.snapshotsReceived} matchFinished=${summary.matchFinishedEvents} errors=${summary.errorsReceived} rateLimitErrors=${summary.rateLimitErrors} disconnects=${summary.unexpectedDisconnects}`,
    );

    process.exitCode = failed ? 1 : 0;
  } finally {
    for (const pair of pairs) {
      await closePair(pair);
    }
    await closeServer(server);
  }
}

void runSoak().catch((error: unknown) => {
  console.error('[soak] fatal error', error);
  process.exit(1);
});
