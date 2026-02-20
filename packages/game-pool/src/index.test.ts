import { describe, expect, it } from 'vitest';

import { createPoolGame } from './index';

const HOME_PLAYER_ID = 'player-home';
const AWAY_PLAYER_ID = 'player-away';
const FIXED_TICK_MS = 1000 / 60;

function readyLobby(nowMs = 0) {
  return {
    homePlayerId: HOME_PLAYER_ID,
    awayPlayerId: AWAY_PLAYER_ID,
    readyByPlayerId: {
      [HOME_PLAYER_ID]: true,
      [AWAY_PLAYER_ID]: true,
    },
    nowMs,
  };
}

describe('PoolGame', () => {
  it('enters aiming phase when both players ready', () => {
    const game = createPoolGame();
    const lobby = readyLobby();

    game.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);
    expect(game.state.phase).toBe('countdown');
    expect(game.state.currentTurn).toBe('home');
  });

  it('accepts a valid shot from the current shooter and emits shot_started', () => {
    const game = createPoolGame();
    const lobby = readyLobby();
    game.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);

    const accepted = game.requestShot(HOME_PLAYER_ID, 1, {
      angle: -Math.PI * 0.5,
      power: 0.9,
    });

    expect(accepted).toBe(true);
    expect(game.state.phase).toBe('live');
    expect(game.consumeMatchEvents().some((event) => event.event === 'shot_started')).toBe(true);
  });

  it('resolves a turn and returns to aiming phase after balls settle', () => {
    const game = createPoolGame();
    const lobby = readyLobby();
    game.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);

    game.requestShot(HOME_PLAYER_ID, 1, {
      angle: -Math.PI * 0.5,
      power: 0.7,
    });

    for (let tick = 1; tick <= 600; tick += 1) {
      game.tick({
        tick,
        deltaMs: FIXED_TICK_MS,
        nowMs: tick * FIXED_TICK_MS,
      });
      if (game.state.phase !== 'live') {
        break;
      }
    }

    expect(game.state.phase).toBe('countdown');
    const events = game.consumeMatchEvents().map((event) => event.event);
    expect(events).toContain('turn_changed');
  });

  it('is deterministic for the same lobby/shot/tick sequence', () => {
    const gameA = createPoolGame();
    const gameB = createPoolGame();
    const lobby = readyLobby();
    gameA.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);
    gameB.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);

    gameA.requestShot(HOME_PLAYER_ID, 1, { angle: -Math.PI * 0.5, power: 0.85 });
    gameB.requestShot(HOME_PLAYER_ID, 1, { angle: -Math.PI * 0.5, power: 0.85 });

    for (let tick = 1; tick <= 300; tick += 1) {
      const nowMs = tick * FIXED_TICK_MS;
      gameA.tick({ tick, deltaMs: FIXED_TICK_MS, nowMs });
      gameB.tick({ tick, deltaMs: FIXED_TICK_MS, nowMs });
      expect(gameA.serializeSnapshot()).toStrictEqual(gameB.serializeSnapshot());
      expect(gameA.consumeMatchEvents()).toStrictEqual(gameB.consumeMatchEvents());
    }
  });
});
