import type { ClientMessage, ServerMessage } from '@hack/protocol';
import type { GameId } from '@hack/shared';

export type SocketState = 'connecting' | 'open' | 'closed';
export type RoomStatePayload = Extract<ServerMessage, { type: 'room_state' }>['payload'];
export type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];
export type MatchEventPayload = Extract<ServerMessage, { type: 'match_event' }>['payload'];
export type PoolSnapshotPayload = Extract<ServerMessage, { type: 'pool_snapshot' }>['payload'];
export type PoolMatchEventPayload = Extract<ServerMessage, { type: 'pool_match_event' }>['payload'];
export type RoomDirectoryPayload = Extract<ServerMessage, { type: 'room_directory' }>['payload'];
export type PlayerVitalsPayload = Extract<ServerMessage, { type: 'player_vitals' }>['payload'];
export type BarPurchaseResultPayload = Extract<ServerMessage, { type: 'bar_purchase_result' }>['payload'];

export type ClientMessageType = ClientMessage['type'];
export type PayloadFor<TType extends ClientMessageType> = Extract<ClientMessage, { type: TType }>['payload'];

export interface NetworkSimulationConfig {
  enabled: boolean;
  latencyMs: number;
  jitterMs: number;
  dropRate: number;
}

export interface UseGameSocketOptions {
  url: string;
  initialNickname: string;
}

export interface UseGameSocketResult {
  socketState: SocketState;
  playerId: string | null;
  didReconnect: boolean;
  networkSimulation: NetworkSimulationConfig;
  roomState: RoomStatePayload | null;
  roomDirectory: RoomDirectoryPayload | null;
  latestSnapshot: SnapshotPayload | null;
  lastMatchEvent: MatchEventPayload | null;
  latestPoolSnapshot: PoolSnapshotPayload | null;
  lastPoolMatchEvent: PoolMatchEventPayload | null;
  playerVitals: PlayerVitalsPayload | null;
  lastBarPurchaseResult: BarPurchaseResultPayload | null;
  latencyMs: number | null;
  lastError: string | null;
  sendHello: (nickname: string, preferredGameId?: GameId) => void;
  createRoom: (gameId?: GameId) => void;
  requestRoomDirectory: (gameId: GameId) => void;
  joinRoom: (roomId: string, nickname: string) => void;
  leaveRoom: (roomId: string) => void;
  setReady: (roomId: string, ready: boolean) => void;
  resetBall: (roomId: string) => void;
  sendPlayerInput: (payload: PayloadFor<'player_input'>) => void;
  sendPoolShot: (payload: PayloadFor<'pool_shot'>) => void;
  sendPoolCueBallPlacement: (payload: PayloadFor<'pool_place_cue_ball'>) => void;
  sendBarPurchase: (payload: PayloadFor<'bar_purchase'>) => void;
}
