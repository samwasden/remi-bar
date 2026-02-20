import {
  type GameInstance,
  type GameLifecycleEvent,
  type GameSnapshot,
  type PlayerInputCommand,
  type TickContext,
} from '@hack/game-core';
import { POOL_GAME_ID } from '@hack/shared';

type Team = 'home' | 'away';
type BallKind = 'cue' | 'solid' | 'stripe' | 'eight';
type Group = 'solids' | 'stripes';

const TABLE_HALF_WIDTH = 0.66;
const TABLE_HALF_LENGTH = 1.2;
const BALL_RADIUS = 0.03;
const POCKET_RADIUS = 0.09;
const SHOT_BASE_SPEED = 0.6;
const SHOT_MAX_SPEED = 3.2;
const MAX_BALL_SPEED = 3.4;
const FRICTION_PER_SECOND = 0.42;
const REST_SPEED = 0.03;
const FINISHED_HOLD_MS = 2_500;
const RAIL_BOUNCE = 0.93;
const COLLISION_BOUNCE = 0.97;

const POCKET_POSITIONS = [
  { x: -TABLE_HALF_WIDTH, z: -TABLE_HALF_LENGTH },
  { x: TABLE_HALF_WIDTH, z: -TABLE_HALF_LENGTH },
  { x: -TABLE_HALF_WIDTH, z: TABLE_HALF_LENGTH },
  { x: TABLE_HALF_WIDTH, z: TABLE_HALF_LENGTH },
  { x: 0, z: -TABLE_HALF_LENGTH },
  { x: 0, z: TABLE_HALF_LENGTH },
] as const;

export interface PoolShotRequest {
  angle: number;
  power: number;
}

export interface PoolCueBallPlacement {
  x: number;
  z: number;
}

export interface PoolInput {
  noop?: true;
}

export interface PoolBallState {
  ballId: string;
  kind: BallKind;
  number: number | null;
  x: number;
  z: number;
  vx: number;
  vz: number;
  pocketed: boolean;
}

export interface PoolState {
  phase: GameSnapshot['phase'];
  phaseEndsAtMs: number | null;
  finishedAtMs: number | null;
  teams: {
    homePlayerId: string | null;
    awayPlayerId: string | null;
  };
  ready: {
    home: boolean;
    away: boolean;
  };
  currentTurn: Team;
  breakTeam: Team;
  ballInHandTeam: Team | null;
  groups: {
    home: Group | null;
    away: Group | null;
  };
  balls: PoolBallState[];
  lastProcessedSeqByPlayer: Record<string, number>;
}

export type PoolMatchEventName =
  | 'rack_reset'
  | 'shot_started'
  | 'ball_pocketed'
  | 'foul'
  | 'turn_changed'
  | 'match_finished';

export interface PoolMatchEvent {
  event: PoolMatchEventName;
  actingTeam: Team | null;
  winnerTeam: Team | null;
  ballId: string | null;
  reason: string | null;
}

export interface PoolSnapshot extends GameSnapshot {
  phaseEndsAtMs: number | null;
  currentTurn: Team;
  ballInHandTeam: Team | null;
  groups: {
    home: Group | null;
    away: Group | null;
  };
  balls: PoolBallState[];
  lastProcessedSeqByPlayer: Record<string, number>;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function teamOpposite(team: Team): Team {
  return team === 'home' ? 'away' : 'home';
}

function ballKindForNumber(number: number): BallKind {
  if (number === 8) {
    return 'eight';
  }
  return number <= 7 ? 'solid' : 'stripe';
}

function createRackBalls(): PoolBallState[] {
  const balls: PoolBallState[] = [
    {
      ballId: 'cue',
      kind: 'cue',
      number: null,
      x: 0,
      z: 0.55,
      vx: 0,
      vz: 0,
      pocketed: false,
    },
  ];

  const spacing = BALL_RADIUS * 2.1;
  let number = 1;
  const apexZ = -0.34;
  for (let row = 0; row < 5; row += 1) {
    const z = apexZ + row * spacing;
    const startX = -row * spacing * 0.5;
    for (let col = 0; col <= row; col += 1) {
      const currentNumber = number;
      number += 1;
      if (currentNumber > 15) {
        break;
      }
      const x = startX + col * spacing;
      balls.push({
        ballId: `ball-${currentNumber}`,
        kind: ballKindForNumber(currentNumber),
        number: currentNumber,
        x,
        z,
        vx: 0,
        vz: 0,
        pocketed: false,
      });
    }
  }

  return balls;
}

export class PoolGame implements GameInstance<PoolState, PoolInput, PoolSnapshot> {
  readonly gameId = POOL_GAME_ID;

