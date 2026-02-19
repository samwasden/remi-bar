import { describe, expect, it } from 'vitest';

import { PROTOCOL_VERSION, parseClientMessage, parseServerMessage } from './index';

const FOOSBALL_GAME_ID = 'foosball' as const;

describe('parseClientMessage', () => {
  it('parses a valid hello message', () => {
    const parsed = parseClientMessage({
      type: 'hello',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        nickname: 'sam',
        preferredGameId: FOOSBALL_GAME_ID,
      },
    });

    expect(parsed.type).toBe('hello');
    if (parsed.type !== 'hello') {
      return;
    }

    expect(parsed.type).toBe('hello');
    expect(parsed.payload.nickname).toBe('sam');
  });

  it('parses hello with reconnect token', () => {
    const parsed = parseClientMessage({
      type: 'hello',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        nickname: 'sam',
        preferredGameId: FOOSBALL_GAME_ID,
        reconnectToken: 'reconnect-abc',
      },
    });

    expect(parsed.type).toBe('hello');
    if (parsed.type !== 'hello') {
      return;
    }

    expect(parsed.payload.reconnectToken).toBe('reconnect-abc');
  });

  it('applies default foosball game for create_room when omitted', () => {
    const parsed = parseClientMessage({
      type: 'create_room',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {},
    });

    expect(parsed.type).toBe('create_room');
    if (parsed.type !== 'create_room') {
      return;
    }

    expect(parsed.payload.gameId).toBe(FOOSBALL_GAME_ID);
  });

  it('rejects an invalid protocol version', () => {
    expect(() =>
      parseClientMessage({
        type: 'ping',
        v: PROTOCOL_VERSION + 1,
        ts: 1000,
        payload: { nonce: '123' },
      }),
    ).toThrowError();
  });

  it('rejects out-of-range input values', () => {
    expect(() =>
      parseClientMessage({
        type: 'player_input',
        v: PROTOCOL_VERSION,
        ts: 1000,
        payload: {
          roomId: '123456',
          seq: 1,
          rodId: 'rod-1',
          slide: 1.2,
          spin: 0,
        },
      }),
    ).toThrowError();
  });
});

describe('parseServerMessage', () => {
  it('parses a valid room_state message', () => {
    const parsed = parseServerMessage({
      type: 'room_state',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '123456',
        gameId: FOOSBALL_GAME_ID,
        players: [
          {
            playerId: 'player-a',
            nickname: 'sam',
            ready: true,
            connected: true,
          },
        ],
        spectators: 0,
      },
    });

    expect(parsed.type).toBe('room_state');
    if (parsed.type !== 'room_state') {
      return;
    }

    expect(parsed.payload.players).toHaveLength(1);
  });

  it('parses hello_ack with reconnect metadata', () => {
    const parsed = parseServerMessage({
      type: 'hello_ack',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        playerId: 'player-a',
        protocolVersion: PROTOCOL_VERSION,
        reconnectToken: 'reconnect-abc',
        reconnected: true,
      },
    });

    expect(parsed.type).toBe('hello_ack');
    if (parsed.type !== 'hello_ack') {
      return;
    }

    expect(parsed.payload.reconnectToken).toBe('reconnect-abc');
    expect(parsed.payload.reconnected).toBe(true);
  });

  it('rejects invalid match event variants', () => {
    expect(() =>
      parseServerMessage({
        type: 'match_event',
        v: PROTOCOL_VERSION,
        ts: 1000,
        payload: {
          roomId: '123456',
          event: 'invalid',
          homeScore: 0,
          awayScore: 0,
        },
      }),
    ).toThrowError();
  });

  it('parses a valid snapshot message', () => {
    const parsed = parseServerMessage({
      type: 'snapshot',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '123456',
        serverTick: 42,
        phase: 'live',
        phaseEndsAtMs: null,
        homeScore: 2,
        awayScore: 1,
        ball: {
          x: 0.1,
          z: -0.3,
          vx: 1.2,
          vz: -0.9,
        },
        rods: [
          {
            rodId: 'home_goalie',
            team: 'home',
            z: -1,
            slide: 0.2,
            spin: 1.4,
          },
        ],
        lastProcessedSeqByPlayer: {
          'player-a': 30,
        },
      },
    });

    expect(parsed.type).toBe('snapshot');
    if (parsed.type !== 'snapshot') {
      return;
    }

    expect(parsed.payload.serverTick).toBe(42);
    expect(parsed.payload.rods).toHaveLength(1);
  });

  it('rejects snapshot payloads missing ball state', () => {
    expect(() =>
      parseServerMessage({
        type: 'snapshot',
        v: PROTOCOL_VERSION,
        ts: 1000,
        payload: {
          roomId: '123456',
          serverTick: 42,
          phase: 'live',
          phaseEndsAtMs: null,
          homeScore: 2,
          awayScore: 1,
          rods: [],
          lastProcessedSeqByPlayer: {},
        },
      }),
    ).toThrowError();
  });
});
