import {
  PROTOCOL_VERSION,
  parseClientMessage,
  type ClientMessage,
  type ServerMessage,
} from '@hack/protocol';
import {
  createFoosballGame,
  type FoosballGame,
  type FoosballMatchEvent,
} from '@hack/game-foosball';
import {
  createPoolGame,
  type PoolGame,
  type PoolMatchEvent,
} from '@hack/game-pool';
import {
  BAR_ITEM_CATALOG,
  FOOSBALL_GAME_ID,
  POOL_GAME_ID,
  type GameId,
  MATCH_WIN_REWARD_CENTS,
  MAX_BAR_PURCHASE_MESSAGES_PER_SECOND,
  MAX_INPUT_MESSAGES_PER_SECOND,
  MAX_MESSAGES_PER_SECOND,
  RECONNECT_GRACE_SECONDS,
  SERVER_TICK_RATE_HZ,
  SNAPSHOT_RATE_HZ,
  VITAL_DECAY_INTERVAL_MS,
  VITAL_IDS,
  VITAL_SEGMENTS_PER_BAR,
  type BarItemId,
  type VitalId,
} from '@hack/shared';
import { WebSocket, WebSocketServer, type RawData } from 'ws';

import { RoomManager, SessionManager, type Room, type Session } from './managers';
import { evaluateRateLimit } from './rate-limit';

const DEFAULT_PORT = 3001;
const FIXED_TICK_MS = 1000 / SERVER_TICK_RATE_HZ;
const SNAPSHOT_INTERVAL_MS = 1000 / SNAPSHOT_RATE_HZ;
const MAX_CATCHUP_STEPS = 5;
const DEFAULT_RECONNECT_GRACE_MS = RECONNECT_GRACE_SECONDS * 1000;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 1000;
const DEFAULT_MAX_RATE_LIMIT_VIOLATIONS = 5;

interface FoosballRoomRuntime {
  gameId: typeof FOOSBALL_GAME_ID;
  game: ServerGameRuntime;
  tick: number;
  lastSnapshotAtMs: number;
}

interface PoolRoomRuntime {
  gameId: typeof POOL_GAME_ID;
  game: PoolServerGameRuntime;
  tick: number;
  lastSnapshotAtMs: number;
}

type RoomRuntime = FoosballRoomRuntime | PoolRoomRuntime;

export type ServerGameRuntime = Pick<
  FoosballGame,
  'applyInput' | 'tick' | 'syncLobbyState' | 'consumeMatchEvents' | 'serializeSnapshot' | 'requestBallReset'
>;

export type PoolServerGameRuntime = Pick<
  PoolGame,
  | 'applyInput'
  | 'tick'
  | 'syncLobbyState'
  | 'consumeMatchEvents'
  | 'serializeSnapshot'
  | 'requestShot'
  | 'requestCueBallPlacement'
>;

export interface StartServerOptions {
  reconnectGraceMs?: number;
  rateLimitWindowMs?: number;
  maxRateLimitViolations?: number;
  // Legacy override for foosball runtime used by integration tests.
  createGame?: () => ServerGameRuntime;
  createFoosballGame?: () => ServerGameRuntime;
  createPoolGame?: () => PoolServerGameRuntime;
}

const textDecoder = new TextDecoder();

