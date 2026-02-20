import type { AddressInfo } from 'node:net';

import { PROTOCOL_VERSION, type ClientMessage, parseServerMessage, type ServerMessage } from '@hack/protocol';
import {
  BAR_ITEM_CATALOG,
  FOOSBALL_GAME_ID,
  MATCH_WIN_REWARD_CENTS,
  POOL_GAME_ID,
  STARTING_CASH_CENTS,
  STARTING_VITAL_SEGMENTS,
  VITAL_SEGMENTS_PER_BAR,
} from '@hack/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket, type RawData, type WebSocketServer } from 'ws';

import { startServer, type PoolServerGameRuntime, type ServerGameRuntime } from './index';

interface TestClient {
  socket: WebSocket;
  messages: ServerMessage[];
  closeInfo: { code: number; reason: string } | null;
}

interface WaitForMessageOptions<TType extends ServerMessage['type']> {
  predicate?: (message: Extract<ServerMessage, { type: TType }>) => boolean;
  timeoutMs?: number;
  fromIndex?: number;
}

const HOME_ROD_IDS = ['home_goalie', 'home_defense', 'home_midfield', 'home_striker'] as const;
const AWAY_ROD_IDS = ['away_goalie', 'away_defense', 'away_midfield', 'away_striker'] as const;
const SCRIPTED_RODS = [
  { rodId: 'home_goalie', team: 'home', z: -1, slide: 0, spin: 0 },
  { rodId: 'home_defense', team: 'home', z: -0.66, slide: 0, spin: 0 },
  { rodId: 'home_midfield', team: 'home', z: -0.18, slide: 0, spin: 0 },
  { rodId: 'home_striker', team: 'home', z: 0.46, slide: 0, spin: 0 },
  { rodId: 'away_goalie', team: 'away', z: 1, slide: 0, spin: 0 },
  { rodId: 'away_defense', team: 'away', z: 0.66, slide: 0, spin: 0 },
  { rodId: 'away_midfield', team: 'away', z: 0.18, slide: 0, spin: 0 },
  { rodId: 'away_striker', team: 'away', z: -0.46, slide: 0, spin: 0 },
] as const satisfies ReturnType<ServerGameRuntime['serializeSnapshot']>['rods'];

const activeServers: WebSocketServer[] = [];
const activeClients: TestClient[] = [];
const textDecoder = new TextDecoder();

class ScriptedMatchGame implements ServerGameRuntime {
  private phase: ReturnType<ServerGameRuntime['serializeSnapshot']>['phase'] = 'waiting';
  private phaseEndsAtMs: number | null = null;
  private homeScore = 0;
  private awayScore = 0;
  private lastProcessedSeqByPlayer: Record<string, number> = {};
  private pendingEvents: ReturnType<ServerGameRuntime['consumeMatchEvents']> = [];
  private liveTicks = 0;
  private nextGoalTeam: 'home' | 'away' = 'home';

  applyInput(input: Parameters<ServerGameRuntime['applyInput']>[0]): void {
    this.lastProcessedSeqByPlayer[input.playerId] = input.seq;
  }

  syncLobbyState(
    homePlayerId: string | null,
    awayPlayerId: string | null,
    readyByPlayerId: Record<string, boolean>,
    nowMs: number,
  ): void {
    const bothReady =
      homePlayerId !== null &&
      awayPlayerId !== null &&
      readyByPlayerId[homePlayerId] === true &&
      readyByPlayerId[awayPlayerId] === true;

    if (!bothReady) {
      this.phase = 'waiting';
      this.phaseEndsAtMs = null;
      this.homeScore = 0;
      this.awayScore = 0;
      this.pendingEvents = [];
      this.liveTicks = 0;
      this.nextGoalTeam = 'home';
      return;
    }

    if (this.phase === 'waiting') {
      this.phase = 'countdown';
      this.phaseEndsAtMs = nowMs + 80;
    }
  }

