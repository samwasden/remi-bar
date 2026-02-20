import { describe, expect, it } from 'vitest';
import { POOL_GAME_ID } from '@hack/shared';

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

  it('accepts pool as preferred game id in hello', () => {
    const parsed = parseClientMessage({
      type: 'hello',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        nickname: 'sam',
        preferredGameId: POOL_GAME_ID,
      },
    });

    expect(parsed.type).toBe('hello');
    if (parsed.type !== 'hello') {
      return;
    }

    expect(parsed.payload.preferredGameId).toBe(POOL_GAME_ID);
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

  it('applies default foosball game for list_rooms when omitted', () => {
    const parsed = parseClientMessage({
      type: 'list_rooms',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {},
    });

    expect(parsed.type).toBe('list_rooms');
    if (parsed.type !== 'list_rooms') {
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

  it('parses a valid reset_ball message', () => {
    const parsed = parseClientMessage({
      type: 'reset_ball',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '123456',
      },
    });

    expect(parsed.type).toBe('reset_ball');
    if (parsed.type !== 'reset_ball') {
      return;
    }

    expect(parsed.payload.roomId).toBe('123456');
  });

  it('parses a valid pool_shot message', () => {
    const parsed = parseClientMessage({
      type: 'pool_shot',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '123456',
        seq: 9,
        angle: Math.PI * 0.25,
        power: 0.8,
      },
    });

    expect(parsed.type).toBe('pool_shot');
    if (parsed.type !== 'pool_shot') {
      return;
    }

    expect(parsed.payload.roomId).toBe('123456');
    expect(parsed.payload.power).toBe(0.8);
  });

  it('parses a valid pool_place_cue_ball message', () => {
    const parsed = parseClientMessage({
      type: 'pool_place_cue_ball',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '123456',
        x: 0.14,
        z: 0.44,
      },
    });

    expect(parsed.type).toBe('pool_place_cue_ball');
    if (parsed.type !== 'pool_place_cue_ball') {
      return;
    }

    expect(parsed.payload.x).toBeCloseTo(0.14);
    expect(parsed.payload.z).toBeCloseTo(0.44);
  });

  it('parses a valid bar_purchase message', () => {
    const parsed = parseClientMessage({
      type: 'bar_purchase',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        itemId: 'fat_tire_beer',
      },
    });

    expect(parsed.type).toBe('bar_purchase');
    if (parsed.type !== 'bar_purchase') {
      return;
    }

    expect(parsed.payload.itemId).toBe('fat_tire_beer');
  });

  it('rejects unknown bar_purchase items', () => {
    expect(() =>
      parseClientMessage({
        type: 'bar_purchase',
        v: PROTOCOL_VERSION,
        ts: 1000,
        payload: {
          itemId: 'invalid-item',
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

  it('parses a valid room_directory message', () => {
    const parsed = parseServerMessage({
      type: 'room_directory',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        gameId: FOOSBALL_GAME_ID,
        rooms: [
          {
            roomId: '123456',
            players: 1,
            spectators: 0,
            hasOpenSeat: true,
          },
        ],
      },
    });

    expect(parsed.type).toBe('room_directory');
    if (parsed.type !== 'room_directory') {
      return;
    }

    expect(parsed.payload.rooms).toHaveLength(1);
    expect(parsed.payload.rooms[0]?.roomId).toBe('123456');
  });

  it('parses room_state with pool game id', () => {
    const parsed = parseServerMessage({
      type: 'room_state',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '654321',
        gameId: POOL_GAME_ID,
        players: [],
        spectators: 0,
      },
    });

    expect(parsed.type).toBe('room_state');
    if (parsed.type !== 'room_state') {
      return;
    }

    expect(parsed.payload.gameId).toBe(POOL_GAME_ID);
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

  it('parses a valid pool_snapshot message', () => {
    const parsed = parseServerMessage({
      type: 'pool_snapshot',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '123456',
        serverTick: 12,
        phase: 'countdown',
        phaseEndsAtMs: null,
        currentTurn: 'home',
        ballInHandTeam: 'home',
        groups: {
          home: null,
          away: null,
        },
        balls: [
          {
            ballId: 'cue',
            kind: 'cue',
            number: null,
            x: 0.1,
            z: 0.4,
            vx: 0,
            vz: 0,
            pocketed: false,
          },
        ],
        lastProcessedSeqByPlayer: {
          'player-a': 4,
        },
      },
    });

    expect(parsed.type).toBe('pool_snapshot');
    if (parsed.type !== 'pool_snapshot') {
      return;
    }

    expect(parsed.payload.currentTurn).toBe('home');
    expect(parsed.payload.balls).toHaveLength(1);
  });

  it('parses a valid pool_match_event message', () => {
    const parsed = parseServerMessage({
      type: 'pool_match_event',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        roomId: '123456',
        event: 'match_finished',
        actingTeam: 'home',
        winnerTeam: 'home',
        ballId: 'ball-8',
        reason: 'eight_ball_pocketed',
      },
    });

    expect(parsed.type).toBe('pool_match_event');
    if (parsed.type !== 'pool_match_event') {
      return;
    }

    expect(parsed.payload.winnerTeam).toBe('home');
  });

  it('parses a valid player_vitals message', () => {
    const parsed = parseServerMessage({
      type: 'player_vitals',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        cashCents: 700,
        vitals: {
          beer: 3,
          caffeine: 4,
          nicotine: 2,
          water: 4,
        },
      },
    });

    expect(parsed.type).toBe('player_vitals');
    if (parsed.type !== 'player_vitals') {
      return;
    }

    expect(parsed.payload.cashCents).toBe(700);
    expect(parsed.payload.vitals.nicotine).toBe(2);
  });

  it('parses a successful bar_purchase_result message', () => {
    const parsed = parseServerMessage({
      type: 'bar_purchase_result',
      v: PROTOCOL_VERSION,
      ts: 1000,
      payload: {
        ok: true,
        itemId: 'coffee',
        cashCents: 500,
        vitals: {
          beer: 2,
          caffeine: 4,
          nicotine: 2,
          water: 3,
        },
      },
    });

    expect(parsed.type).toBe('bar_purchase_result');
    if (parsed.type !== 'bar_purchase_result') {
      return;
    }

    expect(parsed.payload.ok).toBe(true);
  });

  it('rejects failed bar_purchase_result messages without reason', () => {
    expect(() =>
      parseServerMessage({
        type: 'bar_purchase_result',
        v: PROTOCOL_VERSION,
        ts: 1000,
        payload: {
          ok: false,
          itemId: 'coffee',
          cashCents: 500,
          vitals: {
            beer: 2,
            caffeine: 4,
            nicotine: 2,
            water: 3,
          },
        },
      }),
    ).toThrowError();
  });
});