export function startServer(port = DEFAULT_PORT, options: StartServerOptions = {}): WebSocketServer {
  const wss = new WebSocketServer({ port });
  const sessionManager = new SessionManager();
  const roomManager = new RoomManager();
  const runtimesByRoomId = new Map<string, RoomRuntime>();
  const reconnectGraceMs = options.reconnectGraceMs ?? DEFAULT_RECONNECT_GRACE_MS;
  const rateLimitWindowMs = options.rateLimitWindowMs ?? DEFAULT_RATE_LIMIT_WINDOW_MS;
  const maxRateLimitViolations = options.maxRateLimitViolations ?? DEFAULT_MAX_RATE_LIMIT_VIOLATIONS;

  let accumulatorMs = 0;
  let lastLoopAtMs = Date.now();
  const rateLimitViolationsByPlayerId = new Map<string, number>();

  function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  function send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState !== WebSocket.OPEN) {
      return;
    }

    socket.send(JSON.stringify(message));
  }

  function sendError(session: Session, code: string, message: string): void {
    send(session.socket, {
      type: 'error',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload: {
        code,
        message,
      },
    });
  }

  function sendHelloAck(session: Session, reconnected: boolean): void {
    send(session.socket, {
      type: 'hello_ack',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload: {
        playerId: session.playerId,
        protocolVersion: PROTOCOL_VERSION,
        reconnectToken: session.reconnectToken,
        reconnected,
      },
    });
  }

  function sendPlayerVitals(session: Session): void {
    send(session.socket, {
      type: 'player_vitals',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload: {
        cashCents: session.cashCents,
        vitals: session.vitals,
      },
    });
  }

  function sendBarPurchaseResult(
    session: Session,
    payload: Extract<ServerMessage, { type: 'bar_purchase_result' }>['payload'],
  ): void {
    send(session.socket, {
      type: 'bar_purchase_result',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload,
    });
  }

  function sendRoomDirectory(session: Session, gameId: GameId): void {
    const rooms = roomManager
      .getRooms()
      .filter((room) => room.gameId === gameId)
      .filter((room) => room.players.size < 2)
      .map((room) => ({
        roomId: room.roomId,
        players: room.players.size,
        spectators: room.spectators.size,
        hasOpenSeat: room.players.size < 2,
      }))
      .sort((a, b) => a.roomId.localeCompare(b.roomId));

    send(session.socket, {
      type: 'room_directory',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload: {
        gameId,
        rooms,
      },
    });
  }

  function createRuntimeForRoom(gameId: GameId): RoomRuntime {
    if (gameId === FOOSBALL_GAME_ID) {
      return {
        gameId,
        game: options.createFoosballGame?.() ?? options.createGame?.() ?? createFoosballGame(),
        tick: 0,
        lastSnapshotAtMs: 0,
      };
    }
    if (gameId === POOL_GAME_ID) {
      return {
        gameId,
        game: options.createPoolGame?.() ?? createPoolGame(),
        tick: 0,
        lastSnapshotAtMs: 0,
      };
    }

    const neverGameId: never = gameId;
    throw new Error(`Unsupported game id "${String(neverGameId)}".`);
  }

  function getRoomRuntime(room: Room): RoomRuntime {
    const existing = runtimesByRoomId.get(room.roomId);
    if (existing !== undefined && existing.gameId === room.gameId) {
      return existing;
    }

    const runtime = createRuntimeForRoom(room.gameId);
    runtimesByRoomId.set(room.roomId, runtime);
    return runtime;
  }

  function cleanupRuntimeForRoom(roomId: string): void {
    runtimesByRoomId.delete(roomId);
  }

  function broadcastRoomState(room: Room): void {
    const message: ServerMessage = {
      type: 'room_state',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload: roomManager.toRoomStatePayload(room),
    };

    broadcastToRoomParticipants(room, message);
  }

  function broadcastToRoomParticipants(room: Room, message: ServerMessage): void {
    for (const participantId of roomManager.getParticipantIds(room)) {
      const recipient = sessionManager.getByPlayerId(participantId);
      if (recipient !== undefined) {
        send(recipient.socket, message);
      }
    }
  }

  function broadcastRoomStateById(roomId: string | null): void {
    if (roomId === null) {
      return;
    }

    const room = roomManager.getRoom(roomId);
    if (room === undefined) {
      cleanupRuntimeForRoom(roomId);
      return;
    }

    broadcastRoomState(room);
  }

  function broadcastFoosballMatchEvent(room: Room, event: FoosballMatchEvent): void {
    const message: ServerMessage = {
      type: 'match_event',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload: {
        roomId: room.roomId,
        event: event.event,
        homeScore: event.homeScore,
        awayScore: event.awayScore,
      },
    };

    broadcastToRoomParticipants(room, message);
  }

  function broadcastPoolMatchEvent(room: Room, event: PoolMatchEvent): void {
    const message: ServerMessage = {
      type: 'pool_match_event',
      v: PROTOCOL_VERSION,
      ts: Date.now(),
      payload: {
        roomId: room.roomId,
        event: event.event,
        actingTeam: event.actingTeam,
        winnerTeam: event.winnerTeam,
        ballId: event.ballId,
        reason: event.reason,
      },
    };

    broadcastToRoomParticipants(room, message);
  }

  function broadcastFoosballSnapshot(
    room: Room,
    runtime: FoosballRoomRuntime,
    nowMs: number,
  ): void {
    const snapshot = runtime.game.serializeSnapshot();

    const message: ServerMessage = {
      type: 'snapshot',
      v: PROTOCOL_VERSION,
      ts: nowMs,
      payload: {
        roomId: room.roomId,
        serverTick: runtime.tick,
        phase: snapshot.phase,
        phaseEndsAtMs: snapshot.phaseEndsAtMs,
        homeScore: snapshot.homeScore,
        awayScore: snapshot.awayScore,
        ball: snapshot.ball,
        rods: snapshot.rods,
        lastProcessedSeqByPlayer: snapshot.lastProcessedSeqByPlayer,
      },
    };

    broadcastToRoomParticipants(room, message);
    runtime.lastSnapshotAtMs = nowMs;
  }

  function broadcastPoolSnapshot(room: Room, runtime: PoolRoomRuntime, nowMs: number): void {
    const snapshot = runtime.game.serializeSnapshot();

    const message: ServerMessage = {
      type: 'pool_snapshot',
      v: PROTOCOL_VERSION,
      ts: nowMs,
      payload: {
        roomId: room.roomId,
        serverTick: runtime.tick,
        phase: snapshot.phase,
        phaseEndsAtMs: snapshot.phaseEndsAtMs,
        currentTurn: snapshot.currentTurn,
        ballInHandTeam: snapshot.ballInHandTeam,
        groups: snapshot.groups,
        balls: snapshot.balls,
        lastProcessedSeqByPlayer: snapshot.lastProcessedSeqByPlayer,
      },
    };

    broadcastToRoomParticipants(room, message);
    runtime.lastSnapshotAtMs = nowMs;
  }

  function parseRawInput(raw: RawData): ClientMessage | null {
    let json: unknown;

    try {
      const text =
        typeof raw === 'string'
          ? raw
          : raw instanceof Buffer
            ? raw.toString('utf8')
            : Array.isArray(raw)
              ? Buffer.concat(raw).toString('utf8')
              : textDecoder.decode(raw);
      json = JSON.parse(text);
    } catch {
      return null;
    }

    try {
      return parseClientMessage(json);
    } catch {
      return null;
    }
  }

  function synchronizeLobbyToGame(room: Room, runtime: RoomRuntime, nowMs: number): void {
    const [homePlayer, awayPlayer] = [...room.players.values()].slice(0, 2);
    const readyByPlayerId: Record<string, boolean> = {};

    if (homePlayer !== undefined) {
      readyByPlayerId[homePlayer.playerId] = homePlayer.ready;
    }

    if (awayPlayer !== undefined) {
      readyByPlayerId[awayPlayer.playerId] = awayPlayer.ready;
    }

    runtime.game.syncLobbyState(
      homePlayer?.playerId ?? null,
      awayPlayer?.playerId ?? null,
      readyByPlayerId,
      nowMs,
    );
  }

  function rewardTeamWinner(room: Room, winningTeam: 'home' | 'away' | null): void {
    if (winningTeam === null) {
      return;
    }
    const [homePlayer, awayPlayer] = [...room.players.values()].slice(0, 2);
    const winnerPlayerId = winningTeam === 'home' ? homePlayer?.playerId : awayPlayer?.playerId;
    if (winnerPlayerId === undefined) {
      return;
    }

    const winnerSession = sessionManager.getByPlayerId(winnerPlayerId);
    if (winnerSession === undefined) {
      return;
    }

    winnerSession.cashCents += MATCH_WIN_REWARD_CENTS;
    sendPlayerVitals(winnerSession);
  }

  function rewardFoosballMatchWinner(room: Room, event: FoosballMatchEvent): void {
    if (event.event !== 'match_finished') {
      return;
    }

    const winningTeam =
      event.homeScore === event.awayScore ? null : event.homeScore > event.awayScore ? 'home' : 'away';
    rewardTeamWinner(room, winningTeam);
  }

  function rewardPoolMatchWinner(room: Room, event: PoolMatchEvent): void {
    if (event.event !== 'match_finished') {
      return;
    }

    rewardTeamWinner(room, event.winnerTeam);
  }

  function advanceVitalDecayForSession(session: Session, nowMs: number): boolean {
    let changed = false;

    for (const vitalId of VITAL_IDS) {
      const intervalMs = VITAL_DECAY_INTERVAL_MS[vitalId];
      while (nowMs >= session.nextDecayAtMs[vitalId]) {
        session.nextDecayAtMs[vitalId] += intervalMs;
        if (session.vitals[vitalId] > 0) {
          session.vitals[vitalId] -= 1;
          changed = true;
        }
      }
    }

    return changed;
  }

  function processPlayerVitalsDecay(nowMs: number): void {
    for (const session of sessionManager.getSessions()) {
      if (!advanceVitalDecayForSession(session, nowMs)) {
        continue;
      }

      sendPlayerVitals(session);
    }
  }

  function applyBarItemEffects(session: Session, itemId: BarItemId, nowMs: number): void {
    const item = BAR_ITEM_CATALOG[itemId];
    for (const [vitalId, delta] of Object.entries(item.effects) as Array<[VitalId, number]>) {
      session.vitals[vitalId] = clamp(session.vitals[vitalId] + delta, 0, VITAL_SEGMENTS_PER_BAR);
      session.nextDecayAtMs[vitalId] = nowMs + VITAL_DECAY_INTERVAL_MS[vitalId];
    }
  }

  function runAuthoritativeTick(nowMs: number): void {
    processPlayerVitalsDecay(nowMs);

    const expiredRoomIds = roomManager.expireDisconnectedPlayers(nowMs);
    for (const roomId of expiredRoomIds) {
      broadcastRoomStateById(roomId);
    }

    const rooms = roomManager.getRooms();
    const liveRoomIds = new Set(rooms.map((room) => room.roomId));

    for (const [roomId] of runtimesByRoomId) {
      if (!liveRoomIds.has(roomId)) {
        cleanupRuntimeForRoom(roomId);
      }
    }

    for (const room of rooms) {
      const runtime = getRoomRuntime(room);
      synchronizeLobbyToGame(room, runtime, nowMs);

      runtime.game.tick({
        tick: runtime.tick,
        deltaMs: FIXED_TICK_MS,
        nowMs,
      });
      runtime.tick += 1;

      if (runtime.gameId === FOOSBALL_GAME_ID) {
        const events = runtime.game.consumeMatchEvents();
        for (const event of events) {
          rewardFoosballMatchWinner(room, event);
          broadcastFoosballMatchEvent(room, event);
        }

        if (nowMs - runtime.lastSnapshotAtMs >= SNAPSHOT_INTERVAL_MS) {
          broadcastFoosballSnapshot(room, runtime, nowMs);
        }
        continue;
      }

      const poolEvents = runtime.game.consumeMatchEvents();
      for (const event of poolEvents) {
        rewardPoolMatchWinner(room, event);
        broadcastPoolMatchEvent(room, event);
      }

      if (nowMs - runtime.lastSnapshotAtMs >= SNAPSHOT_INTERVAL_MS) {
        broadcastPoolSnapshot(room, runtime, nowMs);
      }
    }
  }

  function handleClientMessage(session: Session, message: ClientMessage): void {
    switch (message.type) {
      case 'hello': {
        const nowMs = Date.now();
        let roomToBroadcast: Room | undefined;
        let reconnected = false;

        if (message.payload.reconnectToken !== undefined) {
          const reclaim = roomManager.reclaimPlayer(
            session,
            message.payload.reconnectToken,
            message.payload.nickname,
            nowMs,
          );

          if (reclaim.ok) {
            sessionManager.rebindPlayerId(session, reclaim.value.playerId);
            roomToBroadcast = reclaim.value.room;
            reconnected = true;
          }
        }

        sessionManager.setNickname(session, message.payload.nickname);
        const syncedRoom = roomManager.syncNicknameInRoom(session);
        if (syncedRoom !== undefined) {
          roomToBroadcast = syncedRoom;
        }

        sendHelloAck(session, reconnected);
        sendPlayerVitals(session);

        if (roomToBroadcast !== undefined) {
          broadcastRoomState(roomToBroadcast);
        }

        return;
      }
      case 'ping': {
        send(session.socket, {
          type: 'pong',
          v: PROTOCOL_VERSION,
          ts: Date.now(),
          payload: {
            nonce: message.payload.nonce,
          },
        });
        return;
      }
      case 'create_room': {
        const previousRoomId = session.roomId;
        const room = roomManager.createRoomForSession(session, message.payload.gameId);
        getRoomRuntime(room);
        broadcastRoomStateById(previousRoomId);
        broadcastRoomState(room);
        sendRoomDirectory(session, message.payload.gameId);
        return;
      }
      case 'list_rooms': {
        sendRoomDirectory(session, message.payload.gameId);
        return;
      }
      case 'join_room': {
        sessionManager.setNickname(session, message.payload.nickname);
        const previousRoomId = session.roomId;
        const result = roomManager.joinRoom(session, message.payload.roomId, message.payload.nickname);
        if (!result.ok) {
          sendError(session, result.error.code, result.error.message);
          return;
        }

        getRoomRuntime(result.value.room);
        broadcastRoomStateById(previousRoomId);
        broadcastRoomState(result.value.room);
        sendRoomDirectory(session, result.value.room.gameId);
        return;
      }
      case 'leave_room': {
        const result = roomManager.leaveRoom(session, message.payload.roomId);
        if (!result.ok) {
          sendError(session, result.error.code, result.error.message);
          return;
        }

        broadcastRoomStateById(result.value.roomId);
        sendRoomDirectory(session, result.value.gameId);
        return;
      }
      case 'set_ready': {
        const result = roomManager.setReady(session, message.payload.roomId, message.payload.ready);
        if (!result.ok) {
          sendError(session, result.error.code, result.error.message);
          return;
        }

        broadcastRoomState(result.value);
        return;
      }
      case 'player_input': {
        if (session.roomId !== message.payload.roomId) {
          sendError(session, 'not_in_room', `Player is not in room "${message.payload.roomId}".`);
          return;
        }

        const room = roomManager.getRoom(message.payload.roomId);
        if (room === undefined) {
          sendError(session, 'room_not_found', `Room "${message.payload.roomId}" does not exist.`);
          return;
        }
        if (room.gameId !== FOOSBALL_GAME_ID) {
          sendError(session, 'unsupported_game', `Input is not supported for game "${room.gameId}".`);
          return;
        }

        const runtime = getRoomRuntime(room);
        if (runtime.gameId !== FOOSBALL_GAME_ID) {
          sendError(session, 'runtime_mismatch', 'Room runtime does not match foosball input.');
          return;
        }
        runtime.game.applyInput({
          playerId: session.playerId,
          seq: clamp(message.payload.seq, 0, Number.MAX_SAFE_INTEGER),
          payload: {
            rodId: message.payload.rodId,
            slide: clamp(message.payload.slide, -1, 1),
            spin: clamp(message.payload.spin, -1, 1),
          },
        });
        return;
      }
      case 'reset_ball': {
        if (session.roomId !== message.payload.roomId) {
          sendError(session, 'not_in_room', `Player is not in room "${message.payload.roomId}".`);
          return;
        }

        const room = roomManager.getRoom(message.payload.roomId);
        if (room === undefined) {
          sendError(session, 'room_not_found', `Room "${message.payload.roomId}" does not exist.`);
          return;
        }
        if (room.gameId !== FOOSBALL_GAME_ID) {
          sendError(session, 'unsupported_game', `Ball reset is not supported for game "${room.gameId}".`);
          return;
        }

        const runtime = getRoomRuntime(room);
        if (runtime.gameId !== FOOSBALL_GAME_ID) {
          sendError(session, 'runtime_mismatch', 'Room runtime does not match foosball reset.');
          return;
        }
        const accepted = runtime.game.requestBallReset(session.playerId);
        if (!accepted) {
          sendError(
            session,
            'reset_ball_unavailable',
            'Ball reset is only available to active players during a running match.',
          );
        }
        return;
      }
      case 'pool_shot': {
        if (session.roomId !== message.payload.roomId) {
          sendError(session, 'not_in_room', `Player is not in room "${message.payload.roomId}".`);
          return;
        }

        const room = roomManager.getRoom(message.payload.roomId);
        if (room === undefined) {
          sendError(session, 'room_not_found', `Room "${message.payload.roomId}" does not exist.`);
          return;
        }
        if (room.gameId !== POOL_GAME_ID) {
          sendError(session, 'unsupported_game', `Pool shots are not supported for game "${room.gameId}".`);
          return;
        }

        const runtime = getRoomRuntime(room);
        if (runtime.gameId !== POOL_GAME_ID) {
          sendError(session, 'runtime_mismatch', 'Room runtime does not match pool shot.');
          return;
        }

        const accepted = runtime.game.requestShot(
          session.playerId,
          clamp(message.payload.seq, 0, Number.MAX_SAFE_INTEGER),
          {
            angle: message.payload.angle,
            power: clamp(message.payload.power, 0, 1),
          },
        );
        if (!accepted) {
          sendError(
            session,
            'pool_shot_rejected',
            'Pool shot was rejected for the current turn or game state.',
          );
        }
        return;
      }
      case 'pool_place_cue_ball': {
        if (session.roomId !== message.payload.roomId) {
          sendError(session, 'not_in_room', `Player is not in room "${message.payload.roomId}".`);
          return;
        }

        const room = roomManager.getRoom(message.payload.roomId);
        if (room === undefined) {
          sendError(session, 'room_not_found', `Room "${message.payload.roomId}" does not exist.`);
          return;
        }
        if (room.gameId !== POOL_GAME_ID) {
          sendError(
            session,
            'unsupported_game',
            `Cue ball placement is not supported for game "${room.gameId}".`,
          );
          return;
        }

        const runtime = getRoomRuntime(room);
        if (runtime.gameId !== POOL_GAME_ID) {
          sendError(session, 'runtime_mismatch', 'Room runtime does not match pool cue placement.');
          return;
        }

        const accepted = runtime.game.requestCueBallPlacement(session.playerId, {
          x: message.payload.x,
          z: message.payload.z,
        });
        if (!accepted) {
          sendError(
            session,
            'pool_cue_ball_rejected',
            'Cue ball placement was rejected for the current turn or position.',
          );
        }
        return;
      }
      case 'bar_purchase': {
        const nowMs = Date.now();
        const item = BAR_ITEM_CATALOG[message.payload.itemId];
        if (item === undefined) {
          sendBarPurchaseResult(session, {
            ok: false,
            itemId: message.payload.itemId,
            reason: 'unknown_item',
            cashCents: session.cashCents,
            vitals: session.vitals,
          });
          return;
        }

        if (session.cashCents < item.priceCents) {
          sendBarPurchaseResult(session, {
            ok: false,
            itemId: message.payload.itemId,
            reason: 'insufficient_funds',
            cashCents: session.cashCents,
            vitals: session.vitals,
          });
          return;
        }

        session.cashCents -= item.priceCents;
        applyBarItemEffects(session, message.payload.itemId, nowMs);

        sendBarPurchaseResult(session, {
          ok: true,
          itemId: message.payload.itemId,
          cashCents: session.cashCents,
          vitals: session.vitals,
        });
        sendPlayerVitals(session);
        return;
      }
      default: {
        const never: never = message;
        void never;
      }
    }
  }

  const loopHandle = setInterval(() => {
    const nowMs = Date.now();
    accumulatorMs += nowMs - lastLoopAtMs;
    lastLoopAtMs = nowMs;

    let stepCount = 0;
    while (accumulatorMs >= FIXED_TICK_MS && stepCount < MAX_CATCHUP_STEPS) {
      runAuthoritativeTick(nowMs);
      accumulatorMs -= FIXED_TICK_MS;
      stepCount += 1;
    }

    if (stepCount >= MAX_CATCHUP_STEPS) {
      accumulatorMs = 0;
    }
  }, 5);

  wss.on('connection', (socket) => {
    const session = sessionManager.createSession(socket);

    socket.on('message', (raw) => {
      const message = parseRawInput(raw);
      if (message === null) {
        sendError(session, 'invalid_message', 'Message payload is invalid or malformed JSON.');
        return;
      }

      const rateLimit = evaluateRateLimit(session.rateLimit, message.type, Date.now(), {
        windowMs: rateLimitWindowMs,
        maxMessagesPerWindow: MAX_MESSAGES_PER_SECOND,
        maxInputMessagesPerWindow: MAX_INPUT_MESSAGES_PER_SECOND,
        maxPurchaseMessagesPerWindow: MAX_BAR_PURCHASE_MESSAGES_PER_SECOND,
      });
      if (!rateLimit.allowed) {
        sendError(session, rateLimit.code ?? 'rate_limited', rateLimit.message ?? 'Rate limit exceeded.');

        const violations = (rateLimitViolationsByPlayerId.get(session.playerId) ?? 0) + 1;
        rateLimitViolationsByPlayerId.set(session.playerId, violations);
        if (violations >= maxRateLimitViolations && socket.readyState === WebSocket.OPEN) {
          socket.close(1008, 'rate_limited');
        }
        return;
      }

      rateLimitViolationsByPlayerId.set(session.playerId, 0);

      handleClientMessage(session, message);
    });

    socket.on('close', () => {
      const disconnected = sessionManager.removeBySocket(socket);
      if (disconnected === undefined) {
        return;
      }
      rateLimitViolationsByPlayerId.delete(disconnected.playerId);

      const affectedRoomId = roomManager.markDisconnected(
        disconnected,
        Date.now(),
        reconnectGraceMs,
      );
      broadcastRoomStateById(affectedRoomId);
    });
  });

  wss.on('close', () => {
    clearInterval(loopHandle);
  });

  return wss;
}

const isDirectRun = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1]);

if (isDirectRun) {
  const portFromEnv = Number(process.env.PORT ?? DEFAULT_PORT);
  const server = startServer(portFromEnv);
  console.log(`[server] websocket listening on :${portFromEnv}`);

  process.on('SIGINT', () => {
    server.close(() => process.exit(0));
  });
}