  tick(ctx: Parameters<ServerGameRuntime['tick']>[0]): void {
    if (this.phase === 'countdown' && this.phaseEndsAtMs !== null && ctx.nowMs >= this.phaseEndsAtMs) {
      this.phase = 'live';
      this.phaseEndsAtMs = null;
      this.liveTicks = 0;
    }

    if (this.phase === 'goal_pause' && this.phaseEndsAtMs !== null && ctx.nowMs >= this.phaseEndsAtMs) {
      this.phase = 'live';
      this.phaseEndsAtMs = null;
      this.liveTicks = 0;
      this.pendingEvents.push({
        event: 'reset',
        homeScore: this.homeScore,
        awayScore: this.awayScore,
      });
    }

    if (this.phase !== 'live') {
      return;
    }

    this.liveTicks += 1;
    if (this.liveTicks < 3) {
      return;
    }
    this.liveTicks = 0;

    if (this.nextGoalTeam === 'home') {
      this.homeScore += 1;
      this.nextGoalTeam = 'away';
    } else {
      this.awayScore += 1;
      this.nextGoalTeam = 'home';
    }

    this.pendingEvents.push({
      event: 'goal',
      homeScore: this.homeScore,
      awayScore: this.awayScore,
    });

    if (this.homeScore >= 5 || this.awayScore >= 5) {
      this.phase = 'finished';
      this.phaseEndsAtMs = null;
      this.pendingEvents.push({
        event: 'match_finished',
        homeScore: this.homeScore,
        awayScore: this.awayScore,
      });
      return;
    }

    this.phase = 'goal_pause';
    this.phaseEndsAtMs = ctx.nowMs + 35;
  }

  consumeMatchEvents(): ReturnType<ServerGameRuntime['consumeMatchEvents']> {
    const events = [...this.pendingEvents];
    this.pendingEvents = [];
    return events;
  }

  requestBallReset(playerId: string): boolean {
    if (playerId.length === 0) {
      return false;
    }
    if (this.phase !== 'countdown' && this.phase !== 'live' && this.phase !== 'goal_pause') {
      return false;
    }

    this.phase = 'live';
    this.phaseEndsAtMs = null;
    this.liveTicks = 0;
    this.pendingEvents.push({
      event: 'reset',
      homeScore: this.homeScore,
      awayScore: this.awayScore,
    });
    return true;
  }

  serializeSnapshot(): ReturnType<ServerGameRuntime['serializeSnapshot']> {
    return {
      phase: this.phase,
      phaseEndsAtMs: this.phaseEndsAtMs,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      ball: {
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
      },
      rods: [...SCRIPTED_RODS],
      lastProcessedSeqByPlayer: { ...this.lastProcessedSeqByPlayer },
    };
  }
}

class ScriptedPoolGame implements PoolServerGameRuntime {
  private phase: ReturnType<PoolServerGameRuntime['serializeSnapshot']>['phase'] = 'waiting';
  private phaseEndsAtMs: number | null = null;
  private currentTurn: 'home' | 'away' = 'home';
  private ballInHandTeam: 'home' | 'away' | null = 'home';
  private groups: ReturnType<PoolServerGameRuntime['serializeSnapshot']>['groups'] = {
    home: null,
    away: null,
  };
  private balls: ReturnType<PoolServerGameRuntime['serializeSnapshot']>['balls'] = [
    {
      ballId: 'cue',
      kind: 'cue',
      number: null,
      x: 0,
      z: 0.5,
      vx: 0,
      vz: 0,
      pocketed: false,
    },
    {
      ballId: 'ball-8',
      kind: 'eight',
      number: 8,
      x: 0,
      z: -0.35,
      vx: 0,
      vz: 0,
      pocketed: false,
    },
  ];
  private homePlayerId: string | null = null;
  private awayPlayerId: string | null = null;
  private lastProcessedSeqByPlayer: Record<string, number> = {};
  private pendingEvents: ReturnType<PoolServerGameRuntime['consumeMatchEvents']> = [];
  private liveTicks = 0;

  applyInput(input: Parameters<PoolServerGameRuntime['applyInput']>[0]): void {
    this.lastProcessedSeqByPlayer[input.playerId] = input.seq;
  }

  syncLobbyState(
    homePlayerId: string | null,
    awayPlayerId: string | null,
    readyByPlayerId: Record<string, boolean>,
    nowMs: number,
  ): void {
    this.homePlayerId = homePlayerId;
    this.awayPlayerId = awayPlayerId;

    const bothReady =
      homePlayerId !== null &&
      awayPlayerId !== null &&
      readyByPlayerId[homePlayerId] === true &&
      readyByPlayerId[awayPlayerId] === true;

    if (!bothReady) {
      this.phase = 'waiting';
      this.phaseEndsAtMs = null;
      this.currentTurn = 'home';
      this.ballInHandTeam = 'home';
      this.groups = { home: null, away: null };
      this.balls = this.balls.map((ball, index) =>
        index === 0
          ? { ...ball, x: 0, z: 0.5, vx: 0, vz: 0, pocketed: false }
          : { ...ball, x: 0, z: -0.35, vx: 0, vz: 0, pocketed: false },
      );
      this.pendingEvents = [];
      this.liveTicks = 0;
      return;
    }

    if (this.phase === 'waiting') {
      this.phase = 'countdown';
      this.phaseEndsAtMs = nowMs + 250;
      this.currentTurn = 'home';
      this.ballInHandTeam = 'home';
      this.pendingEvents.push({
        event: 'rack_reset',
        actingTeam: 'home',
        winnerTeam: null,
        ballId: null,
        reason: null,
      });
    }
  }

