import { useCallback, useEffect, useRef, useState } from 'react';

import { PROTOCOL_VERSION, parseServerMessage, type ClientMessage, type ServerMessage } from '@hack/protocol';
import { FOOSBALL_GAME_ID } from '@hack/shared';

type SocketState = 'connecting' | 'open' | 'closed';
type RoomStatePayload = Extract<ServerMessage, { type: 'room_state' }>['payload'];
type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];
type MatchEventPayload = Extract<ServerMessage, { type: 'match_event' }>['payload'];
type PlayerVitalsPayload = Extract<ServerMessage, { type: 'player_vitals' }>['payload'];
type BarPurchaseResultPayload = Extract<ServerMessage, { type: 'bar_purchase_result' }>['payload'];
type ClientMessageType = ClientMessage['type'];
type PayloadFor<TType extends ClientMessageType> = Extract<ClientMessage, { type: TType }>['payload'];

interface UseGameSocketOptions {
  url: string;
  initialNickname: string;
}

interface UseGameSocketResult {
  socketState: SocketState;
  playerId: string | null;
  didReconnect: boolean;
  networkSimulation: NetworkSimulationConfig;
  roomState: RoomStatePayload | null;
  latestSnapshot: SnapshotPayload | null;
  lastMatchEvent: MatchEventPayload | null;
  playerVitals: PlayerVitalsPayload | null;
  lastBarPurchaseResult: BarPurchaseResultPayload | null;
  latencyMs: number | null;
  lastError: string | null;
  sendHello: (nickname: string) => void;
  createRoom: () => void;
  joinRoom: (roomId: string, nickname: string) => void;
  leaveRoom: (roomId: string) => void;
  setReady: (roomId: string, ready: boolean) => void;
  sendPlayerInput: (payload: PayloadFor<'player_input'>) => void;
  sendBarPurchase: (payload: PayloadFor<'bar_purchase'>) => void;
}

const RECONNECT_STORAGE_KEY = 'hack.foosball.reconnect_token';
const MAX_SIMULATED_LATENCY_MS = 2_000;
const MAX_SIMULATED_JITTER_MS = 1_000;

interface NetworkSimulationConfig {
  enabled: boolean;
  latencyMs: number;
  jitterMs: number;
  dropRate: number;
}

function toTimestamp(): number {
  return Math.floor(Date.now());
}

