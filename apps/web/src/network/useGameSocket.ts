import { useCallback, useEffect, useRef, useState } from 'react';

import { PROTOCOL_VERSION, type ClientMessage } from '@hack/protocol';
import { FOOSBALL_GAME_ID, type GameId } from '@hack/shared';

import type {
  BarPurchaseResultPayload,
  ClientMessageType,
  MatchEventPayload,
  PayloadFor,
  PoolMatchEventPayload,
  PoolSnapshotPayload,
  PlayerVitalsPayload,
  RoomDirectoryPayload,
  RoomStatePayload,
  SnapshotPayload,
  SocketState,
  UseGameSocketOptions,
  UseGameSocketResult,
} from './gameSocketTypes';
import { readNetworkSimulationConfig, simulateInboundDelay } from './networkSimulation';
import { processServerMessage } from './processServerMessage';
import { randomNonce, readStoredReconnectToken, storeReconnectToken, toTimestamp } from './socketUtils';

export function useGameSocket(options: UseGameSocketOptions): UseGameSocketResult {
  const { url, initialNickname } = options;
  const socketRef = useRef<WebSocket | null>(null);
  const pendingPingRef = useRef(new Map<string, number>());
  const pendingSimulatedInboundTimersRef = useRef<number[]>([]);
  const initialNicknameRef = useRef(initialNickname);
  const networkSimulationRef = useRef(readNetworkSimulationConfig());

  const [socketState, setSocketState] = useState<SocketState>('connecting');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [didReconnect, setDidReconnect] = useState(false);
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [roomDirectory, setRoomDirectory] = useState<RoomDirectoryPayload | null>(null);
  const [latestSnapshot, setLatestSnapshot] = useState<SnapshotPayload | null>(null);
  const [lastMatchEvent, setLastMatchEvent] = useState<MatchEventPayload | null>(null);
  const [latestPoolSnapshot, setLatestPoolSnapshot] = useState<PoolSnapshotPayload | null>(null);
  const [lastPoolMatchEvent, setLastPoolMatchEvent] = useState<PoolMatchEventPayload | null>(null);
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
        } as ClientMessage),
      );
    },
    [],
  );

  const sendHello = useCallback(
    (nickname: string, preferredGameId: GameId = FOOSBALL_GAME_ID) => {
      sendClientMessage('hello', { nickname, preferredGameId });
    },
    [sendClientMessage],
  );

  const createRoom = useCallback((gameId: GameId = FOOSBALL_GAME_ID) => {
    sendClientMessage('create_room', { gameId });
  }, [sendClientMessage]);

  const requestRoomDirectory = useCallback((gameId: GameId) => {
    sendClientMessage('list_rooms', { gameId });
  }, [sendClientMessage]);

  const joinRoom = useCallback(
    (roomId: string, nickname: string) => {
      sendClientMessage('join_room', { roomId, nickname });
    },
    [sendClientMessage],
  );

  const leaveRoom = useCallback(
    (roomId: string) => {
      sendClientMessage('leave_room', { roomId });
      setRoomState(null);
      setLatestSnapshot(null);
      setLastMatchEvent(null);
      setLatestPoolSnapshot(null);
      setLastPoolMatchEvent(null);
      setLastBarPurchaseResult(null);
    },
    [sendClientMessage],
  );

  const setReady = useCallback(
    (roomId: string, ready: boolean) => {
      sendClientMessage('set_ready', { roomId, ready });
    },
    [sendClientMessage],
  );

  const resetBall = useCallback(
    (roomId: string) => {
      sendClientMessage('reset_ball', { roomId });
    },
    [sendClientMessage],
  );

  const sendPlayerInput = useCallback(
    (payload: PayloadFor<'player_input'>) => {
      sendClientMessage('player_input', payload);
    },
    [sendClientMessage],
  );

  const sendPoolShot = useCallback(
    (payload: PayloadFor<'pool_shot'>) => {
      sendClientMessage('pool_shot', payload);
    },
    [sendClientMessage],
  );

  const sendPoolCueBallPlacement = useCallback(
    (payload: PayloadFor<'pool_place_cue_ball'>) => {
      sendClientMessage('pool_place_cue_ball', payload);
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
      setRoomDirectory(null);
      setLatestSnapshot(null);
      setLastMatchEvent(null);
      setLatestPoolSnapshot(null);
      setLastPoolMatchEvent(null);
      setPlayerVitals(null);
      setLastBarPurchaseResult(null);
    });

    socket.addEventListener('error', () => {
      setLastError('Socket connection error.');
    });

    socket.addEventListener('message', (event) => {
      const rawText = String(event.data);
      const delayMs = simulateInboundDelay(networkSimulationRef.current);
      if (delayMs === null) {
        return;
      }

      const handleMessage = () => {
        processServerMessage(rawText, {
          pendingPing: pendingPingRef.current,
          setPlayerId,
          setDidReconnect,
          storeReconnectToken,
          setLatencyMs,
          setRoomState,
          setRoomDirectory,
          setLastError,
          setLastMatchEvent,
          setLastPoolMatchEvent,
          setLatestSnapshot,
          setLatestPoolSnapshot,
          setPlayerVitals,
          setLastBarPurchaseResult,
        });
      };

      if (delayMs === 0) {
        handleMessage();
        return;
      }

      const timer = window.setTimeout(() => {
        pendingSimulatedInboundTimersRef.current = pendingSimulatedInboundTimersRef.current.filter(
          (candidate) => candidate !== timer,
        );
        handleMessage();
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
    roomDirectory,
    latestSnapshot,
    lastMatchEvent,
    latestPoolSnapshot,
    lastPoolMatchEvent,
    playerVitals,
    lastBarPurchaseResult,
    latencyMs,
    lastError,
    sendHello,
    createRoom,
    requestRoomDirectory,
    joinRoom,
    leaveRoom,
    setReady,
    resetBall,
    sendPlayerInput,
    sendPoolShot,
    sendPoolCueBallPlacement,
    sendBarPurchase,
  };
}