  requestShot(
    playerId: string,
    seq: number,
    request: Parameters<PoolServerGameRuntime['requestShot']>[2],
  ): boolean {
    if (this.phase !== 'countdown') {
      return false;
    }

    const team = this.teamForPlayer(playerId);
    if (team === null || team !== this.currentTurn) {
      return false;
    }

    const cue = this.balls.find((ball) => ball.ballId === 'cue');
    if (cue === undefined || cue.pocketed) {
      return false;
    }

    const speed = 1 + request.power;
    cue.vx = Math.cos(request.angle) * speed;
    cue.vz = Math.sin(request.angle) * speed;

    this.lastProcessedSeqByPlayer[playerId] = seq;
    this.phase = 'live';
    this.phaseEndsAtMs = null;
    this.ballInHandTeam = null;
    this.liveTicks = 0;
    this.pendingEvents.push({
      event: 'shot_started',
      actingTeam: team,
      winnerTeam: null,
      ballId: null,
      reason: null,
    });
    return true;
  }

  requestCueBallPlacement(
    playerId: string,
    request: Parameters<PoolServerGameRuntime['requestCueBallPlacement']>[1],
  ): boolean {
    if (this.phase !== 'countdown') {
      return false;
    }

    const team = this.teamForPlayer(playerId);
    if (team === null || this.ballInHandTeam !== team) {
      return false;
    }

    const cue = this.balls.find((ball) => ball.ballId === 'cue');
    if (cue === undefined) {
      return false;
    }
    cue.x = request.x;
    cue.z = request.z;
    cue.vx = 0;
    cue.vz = 0;
    cue.pocketed = false;
    return true;
  }

  tick(ctx: Parameters<PoolServerGameRuntime['tick']>[0]): void {
    if (this.phase === 'countdown' && this.phaseEndsAtMs !== null && ctx.nowMs >= this.phaseEndsAtMs) {
      this.phaseEndsAtMs = null;
    }

    if (this.phase !== 'live') {
      return;
    }

    const cue = this.balls.find((ball) => ball.ballId === 'cue');
    if (cue !== undefined && !cue.pocketed) {
      cue.x += cue.vx * (ctx.deltaMs / 1000);
      cue.z += cue.vz * (ctx.deltaMs / 1000);
      cue.vx *= 0.88;
      cue.vz *= 0.88;
    }

    this.liveTicks += 1;
    if (this.liveTicks < 2) {
      return;
    }

    this.phase = 'finished';
    this.phaseEndsAtMs = null;
    this.pendingEvents.push({
      event: 'match_finished',
      actingTeam: this.currentTurn,
      winnerTeam: this.currentTurn,
      ballId: null,
      reason: 'scripted_win',
    });
    this.liveTicks = 0;
  }

  consumeMatchEvents(): ReturnType<PoolServerGameRuntime['consumeMatchEvents']> {
    const events = [...this.pendingEvents];
    this.pendingEvents = [];
    return events;
  }

  serializeSnapshot(): ReturnType<PoolServerGameRuntime['serializeSnapshot']> {
    return {
      phase: this.phase,
      phaseEndsAtMs: this.phaseEndsAtMs,
      currentTurn: this.currentTurn,
      ballInHandTeam: this.ballInHandTeam,
      groups: { ...this.groups },
      balls: this.balls.map((ball) => ({ ...ball })),
      lastProcessedSeqByPlayer: { ...this.lastProcessedSeqByPlayer },
    };
  }

