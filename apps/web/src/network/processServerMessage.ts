import { parseServerMessage } from '@hack/protocol';

import type {
  BarPurchaseResultPayload,
  MatchEventPayload,
  PoolMatchEventPayload,
  PoolSnapshotPayload,
  PlayerVitalsPayload,
  RoomDirectoryPayload,
  RoomStatePayload,
  SnapshotPayload,
} from './gameSocketTypes';

interface ServerMessageHandlers {
  pendingPing: Map<string, number>;
  setPlayerId: (value: string | null) => void;
  setDidReconnect: (value: boolean) => void;
  storeReconnectToken: (token: string) => void;
  setLatencyMs: (value: number | null) => void;
  setRoomState: (value: RoomStatePayload | null) => void;
  setRoomDirectory: (value: RoomDirectoryPayload | null) => void;
  setLastError: (value: string | null) => void;
  setLastMatchEvent: (value: MatchEventPayload | null) => void;
  setLastPoolMatchEvent: (value: PoolMatchEventPayload | null) => void;
  setLatestSnapshot: (value: SnapshotPayload | null) => void;
  setLatestPoolSnapshot: (value: PoolSnapshotPayload | null) => void;
  setPlayerVitals: (value: PlayerVitalsPayload | null) => void;
  setLastBarPurchaseResult: (value: BarPurchaseResultPayload | null) => void;
}

export function processServerMessage(rawText: string, handlers: ServerMessageHandlers): void {
  try {
    const parsed = parseServerMessage(JSON.parse(rawText));

    switch (parsed.type) {
      case 'hello_ack':
        handlers.setPlayerId(parsed.payload.playerId);
        handlers.setDidReconnect(parsed.payload.reconnected);
        handlers.storeReconnectToken(parsed.payload.reconnectToken);
        return;
      case 'pong': {
        const sentAt = handlers.pendingPing.get(parsed.payload.nonce);
        if (sentAt !== undefined) {
          handlers.setLatencyMs(Date.now() - sentAt);
          handlers.pendingPing.delete(parsed.payload.nonce);
        }
        return;
      }
      case 'room_state':
        handlers.setRoomState(parsed.payload);
        handlers.setLastError(null);
        return;
      case 'room_directory':
        handlers.setRoomDirectory(parsed.payload);
        handlers.setLastError(null);
        return;
      case 'error':
        handlers.setLastError(parsed.payload.message);
        return;
      case 'match_event':
        handlers.setLastMatchEvent(parsed.payload);
        return;
      case 'pool_match_event':
        handlers.setLastPoolMatchEvent(parsed.payload);
        return;
      case 'snapshot':
        handlers.setLatestSnapshot(parsed.payload);
        return;
      case 'pool_snapshot':
        handlers.setLatestPoolSnapshot(parsed.payload);
        return;
      case 'player_vitals':
        handlers.setPlayerVitals(parsed.payload);
        return;
      case 'bar_purchase_result':
        handlers.setLastBarPurchaseResult(parsed.payload);
        return;
      default: {
        const never: never = parsed;
        void never;
      }
    }
  } catch {
    handlers.setLastError('Received invalid server message.');
  }
}
