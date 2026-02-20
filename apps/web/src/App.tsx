import { useEffect, useMemo, useState } from 'react';

import { BarShopOverlay } from './app/BarShopOverlay';
import { FoosballRoomOverlay } from './app/FoosballRoomOverlay';
import { HudOverlay } from './app/HudOverlay';
import { PoolRoomOverlay } from './app/PoolRoomOverlay';
import { VitalsOverlay } from './app/VitalsOverlay';
import { useRoomActions } from './app/useRoomActions';
import { usePoolControls } from './app/usePoolControls';
import type { Position2D, Team } from './app/appTypes';
import { pingQuality, websocketUrl } from './app/appUtils';
import { useFoosballControls } from './app/useFoosballControls';
import { BarWorld } from './game/BarWorld';
import { useFoosballInterpolation } from './game/useFoosballInterpolation';
import { useGameSocket } from './network/useGameSocket';
import { FOOSBALL_GAME_ID, POOL_GAME_ID } from '@hack/shared';

export function App() {
  const [nickname, setNickname] = useState('Player');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [playerPosition, setPlayerPosition] = useState<Position2D>({ x: 0, z: 8 });
  const [nearFoosball, setNearFoosball] = useState(false);
  const [nearPool, setNearPool] = useState(false);
  const [nearBar, setNearBar] = useState(false);
  const [localMessage, setLocalMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const socketUrl = useMemo(() => websocketUrl(), []);
  const socket = useGameSocket({ url: socketUrl, initialNickname: nickname });

  const roomState = socket.roomState;
  const inFoosballRoom = roomState?.gameId === FOOSBALL_GAME_ID;
  const inPoolRoom = roomState?.gameId === POOL_GAME_ID;
  const activeRoomSnapshot = inFoosballRoom && socket.latestSnapshot?.roomId === roomState?.roomId ? socket.latestSnapshot : null;
  const activePoolSnapshot = inPoolRoom && socket.latestPoolSnapshot?.roomId === roomState?.roomId ? socket.latestPoolSnapshot : null;
  const interpolatedSnapshot = useFoosballInterpolation(activeRoomSnapshot);
  const hudSnapshot = activeRoomSnapshot ?? interpolatedSnapshot;

  const inRoom = roomState !== null;
  const activePlayer = roomState?.players.find((player) => player.playerId === socket.playerId) ?? null;
  const homePlayer = roomState?.players[0] ?? null;
  const awayPlayer = roomState?.players[1] ?? null;
  const hasDisconnectedPlayer = roomState?.players.some((player) => !player.connected) ?? false;
  const canShowFoosballPanel = inFoosballRoom || (!inRoom && nearFoosball && !nearPool);
  const canShowPoolPanel = inPoolRoom || (!inRoom && nearPool);
  const allPlayersReady =
    roomState !== null && roomState.players.length > 1 && roomState.players.every((player) => player.ready);
  const lastMatchEvent =
    roomState !== null && socket.lastMatchEvent?.roomId === roomState.roomId
      ? socket.lastMatchEvent
      : null;

  const playerIndex = roomState?.players.findIndex((player) => player.playerId === socket.playerId) ?? -1;
  const localTeam: Team | null = playerIndex === 0 ? 'home' : playerIndex === 1 ? 'away' : null;
  const matchCameraActive = inFoosballRoom && hudSnapshot !== null && hudSnapshot.phase !== 'waiting';
  const poolCameraActive = inPoolRoom && activePoolSnapshot !== null && activePoolSnapshot.phase !== 'waiting';
  const gameModeActive = matchCameraActive || poolCameraActive;
  const canShowBarPanel = nearBar && !gameModeActive;
  const canShowFoosballOverlay = canShowFoosballPanel && !canShowBarPanel;
  const canShowPoolOverlay = canShowPoolPanel && !canShowBarPanel && !canShowFoosballOverlay;
  const controlsEnabled =
    inFoosballRoom &&
    localTeam !== null &&
    socket.latestSnapshot !== null &&
    (socket.latestSnapshot.phase === 'countdown' ||
      socket.latestSnapshot.phase === 'live' ||
      socket.latestSnapshot.phase === 'goal_pause');
  const compactFoosballOverlay =
    inFoosballRoom &&
    allPlayersReady &&
    hudSnapshot !== null &&
    (hudSnapshot.phase === 'countdown' || hudSnapshot.phase === 'live' || hudSnapshot.phase === 'goal_pause');
  const compactPoolOverlay = inPoolRoom && poolCameraActive;

  const { lastSentSeq } = useFoosballControls({
    roomId: roomState?.roomId ?? null,
    localTeam,
    activePlayerPresent: activePlayer !== null,
    controlsEnabled,
    socketState: socket.socketState,
    latestSnapshot: socket.latestSnapshot,
    sendPlayerInput: socket.sendPlayerInput,
  });

  const poolControls = usePoolControls({
    roomId: roomState?.roomId ?? null,
    localTeam,
    activePlayerPresent: activePlayer !== null,
    controlsEnabled: poolCameraActive,
    socketState: socket.socketState,
    poolSnapshot: activePoolSnapshot,
    sendPoolShot: socket.sendPoolShot,
    sendPoolCueBallPlacement: socket.sendPoolCueBallPlacement,
  });

  const lastAckedSeq =
    socket.playerId === null
      ? 0
      : activeRoomSnapshot?.lastProcessedSeqByPlayer[socket.playerId] ?? 0;
  const currentPingQuality = pingQuality(socket.latencyMs, socket.socketState);
  const phaseRemainingMs = hudSnapshot?.phaseEndsAtMs === null || hudSnapshot?.phaseEndsAtMs === undefined ? null : Math.max(0, hudSnapshot.phaseEndsAtMs - nowMs);
  const foosballRoomDirectory = socket.roomDirectory?.gameId === FOOSBALL_GAME_ID ? socket.roomDirectory : null;
  const poolRoomDirectory = socket.roomDirectory?.gameId === POOL_GAME_ID ? socket.roomDirectory : null;
  const roomDirectoryGameId = canShowFoosballOverlay && !compactFoosballOverlay ? FOOSBALL_GAME_ID : canShowPoolOverlay && !compactPoolOverlay ? POOL_GAME_ID : null;

  useEffect(() => {
    if (roomDirectoryGameId === null || socket.socketState !== 'open') {
      return;
    }

    socket.requestRoomDirectory(roomDirectoryGameId);
    const refresh = window.setInterval(() => {
      socket.requestRoomDirectory(roomDirectoryGameId);
    }, 3000);

    return () => {
      window.clearInterval(refresh);
    };
  }, [roomDirectoryGameId, socket.requestRoomDirectory, socket.socketState]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const {
    handleNicknameBlur,
    handleCreateRoom,
    handleJoinRoom,
    handleJoinDirectoryRoom,
    handleLeaveRoom,
    handleToggleReady,
    handleResetBall,
    handleBarPurchase,
  } = useRoomActions({
    nickname,
    setNickname,
    roomIdInput,
    setRoomIdInput,
    roomState,
    activePlayerReady: activePlayer?.ready ?? false,
    inFoosballRoom,
    socket,
    setLocalMessage,
  });

  return (
    <main className="app-shell">
      <section className="viewport">
        <BarWorld
          onPlayerMove={setPlayerPosition}
          onNearFoosballChange={setNearFoosball}
          onNearPoolChange={setNearPool}
          onNearBarChange={setNearBar}
          snapshot={hudSnapshot}
          poolSnapshot={activePoolSnapshot}
          localTeam={localTeam}
          matchCameraActive={matchCameraActive}
          poolCameraActive={poolCameraActive}
          poolAimAngle={poolControls.aimAngle}
          poolShotPower={poolControls.shotPower}
          poolCueBallPlacement={poolControls.cueBallPlacement}
          poolCanPlaceCueBall={poolControls.canPlaceCueBall}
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
          roomState={inFoosballRoom ? roomState : null}
          roomDirectory={foosballRoomDirectory}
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
          onCreateRoom={() => handleCreateRoom(FOOSBALL_GAME_ID)}
          onJoinRoom={handleJoinRoom}
          onJoinDirectoryRoom={handleJoinDirectoryRoom}
          onToggleReady={handleToggleReady}
          onResetBall={handleResetBall}
          onLeaveRoom={handleLeaveRoom}
        />
        <PoolRoomOverlay
          visible={canShowPoolOverlay}
          nickname={nickname}
          roomIdInput={roomIdInput}
          roomState={inPoolRoom ? roomState : null}
          roomDirectory={poolRoomDirectory}
          activePlayerReady={activePlayer?.ready ?? false}
          allPlayersReady={allPlayersReady}
          hasDisconnectedPlayer={hasDisconnectedPlayer}
          socketPlayerId={socket.playerId}
          lastError={socket.lastError}
          localMessage={localMessage}
          compactInMatch={compactPoolOverlay}
          poolSnapshot={activePoolSnapshot}
          localTeam={localTeam}
          poolAimAngle={poolControls.aimAngle}
          poolShotPower={poolControls.shotPower}
          poolCanControlTurn={poolControls.canControlTurn}
          poolCanPlaceCueBall={poolControls.canPlaceCueBall}
          onNicknameChange={setNickname}
          onNicknameBlur={handleNicknameBlur}
          onRoomIdChange={setRoomIdInput}
          onCreateRoom={() => handleCreateRoom(POOL_GAME_ID)}
          onJoinRoom={handleJoinRoom}
          onJoinDirectoryRoom={handleJoinDirectoryRoom}
          onToggleReady={handleToggleReady}
          onLeaveRoom={handleLeaveRoom}
        />
      </section>
    </main>
  );
}