  private teamForPlayer(playerId: string): 'home' | 'away' | null {
    if (playerId === this.homePlayerId) {
      return 'home';
    }
    if (playerId === this.awayPlayerId) {
      return 'away';
    }
    return null;
  }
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

function sendMessage<TType extends ClientMessage['type']>(
  client: TestClient,
  type: TType,
  payload: Extract<ClientMessage, { type: TType }>['payload'],
): void {
  client.socket.send(
    JSON.stringify({
      type,
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload,
    }),
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function waitForMessage<TType extends ServerMessage['type']>(
  client: TestClient,
  type: TType,
  options: WaitForMessageOptions<TType> = {},
): Promise<Extract<ServerMessage, { type: TType }>> {
  const predicate = options.predicate ?? (() => true);
  const timeoutMs = options.timeoutMs ?? 5_000;
  let index = options.fromIndex ?? 0;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    while (index < client.messages.length) {
      const message = client.messages[index] as ServerMessage;
      index += 1;

      if (message.type !== type) {
        continue;
      }

      const typed = message as Extract<ServerMessage, { type: TType }>;
      if (predicate(typed)) {
        return typed;
      }
    }

    await delay(20);
  }

  throw new Error(`Timed out waiting for message type "${type}" after ${timeoutMs}ms.`);
}

async function waitForSocketClose(
  client: TestClient,
  timeoutMs = 5_000,
): Promise<{ code: number; reason: string }> {
  if (client.closeInfo !== null) {
    return client.closeInfo;
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket close after ${timeoutMs}ms.`));
    }, timeoutMs);

    client.socket.once('close', (code, reason) => {
      clearTimeout(timer);
      const closeInfo = {
        code,
        reason: reason.toString(),
      };
      client.closeInfo = closeInfo;
      resolve(closeInfo);
    });
  });
}

async function createClient(url: string): Promise<TestClient> {
  const socket = new WebSocket(url);
  const messages: ServerMessage[] = [];

  socket.on('message', (raw) => {
    try {
      const parsed = parseServerMessage(JSON.parse(rawToText(raw)));
      messages.push(parsed);
    } catch {
      // Ignore malformed/unknown messages in tests.
    }
  });

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timed out waiting for websocket open.'));
    }, 5_000);

    socket.once('open', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });

  const client: TestClient = { socket, messages, closeInfo: null };
  socket.on('close', (code, reason) => {
    client.closeInfo = {
      code,
      reason: reason.toString(),
    };
  });
  activeClients.push(client);
  return client;
}

async function closeClient(client: TestClient): Promise<void> {
  if (client.socket.readyState === WebSocket.CLOSED) {
    return;
  }

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      client.socket.terminate();
      resolve();
    }, 2_000);

    client.socket.once('close', () => {
      clearTimeout(timer);
      resolve();
    });

    client.socket.close();
  });
}

async function closeServer(server: WebSocketServer): Promise<void> {
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
}

function startTestServer(options?: Parameters<typeof startServer>[1]): string {
  const server = startServer(0, options);
  activeServers.push(server);

  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('WebSocket server address unavailable.');
  }

  return `ws://127.0.0.1:${(address as AddressInfo).port}`;
}

afterEach(async () => {
  while (activeClients.length > 0) {
    const client = activeClients.pop();
    if (client !== undefined) {
      await closeClient(client);
    }
  }

  while (activeServers.length > 0) {
    const server = activeServers.pop();
    if (server !== undefined) {
      await closeServer(server);
    }
  }
});

describe('server websocket integration', () => {
  it(
    'runs a complete 1v1 flow and emits a terminal match_finished event',
    { timeout: 45_000 },
    async () => {
      const url = startTestServer({
        createGame: () => new ScriptedMatchGame(),
      });
      const home = await createClient(url);
      const away = await createClient(url);

      sendMessage(home, 'hello', {
        nickname: 'Home',
        preferredGameId: FOOSBALL_GAME_ID,
      });
      sendMessage(away, 'hello', {
        nickname: 'Away',
        preferredGameId: FOOSBALL_GAME_ID,
      });

      const homeAck = await waitForMessage(home, 'hello_ack');
      const awayAck = await waitForMessage(away, 'hello_ack');
      expect(homeAck.payload.playerId).not.toBe(awayAck.payload.playerId);

      sendMessage(home, 'create_room', {
        gameId: FOOSBALL_GAME_ID,
      });
      const homeRoomCreated = await waitForMessage(home, 'room_state', {
        predicate: (message) => message.payload.players.length === 1,
      });
      const roomId = homeRoomCreated.payload.roomId;

      const fromHomeJoin = home.messages.length;
      const fromAwayJoin = away.messages.length;
      sendMessage(away, 'join_room', {
        roomId,
        nickname: 'Away',
      });
      await waitForMessage(home, 'room_state', {
        fromIndex: fromHomeJoin,
        predicate: (message) =>
          message.payload.roomId === roomId &&
          message.payload.players.length === 2 &&
          message.payload.players.every((player) => player.connected),
      });
      await waitForMessage(away, 'room_state', {
        fromIndex: fromAwayJoin,
        predicate: (message) =>
          message.payload.roomId === roomId &&
          message.payload.players.length === 2 &&
          message.payload.players.every((player) => player.connected),
      });

      let seq = 0;
      for (const rodId of HOME_ROD_IDS) {
        seq += 1;
        sendMessage(home, 'player_input', {
          roomId,
          seq,
          rodId,
          slide: 1,
          spin: 0,
        });
      }

      let awaySeq = 0;
      for (const rodId of AWAY_ROD_IDS) {
        awaySeq += 1;
        sendMessage(away, 'player_input', {
          roomId,
          seq: awaySeq,
          rodId,
          slide: 1,
          spin: 0,
        });
      }

      sendMessage(home, 'set_ready', {
        roomId,
        ready: true,
      });
      sendMessage(away, 'set_ready', {
        roomId,
        ready: true,
      });
      const homeFromMatchStart = home.messages.length;
      const awayFromMatchStart = away.messages.length;

      await waitForMessage(home, 'snapshot', {
        predicate: (message) => message.payload.roomId === roomId && message.payload.phase === 'live',
        timeoutMs: 12_000,
      });

      const finished = await waitForMessage(home, 'match_event', {
        predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'match_finished',
        timeoutMs: 35_000,
      });
      expect(finished.payload.homeScore >= 5 || finished.payload.awayScore >= 5).toBe(true);

      const awayFinished = await waitForMessage(away, 'match_event', {
        predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'match_finished',
        timeoutMs: 5_000,
      });
      expect(awayFinished.payload.homeScore).toBe(finished.payload.homeScore);
      expect(awayFinished.payload.awayScore).toBe(finished.payload.awayScore);

      const homeWon = finished.payload.homeScore > finished.payload.awayScore;
      const rewardClient = homeWon ? home : away;
      const rewardFromIndex = homeWon ? homeFromMatchStart : awayFromMatchStart;
      const loserClient = homeWon ? away : home;
      const loserFromIndex = homeWon ? awayFromMatchStart : homeFromMatchStart;

      const rewardVitals = await waitForMessage(rewardClient, 'player_vitals', {
        fromIndex: rewardFromIndex,
        timeoutMs: 5_000,
        predicate: (message) => message.payload.cashCents === STARTING_CASH_CENTS + MATCH_WIN_REWARD_CENTS,
      });
      expect(rewardVitals.payload.cashCents).toBe(STARTING_CASH_CENTS + MATCH_WIN_REWARD_CENTS);

      const loserRewarded = loserClient.messages
        .slice(loserFromIndex)
        .some(
          (message): message is Extract<ServerMessage, { type: 'player_vitals' }> =>
            message.type === 'player_vitals' && message.payload.cashCents > STARTING_CASH_CENTS,
        );
      expect(loserRewarded).toBe(false);

      const events = home.messages
        .filter((message): message is Extract<ServerMessage, { type: 'match_event' }> => message.type === 'match_event')
        .filter((message) => message.payload.roomId === roomId)
        .map((message) => message.payload.event);

      expect(events).toContain('goal');
      expect(events).toContain('reset');
      expect(events).toContain('match_finished');
    },
  );

  it('allows a room player to request an in-match reset_ball', async () => {
    const url = startTestServer({
      createGame: () => new ScriptedMatchGame(),
    });
    const home = await createClient(url);
    const away = await createClient(url);

    sendMessage(home, 'hello', {
      nickname: 'Home',
      preferredGameId: FOOSBALL_GAME_ID,
    });
    sendMessage(away, 'hello', {
      nickname: 'Away',
      preferredGameId: FOOSBALL_GAME_ID,
    });

    await waitForMessage(home, 'hello_ack');
    await waitForMessage(away, 'hello_ack');

    sendMessage(home, 'create_room', {
      gameId: FOOSBALL_GAME_ID,
    });
    const created = await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.players.length === 1,
    });
    const roomId = created.payload.roomId;

    sendMessage(away, 'join_room', {
      roomId,
      nickname: 'Away',
    });
    await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.roomId === roomId && message.payload.players.length === 2,
    });

    sendMessage(home, 'set_ready', {
      roomId,
      ready: true,
    });
    sendMessage(away, 'set_ready', {
      roomId,
      ready: true,
    });

    await waitForMessage(home, 'snapshot', {
      predicate: (message) => message.payload.roomId === roomId && message.payload.phase === 'live',
    });

    const fromHomeReset = home.messages.length;
    const fromAwayReset = away.messages.length;
    sendMessage(home, 'reset_ball', { roomId });

    await waitForMessage(home, 'match_event', {
      fromIndex: fromHomeReset,
      predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'reset',
    });
    await waitForMessage(away, 'match_event', {
      fromIndex: fromAwayReset,
      predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'reset',
    });
  });

