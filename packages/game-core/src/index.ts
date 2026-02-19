import type { GameId } from '@hack/shared';

export type MatchPhase = 'waiting' | 'countdown' | 'live' | 'goal_pause' | 'finished';

export interface TickContext {
  tick: number;
  deltaMs: number;
  nowMs: number;
}

export interface PlayerInputCommand<TInput> {
  playerId: string;
  seq: number;
  payload: TInput;
}

export interface GameSnapshot {
  phase: MatchPhase;
}

export type GameLifecycleEvent =
  | { type: 'player_joined'; playerId: string }
  | { type: 'player_left'; playerId: string }
  | { type: 'match_started' }
  | { type: 'match_ended' };

export interface GameInstance<TState, TInput, TSnapshot extends GameSnapshot> {
  readonly gameId: GameId;
  readonly state: TState;
  applyInput(input: PlayerInputCommand<TInput>): void;
  tick(ctx: TickContext): void;
  handleLifecycleEvent(event: GameLifecycleEvent): void;
  serializeSnapshot(): TSnapshot;
}

export interface GameFactory<TState, TInput, TSnapshot extends GameSnapshot> {
  readonly gameId: GameId;
  create(): GameInstance<TState, TInput, TSnapshot>;
}

export class GameRegistry {
  private readonly registry = new Map<GameId, GameFactory<unknown, unknown, GameSnapshot>>();

  register(factory: GameFactory<unknown, unknown, GameSnapshot>): void {
    this.registry.set(factory.gameId, factory);
  }

  has(gameId: GameId): boolean {
    return this.registry.has(gameId);
  }

  create(gameId: GameId): GameInstance<unknown, unknown, GameSnapshot> {
    const factory = this.registry.get(gameId);

    if (factory === undefined) {
      throw new Error(`No game factory registered for gameId="${gameId}".`);
    }

    return factory.create();
  }
}