function randomNonce(): string {
  return Math.random().toString(36).slice(2, 10);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function readNumberParam(searchParams: URLSearchParams, key: string, fallback = 0): number {
  const raw = searchParams.get(key);
  if (raw === null) {
    return fallback;
  }

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readNetworkSimulationConfig(): NetworkSimulationConfig {
  const searchParams = new URLSearchParams(window.location.search);
  const latencyMs = clamp(
    Math.floor(readNumberParam(searchParams, 'netLatencyMs', 0)),
    0,
    MAX_SIMULATED_LATENCY_MS,
  );
  const jitterMs = clamp(
    Math.floor(readNumberParam(searchParams, 'netJitterMs', 0)),
    0,
    MAX_SIMULATED_JITTER_MS,
  );
  const dropPct = clamp(readNumberParam(searchParams, 'netDropPct', 0), 0, 100);
  const dropRate = dropPct / 100;

  return {
    enabled: latencyMs > 0 || jitterMs > 0 || dropRate > 0,
    latencyMs,
    jitterMs,
    dropRate,
  };
}

export function useGameSocket(options: UseGameSocketOptions): UseGameSocketResult {
  const { url, initialNickname } = options;
  const socketRef = useRef<WebSocket | null>(null);
  const pendingPingRef = useRef(new Map<string, number>());
  const pendingSimulatedInboundTimersRef = useRef<number[]>([]);
  const initialNicknameRef = useRef(initialNickname);
  const networkSimulationRef = useRef<NetworkSimulationConfig>(readNetworkSimulationConfig());

  function readStoredReconnectToken(): string | undefined {
    try {
      const token = window.localStorage.getItem(RECONNECT_STORAGE_KEY);
      return token === null || token.length === 0 ? undefined : token;
    } catch {
      return undefined;
    }
  }

  function storeReconnectToken(token: string): void {
    try {
      window.localStorage.setItem(RECONNECT_STORAGE_KEY, token);
    } catch {
      // Ignore storage failures in restrictive browser contexts.
    }
  }

  const [socketState, setSocketState] = useState<SocketState>('connecting');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [didReconnect, setDidReconnect] = useState(false);
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [latestSnapshot, setLatestSnapshot] = useState<SnapshotPayload | null>(null);
  const [lastMatchEvent, setLastMatchEvent] = useState<MatchEventPayload | null>(null);
  const [playerVitals, setPlayerVitals] = useState<PlayerVitalsPayload | null>(null);
  const [lastBarPurchaseResult, setLastBarPurchaseResult] = useState<BarPurchaseResultPayload | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const sendClientMessage = useCallback(
    <TType extends ClientMessageType>(type: TType, payload: PayloadFor<TType>) => {
      const socket = socketRef.current;
      if (socket === null || socket.readyState !== WebSocket.OPEN) {
        return;
      }

      socket.send(
        JSON.stringify({
          type,
          v: PROTOCOL_VERSION,
          ts: toTimestamp(),
          payload,
        }),
      );
    },
    [],
  );

  const sendHello = useCallback(
    (nickname: string) => {
      sendClientMessage('hello', {
        nickname,
        preferredGameId: FOOSBALL_GAME_ID,
      });
    },
    [sendClientMessage],
  );

  const createRoom = useCallback(() => {
    sendClientMessage('create_room', {
      gameId: FOOSBALL_GAME_ID,
    });
  }, [sendClientMessage]);

  const joinRoom = useCallback(
    (roomId: string, nickname: string) => {
      sendClientMessage('join_room', {
        roomId,
        nickname,
      });
    },
    [sendClientMessage],
  );

  const leaveRoom = useCallback(
    (roomId: string) => {
      sendClientMessage('leave_room', { roomId });
      setRoomState(null);
      setLatestSnapshot(null);
      setLastMatchEvent(null);
      setLastBarPurchaseResult(null);
    },
    [sendClientMessage],
  );

  const setReady = useCallback(
    (roomId: string, ready: boolean) => {
      sendClientMessage('set_ready', {
        roomId,
        ready,
      });
    },
    [sendClientMessage],
  );

  const sendPlayerInput = useCallback(
    (payload: PayloadFor<'player_input'>) => {
      sendClientMessage('player_input', payload);
    },
    [sendClientMessage],
  );

  const sendBarPurchase = useCallback(
    (payload: PayloadFor<'bar_purchase'>) => {
      sendClientMessage('bar_purchase', payload);
    },
    [sendClientMessage],
  );

  useEffect(() => {
    const socket = new WebSocket(url);
    socketRef.current = socket;
    setSocketState('connecting');
    setLastError(null);

    const pingInterval = window.setInterval(() => {
      if (socket.readyState !== WebSocket.OPEN) {
        return;
      }

      const nonce = randomNonce();
      pendingPingRef.current.set(nonce, Date.now());
      sendClientMessage('ping', { nonce });
    }, 4000);

    socket.addEventListener('open', () => {
      setSocketState('open');
      sendClientMessage('hello', {
        nickname: initialNicknameRef.current,
        preferredGameId: FOOSBALL_GAME_ID,
        reconnectToken: readStoredReconnectToken(),
      });
    });

    socket.addEventListener('close', () => {
      setSocketState('closed');
      setPlayerId(null);
      setDidReconnect(false);
      setRoomState(null);
      setLatestSnapshot(null);
      setLastMatchEvent(null);
      setPlayerVitals(null);
      setLastBarPurchaseResult(null);
    });

    socket.addEventListener('error', () => {
      setLastError('Socket connection error.');
    });

    socket.addEventListener('message', (event) => {
      const processRawMessage = (rawText: string) => {
        try {
          const parsed = parseServerMessage(JSON.parse(rawText));

          switch (parsed.type) {
            case 'hello_ack':
              setPlayerId(parsed.payload.playerId);
              setDidReconnect(parsed.payload.reconnected);
              storeReconnectToken(parsed.payload.reconnectToken);
              return;
            case 'pong': {
              const sentAt = pendingPingRef.current.get(parsed.payload.nonce);
              if (sentAt !== undefined) {
                setLatencyMs(Date.now() - sentAt);
                pendingPingRef.current.delete(parsed.payload.nonce);
              }
              return;
            }
            case 'room_state':
              setRoomState(parsed.payload);
              setLastError(null);
              return;
            case 'error':
              setLastError(parsed.payload.message);
              return;
            case 'match_event':
              setLastMatchEvent(parsed.payload);
              return;
            case 'snapshot':
              setLatestSnapshot(parsed.payload);
              return;
            case 'player_vitals':
              setPlayerVitals(parsed.payload);
              return;
            case 'bar_purchase_result':
              setLastBarPurchaseResult(parsed.payload);
              return;
            default: {
              const never: never = parsed;
              void never;
            }
          }
        } catch {
          setLastError('Received invalid server message.');
        }
      };

      const rawText = String(event.data);
      const networkSimulation = networkSimulationRef.current;
      if (!networkSimulation.enabled) {
        processRawMessage(rawText);
        return;
      }

      if (Math.random() < networkSimulation.dropRate) {
        return;
      }

      const jitter =
        networkSimulation.jitterMs === 0
          ? 0
          : (Math.random() * 2 - 1) * networkSimulation.jitterMs;
      const delayMs = Math.max(0, Math.floor(networkSimulation.latencyMs + jitter));
      if (delayMs === 0) {
        processRawMessage(rawText);
        return;
      }

      const timer = window.setTimeout(() => {
        pendingSimulatedInboundTimersRef.current = pendingSimulatedInboundTimersRef.current.filter(
          (candidate) => candidate !== timer,
        );
        processRawMessage(rawText);
      }, delayMs);
      pendingSimulatedInboundTimersRef.current.push(timer);
    });

    return () => {
      window.clearInterval(pingInterval);
      for (const timer of pendingSimulatedInboundTimersRef.current) {
        window.clearTimeout(timer);
      }
      pendingSimulatedInboundTimersRef.current = [];
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
      socketRef.current = null;
      pendingPingRef.current.clear();
    };
  }, [sendClientMessage, url]);

  return {
    socketState,
    playerId,
    didReconnect,
    networkSimulation: networkSimulationRef.current,
    roomState,
    latestSnapshot,
    lastMatchEvent,
    playerVitals,
    lastBarPurchaseResult,
    latencyMs,
    lastError,
    sendHello,
    createRoom,
    joinRoom,
    leaveRoom,
    setReady,
    sendPlayerInput,
    sendBarPurchase,
  };
}