  it('sends initial player_vitals and applies bar purchases', async () => {
    const url = startTestServer();
    const player = await createClient(url);

    sendMessage(player, 'hello', {
      nickname: 'Buyer',
      preferredGameId: FOOSBALL_GAME_ID,
    });

    await waitForMessage(player, 'hello_ack');
    const initialVitals = await waitForMessage(player, 'player_vitals');
    expect(initialVitals.payload.cashCents).toBe(STARTING_CASH_CENTS);
    expect(initialVitals.payload.vitals).toEqual({
      beer: STARTING_VITAL_SEGMENTS,
      caffeine: STARTING_VITAL_SEGMENTS,
      nicotine: STARTING_VITAL_SEGMENTS,
      water: STARTING_VITAL_SEGMENTS,
    });

    const purchaseFromIndex = player.messages.length;
    sendMessage(player, 'bar_purchase', {
      itemId: 'red_bull',
    });

    const successfulPurchase = await waitForMessage(player, 'bar_purchase_result', {
      fromIndex: purchaseFromIndex,
      predicate: (message) => message.payload.itemId === 'red_bull' && message.payload.ok,
    });
    expect(successfulPurchase.payload.cashCents).toBe(
      STARTING_CASH_CENTS - BAR_ITEM_CATALOG.red_bull.priceCents,
    );

    const updatedVitals = await waitForMessage(player, 'player_vitals', {
      fromIndex: purchaseFromIndex,
      predicate: (message) => message.payload.cashCents === successfulPurchase.payload.cashCents,
    });
    expect(updatedVitals.payload.vitals.caffeine).toBe(VITAL_SEGMENTS_PER_BAR);

    const secondPurchaseFromIndex = player.messages.length;
    sendMessage(player, 'bar_purchase', {
      itemId: 'zyn',
    });
    sendMessage(player, 'bar_purchase', {
      itemId: 'zyn',
    });

    const insufficientFunds = await waitForMessage(player, 'bar_purchase_result', {
      fromIndex: secondPurchaseFromIndex,
      predicate: (message) => message.payload.itemId === 'zyn' && !message.payload.ok,
    });
    if (insufficientFunds.payload.ok) {
      throw new Error('Expected insufficient funds purchase failure.');
    }
    expect(insufficientFunds.payload.reason).toBe('insufficient_funds');
  });

