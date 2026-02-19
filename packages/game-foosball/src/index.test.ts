import { describe, expect, it } from 'vitest';

import { createFoosballGame } from './index';

const HOME_PLAYER_ID = 'player-home';
const AWAY_PLAYER_ID = 'player-away';
const FIXED_TICK_MS = 1000 / 60;

function syncReadyLobby(nowMs = 0) {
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

function nextSeq(seqs: Record<string, number>, playerId: string): number {
  const next = (seqs[playerId] ?? 0) + 1;
  seqs[playerId] = next;
  return next;
}

describe('FoosballGame', () => {
  it('transitions waiting -> countdown -> live when both players are ready', () => {
    const game = createFoosballGame();

    game.syncLobbyState(
      'player-home',
      'player-away',
      {
        [HOME_PLAYER_ID]: true,
        [AWAY_PLAYER_ID]: true,
      },
      0,
    );

    expect(game.state.phase).toBe('countdown');

    game.tick({ tick: 1, deltaMs: 1000, nowMs: 1000 });
    expect(game.state.phase).toBe('countdown');

    game.tick({ tick: 2, deltaMs: 16, nowMs: 2100 });
    expect(game.state.phase).toBe('live');
  });

  it('applies rod input only for the player team side', () => {
    const game = createFoosballGame();

    game.syncLobbyState(
      'player-home',
      'player-away',
      {
        [HOME_PLAYER_ID]: true,
        [AWAY_PLAYER_ID]: true,
      },
      0,
    );

    game.applyInput({
      playerId: 'player-home',
      seq: 1,
      payload: {
        rodId: 'away_goalie',
        slide: 1,
        spin: 1,
      },
    });

    game.applyInput({
      playerId: 'player-home',
      seq: 2,
      payload: {
        rodId: 'home_goalie',
        slide: 1,
        spin: 0.8,
      },
    });

    const homeGoalie = game.state.rods.find((rod) => rod.rodId === 'home_goalie');
    const awayGoalie = game.state.rods.find((rod) => rod.rodId === 'away_goalie');

    expect(homeGoalie?.slideTarget).toBeGreaterThan(0);
    expect(homeGoalie?.spinInput).toBeCloseTo(0.8);
    expect(awayGoalie?.slideTarget ?? 0).toBe(0);
    expect(awayGoalie?.spinInput ?? 0).toBe(0);
    expect(game.state.lastProcessedSeqByPlayer['player-home']).toBe(2);
  });

  it('applies rod input to every team rod when rodId is all', () => {
    const game = createFoosballGame();

    game.syncLobbyState(
      'player-home',
      'player-away',
      {
        [HOME_PLAYER_ID]: true,
        [AWAY_PLAYER_ID]: true,
      },
      0,
    );

    game.applyInput({
      playerId: HOME_PLAYER_ID,
      seq: 3,
      payload: {
        rodId: 'all',
        slide: 0.65,
        spin: -0.4,
      },
    });

    const homeRods = game.state.rods.filter((rod) => rod.team === 'home');
    const awayRods = game.state.rods.filter((rod) => rod.team === 'away');

    expect(homeRods.every((rod) => rod.slideTarget > 0)).toBe(true);
    expect(homeRods.every((rod) => rod.spinInput === -0.4)).toBe(true);
    expect(awayRods.every((rod) => rod.slideTarget === 0)).toBe(true);
    expect(awayRods.every((rod) => rod.spinInput === 0)).toBe(true);
    expect(game.state.lastProcessedSeqByPlayer[HOME_PLAYER_ID]).toBe(3);
  });

  it('scores goals and ends the match at the score limit', () => {
    const game = createFoosballGame();

    game.syncLobbyState(
      'player-home',
      'player-away',
      {
        [HOME_PLAYER_ID]: true,
        [AWAY_PLAYER_ID]: true,
      },
      0,
    );

    game.tick({ tick: 1, deltaMs: 16, nowMs: 2500 });
    expect(game.state.phase).toBe('live');

    game.state.homeScore = 4;
    game.state.ball.x = 0;
    game.state.ball.z = 1.17;
    game.state.ball.vx = 0;
    game.state.ball.vz = 2.2;

    game.tick({ tick: 2, deltaMs: 16, nowMs: 2600 });

    expect(game.state.homeScore).toBe(5);
    expect(game.state.phase).toBe('finished');

    const events = game.consumeMatchEvents();
    const names = events.map((event) => event.event);
    expect(names).toContain('goal');
    expect(names).toContain('match_finished');
  });

  it('enters goal_pause on non-terminal goal then resets back to live', () => {
    const game = createFoosballGame();

    game.syncLobbyState(
      'player-home',
      'player-away',
      {
        [HOME_PLAYER_ID]: true,
        [AWAY_PLAYER_ID]: true,
      },
      0,
    );

    game.tick({ tick: 1, deltaMs: 16, nowMs: 2500 });
    expect(game.state.phase).toBe('live');

    game.state.ball.x = 0;
    game.state.ball.z = 1.17;
    game.state.ball.vx = 0;
    game.state.ball.vz = 2.1;

    game.tick({ tick: 2, deltaMs: 16, nowMs: 2600 });
    expect(game.state.phase).toBe('goal_pause');

    const postGoalEvents = game.consumeMatchEvents();
    expect(postGoalEvents.map((event) => event.event)).toContain('goal');

    game.tick({ tick: 3, deltaMs: 16, nowMs: 4105 });
    expect(game.state.phase).toBe('live');

    const postResetEvents = game.consumeMatchEvents();
    expect(postResetEvents.map((event) => event.event)).toContain('reset');
  });

  it('allows an active player to force reset the ball during an active phase', () => {
    const game = createFoosballGame();
    game.syncLobbyState(HOME_PLAYER_ID, AWAY_PLAYER_ID, syncReadyLobby().readyByPlayerId, 0);
    game.tick({ tick: 1, deltaMs: 16, nowMs: 2500 });
    expect(game.state.phase).toBe('live');

    game.state.ball.x = 0.29;
    game.state.ball.z = 0.41;
    game.state.ball.vx = 1.7;
    game.state.ball.vz = -1.2;

    const accepted = game.requestBallReset(HOME_PLAYER_ID);
    expect(accepted).toBe(true);
    expect(game.state.ball.x).toBe(0);
    expect(game.state.ball.z).toBe(0);
    expect(game.state.ball.vx).toBe(0);
    expect(Math.abs(game.state.ball.vz)).toBeGreaterThan(0);
    expect(game.consumeMatchEvents().map((event) => event.event)).toContain('reset');
  });

  it('rejects force reset requests from non-participants', () => {
    const game = createFoosballGame();
    game.syncLobbyState(HOME_PLAYER_ID, AWAY_PLAYER_ID, syncReadyLobby().readyByPlayerId, 0);
    game.tick({ tick: 1, deltaMs: 16, nowMs: 2500 });

    expect(game.requestBallReset('spectator')).toBe(false);
  });

  it('remains deterministic for identical long-running tick + input sequences', () => {
    const gameA = createFoosballGame();
    const gameB = createFoosballGame();
    const lobby = syncReadyLobby();
    const seqByPlayer: Record<string, number> = {};

    gameA.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);
    gameB.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);

    for (let tick = 1; tick <= 900; tick += 1) {
      if (tick % 3 === 0) {
        const seq = nextSeq(seqByPlayer, HOME_PLAYER_ID);
        const slide = Math.sin(tick * 0.09);
        const spin = Math.cos(tick * 0.05);
        const payload = {
          rodId: tick % 2 === 0 ? 'home_midfield' : 'home_striker',
          slide,
          spin,
        };

        gameA.applyInput({ playerId: HOME_PLAYER_ID, seq, payload });
        gameB.applyInput({ playerId: HOME_PLAYER_ID, seq, payload });
      }

      if (tick % 4 === 0) {
        const seq = nextSeq(seqByPlayer, AWAY_PLAYER_ID);
        const slide = Math.sin(tick * 0.07);
        const spin = Math.cos(tick * 0.04);
        const payload = {
          rodId: tick % 2 === 0 ? 'away_midfield' : 'away_striker',
          slide,
          spin,
        };

        gameA.applyInput({ playerId: AWAY_PLAYER_ID, seq, payload });
        gameB.applyInput({ playerId: AWAY_PLAYER_ID, seq, payload });
      }

      if (tick === 240 || tick === 480 || tick === 720) {
        gameA.state.ball.x = 0;
        gameA.state.ball.z = 1.17;
        gameA.state.ball.vx = 0;
        gameA.state.ball.vz = 2.2;

        gameB.state.ball.x = 0;
        gameB.state.ball.z = 1.17;
        gameB.state.ball.vx = 0;
        gameB.state.ball.vz = 2.2;
      }

      const nowMs = tick * FIXED_TICK_MS;
      gameA.tick({ tick, deltaMs: FIXED_TICK_MS, nowMs });
      gameB.tick({ tick, deltaMs: FIXED_TICK_MS, nowMs });

      expect(gameA.serializeSnapshot()).toStrictEqual(gameB.serializeSnapshot());
      expect(gameA.consumeMatchEvents()).toStrictEqual(gameB.consumeMatchEvents());
    }
  });

  it('diverges when input sequences differ', () => {
    const gameA = createFoosballGame();
    const gameB = createFoosballGame();
    const lobby = syncReadyLobby();

    gameA.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);
    gameB.syncLobbyState(lobby.homePlayerId, lobby.awayPlayerId, lobby.readyByPlayerId, lobby.nowMs);

    gameA.applyInput({
      playerId: AWAY_PLAYER_ID,
      seq: 1,
      payload: {
        rodId: 'away_goalie',
        slide: 1,
        spin: 1,
      },
    });
    gameB.applyInput({
      playerId: AWAY_PLAYER_ID,
      seq: 1,
      payload: {
        rodId: 'away_goalie',
        slide: 1,
        spin: -1,
      },
    });

    for (let tick = 1; tick <= 30; tick += 1) {
      const nowMs = tick * FIXED_TICK_MS;
      gameA.tick({ tick, deltaMs: FIXED_TICK_MS, nowMs });
      gameB.tick({ tick, deltaMs: FIXED_TICK_MS, nowMs });
    }

    const snapshotA = gameA.serializeSnapshot();
    const snapshotB = gameB.serializeSnapshot();
    expect(snapshotA).not.toStrictEqual(snapshotB);
  });
});
