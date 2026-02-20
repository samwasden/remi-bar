import type { GameId } from '@hack/shared';
import {
  MAX_SPECTATORS_PER_ROOM,
  STARTING_CASH_CENTS,
  createFullVitals,
  createNextDecayAtMs,
  type PlayerVitals,
  type VitalId,
} from '@hack/shared';
import type { WebSocket } from 'ws';

import { createRateLimitState, type RateLimitState } from './rate-limit';

const PLAYER_LIMIT_PER_ROOM = 2;
const ROOM_CODE_DIGITS = 6;
const ROOM_CODE_SPACE = 10 ** ROOM_CODE_DIGITS;

export interface Session {
  playerId: string;
  nickname: string;
  reconnectToken: string;
  rateLimit: RateLimitState;
  socket: WebSocket;
  roomId: string | null;
  cashCents: number;
  vitals: PlayerVitals;
  nextDecayAtMs: Record<VitalId, number>;
}

export interface RoomPlayer {
  playerId: string;
  nickname: string;
  ready: boolean;
  connected: boolean;
  reconnectToken: string | null;
  reconnectDeadlineMs: number | null;
}

export interface Room {
  roomId: string;
  gameId: GameId;
  players: Map<string, RoomPlayer>;
  spectators: Set<string>;
}

export interface CommandError {
  code: string;
  message: string;
}

export interface CommandFailure {
  ok: false;
  error: CommandError;
}

export interface CommandSuccess<T> {
  ok: true;
  value: T;
}

export type CommandResult<T> = CommandFailure | CommandSuccess<T>;

export interface JoinRoomResult {
  room: Room;
  role: 'player' | 'spectator';
}

export interface ReclaimPlayerResult {
  room: Room;
  playerId: string;
}

function randomId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function randomRoomCode(): string {
  return Math.floor(Math.random() * ROOM_CODE_SPACE)
    .toString()
    .padStart(ROOM_CODE_DIGITS, '0');
}

function fail(code: string, message: string): CommandFailure {
  return {
    ok: false,
    error: { code, message },
  };
}

function success<T>(value: T): CommandSuccess<T> {
  return { ok: true, value };
}

export class SessionManager {
  private readonly sessionsBySocket = new Map<WebSocket, Session>();
  private readonly sessionsByPlayerId = new Map<string, Session>();

  createSession(socket: WebSocket): Session {
    const nowMs = Date.now();
    const playerId = randomId('player');
    const reconnectToken = randomId('reconnect');
    const session: Session = {
      playerId,
      nickname: `Guest-${playerId.slice(-4)}`,
      reconnectToken,
      rateLimit: createRateLimitState(nowMs),
      socket,
      roomId: null,
      cashCents: STARTING_CASH_CENTS,
      vitals: createFullVitals(),
      nextDecayAtMs: createNextDecayAtMs(nowMs),
    };

    this.sessionsBySocket.set(socket, session);
    this.sessionsByPlayerId.set(playerId, session);

    return session;
  }

  getBySocket(socket: WebSocket): Session | undefined {
    return this.sessionsBySocket.get(socket);
  }

  getByPlayerId(playerId: string): Session | undefined {
    return this.sessionsByPlayerId.get(playerId);
  }

  getSessions(): Session[] {
    return [...this.sessionsByPlayerId.values()];
  }

  setNickname(session: Session, nickname: string): void {
    session.nickname = nickname;
  }

  rebindPlayerId(session: Session, playerId: string): void {
    if (session.playerId === playerId) {
      return;
    }

    this.sessionsByPlayerId.delete(session.playerId);
    session.playerId = playerId;
    this.sessionsByPlayerId.set(playerId, session);
  }

  removeBySocket(socket: WebSocket): Session | undefined {
    const session = this.sessionsBySocket.get(socket);

    if (session === undefined) {
      return undefined;
    }

    this.sessionsBySocket.delete(socket);
    this.sessionsByPlayerId.delete(session.playerId);

    return session;
  }
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();

  createRoomForSession(session: Session, gameId: GameId): Room {
    this.detachSessionFromCurrentRoom(session);

    const room: Room = {
      roomId: this.allocateRoomCode(),
      gameId,
      players: new Map(),
      spectators: new Set(),
    };

    room.players.set(session.playerId, {
      playerId: session.playerId,
      nickname: session.nickname,
      ready: false,
      connected: true,
      reconnectToken: null,
      reconnectDeadlineMs: null,
    });

    session.roomId = room.roomId;
    this.rooms.set(room.roomId, room);

    return room;
  }

  joinRoom(session: Session, roomId: string, nickname: string): CommandResult<JoinRoomResult> {
    const room = this.rooms.get(roomId);

    if (room === undefined) {
      return fail('room_not_found', `Room "${roomId}" does not exist.`);
    }

    this.detachSessionFromCurrentRoom(session);
    session.nickname = nickname;
    session.roomId = room.roomId;

    if (room.players.size < PLAYER_LIMIT_PER_ROOM) {
      room.players.set(session.playerId, {
        playerId: session.playerId,
        nickname,
        ready: false,
        connected: true,
        reconnectToken: null,
        reconnectDeadlineMs: null,
      });

      return success({
        room,
        role: 'player',
      });
    }

    room.spectators.add(session.playerId);
    if (room.spectators.size > MAX_SPECTATORS_PER_ROOM) {
      room.spectators.delete(session.playerId);
      return fail('room_full', `Room "${roomId}" is full.`);
    }

    return success({
      room,
      role: 'spectator',
    });
  }

