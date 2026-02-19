import { useEffect, useMemo, useRef, useState } from 'react';

import { BAR_ITEM_CATALOG, CLIENT_INPUT_RATE_HZ, VITAL_SEGMENTS_PER_BAR, type VitalId } from '@hack/shared';

import { BarWorld } from './game/BarWorld';
import { useFoosballInterpolation } from './game/useFoosballInterpolation';
import { useGameSocket } from './network/useGameSocket';

interface Position2D {
  x: number;
  z: number;
}

interface InputState {
  slideLeft: boolean;
  slideRight: boolean;
  spinNegative: boolean;
  spinPositive: boolean;
}

type Team = 'home' | 'away';
type MatchPhase = 'waiting' | 'countdown' | 'live' | 'goal_pause' | 'finished';
type PingQualityTone = 'neutral' | 'good' | 'warn' | 'bad';

interface PingQuality {
  label: string;
  tone: PingQualityTone;
}

const VITAL_LABELS: Record<VitalId, string> = {
  beer: 'Beer',
  caffeine: 'Caffeine',
  nicotine: 'Nicotine',
  water: 'Water',
};
const BAR_ITEMS = Object.values(BAR_ITEM_CATALOG);

function websocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.hostname}:3001`;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (element === null) {
    return false;
  }

  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
    return true;
  }

  return element.isContentEditable;
}

function phaseLabel(phase: MatchPhase): string {
  switch (phase) {
    case 'goal_pause':
      return 'Goal Pause';
    case 'countdown':
      return 'Countdown';
    case 'finished':
      return 'Finished';
    case 'waiting':
      return 'Waiting';
    default:
      return 'Live';
  }
}

function pingQuality(latencyMs: number | null, socketState: 'connecting' | 'open' | 'closed'): PingQuality {
  if (socketState !== 'open') {
    return {
      label: socketState === 'closed' ? 'offline' : 'connecting',
      tone: socketState === 'closed' ? 'bad' : 'warn',
    };
  }

  if (latencyMs === null) {
    return { label: 'measuring', tone: 'neutral' };
  }

  if (latencyMs <= 45) {
    return { label: 'excellent', tone: 'good' };
  }
  if (latencyMs <= 85) {
    return { label: 'good', tone: 'good' };
  }
  if (latencyMs <= 150) {
    return { label: 'fair', tone: 'warn' };
  }
  return { label: 'poor', tone: 'bad' };
}

function formatPhaseTimer(remainingMs: number): string {
  const seconds = Math.max(0, remainingMs) / 1000;
  return `${seconds.toFixed(1)}s`;
}

function formatCash(cashCents: number): string {
  return `$${(cashCents / 100).toFixed(2)}`;
}

export function App() {
  const [nickname, setNickname] = useState('Player');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [playerPosition, setPlayerPosition] = useState<Position2D>({ x: 0, z: 8 });
  const [nearFoosball, setNearFoosball] = useState(false);
  const [nearBar, setNearBar] = useState(false);
  const [localMessage, setLocalMessage] = useState<string | null>(null);
  const [lastSentSeq, setLastSentSeq] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const inputStateRef = useRef<InputState>({
    slideLeft: false,
    slideRight: false,
    spinNegative: false,
    spinPositive: false,
  });
  const seqRef = useRef(0);

  const socketUrl = useMemo(() => websocketUrl(), []);
  const socket = useGameSocket({
    url: socketUrl,
    initialNickname: nickname,
  });
  const roomState = socket.roomState;
  const activeRoomSnapshot =
    roomState !== null && socket.latestSnapshot?.roomId === roomState.roomId ? socket.latestSnapshot : null;
  const interpolatedSnapshot = useFoosballInterpolation(activeRoomSnapshot);
  const hudSnapshot = activeRoomSnapshot ?? interpolatedSnapshot;

  const inRoom = roomState !== null;
  const activePlayer = roomState?.players.find((player) => player.playerId === socket.playerId) ?? null;
  const homePlayer = roomState?.players[0] ?? null;
  const awayPlayer = roomState?.players[1] ?? null;
  const hasDisconnectedPlayer = roomState?.players.some((player) => !player.connected) ?? false;
  const canShowFoosballPanel = nearFoosball || inRoom;
  const allPlayersReady =
    roomState !== null && roomState.players.length > 1 && roomState.players.every((player) => player.ready);
  const lastMatchEvent =
    roomState !== null && socket.lastMatchEvent?.roomId === roomState.roomId ? socket.lastMatchEvent : null;
  const playerVitals = socket.playerVitals;
  const purchaseResult = socket.lastBarPurchaseResult;

  const playerIndex = roomState?.players.findIndex((player) => player.playerId === socket.playerId) ?? -1;
  const localTeam: Team | null = playerIndex === 0 ? 'home' : playerIndex === 1 ? 'away' : null;
  const matchCameraActive = inRoom && hudSnapshot !== null && hudSnapshot.phase !== 'waiting';
  const canShowBarPanel = nearBar && !matchCameraActive;
  const controlsEnabled =
    roomState !== null &&
    localTeam !== null &&
    socket.latestSnapshot !== null &&
    (socket.latestSnapshot.phase === 'countdown' ||
      socket.latestSnapshot.phase === 'live' ||
      socket.latestSnapshot.phase === 'goal_pause');
  const lastAckedSeq =
    socket.playerId === null ? 0 : activeRoomSnapshot?.lastProcessedSeqByPlayer[socket.playerId] ?? 0;
  const currentPingQuality = pingQuality(socket.latencyMs, socket.socketState);
  const phaseRemainingMs =
    hudSnapshot?.phaseEndsAtMs === null || hudSnapshot?.phaseEndsAtMs === undefined
      ? null
      : Math.max(0, hudSnapshot.phaseEndsAtMs - nowMs);

  useEffect(() => {
    seqRef.current = 0;
    setLastSentSeq(0);
  }, [localTeam, roomState?.roomId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!controlsEnabled) {
      inputStateRef.current.slideLeft = false;
      inputStateRef.current.slideRight = false;
      inputStateRef.current.spinNegative = false;
      inputStateRef.current.spinPositive = false;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) {
        return;
      }
      if (!controlsEnabled) {
        return;
      }

      switch (event.code) {
        case 'KeyA':
          inputStateRef.current.slideLeft = true;
          return;
        case 'KeyD':
          inputStateRef.current.slideRight = true;
          return;
        case 'KeyS':
          inputStateRef.current.spinNegative = true;
          return;
        case 'KeyW':
          inputStateRef.current.spinPositive = true;
          return;
        default:
          return;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (!controlsEnabled) {
        return;
      }

      switch (event.code) {
        case 'KeyA':
          inputStateRef.current.slideLeft = false;
          return;
        case 'KeyD':
          inputStateRef.current.slideRight = false;
          return;
        case 'KeyS':
          inputStateRef.current.spinNegative = false;
          return;
        case 'KeyW':
          inputStateRef.current.spinPositive = false;
          return;
        default:
          return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [controlsEnabled]);

  useEffect(() => {
    const inputInterval = window.setInterval(() => {
      if (
        roomState === null ||
        localTeam === null ||
        activePlayer === null ||
        socket.socketState !== 'open' ||
        socket.latestSnapshot === null ||
        !controlsEnabled
      ) {
        return;
      }

      if (
        socket.latestSnapshot.phase !== 'countdown' &&
        socket.latestSnapshot.phase !== 'live' &&
        socket.latestSnapshot.phase !== 'goal_pause'
      ) {
        return;
      }

      const inputState = inputStateRef.current;
      const slideDirection = localTeam === 'home' ? -1 : 1;
      const slide = (Number(inputState.slideRight) - Number(inputState.slideLeft)) * slideDirection;
      const spin = Number(inputState.spinPositive) - Number(inputState.spinNegative);

      const nextSeq = seqRef.current + 1;
      seqRef.current = nextSeq;

      socket.sendPlayerInput({
        roomId: roomState.roomId,
        seq: nextSeq,
        rodId: 'all',
        slide,
        spin,
      });
      setLastSentSeq(nextSeq);
    }, 1000 / CLIENT_INPUT_RATE_HZ);

    return () => {
      window.clearInterval(inputInterval);
    };
  }, [
    activePlayer,
    controlsEnabled,
    localTeam,
    roomState,
    socket.latestSnapshot,
    socket.sendPlayerInput,
    socket.socketState,
  ]);

  function handleApplyNickname(): void {
    const trimmed = nickname.trim();
    if (trimmed.length === 0) {
      setLocalMessage('Nickname cannot be empty.');
      return;
    }

    if (trimmed !== nickname) {
      setNickname(trimmed);
    }

    socket.sendHello(trimmed);
    setLocalMessage(null);
  }

  function handleCreateRoom(): void {
    socket.createRoom();
    setLocalMessage('Room created. Share the room ID to invite another player.');
  }

  function handleJoinRoom(): void {
    const trimmedRoomId = roomIdInput.trim();
    const trimmedNickname = nickname.trim();

    if (trimmedRoomId.length === 0) {
      setLocalMessage('Room ID is required to join.');
      return;
    }

    if (trimmedNickname.length === 0) {
      setLocalMessage('Nickname cannot be empty.');
      return;
    }

    socket.joinRoom(trimmedRoomId, trimmedNickname);
    setLocalMessage(null);
  }

  function handleLeaveRoom(): void {
    if (roomState === null) {
      return;
    }

    socket.leaveRoom(roomState.roomId);
    setLocalMessage('You left the room.');
  }

  function handleToggleReady(): void {
    if (roomState === null || activePlayer === null) {
      return;
    }

    socket.setReady(roomState.roomId, !activePlayer.ready);
  }

  function handleBarPurchase(itemId: (typeof BAR_ITEMS)[number]['itemId']): void {
    socket.sendBarPurchase({ itemId });
  }

  return (
    <main className="app-shell">
      <section className="viewport">
        <BarWorld
          onPlayerMove={setPlayerPosition}
          onNearFoosballChange={setNearFoosball}
          onNearBarChange={setNearBar}
          snapshot={hudSnapshot}
          localTeam={localTeam}
          matchCameraActive={matchCameraActive}
          homePlayerName={homePlayer?.nickname ?? 'HOME'}
          awayPlayerName={awayPlayer?.nickname ?? 'AWAY'}
        />
        <div className="hud-overlay">
          <div className="hud-chip">
            <span>Connection</span>
            <strong>{socket.socketState}</strong>
          </div>
          <div className={`hud-chip tone-${currentPingQuality.tone}`}>
            <span>Ping</span>
            <strong>{socket.latencyMs === null ? '--' : `${socket.latencyMs}ms (${currentPingQuality.label})`}</strong>
          </div>
          <div className={`hud-chip ${socket.didReconnect ? 'tone-good' : ''}`}>
            <span>Session</span>
            <strong>{socket.didReconnect ? 'reconnected' : 'fresh'}</strong>
          </div>
          {socket.networkSimulation.enabled ? (
            <div className="hud-chip tone-warn">
              <span>Net Sim</span>
              <strong>
                {socket.networkSimulation.latencyMs}ms
                {socket.networkSimulation.jitterMs > 0 ? ` ±${socket.networkSimulation.jitterMs}` : ''}
                {socket.networkSimulation.dropRate > 0
                  ? `, ${Math.round(socket.networkSimulation.dropRate * 100)}% drop`
                  : ''}
              </strong>
            </div>
          ) : null}
          <div className="hud-chip">
            <span>Position</span>
            <strong>{`${playerPosition.x.toFixed(1)}, ${playerPosition.z.toFixed(1)}`}</strong>
          </div>
          {hudSnapshot !== null ? (
            <div className="hud-chip">
              <span>Score</span>
              <strong>
                {hudSnapshot.homeScore} - {hudSnapshot.awayScore}
              </strong>
            </div>
          ) : null}
          {hudSnapshot !== null ? (
            <div className="hud-chip">
              <span>Phase</span>
              <strong>{phaseLabel(hudSnapshot.phase)}</strong>
            </div>
          ) : null}
          {phaseRemainingMs !== null ? (
            <div className="hud-chip tone-warn">
              <span>Timer</span>
              <strong>{formatPhaseTimer(phaseRemainingMs)}</strong>
            </div>
          ) : null}
          {localTeam !== null ? (
            <div className="hud-chip">
              <span>Ack</span>
              <strong>
                {lastAckedSeq}/{lastSentSeq}
              </strong>
            </div>
          ) : null}
        </div>
        <div className="vitals-overlay">
          <section className="vitals-hud-card">
            <p className="vitals-title">Player Vitals</p>
            <p className="vitals-cash">Cash: {playerVitals === null ? '--' : formatCash(playerVitals.cashCents)}</p>
            <div className="vital-grid">
              {(['beer', 'caffeine', 'nicotine', 'water'] as const).map((vitalId) => {
                const value = playerVitals?.vitals[vitalId] ?? 0;
                return (
                  <div key={vitalId} className="vital-row">
                    <span>{VITAL_LABELS[vitalId]}</span>
                    <div className="vital-segments">
                      {Array.from({ length: VITAL_SEGMENTS_PER_BAR }, (_, index) => (
                        <span
                          key={`${vitalId}-segment-${index}`}
                          className={`vital-segment tone-${vitalId} ${index < value ? 'filled' : ''}`}
                        />
                      ))}
                    </div>
                    <strong>
                      {value}/{VITAL_SEGMENTS_PER_BAR}
                    </strong>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
        {canShowBarPanel ? (
          <section className="bar-shop-overlay">
            <p className="bar-shop-title">Back Bar</p>
            <p className="bar-shop-subtitle">Order from the bartender.</p>
            <div className="shop-grid">
              {BAR_ITEMS.map((item) => {
                const canAfford = playerVitals !== null && playerVitals.cashCents >= item.priceCents;
                return (
                  <button
                    key={item.itemId}
                    className="btn secondary shop-button"
                    type="button"
                    onClick={() => handleBarPurchase(item.itemId)}
                    disabled={socket.socketState !== 'open' || playerVitals === null || !canAfford}
                  >
                    <span>{item.displayName}</span>
                    <strong>{formatCash(item.priceCents)}</strong>
                  </button>
                );
              })}
            </div>
            {purchaseResult !== null ? (
              <p className={`status-note ${purchaseResult.ok ? 'tone-good' : 'tone-bad'}`}>
                {purchaseResult.ok
                  ? `Purchased ${BAR_ITEM_CATALOG[purchaseResult.itemId].displayName}.`
                  : `Purchase failed (${purchaseResult.reason.replace('_', ' ')}).`}
              </p>
            ) : null}
          </section>
        ) : null}
        {!canShowFoosballPanel && !canShowBarPanel ? (
          <div className="foosball-prompt">Walk to the glowing zone near the Foosball table.</div>
        ) : null}
      </section>

      <aside className="side-panel">
        <header className="panel-header">
          <p className="eyebrow">Hack / Bar Floor</p>
          <h1>Foosball Table Lobby</h1>
        </header>

        <label className="field">
          <span>Nickname</span>
          <input
            value={nickname}
            maxLength={24}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="Your player name"
          />
        </label>
        <button className="btn secondary" type="button" onClick={handleApplyNickname}>
          Apply Nickname
        </button>

        <div className="row">
          <button className="btn" type="button" onClick={handleCreateRoom} disabled={!canShowFoosballPanel}>
            Create Room
          </button>
          <button className="btn secondary" type="button" onClick={handleJoinRoom} disabled={!canShowFoosballPanel}>
            Join Room
          </button>
        </div>

        <label className="field">
          <span>Room ID</span>
          <input
            value={roomIdInput}
            onChange={(event) => setRoomIdInput(event.target.value)}
            placeholder="123456"
          />
        </label>

        {roomState !== null ? (
          <section className="room-card">
            <p className="room-id">Room: {roomState.roomId}</p>
            <p>Players: {roomState.players.length} / 2</p>
            <p>Spectators: {roomState.spectators}</p>
            <p>
              Seats: Home {homePlayer?.nickname ?? '--'} / Away {awayPlayer?.nickname ?? '--'}
            </p>

            <ul className="player-list">
              {roomState.players.map((player, index) => (
                <li key={player.playerId} className={player.connected ? '' : 'disconnected'}>
                  <span>
                    {index === 0 ? 'Home' : index === 1 ? 'Away' : 'Seat'} | {player.nickname}
                    {player.playerId === socket.playerId ? ' (You)' : ''}
                  </span>
                  <strong>
                    {!player.connected ? 'Reconnecting' : player.ready ? 'Ready' : 'Connected'}
                  </strong>
                </li>
              ))}
            </ul>

            <div className="row">
              <button className="btn" type="button" onClick={handleToggleReady} disabled={activePlayer === null}>
                {activePlayer?.ready ? 'Unready' : 'Ready Up'}
              </button>
              <button className="btn ghost" type="button" onClick={handleLeaveRoom}>
                Leave
              </button>
            </div>

            <p className="status-note">
              {hasDisconnectedPlayer
                ? 'A player disconnected. Slot is reserved during reconnect grace.'
                : allPlayersReady
                ? `Both players are ready. Phase: ${activeRoomSnapshot?.phase ?? 'countdown'}.`
                : 'Waiting for both players to ready up.'}
            </p>
            <p className={`status-note tone-${currentPingQuality.tone}`}>
              Network: {currentPingQuality.label}
              {socket.latencyMs !== null ? ` (${socket.latencyMs}ms)` : ''}
            </p>
            {socket.networkSimulation.enabled ? (
              <p className="status-note tone-warn">
                Simulation active via URL query params: latency {socket.networkSimulation.latencyMs}ms
                {socket.networkSimulation.jitterMs > 0
                  ? `, jitter ±${socket.networkSimulation.jitterMs}ms`
                  : ''}
                {socket.networkSimulation.dropRate > 0
                  ? `, drop ${Math.round(socket.networkSimulation.dropRate * 100)}%`
                  : ''}
                .
              </p>
            ) : null}
          </section>
        ) : (
          <section className="room-card empty">
            <p>No active room.</p>
            <p>Move into the Foosball zone, then create or join a room.</p>
          </section>
        )}

        <p className="control-hint">Controls: `A/D` slide all rods, `W/S` spin all rods.</p>
        {lastMatchEvent !== null ? (
          <p className="status-note">
            Last event: {lastMatchEvent.event} ({lastMatchEvent.homeScore}-{lastMatchEvent.awayScore})
          </p>
        ) : null}

        {socket.lastError !== null ? <p className="error">{socket.lastError}</p> : null}
        {localMessage !== null ? <p className="message">{localMessage}</p> : null}
      </aside>
    </main>
  );
}