  readonly state: PoolState = {
    phase: 'waiting',
    phaseEndsAtMs: null,
    finishedAtMs: null,
    teams: {
      homePlayerId: null,
      awayPlayerId: null,
    },
    ready: {
      home: false,
      away: false,
    },
    currentTurn: 'home',
    breakTeam: 'home',
    ballInHandTeam: null,
    groups: {
      home: null,
      away: null,
    },
    balls: createRackBalls(),
    lastProcessedSeqByPlayer: {},
  };

  private readonly pendingMatchEvents: PoolMatchEvent[] = [];
  private shotShooter: Team | null = null;
  private firstContactKind: BallKind | null = null;
  private pocketedThisShot = new Set<string>();
  private cuePocketedThisShot = false;

  applyInput(input: PlayerInputCommand<PoolInput>): void {
    this.state.lastProcessedSeqByPlayer[input.playerId] = input.seq;
  }

  requestShot(playerId: string, seq: number, request: PoolShotRequest): boolean {
    const team = this.teamForPlayer(playerId);
    if (team === null) {
      return false;
    }
    if (this.state.phase !== 'countdown') {
      return false;
    }
    if (this.state.currentTurn !== team) {
      return false;
    }
    if (this.state.ballInHandTeam !== null && this.state.ballInHandTeam !== team) {
      return false;
    }

    const cue = this.getCueBall();
    if (cue === undefined || cue.pocketed) {
      return false;
    }

    const power = clamp(request.power, 0, 1);
    const speed = SHOT_BASE_SPEED + power * (SHOT_MAX_SPEED - SHOT_BASE_SPEED);
    const angle = request.angle;
    cue.vx = Math.cos(angle) * speed;
    cue.vz = Math.sin(angle) * speed;
    this.clampBallSpeed(cue);

    this.state.lastProcessedSeqByPlayer[playerId] = clamp(seq, 0, Number.MAX_SAFE_INTEGER);
    this.state.phase = 'live';
    this.state.ballInHandTeam = null;
    this.shotShooter = team;
    this.firstContactKind = null;
    this.pocketedThisShot.clear();
    this.cuePocketedThisShot = false;
    this.pushMatchEvent('shot_started', { actingTeam: team });
    return true;
  }

  requestCueBallPlacement(playerId: string, request: PoolCueBallPlacement): boolean {
    const team = this.teamForPlayer(playerId);
    if (team === null) {
      return false;
    }
    if (this.state.phase !== 'countdown') {
      return false;
    }
    if (this.state.ballInHandTeam !== team) {
      return false;
    }

    const cue = this.getCueBall();
    if (cue === undefined) {
      return false;
    }

    const x = clamp(request.x, -TABLE_HALF_WIDTH + BALL_RADIUS, TABLE_HALF_WIDTH - BALL_RADIUS);
    const z = clamp(request.z, -TABLE_HALF_LENGTH + BALL_RADIUS, TABLE_HALF_LENGTH - BALL_RADIUS);
    if (this.isPositionInPocket(x, z)) {
      return false;
    }

    for (const ball of this.state.balls) {
      if (ball.ballId === cue.ballId || ball.pocketed) {
        continue;
      }
      const distanceSquared = (ball.x - x) ** 2 + (ball.z - z) ** 2;
      if (distanceSquared < (BALL_RADIUS * 2) ** 2) {
        return false;
      }
    }

    cue.pocketed = false;
    cue.x = x;
    cue.z = z;
    cue.vx = 0;
    cue.vz = 0;
    return true;
  }

  tick(ctx: TickContext): void {
    if (this.state.phase !== 'live') {
      return;
    }

    const dtSeconds = ctx.deltaMs / 1000;
    this.integrateBalls(dtSeconds);
    this.resolveBallCollisions();
    this.resolveRailsAndPockets();
    this.applyFriction(dtSeconds);

    if (!this.hasMovingBall()) {
      this.state.phase = 'goal_pause';
      this.resolveTurn(ctx.nowMs);
    }
  }