  it('returns open room directory for the requested game type', async () => {
    const url = startTestServer();
    const owner = await createClient(url);
    const requester = await createClient(url);

    sendMessage(owner, 'hello', {
      nickname: 'Owner',
      preferredGameId: FOOSBALL_GAME_ID,
    });
    sendMessage(requester, 'hello', {
      nickname: 'Requester',
      preferredGameId: FOOSBALL_GAME_ID,
    });

    await waitForMessage(owner, 'hello_ack');
    await waitForMessage(requester, 'hello_ack');

    sendMessage(owner, 'create_room', {
      gameId: FOOSBALL_GAME_ID,
    });

    const ownerRoomState = await waitForMessage(owner, 'room_state', {
      predicate: (message) => message.payload.players.length === 1,
    });

    const roomId = ownerRoomState.payload.roomId;
    sendMessage(requester, 'list_rooms', {
      gameId: FOOSBALL_GAME_ID,
    });

    const directory = await waitForMessage(requester, 'room_directory', {
      predicate: (message) => message.payload.rooms.some((room) => room.roomId === roomId),
    });

    const openRoom = directory.payload.rooms.find((room) => room.roomId === roomId);
    expect(openRoom).toBeDefined();
    expect(openRoom?.players).toBe(1);
    expect(openRoom?.hasOpenSeat).toBe(true);
  });

