import {
  type GameInstance,
  type GameLifecycleEvent,
  type GameSnapshot,
  type PlayerInputCommand,
  type TickContext,
} from '@hack/game-core';
import { FOOSBALL_GAME_ID, FOOSBALL_MVP_SCORE_TO_WIN } from '@hack/shared';

type Team = 'home' | 'away';
export type FoosballMatchPhase = 'waiting' | 'countdown' | 'live' | 'goal_pause' | 'finished';

const TABLE_HALF_WIDTH = 0.72;
const TABLE_HALF_LENGTH = 1.2;
const GOAL_HALF_WIDTH = 0.22;
const GOAL_POCKET_DEPTH = 0.09;
const BALL_RADIUS = 0.04;
const FIGURE_RADIUS = 0.058;
const MAX_BALL_SPEED = 3.6;
const WALL_BOUNCE = 0.92;
const GOAL_NET_BOUNCE = 0.08;
const BALL_DAMPING_PER_SECOND = 0.45;
const BALL_EFFECTIVE_MASS = 1.25;
const ROD_SLIDE_SPEED = 2.8;
const ROD_SPIN_SPEED = Math.PI * 7;
const ROD_SLIDE_IMPULSE_SCALE = 0.35;
const ROD_SPIN_IMPULSE_SCALE = 2.4;
const COUNTDOWN_MS = 2_000;
const GOAL_PAUSE_MS = 1_500;
const FINISHED_HOLD_MS = 2_500;
const BASE_KICKOFF_SPEED = 1.1;

const TEAM_ATTACK_DIRECTION: Record<Team, number> = {
  home: 1,
  away: -1,
};

const FOOSBALL_ROD_LAYOUT = [
  { rodId: 'home_goalie', team: 'home', z: -1.0, figureOffsets: [0] },
  { rodId: 'home_defense', team: 'home', z: -0.66, figureOffsets: [-0.25, 0.25] },
  { rodId: 'home_midfield', team: 'home', z: -0.18, figureOffsets: [-0.38, 0, 0.38] },
  { rodId: 'home_striker', team: 'home', z: 0.46, figureOffsets: [-0.34, 0, 0.34] },
  { rodId: 'away_goalie', team: 'away', z: 1.0, figureOffsets: [0] },
  { rodId: 'away_defense', team: 'away', z: 0.66, figureOffsets: [-0.25, 0.25] },
  { rodId: 'away_midfield', team: 'away', z: 0.18, figureOffsets: [-0.38, 0, 0.38] },
  { rodId: 'away_striker', team: 'away', z: -0.46, figureOffsets: [-0.34, 0, 0.34] },
] as const;

export const FOOSBALL_ROD_IDS = FOOSBALL_ROD_LAYOUT.map((rod) => rod.rodId);

export interface FoosballInput {
  rodId: string;
  slide: number;
  spin: number;
}

export interface FoosballBallState {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export interface FoosballRodState {
  rodId: string;
  team: Team;
  z: number;
  figureOffsets: number[];
  maxSlide: number;
  slide: number;
  slideTarget: number;
  spin: number;
  spinInput: number;
  previousSlide: number;
}

export interface FoosballState {
  phase: FoosballMatchPhase;
  phaseEndsAtMs: number | null;
  finishedAtMs: number | null;
  homeScore: number;
  awayScore: number;
  lastTick: number;
  teams: {
    homePlayerId: string | null;
    awayPlayerId: string | null;
  };
  ready: {
    home: boolean;
    away: boolean;
  };
  ball: FoosballBallState;
  rods: FoosballRodState[];
  lastProcessedSeqByPlayer: Record<string, number>;
}

export type FoosballMatchEventName = 'goal' | 'reset' | 'match_finished';

export interface FoosballMatchEvent {
  event: FoosballMatchEventName;
  homeScore: number;
  awayScore: number;
}

export interface FoosballSnapshot extends GameSnapshot {
  phaseEndsAtMs: number | null;
  homeScore: number;
  awayScore: number;
  ball: FoosballBallState;
  rods: Array<{
    rodId: string;
    team: Team;
    z: number;
    slide: number;
    spin: number;
  }>;
  lastProcessedSeqByPlayer: Record<string, number>;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) {
    return Math.min(current + maxDelta, target);
  }
  return Math.max(current - maxDelta, target);
}

