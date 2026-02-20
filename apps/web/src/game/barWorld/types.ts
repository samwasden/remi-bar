import type { ServerMessage } from '@hack/protocol';

export type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];
export type PoolSnapshotPayload = Extract<ServerMessage, { type: 'pool_snapshot' }>['payload'];
export type Team = 'home' | 'away';

export interface Position2D {
  x: number;
  z: number;
}

export interface BarWorldProps {
  onPlayerMove: (position: Position2D) => void;
  onNearFoosballChange: (near: boolean) => void;
  onNearPoolChange: (near: boolean) => void;
  onNearBarChange: (near: boolean) => void;
  snapshot: SnapshotPayload | null;
  poolSnapshot: PoolSnapshotPayload | null;
  localTeam: Team | null;
  matchCameraActive: boolean;
  poolCameraActive: boolean;
  poolAimAngle: number;
  poolShotPower: number;
  poolCueBallPlacement: Position2D;
  poolCanPlaceCueBall: boolean;
  homePlayerName: string;
  awayPlayerName: string;
}

export interface MovementState {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}