  it('creates and lists pool rooms separately from foosball', async () => {
    const url = startTestServer();
    const owner = await createClient(url);
    const requester = await createClient(url);

    sendMessage(owner, 'hello', {
      nickname: 'PoolOwner',
      preferredGameId: POOL_GAME_ID,
    });
    sendMessage(requester, 'hello', {
      nickname: 'PoolRequester',
      preferredGameId: FOOSBALL_GAME_ID,
    });

    await waitForMessage(owner, 'hello_ack');
    await waitForMessage(requester, 'hello_ack');

    sendMessage(owner, 'create_room', {
      gameId: POOL_GAME_ID,
    });

    const poolRoom = await waitForMessage(owner, 'room_state', {
      predicate: (message) => message.payload.gameId === POOL_GAME_ID && message.payload.players.length === 1,
    });

    const poolRoomId = poolRoom.payload.roomId;
    sendMessage(requester, 'list_rooms', {
      gameId: POOL_GAME_ID,
    });
    const poolDirectory = await waitForMessage(requester, 'room_directory', {
      predicate: (message) => message.payload.gameId === POOL_GAME_ID,
    });
    expect(poolDirectory.payload.rooms.some((room) => room.roomId === poolRoomId)).toBe(true);

    sendMessage(requester, 'list_rooms', {
      gameId: FOOSBALL_GAME_ID,
    });
    const foosballDirectory = await waitForMessage(requester, 'room_directory', {
      predicate: (message) => message.payload.gameId === FOOSBALL_GAME_ID,
    });
    expect(foosballDirectory.payload.rooms.some((room) => room.roomId === poolRoomId)).toBe(false);
  });

  it('processes pool shots and rewards the scripted winner', async () => {
    const url = startTestServer({
      createPoolGame: () => new ScriptedPoolGame(),
    });
    const home = await createClient(url);
    const away = await createClient(url);

    sendMessage(home, 'hello', {
      nickname: 'PoolHome',
      preferredGameId: POOL_GAME_ID,
    });
    sendMessage(away, 'hello', {
      nickname: 'PoolAway',
      preferredGameId: POOL_GAME_ID,
    });

    const homeAck = await waitForMessage(home, 'hello_ack');
    await waitForMessage(away, 'hello_ack');

    sendMessage(home, 'create_room', {
      gameId: POOL_GAME_ID,
    });
    const created = await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.gameId === POOL_GAME_ID && message.payload.players.length === 1,
    });
    const roomId = created.payload.roomId;

