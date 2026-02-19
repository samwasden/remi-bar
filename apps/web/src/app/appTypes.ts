export interface Position2D {
  x: number;
  z: number;
}

export interface InputState {
  slideLeft: boolean;
  slideRight: boolean;
  spinNegative: boolean;
  spinPositive: boolean;
}

export type Team = 'home' | 'away';
export type MatchPhase = 'waiting' | 'countdown' | 'live' | 'goal_pause' | 'finished';
export type PingQualityTone = 'neutral' | 'good' | 'warn' | 'bad';

export interface PingQuality {
  label: string;
  tone: PingQualityTone;
}