  handleLifecycleEvent(event: GameLifecycleEvent): void {
    if (event.type === 'match_ended') {
      this.state.phase = 'finished';
      this.state.finishedAtMs = Date.now();
      this.state.phaseEndsAtMs = null;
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
      this.resetRack();
      this.state.phase = 'waiting';
      this.state.phaseEndsAtMs = null;
      this.state.finishedAtMs = null;
    }

    this.state.ready.home = homePlayerId === null ? false : readyByPlayerId[homePlayerId] === true;
    this.state.ready.away = awayPlayerId === null ? false : readyByPlayerId[awayPlayerId] === true;

    const bothReady =
      homePlayerId !== null &&
      awayPlayerId !== null &&
      this.state.ready.home &&
      this.state.ready.away;
    if (!bothReady) {
      this.state.phase = 'waiting';
      this.state.phaseEndsAtMs = null;
      return;
    }

    if (this.state.phase === 'waiting') {
      this.startRack();
      return;
    }

    if (
      this.state.phase === 'finished' &&
      this.state.finishedAtMs !== null &&
      nowMs >= this.state.finishedAtMs + FINISHED_HOLD_MS
    ) {
      this.state.breakTeam = teamOpposite(this.state.breakTeam);
      this.startRack();
    }
  }

  consumeMatchEvents(): PoolMatchEvent[] {
    const events = [...this.pendingMatchEvents];
    this.pendingMatchEvents.length = 0;
    return events;
  }

  serializeSnapshot(): PoolSnapshot {
    return {
      phase: this.state.phase,
      phaseEndsAtMs: this.state.phaseEndsAtMs,
      currentTurn: this.state.currentTurn,
      ballInHandTeam: this.state.ballInHandTeam,
      groups: {
        home: this.state.groups.home,
        away: this.state.groups.away,
      },
      balls: this.state.balls.map((ball) => ({ ...ball })),
      lastProcessedSeqByPlayer: {
        ...this.state.lastProcessedSeqByPlayer,
      },
    };
  }

  private startRack(): void {
    this.resetRack();
    this.state.currentTurn = this.state.breakTeam;
    this.state.ballInHandTeam = this.state.breakTeam;
    this.state.groups.home = null;
    this.state.groups.away = null;
    this.state.phase = 'countdown';
    this.state.finishedAtMs = null;
    this.pushMatchEvent('rack_reset', { actingTeam: this.state.currentTurn });
  }

  private resetRack(): void {
    this.state.balls = createRackBalls();
    this.shotShooter = null;
    this.firstContactKind = null;
    this.pocketedThisShot.clear();
    this.cuePocketedThisShot = false;
  }

  private integrateBalls(dtSeconds: number): void {
    for (const ball of this.state.balls) {
      if (ball.pocketed) {
        continue;
      }
      ball.x += ball.vx * dtSeconds;
      ball.z += ball.vz * dtSeconds;
    }
  }

  private resolveBallCollisions(): void {
    for (let index = 0; index < this.state.balls.length; index += 1) {
      const ballA = this.state.balls[index];
      if (ballA === undefined || ballA.pocketed) {
        continue;
      }

      for (let otherIndex = index + 1; otherIndex < this.state.balls.length; otherIndex += 1) {
        const ballB = this.state.balls[otherIndex];
        if (ballB === undefined || ballB.pocketed) {
          continue;
        }

        const dx = ballB.x - ballA.x;
        const dz = ballB.z - ballA.z;
        const distanceSquared = dx * dx + dz * dz;
        const minDistance = BALL_RADIUS * 2;
        if (distanceSquared >= minDistance * minDistance) {
          continue;
        }

        const distance = Math.sqrt(Math.max(distanceSquared, Number.EPSILON));
        const nx = dx / distance;
        const nz = dz / distance;
        const overlap = minDistance - distance;
        ballA.x -= nx * overlap * 0.5;
        ballA.z -= nz * overlap * 0.5;
        ballB.x += nx * overlap * 0.5;
        ballB.z += nz * overlap * 0.5;

        if (this.shotShooter !== null && this.firstContactKind === null) {
          if (ballA.kind === 'cue' && ballB.kind !== 'cue') {
            this.firstContactKind = ballB.kind;
          } else if (ballB.kind === 'cue' && ballA.kind !== 'cue') {
            this.firstContactKind = ballA.kind;
          }
        }

        const relativeNormalVelocity = (ballB.vx - ballA.vx) * nx + (ballB.vz - ballA.vz) * nz;
        if (relativeNormalVelocity >= 0) {
          continue;
        }

        const impulse = -relativeNormalVelocity * COLLISION_BOUNCE;
        ballA.vx -= impulse * nx;
        ballA.vz -= impulse * nz;
        ballB.vx += impulse * nx;
        ballB.vz += impulse * nz;
        this.clampBallSpeed(ballA);
        this.clampBallSpeed(ballB);
      }
    }
  }