    sendMessage(away, 'join_room', {
      roomId,
      nickname: 'PoolAway',
    });
    await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.roomId === roomId && message.payload.players.length === 2,
    });

    sendMessage(home, 'set_ready', {
      roomId,
      ready: true,
    });
    sendMessage(away, 'set_ready', {
      roomId,
      ready: true,
    });

    await waitForMessage(home, 'pool_snapshot', {
      predicate: (message) => message.payload.roomId === roomId && message.payload.phase === 'countdown',
      timeoutMs: 8_000,
    });

    const fromHomeShot = home.messages.length;
    const fromAwayShot = away.messages.length;

    sendMessage(home, 'pool_place_cue_ball', {
      roomId,
      x: 0.02,
      z: 0.5,
    });
    sendMessage(home, 'pool_shot', {
      roomId,
      seq: 1,
      angle: -Math.PI * 0.5,
      power: 0.75,
    });

    await waitForMessage(home, 'pool_match_event', {
      fromIndex: fromHomeShot,
      predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'shot_started',
    });
    await waitForMessage(away, 'pool_match_event', {
      fromIndex: fromAwayShot,
      predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'shot_started',
    });

    const homeFinished = await waitForMessage(home, 'pool_match_event', {
      fromIndex: fromHomeShot,
      predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'match_finished',
      timeoutMs: 8_000,
    });
    const awayFinished = await waitForMessage(away, 'pool_match_event', {
      fromIndex: fromAwayShot,
      predicate: (message) => message.payload.roomId === roomId && message.payload.event === 'match_finished',
      timeoutMs: 8_000,
    });

    expect(homeFinished.payload.winnerTeam).toBe('home');
    expect(awayFinished.payload.winnerTeam).toBe('home');

    const rewardVitals = await waitForMessage(home, 'player_vitals', {
      fromIndex: fromHomeShot,
      predicate: (message) => message.payload.cashCents === STARTING_CASH_CENTS + MATCH_WIN_REWARD_CENTS,
    });
    expect(rewardVitals.payload.cashCents).toBe(STARTING_CASH_CENTS + MATCH_WIN_REWARD_CENTS);

    const awayRewarded = away.messages
      .slice(fromAwayShot)
      .some(
        (message): message is Extract<ServerMessage, { type: 'player_vitals' }> =>
          message.type === 'player_vitals' && message.payload.cashCents > STARTING_CASH_CENTS,
      );
    expect(awayRewarded).toBe(false);
    expect(homeAck.payload.playerId.length).toBeGreaterThan(0);
  });

  it('removes the player who sends leave_room', async () => {
    const url = startTestServer();
    const home = await createClient(url);
    const away = await createClient(url);

    sendMessage(home, 'hello', {
      nickname: 'Home',
      preferredGameId: FOOSBALL_GAME_ID,
    });
    sendMessage(away, 'hello', {
      nickname: 'Away',
      preferredGameId: FOOSBALL_GAME_ID,
    });

    const homeAck = await waitForMessage(home, 'hello_ack');
    const awayAck = await waitForMessage(away, 'hello_ack');

    sendMessage(home, 'create_room', {
      gameId: FOOSBALL_GAME_ID,
    });
    const created = await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.players.length === 1,
    });
    const roomId = created.payload.roomId;

    sendMessage(away, 'join_room', {
      roomId,
      nickname: 'Away',
    });
    await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.roomId === roomId && message.payload.players.length === 2,
    });

    const awayFromLeave = away.messages.length;
    sendMessage(home, 'leave_room', { roomId });

    const awayAfterLeave = await waitForMessage(away, 'room_state', {
      fromIndex: awayFromLeave,
      predicate: (message) =>
        message.payload.roomId === roomId &&
        message.payload.players.length === 1 &&
        message.payload.players[0]?.playerId === awayAck.payload.playerId,
    });
    expect(awayAfterLeave.payload.players[0]?.playerId).toBe(awayAck.payload.playerId);

    sendMessage(home, 'set_ready', {
      roomId,
      ready: true,
    });
    const homeNotInRoom = await waitForMessage(home, 'error', {
      predicate: (message) => message.payload.code === 'not_in_room',
    });
    expect(homeNotInRoom.payload.message).toContain(roomId);
    expect(homeAck.payload.playerId).not.toBe(awayAck.payload.playerId);
  });

  it('expires disconnected players after reconnect grace timeout', async () => {
    const url = startTestServer({
      reconnectGraceMs: 350,
    });

    const home = await createClient(url);
    const away = await createClient(url);

    sendMessage(home, 'hello', {
      nickname: 'Home',
      preferredGameId: FOOSBALL_GAME_ID,
    });
    sendMessage(away, 'hello', {
      nickname: 'Away',
      preferredGameId: FOOSBALL_GAME_ID,
    });

    const homeAck = await waitForMessage(home, 'hello_ack');
    const awayAck = await waitForMessage(away, 'hello_ack');

    sendMessage(home, 'create_room', {
      gameId: FOOSBALL_GAME_ID,
    });
    const createState = await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.players.length === 1,
    });
    const roomId = createState.payload.roomId;

    sendMessage(away, 'join_room', {
      roomId,
      nickname: 'Away',
    });
    await waitForMessage(home, 'room_state', {
      predicate: (message) => message.payload.roomId === roomId && message.payload.players.length === 2,
    });

    const beforeDisconnect = home.messages.length;
    await closeClient(away);

    await waitForMessage(home, 'room_state', {
      fromIndex: beforeDisconnect,
      timeoutMs: 3_000,
      predicate: (message) =>
        message.payload.roomId === roomId &&
        message.payload.players.some(
          (player) => player.playerId === awayAck.payload.playerId && player.connected === false,
        ),
    });

    const expiredState = await waitForMessage(home, 'room_state', {
      timeoutMs: 4_000,
      predicate: (message) =>
        message.payload.roomId === roomId &&
        message.payload.players.length === 1 &&
        message.payload.players[0]?.playerId === homeAck.payload.playerId,
    });

    expect(expiredState.payload.players[0]?.connected).toBe(true);
  });

  it('rate-limits abusive message bursts and closes the connection', async () => {
    const url = startTestServer({
      maxRateLimitViolations: 2,
    });
    const client = await createClient(url);

    sendMessage(client, 'hello', {
      nickname: 'AbuseTest',
      preferredGameId: FOOSBALL_GAME_ID,
    });
    await waitForMessage(client, 'hello_ack');

    const fromBurst = client.messages.length;
    for (let index = 0; index < 180; index += 1) {
      sendMessage(client, 'ping', {
        nonce: `n-${index}`,
      });
    }

    const rateLimited = await waitForMessage(client, 'error', {
      fromIndex: fromBurst,
      timeoutMs: 5_000,
      predicate: (message) => message.payload.code === 'rate_limited',
    });
    expect(rateLimited.payload.message.length).toBeGreaterThan(0);

    const closed = await waitForSocketClose(client, 5_000);
    expect(closed.code).toBe(1008);
    expect(closed.reason).toBe('rate_limited');
  });
});
