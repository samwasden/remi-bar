import type { ServerMessage } from '@hack/protocol';

export type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];
export type Team = 'home' | 'away';

export interface Position2D {
  x: number;
  z: number;
}

export interface BarWorldProps {
  onPlayerMove: (position: Position2D) => void;
  onNearFoosballChange: (near: boolean) => void;
  onNearBarChange: (near: boolean) => void;
  snapshot: SnapshotPayload | null;
  localTeam: Team | null;
  matchCameraActive: boolean;
  homePlayerName: string;
  awayPlayerName: string;
}

export interface MovementState {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}