  leaveRoom(session: Session, expectedRoomId?: string): CommandResult<{ roomId: string; gameId: GameId }> {
    if (session.roomId === null) {
      return fail('not_in_room', 'Player is not currently in a room.');
    }

    if (expectedRoomId !== undefined && expectedRoomId !== session.roomId) {
      return fail('room_mismatch', `Player is not in room "${expectedRoomId}".`);
    }

    const previousRoomId = session.roomId;
    const room = this.rooms.get(previousRoomId);
    if (room === undefined) {
      session.roomId = null;
      return fail('room_not_found', `Room "${previousRoomId}" does not exist.`);
    }

    const previousGameId = room.gameId;
    this.detachSessionFromCurrentRoom(session);
    return success({ roomId: previousRoomId, gameId: previousGameId });
  }

  setReady(session: Session, roomId: string, ready: boolean): CommandResult<Room> {
    if (session.roomId !== roomId) {
      return fail('not_in_room', `Player is not in room "${roomId}".`);
    }

    const room = this.rooms.get(roomId);
    if (room === undefined) {
      session.roomId = null;
      return fail('room_not_found', `Room "${roomId}" does not exist.`);
    }

    const player = room.players.get(session.playerId);
    if (player === undefined) {
      return fail('spectator_cannot_ready', 'Only active players can set ready state.');
    }

    player.ready = ready;
    return success(room);
  }

  syncNicknameInRoom(session: Session): Room | undefined {
    if (session.roomId === null) {
      return undefined;
    }

    const room = this.rooms.get(session.roomId);
    if (room === undefined) {
      session.roomId = null;
      return undefined;
    }

    const player = room.players.get(session.playerId);
    if (player !== undefined) {
      player.nickname = session.nickname;
    }

    return room;
  }

  markDisconnected(session: Session, nowMs: number, graceMs: number): string | null {
    if (session.roomId === null) {
      return null;
    }

    const roomId = session.roomId;
    const room = this.rooms.get(roomId);
    session.roomId = null;

    if (room === undefined) {
      return roomId;
    }

    const player = room.players.get(session.playerId);
    if (player !== undefined) {
      player.connected = false;
      player.reconnectToken = session.reconnectToken;
      player.reconnectDeadlineMs = nowMs + graceMs;
      return roomId;
    }

    room.spectators.delete(session.playerId);
    if (room.players.size === 0 && room.spectators.size === 0) {
      this.rooms.delete(roomId);
    }
    return roomId;
  }

  reclaimPlayer(
    session: Session,
    reconnectToken: string,
    nickname: string,
    nowMs: number,
  ): CommandResult<ReclaimPlayerResult> {
    for (const room of this.rooms.values()) {
      for (const player of room.players.values()) {
        if (player.reconnectToken !== reconnectToken) {
          continue;
        }

        if (player.connected) {
          return fail('player_already_connected', 'This player is already connected.');
        }

        if (player.reconnectDeadlineMs !== null && nowMs > player.reconnectDeadlineMs) {
          room.players.delete(player.playerId);
          if (room.players.size === 0 && room.spectators.size === 0) {
            this.rooms.delete(room.roomId);
          }
          return fail('reconnect_expired', 'Reconnect grace period has expired.');
        }

        this.detachSessionFromCurrentRoom(session);
        session.roomId = room.roomId;

        player.connected = true;
        player.nickname = nickname;
        player.reconnectToken = null;
        player.reconnectDeadlineMs = null;

        return success({
          room,
          playerId: player.playerId,
        });
      }
    }

    return fail('reconnect_not_found', 'No reconnect slot matched the provided token.');
  }

  expireDisconnectedPlayers(nowMs: number): string[] {
    const affectedRoomIds: string[] = [];

    for (const room of this.rooms.values()) {
      let roomChanged = false;

      for (const player of [...room.players.values()]) {
        if (
          player.connected ||
          player.reconnectDeadlineMs === null ||
          nowMs <= player.reconnectDeadlineMs
        ) {
          continue;
        }

        room.players.delete(player.playerId);
        roomChanged = true;
      }

      if (room.players.size === 0 && room.spectators.size === 0) {
        this.rooms.delete(room.roomId);
        affectedRoomIds.push(room.roomId);
        continue;
      }

      if (roomChanged) {
        affectedRoomIds.push(room.roomId);
      }
    }

    return affectedRoomIds;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  getRooms(): Room[] {
    return [...this.rooms.values()];
  }

  getParticipantIds(room: Room): string[] {
    return [...room.players.keys(), ...room.spectators.values()];
  }

  toRoomStatePayload(room: Room): {
    roomId: string;
    gameId: GameId;
    players: Array<{ playerId: string; nickname: string; ready: boolean; connected: boolean }>;
    spectators: number;
  } {
    return {
      roomId: room.roomId,
      gameId: room.gameId,
      players: [...room.players.values()].map((player) => ({
        playerId: player.playerId,
        nickname: player.nickname,
        ready: player.ready,
        connected: player.connected,
      })),
      spectators: room.spectators.size,
    };
  }

  private detachSessionFromCurrentRoom(session: Session): void {
    if (session.roomId === null) {
      return;
    }

    const room = this.rooms.get(session.roomId);
    const previousRoomId = session.roomId;

    session.roomId = null;

    if (room === undefined) {
      return;
    }

    room.players.delete(session.playerId);
    room.spectators.delete(session.playerId);

    if (room.players.size === 0 && room.spectators.size === 0) {
      this.rooms.delete(previousRoomId);
    }
  }

  private allocateRoomCode(): string {
    for (let attempt = 0; attempt < 32; attempt += 1) {
      const candidate = randomRoomCode();
      if (!this.rooms.has(candidate)) {
        return candidate;
      }
    }

    for (let index = 0; index < ROOM_CODE_SPACE; index += 1) {
      const candidate = index.toString().padStart(ROOM_CODE_DIGITS, '0');
      if (!this.rooms.has(candidate)) {
        return candidate;
      }
    }

    return randomId('room');
  }
}