  private resolveRailsAndPockets(): void {
    const minX = -TABLE_HALF_WIDTH + BALL_RADIUS;
    const maxX = TABLE_HALF_WIDTH - BALL_RADIUS;
    const minZ = -TABLE_HALF_LENGTH + BALL_RADIUS;
    const maxZ = TABLE_HALF_LENGTH - BALL_RADIUS;

    for (const ball of this.state.balls) {
      if (ball.pocketed) {
        continue;
      }

      if (this.isPositionInPocket(ball.x, ball.z)) {
        this.pocketBall(ball);
        continue;
      }

      if (ball.x <= minX) {
        ball.x = minX;
        ball.vx = Math.abs(ball.vx) * RAIL_BOUNCE;
      } else if (ball.x >= maxX) {
        ball.x = maxX;
        ball.vx = -Math.abs(ball.vx) * RAIL_BOUNCE;
      }

      if (ball.z <= minZ) {
        ball.z = minZ;
        ball.vz = Math.abs(ball.vz) * RAIL_BOUNCE;
      } else if (ball.z >= maxZ) {
        ball.z = maxZ;
        ball.vz = -Math.abs(ball.vz) * RAIL_BOUNCE;
      }
    }
  }

  private applyFriction(dtSeconds: number): void {
    const damping = Math.max(0, 1 - FRICTION_PER_SECOND * dtSeconds);

    for (const ball of this.state.balls) {
      if (ball.pocketed) {
        continue;
      }
      ball.vx *= damping;
      ball.vz *= damping;
      if (Math.hypot(ball.vx, ball.vz) < REST_SPEED) {
        ball.vx = 0;
        ball.vz = 0;
      }
    }
  }

  private hasMovingBall(): boolean {
    for (const ball of this.state.balls) {
      if (ball.pocketed) {
        continue;
      }
      if (Math.hypot(ball.vx, ball.vz) > REST_SPEED) {
        return true;
      }
    }
    return false;
  }

  private resolveTurn(nowMs: number): void {
    const shooter = this.shotShooter ?? this.state.currentTurn;
    const opponent = teamOpposite(shooter);
    const shooterGroup = this.state.groups[shooter];
    const pocketedBalls = [...this.pocketedThisShot]
      .map((ballId) => this.state.balls.find((candidate) => candidate.ballId === ballId))
      .filter((candidate): candidate is PoolBallState => candidate !== undefined);

    let foulReason: string | null = null;
    if (this.firstContactKind === null) {
      foulReason = 'no_contact';
    } else if (shooterGroup !== null) {
      const shooterCleared = this.remainingGroupBallCount(shooter) === 0;
      if (shooterCleared) {
        if (this.firstContactKind !== 'eight') {
          foulReason = 'must_hit_eight_first';
        }
      } else {
        const expectedKind = shooterGroup === 'solids' ? 'solid' : 'stripe';
        if (this.firstContactKind !== expectedKind) {
          foulReason = 'wrong_ball_first';
        }
      }
    } else if (this.firstContactKind === 'eight') {
      foulReason = 'early_eight_contact';
    }

    const cuePocketed = this.cuePocketedThisShot;
    const eightPocketed = pocketedBalls.some((ball) => ball.kind === 'eight');

    if (shooterGroup === null && foulReason === null) {
      const claimed = pocketedBalls.find((ball) => ball.kind === 'solid' || ball.kind === 'stripe');
      if (claimed !== undefined) {
        this.assignGroups(shooter, claimed.kind === 'solid' ? 'solids' : 'stripes');
      }
    }

    if (cuePocketed && foulReason === null) {
      foulReason = 'scratch';
    }

    if (eightPocketed) {
      const shooterCanWin =
        this.state.groups[shooter] !== null &&
        this.remainingGroupBallCount(shooter) === 0 &&
        foulReason === null &&
        !cuePocketed;
      if (shooterCanWin) {
        this.finishMatch(shooter, nowMs, 'eight_ball_pocketed');
      } else {
        this.finishMatch(opponent, nowMs, foulReason ?? 'illegal_eight_ball');
      }
      this.clearShotTracking();
      return;
    }

    const pocketedOwnGroup = pocketedBalls.some((ball) =>
      this.isBallOwnedByTeam(ball, shooter),
    );

    if (foulReason !== null) {
      this.pushMatchEvent('foul', { actingTeam: shooter, reason: foulReason });
      this.state.currentTurn = opponent;
      this.state.ballInHandTeam = opponent;
      this.respotCueBall();
    } else {
      this.state.ballInHandTeam = null;
      this.state.currentTurn = pocketedOwnGroup ? shooter : opponent;
    }

    this.pushMatchEvent('turn_changed', { actingTeam: this.state.currentTurn });
    this.state.phase = 'countdown';
    this.clearShotTracking();
  }

