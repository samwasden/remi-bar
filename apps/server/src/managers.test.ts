import { describe, expect, it } from 'vitest';
import { STARTING_CASH_CENTS, STARTING_VITAL_SEGMENTS } from '@hack/shared';
import type { WebSocket } from 'ws';

import { RoomManager, SessionManager } from './managers';

function fakeSocket(): WebSocket {
  return {} as WebSocket;
}

describe('SessionManager defaults', () => {
  it('initializes economy and vitals for new sessions', () => {
    const sessionManager = new SessionManager();
    const session = sessionManager.createSession(fakeSocket());

    expect(session.cashCents).toBe(STARTING_CASH_CENTS);
    expect(session.vitals).toEqual({
      beer: STARTING_VITAL_SEGMENTS,
      caffeine: STARTING_VITAL_SEGMENTS,
      nicotine: STARTING_VITAL_SEGMENTS,
      water: STARTING_VITAL_SEGMENTS,
    });
  });
});

describe('RoomManager reconnect handling', () => {
  it('reclaims a disconnected player slot within grace period', () => {
    const sessionManager = new SessionManager();
    const roomManager = new RoomManager();

    const originalSession = sessionManager.createSession(fakeSocket());
    const originalPlayerId = originalSession.playerId;
    const reconnectToken = originalSession.reconnectToken;

    const room = roomManager.createRoomForSession(originalSession, 'foosball');
    roomManager.markDisconnected(originalSession, 1_000, 20_000);

    const replacementSession = sessionManager.createSession(fakeSocket());
    const reclaim = roomManager.reclaimPlayer(replacementSession, reconnectToken, 'Alice-Rejoin', 1_500);
    expect(reclaim.ok).toBe(true);
    if (!reclaim.ok) {
      return;
    }

    sessionManager.rebindPlayerId(replacementSession, reclaim.value.playerId);

    expect(replacementSession.playerId).toBe(originalPlayerId);
    expect(replacementSession.roomId).toBe(room.roomId);

    const updatedRoom = roomManager.getRoom(room.roomId);
    const player = updatedRoom?.players.get(originalPlayerId);
    expect(player?.connected).toBe(true);
    expect(player?.reconnectToken).toBeNull();
    expect(player?.nickname).toBe('Alice-Rejoin');
  });

  it('expires disconnected player slots after grace timeout', () => {
    const sessionManager = new SessionManager();
    const roomManager = new RoomManager();

    const session = sessionManager.createSession(fakeSocket());
    const room = roomManager.createRoomForSession(session, 'foosball');

    roomManager.markDisconnected(session, 0, 100);
    const affectedRooms = roomManager.expireDisconnectedPlayers(101);

    expect(affectedRooms).toContain(room.roomId);
    expect(roomManager.getRoom(room.roomId)).toBeUndefined();
  });
});

describe('RoomManager room code format', () => {
  it('creates six-digit numeric room codes', () => {
    const sessionManager = new SessionManager();
    const roomManager = new RoomManager();

    const owner = sessionManager.createSession(fakeSocket());
    const room = roomManager.createRoomForSession(owner, 'foosball');

    expect(room.roomId).toMatch(/^\d{6}$/);
  });
});

describe('RoomManager capacity limits', () => {
  it('rejects joins when spectator capacity is exceeded', () => {
    const sessionManager = new SessionManager();
    const roomManager = new RoomManager();

    const owner = sessionManager.createSession(fakeSocket());
    const room = roomManager.createRoomForSession(owner, 'foosball');

    const secondPlayer = sessionManager.createSession(fakeSocket());
    const secondJoin = roomManager.joinRoom(secondPlayer, room.roomId, 'Second');
    expect(secondJoin.ok).toBe(true);

    const spectatorSessions = Array.from({ length: 8 }, () => sessionManager.createSession(fakeSocket()));
    for (const spectatorSession of spectatorSessions) {
      const join = roomManager.joinRoom(spectatorSession, room.roomId, 'Spectator');
      expect(join.ok).toBe(true);
      if (join.ok) {
        expect(join.value.role).toBe('spectator');
      }
    }

    const overflowSpectator = sessionManager.createSession(fakeSocket());
    const overflowJoin = roomManager.joinRoom(overflowSpectator, room.roomId, 'Overflow');
    expect(overflowJoin.ok).toBe(false);
    if (!overflowJoin.ok) {
      expect(overflowJoin.error.code).toBe('room_full');
    }
  });
});