function makeRodState(
  rod: (typeof FOOSBALL_ROD_LAYOUT)[number],
  figureRadius: number,
  tableHalfWidth: number,
): FoosballRodState {
  const maxOffset = Math.max(...rod.figureOffsets.map((offset) => Math.abs(offset)));
  const maxSlide = tableHalfWidth - figureRadius - maxOffset;

  return {
    rodId: rod.rodId,
    team: rod.team,
    z: rod.z,
    figureOffsets: [...rod.figureOffsets],
    maxSlide,
    slide: 0,
    slideTarget: 0,
    spin: 0,
    spinInput: 0,
    previousSlide: 0,
  };
}

function initialBallState(): FoosballBallState {
  return {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
  };
}

export class FoosballGame
  implements GameInstance<FoosballState, FoosballInput, FoosballSnapshot>
{
  readonly gameId = FOOSBALL_GAME_ID;

  readonly state: FoosballState = {
    phase: 'waiting',
    phaseEndsAtMs: null,
    finishedAtMs: null,
    homeScore: 0,
    awayScore: 0,
    lastTick: 0,
    teams: {
      homePlayerId: null,
      awayPlayerId: null,
    },
    ready: {
      home: false,
      away: false,
    },
    ball: initialBallState(),
    rods: FOOSBALL_ROD_LAYOUT.map((rod) => makeRodState(rod, FIGURE_RADIUS, TABLE_HALF_WIDTH)),
    lastProcessedSeqByPlayer: {},
  };

  private readonly rodIndexById = new Map<string, number>();
  private readonly pendingMatchEvents: FoosballMatchEvent[] = [];
  private goalPauseServeTeam: Team = 'home';
  private goalPauseGoalDirection: -1 | 1 = 1;

  constructor() {
    this.state.rods.forEach((rod, index) => {
      this.rodIndexById.set(rod.rodId, index);
    });
  }

  applyInput(input: PlayerInputCommand<FoosballInput>): void {
    const team = this.teamForPlayer(input.playerId);
    if (team === null) {
      return;
    }

    if (input.payload.rodId === 'all') {
      for (const rod of this.state.rods) {
        if (rod.team !== team) {
          continue;
        }
        rod.slideTarget = clamp(input.payload.slide, -1, 1) * rod.maxSlide;
        rod.spinInput = clamp(input.payload.spin, -1, 1);
      }
      this.state.lastProcessedSeqByPlayer[input.playerId] = input.seq;
      return;
    }

    const rodIndex = this.rodIndexById.get(input.payload.rodId);
    if (rodIndex === undefined) {
      return;
    }

    const rod = this.state.rods[rodIndex];
    if (rod === undefined || rod.team !== team) {
      return;
    }

    rod.slideTarget = clamp(input.payload.slide, -1, 1) * rod.maxSlide;
    rod.spinInput = clamp(input.payload.spin, -1, 1);
    this.state.lastProcessedSeqByPlayer[input.playerId] = input.seq;
  }

  tick(ctx: TickContext): void {
    this.state.lastTick = ctx.tick;

    this.updateRods(ctx.deltaMs / 1000);
    this.advancePhaseTimers(ctx.nowMs);

    if (this.state.phase === 'goal_pause') {
      this.integrateBall(ctx.deltaMs / 1000);
      this.resolveGoalPocketCollisions();
      return;
    }

    if (this.state.phase !== 'live') {
      return;
    }

    this.integrateBall(ctx.deltaMs / 1000);
    this.resolveBallWallCollisions();
    this.resolveBallRodCollisions(ctx.deltaMs / 1000);
    this.resolveGoalIfAny(ctx.nowMs);
  }

  handleLifecycleEvent(event: GameLifecycleEvent): void {
    if (event.type === 'match_ended') {
      this.state.phase = 'finished';
      this.state.phaseEndsAtMs = null;
      this.state.finishedAtMs = Date.now();
    }
  }

  syncLobbyState(
    homePlayerId: string | null,
    awayPlayerId: string | null,
    readyByPlayerId: Record<string, boolean>,
    nowMs: number,
  ): void {
    const teamsChanged =
      this.state.teams.homePlayerId !== homePlayerId || this.state.teams.awayPlayerId !== awayPlayerId;

    if (teamsChanged) {
      this.state.teams.homePlayerId = homePlayerId;
      this.state.teams.awayPlayerId = awayPlayerId;
      this.state.lastProcessedSeqByPlayer = {};
      this.resetMatchScores();
      this.resetRods();
      this.resetBall(null);
      this.state.phase = 'waiting';
      this.state.phaseEndsAtMs = null;
      this.state.finishedAtMs = null;
    }

    this.state.ready.home = homePlayerId === null ? false : readyByPlayerId[homePlayerId] === true;
    this.state.ready.away = awayPlayerId === null ? false : readyByPlayerId[awayPlayerId] === true;

    const bothPresent = homePlayerId !== null && awayPlayerId !== null;
    const bothReady = bothPresent && this.state.ready.home && this.state.ready.away;

    if (!bothReady) {
      if (this.state.phase !== 'finished') {
        this.state.phase = 'waiting';
        this.state.phaseEndsAtMs = null;
      }
      return;
    }

    if (this.state.phase === 'waiting') {
      this.beginCountdown(nowMs);
      return;
    }

    if (
      this.state.phase === 'finished' &&
      this.state.finishedAtMs !== null &&
      nowMs >= this.state.finishedAtMs + FINISHED_HOLD_MS
    ) {
      this.resetMatchScores();
      this.beginCountdown(nowMs);
    }
  }

  consumeMatchEvents(): FoosballMatchEvent[] {
    const events = [...this.pendingMatchEvents];
    this.pendingMatchEvents.length = 0;
    return events;
  }

  requestBallReset(requestingPlayerId: string): boolean {
    if (this.teamForPlayer(requestingPlayerId) === null) {
      return false;
    }
    if (
      this.state.phase !== 'countdown' &&
      this.state.phase !== 'live' &&
      this.state.phase !== 'goal_pause'
    ) {
      return false;
    }

    this.resetBall(null);
    this.pushMatchEvent('reset');
    if (this.state.phase === 'goal_pause') {
      this.state.phase = 'live';
      this.state.phaseEndsAtMs = null;
    }
    return true;
  }

  serializeSnapshot(): FoosballSnapshot {
    return {
      phase: this.state.phase,
      phaseEndsAtMs: this.state.phaseEndsAtMs,
      homeScore: this.state.homeScore,
      awayScore: this.state.awayScore,
      ball: {
        x: this.state.ball.x,
        z: this.state.ball.z,
        vx: this.state.ball.vx,
        vz: this.state.ball.vz,
      },
      rods: this.state.rods.map((rod) => ({
        rodId: rod.rodId,
        team: rod.team,
        z: rod.z,
        slide: rod.slide,
        spin: rod.spin,
      })),
      lastProcessedSeqByPlayer: {
        ...this.state.lastProcessedSeqByPlayer,
      },
    };
  }

  private teamForPlayer(playerId: string): Team | null {
    if (playerId === this.state.teams.homePlayerId) {
      return 'home';
    }
    if (playerId === this.state.teams.awayPlayerId) {
      return 'away';
    }
    return null;
  }

  private beginCountdown(nowMs: number): void {
    this.resetRods();
    this.resetBall(null);
    this.state.phase = 'countdown';
    this.state.phaseEndsAtMs = nowMs + COUNTDOWN_MS;
    this.state.finishedAtMs = null;
  }

  private advancePhaseTimers(nowMs: number): void {
    if (this.state.phase === 'countdown' && this.state.phaseEndsAtMs !== null && nowMs >= this.state.phaseEndsAtMs) {
      this.state.phase = 'live';
      this.state.phaseEndsAtMs = null;
      return;
    }

    if (
      this.state.phase === 'goal_pause' &&
      this.state.phaseEndsAtMs !== null &&
      nowMs >= this.state.phaseEndsAtMs
    ) {
      this.state.phase = 'live';
      this.state.phaseEndsAtMs = null;
      this.resetBall(this.goalPauseServeTeam);
      this.pushMatchEvent('reset');
    }
  }

  private resetMatchScores(): void {
    this.state.homeScore = 0;
    this.state.awayScore = 0;
  }

  private resetRods(): void {
    for (const rod of this.state.rods) {
      rod.slide = 0;
      rod.previousSlide = 0;
      rod.slideTarget = 0;
      rod.spin = 0;
      rod.spinInput = 0;
    }
  }

  private resetBall(servingTeam: Team | null): void {
    this.state.ball.x = 0;
    this.state.ball.z = 0;
    this.state.ball.vx = 0;

    if (servingTeam === null) {
      this.state.ball.vz = this.state.lastTick % 2 === 0 ? BASE_KICKOFF_SPEED : -BASE_KICKOFF_SPEED;
      return;
    }

    this.state.ball.vz = TEAM_ATTACK_DIRECTION[servingTeam] * BASE_KICKOFF_SPEED;
  }

  private updateRods(dtSeconds: number): void {
    const maxSlideDelta = ROD_SLIDE_SPEED * dtSeconds;
    const spinDelta = ROD_SPIN_SPEED * dtSeconds;

    for (const rod of this.state.rods) {
      rod.previousSlide = rod.slide;
      rod.slide = approach(rod.slide, rod.slideTarget, maxSlideDelta);
      rod.spin += rod.spinInput * spinDelta;
    }
  }

  private integrateBall(dtSeconds: number): void {
    this.state.ball.x += this.state.ball.vx * dtSeconds;
    this.state.ball.z += this.state.ball.vz * dtSeconds;

    const damping = Math.max(0, 1 - BALL_DAMPING_PER_SECOND * dtSeconds);
    this.state.ball.vx *= damping;
    this.state.ball.vz *= damping;
    this.clampBallSpeed();
  }

  private resolveBallWallCollisions(): void {
    const minX = -TABLE_HALF_WIDTH + BALL_RADIUS;
    const maxX = TABLE_HALF_WIDTH - BALL_RADIUS;

    if (this.state.ball.x < minX) {
      this.state.ball.x = minX;
      this.state.ball.vx = Math.abs(this.state.ball.vx) * WALL_BOUNCE;
    } else if (this.state.ball.x > maxX) {
      this.state.ball.x = maxX;
      this.state.ball.vx = -Math.abs(this.state.ball.vx) * WALL_BOUNCE;
    }
  }

  private resolveBallRodCollisions(dtSeconds: number): void {
    for (const rod of this.state.rods) {
      const slideVelocity = dtSeconds > 0 ? (rod.slide - rod.previousSlide) / dtSeconds : 0;

      for (const figureOffset of rod.figureOffsets) {
        const figureX = clamp(
          rod.slide + figureOffset,
          -TABLE_HALF_WIDTH + FIGURE_RADIUS,
          TABLE_HALF_WIDTH - FIGURE_RADIUS,
        );
        const figureZ = rod.z;
        const dx = this.state.ball.x - figureX;
        const dz = this.state.ball.z - figureZ;
        const minDistance = BALL_RADIUS + FIGURE_RADIUS;
        const distanceSquared = dx * dx + dz * dz;

        if (distanceSquared > minDistance * minDistance) {
          continue;
        }

        const distance = Math.sqrt(Math.max(distanceSquared, Number.EPSILON));
        const nx = dx / distance;
        const nz = dz / distance;
        const overlap = minDistance - distance;

        this.state.ball.x += nx * (overlap + 0.0005);
        this.state.ball.z += nz * (overlap + 0.0005);

        const normalSpeed = this.state.ball.vx * nx + this.state.ball.vz * nz;
        if (normalSpeed < 0) {
          this.state.ball.vx -= 1.8 * normalSpeed * nx;
          this.state.ball.vz -= 1.8 * normalSpeed * nz;
        }

        this.state.ball.vx += (slideVelocity * ROD_SLIDE_IMPULSE_SCALE) / BALL_EFFECTIVE_MASS;
        this.state.ball.vz +=
          (TEAM_ATTACK_DIRECTION[rod.team] * Math.abs(rod.spinInput) * ROD_SPIN_IMPULSE_SCALE) /
          BALL_EFFECTIVE_MASS;
        this.state.ball.vx += (rod.spinInput * 0.18) / BALL_EFFECTIVE_MASS;
      }
    }

    this.clampBallSpeed();
  }

  private resolveGoalIfAny(nowMs: number): void {
    const minZ = -TABLE_HALF_LENGTH + BALL_RADIUS;
    const maxZ = TABLE_HALF_LENGTH - BALL_RADIUS;

    if (this.state.ball.z >= maxZ) {
      if (Math.abs(this.state.ball.x) <= GOAL_HALF_WIDTH) {
        this.onGoal('home', nowMs);
        return;
      }

      this.state.ball.z = maxZ;
      this.state.ball.vz = -Math.abs(this.state.ball.vz) * WALL_BOUNCE;
      return;
    }

    if (this.state.ball.z <= minZ) {
      if (Math.abs(this.state.ball.x) <= GOAL_HALF_WIDTH) {
        this.onGoal('away', nowMs);
        return;
      }

      this.state.ball.z = minZ;
      this.state.ball.vz = Math.abs(this.state.ball.vz) * WALL_BOUNCE;
    }
  }

  private resolveGoalPocketCollisions(): void {
    const sideMinX = -GOAL_HALF_WIDTH + BALL_RADIUS;
    const sideMaxX = GOAL_HALF_WIDTH - BALL_RADIUS;
    const mouthZ =
      this.goalPauseGoalDirection > 0
        ? TABLE_HALF_LENGTH - BALL_RADIUS
        : -TABLE_HALF_LENGTH + BALL_RADIUS;
    const backWallZ =
      this.goalPauseGoalDirection > 0
        ? TABLE_HALF_LENGTH + GOAL_POCKET_DEPTH - BALL_RADIUS
        : -TABLE_HALF_LENGTH - GOAL_POCKET_DEPTH + BALL_RADIUS;

    const inGoalPocket =
      this.goalPauseGoalDirection > 0 ? this.state.ball.z >= mouthZ : this.state.ball.z <= mouthZ;
    if (!inGoalPocket) {
      return;
    }

    if (this.state.ball.x < sideMinX) {
      this.state.ball.x = sideMinX;
      this.state.ball.vx = Math.abs(this.state.ball.vx) * GOAL_NET_BOUNCE;
    } else if (this.state.ball.x > sideMaxX) {
      this.state.ball.x = sideMaxX;
      this.state.ball.vx = -Math.abs(this.state.ball.vx) * GOAL_NET_BOUNCE;
    }

    if (this.goalPauseGoalDirection > 0) {
      if (this.state.ball.z > backWallZ) {
        this.state.ball.z = backWallZ;
        this.state.ball.vz = -Math.abs(this.state.ball.vz) * GOAL_NET_BOUNCE;
      }
    } else if (this.state.ball.z < backWallZ) {
      this.state.ball.z = backWallZ;
      this.state.ball.vz = Math.abs(this.state.ball.vz) * GOAL_NET_BOUNCE;
    }
  }

  private onGoal(scoringTeam: Team, nowMs: number): void {
    if (scoringTeam === 'home') {
      this.state.homeScore += 1;
      this.goalPauseServeTeam = 'away';
      this.goalPauseGoalDirection = 1;
    } else {
      this.state.awayScore += 1;
      this.goalPauseServeTeam = 'home';
      this.goalPauseGoalDirection = -1;
    }

    this.pushMatchEvent('goal');

    if (
      this.state.homeScore >= FOOSBALL_MVP_SCORE_TO_WIN ||
      this.state.awayScore >= FOOSBALL_MVP_SCORE_TO_WIN
    ) {
      this.state.phase = 'finished';
      this.state.phaseEndsAtMs = null;
      this.state.finishedAtMs = nowMs;
      this.pushMatchEvent('match_finished');
      return;
    }

    this.state.phase = 'goal_pause';
    this.state.phaseEndsAtMs = nowMs + GOAL_PAUSE_MS;
  }

  private pushMatchEvent(event: FoosballMatchEventName): void {
    this.pendingMatchEvents.push({
      event,
      homeScore: this.state.homeScore,
      awayScore: this.state.awayScore,
    });
  }

  private clampBallSpeed(): void {
    const speed = Math.hypot(this.state.ball.vx, this.state.ball.vz);
    if (speed <= MAX_BALL_SPEED || speed === 0) {
      return;
    }

    const factor = MAX_BALL_SPEED / speed;
    this.state.ball.vx *= factor;
    this.state.ball.vz *= factor;
  }
}

export function createFoosballGame(): FoosballGame {
  return new FoosballGame();
}