  private finishMatch(winnerTeam: Team, nowMs: number, reason: string): void {
    this.state.phase = 'finished';
    this.state.phaseEndsAtMs = null;
    this.state.finishedAtMs = nowMs;
    this.state.ballInHandTeam = null;
    this.pushMatchEvent('match_finished', {
      actingTeam: winnerTeam,
      winnerTeam,
      reason,
    });
  }

  private isPositionInPocket(x: number, z: number): boolean {
    return POCKET_POSITIONS.some((pocket) => {
      const dx = x - pocket.x;
      const dz = z - pocket.z;
      return dx * dx + dz * dz <= POCKET_RADIUS * POCKET_RADIUS;
    });
  }

  private pocketBall(ball: PoolBallState): void {
    ball.pocketed = true;
    ball.x = 0;
    ball.z = 0;
    ball.vx = 0;
    ball.vz = 0;

    this.pocketedThisShot.add(ball.ballId);
    if (ball.kind === 'cue') {
      this.cuePocketedThisShot = true;
    }
    this.pushMatchEvent('ball_pocketed', {
      actingTeam: this.shotShooter,
      ballId: ball.ballId,
    });
  }

  private respotCueBall(): void {
    const cue = this.getCueBall();
    if (cue === undefined) {
      return;
    }
    cue.pocketed = false;
    cue.x = 0;
    cue.z = 0.55;
    cue.vx = 0;
    cue.vz = 0;
  }

  private assignGroups(shooter: Team, shooterGroup: Group): void {
    const opponent = teamOpposite(shooter);
    this.state.groups[shooter] = shooterGroup;
    this.state.groups[opponent] = shooterGroup === 'solids' ? 'stripes' : 'solids';
  }

  private remainingGroupBallCount(team: Team): number {
    const group = this.state.groups[team];
    if (group === null) {
      return 0;
    }

    const targetKind = group === 'solids' ? 'solid' : 'stripe';
    return this.state.balls.filter((ball) => !ball.pocketed && ball.kind === targetKind).length;
  }

  private isBallOwnedByTeam(ball: PoolBallState, team: Team): boolean {
    if (ball.kind !== 'solid' && ball.kind !== 'stripe') {
      return false;
    }

    const group = this.state.groups[team];
    if (group === null) {
      return true;
    }
    return (group === 'solids' && ball.kind === 'solid') || (group === 'stripes' && ball.kind === 'stripe');
  }

  private clearShotTracking(): void {
    this.shotShooter = null;
    this.firstContactKind = null;
    this.pocketedThisShot.clear();
    this.cuePocketedThisShot = false;
  }

  private getCueBall(): PoolBallState | undefined {
    return this.state.balls.find((ball) => ball.kind === 'cue');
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

  private clampBallSpeed(ball: PoolBallState): void {
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed <= MAX_BALL_SPEED || speed === 0) {
      return;
    }

    const factor = MAX_BALL_SPEED / speed;
    ball.vx *= factor;
    ball.vz *= factor;
  }

  private pushMatchEvent(
    event: PoolMatchEventName,
    patch: Partial<Pick<PoolMatchEvent, 'actingTeam' | 'winnerTeam' | 'ballId' | 'reason'>> = {},
  ): void {
    this.pendingMatchEvents.push({
      event,
      actingTeam: patch.actingTeam ?? null,
      winnerTeam: patch.winnerTeam ?? null,
      ballId: patch.ballId ?? null,
      reason: patch.reason ?? null,
    });
  }
}

export function createPoolGame(): PoolGame {
  return new PoolGame();
}
