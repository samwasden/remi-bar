import { useEffect, useMemo, useState } from 'react';

import { BarShopOverlay } from './app/BarShopOverlay';
import { FoosballRoomOverlay } from './app/FoosballRoomOverlay';
import { HudOverlay } from './app/HudOverlay';
import { VitalsOverlay } from './app/VitalsOverlay';
import type { Position2D, Team } from './app/appTypes';
import { type BarItemId, pingQuality, websocketUrl } from './app/appUtils';
import { useFoosballControls } from './app/useFoosballControls';
import { BarWorld } from './game/BarWorld';
import { useFoosballInterpolation } from './game/useFoosballInterpolation';
import { useGameSocket } from './network/useGameSocket';

export function App() {
  const [nickname, setNickname] = useState('Player');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [playerPosition, setPlayerPosition] = useState<Position2D>({ x: 0, z: 8 });
  const [nearFoosball, setNearFoosball] = useState(false);
  const [nearBar, setNearBar] = useState(false);
  const [localMessage, setLocalMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const socketUrl = useMemo(() => websocketUrl(), []);
  const socket = useGameSocket({ url: socketUrl, initialNickname: nickname });

  const roomState = socket.roomState;
  const activeRoomSnapshot =
    roomState !== null && socket.latestSnapshot?.roomId === roomState.roomId
      ? socket.latestSnapshot
      : null;
  const interpolatedSnapshot = useFoosballInterpolation(activeRoomSnapshot);
  const hudSnapshot = activeRoomSnapshot ?? interpolatedSnapshot;

  const inRoom = roomState !== null;
  const activePlayer =
    roomState?.players.find((player) => player.playerId === socket.playerId) ?? null;
  const homePlayer = roomState?.players[0] ?? null;
  const awayPlayer = roomState?.players[1] ?? null;
  const hasDisconnectedPlayer = roomState?.players.some((player) => !player.connected) ?? false;
  const canShowFoosballPanel = nearFoosball || inRoom;
  const allPlayersReady =
    roomState !== null && roomState.players.length > 1 && roomState.players.every((player) => player.ready);
  const lastMatchEvent =
    roomState !== null && socket.lastMatchEvent?.roomId === roomState.roomId
      ? socket.lastMatchEvent
      : null;

  const playerIndex =
    roomState?.players.findIndex((player) => player.playerId === socket.playerId) ?? -1;
  const localTeam: Team | null = playerIndex === 0 ? 'home' : playerIndex === 1 ? 'away' : null;
  const matchCameraActive = inRoom && hudSnapshot !== null && hudSnapshot.phase !== 'waiting';
  const canShowBarPanel = nearBar && !matchCameraActive;
  const canShowFoosballOverlay = canShowFoosballPanel && !canShowBarPanel;
  const controlsEnabled =
    roomState !== null &&
    localTeam !== null &&
    socket.latestSnapshot !== null &&
    (socket.latestSnapshot.phase === 'countdown' ||
      socket.latestSnapshot.phase === 'live' ||
      socket.latestSnapshot.phase === 'goal_pause');
  const compactFoosballOverlay =
    roomState !== null &&
    allPlayersReady &&
    hudSnapshot !== null &&
    (hudSnapshot.phase === 'countdown' || hudSnapshot.phase === 'live' || hudSnapshot.phase === 'goal_pause');

  const { lastSentSeq } = useFoosballControls({
    roomId: roomState?.roomId ?? null,
    localTeam,
    activePlayerPresent: activePlayer !== null,
    controlsEnabled,
    socketState: socket.socketState,
    latestSnapshot: socket.latestSnapshot,
    sendPlayerInput: socket.sendPlayerInput,
  });

  const lastAckedSeq =
    socket.playerId === null
      ? 0
      : activeRoomSnapshot?.lastProcessedSeqByPlayer[socket.playerId] ?? 0;
  const currentPingQuality = pingQuality(socket.latencyMs, socket.socketState);
  const phaseRemainingMs =
    hudSnapshot?.phaseEndsAtMs === null || hudSnapshot?.phaseEndsAtMs === undefined
      ? null
      : Math.max(0, hudSnapshot.phaseEndsAtMs - nowMs);

  useEffect(() => {
    if (!canShowFoosballOverlay || compactFoosballOverlay || socket.socketState !== 'open') {
      return;
    }

    socket.requestRoomDirectory();
    const refresh = window.setInterval(() => {
      socket.requestRoomDirectory();
    }, 3000);

    return () => {
      window.clearInterval(refresh);
    };
  }, [canShowFoosballOverlay, compactFoosballOverlay, socket.requestRoomDirectory, socket.socketState]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  function handleNicknameBlur(): void {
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

  function handleJoinDirectoryRoom(roomId: string): void {
    const trimmedNickname = nickname.trim();
    if (trimmedNickname.length === 0) {
      setLocalMessage('Nickname cannot be empty.');
      return;
    }

    setRoomIdInput(roomId);
    socket.joinRoom(roomId, trimmedNickname);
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

  function handleResetBall(): void {
    if (roomState === null) {
      return;
    }
    socket.resetBall(roomState.roomId);
  }

  function handleBarPurchase(itemId: BarItemId): void {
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

        <HudOverlay
          socketState={socket.socketState}
          currentPingQuality={currentPingQuality}
          latencyMs={socket.latencyMs}
          didReconnect={socket.didReconnect}
          networkSimulation={socket.networkSimulation}
          playerPosition={playerPosition}
          hudSnapshot={hudSnapshot}
          phaseRemainingMs={phaseRemainingMs}
          localTeam={localTeam}
          lastAckedSeq={lastAckedSeq}
          lastSentSeq={lastSentSeq}
        />

        <VitalsOverlay playerVitals={socket.playerVitals} />
        <BarShopOverlay
          visible={canShowBarPanel}
          socketState={socket.socketState}
          playerVitals={socket.playerVitals}
          purchaseResult={socket.lastBarPurchaseResult}
          onPurchase={handleBarPurchase}
        />
        <FoosballRoomOverlay
          visible={canShowFoosballOverlay}
          nickname={nickname}
          roomIdInput={roomIdInput}
          roomState={roomState}
          roomDirectory={socket.roomDirectory}
          activePlayerReady={activePlayer?.ready ?? false}
          allPlayersReady={allPlayersReady}
          hasDisconnectedPlayer={hasDisconnectedPlayer}
          socketPlayerId={socket.playerId}
          lastMatchEvent={lastMatchEvent}
          lastError={socket.lastError}
          localMessage={localMessage}
          compactInMatch={compactFoosballOverlay}
          onNicknameChange={setNickname}
          onNicknameBlur={handleNicknameBlur}
          onRoomIdChange={setRoomIdInput}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onJoinDirectoryRoom={handleJoinDirectoryRoom}
          onToggleReady={handleToggleReady}
          onResetBall={handleResetBall}
          onLeaveRoom={handleLeaveRoom}
        />
      </section>
    </main>
  );
}
