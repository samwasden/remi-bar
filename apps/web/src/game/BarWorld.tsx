import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';

import {
  CAMERA_DISTANCE,
  CAMERA_HEIGHT,
  FOOSBALL_TABLE_POSITION,
  POOL_TABLE_POSITION,
} from './barWorld/constants';
import { BarGeometry } from './barWorld/BarGeometry';
import { FoosballMatchVisual } from './barWorld/FoosballMatchVisual';
import { FoosballScoreboardHud } from './barWorld/FoosballScoreboardHud';
import { PlayerController } from './barWorld/PlayerController';
import { PoolMatchVisual } from './barWorld/PoolMatchVisual';
import { PoolStatusHud } from './barWorld/PoolStatusHud';
import { StaticColliders } from './barWorld/StaticColliders';
import type { BarWorldProps } from './barWorld/types';

export function BarWorld(props: BarWorldProps) {
  const gameModeActive = props.matchCameraActive || props.poolCameraActive;
  const cameraMode = props.matchCameraActive
    ? 'foosball'
    : props.poolCameraActive
    ? 'pool'
    : 'explore';
  const backgroundColor = gameModeActive ? '#07070a' : '#140f0b';
  const fogNear = gameModeActive ? 9 : 12;
  const fogFar = gameModeActive ? 24 : 28;

  return (
    <Canvas camera={{ position: [0, CAMERA_HEIGHT, CAMERA_DISTANCE], fov: 52 }} shadows>
      <color attach="background" args={[backgroundColor]} />
      <fog attach="fog" args={[backgroundColor, fogNear, fogFar]} />

      <hemisphereLight intensity={gameModeActive ? 0.22 : 0.34} groundColor="#1d1410" color="#f7e6c5" />
      <spotLight
        castShadow
        position={[FOOSBALL_TABLE_POSITION.x, 12, FOOSBALL_TABLE_POSITION.z]}
        intensity={gameModeActive ? 240 : 220}
        angle={0.45}
        penumbra={0.55}
        color="#f4d9ad"
      >
        <object3D
          attach="target"
          position={[FOOSBALL_TABLE_POSITION.x, FOOSBALL_TABLE_POSITION.y + 0.45, FOOSBALL_TABLE_POSITION.z]}
        />
      </spotLight>
      <spotLight
        castShadow
        position={[POOL_TABLE_POSITION.x, 12, POOL_TABLE_POSITION.z]}
        intensity={gameModeActive ? 250 : 235}
        angle={0.45}
        penumbra={0.55}
        color="#f4d9ad"
      >
        <object3D
          attach="target"
          position={[POOL_TABLE_POSITION.x, POOL_TABLE_POSITION.y + 0.45, POOL_TABLE_POSITION.z]}
        />
      </spotLight>
      <pointLight
        position={[FOOSBALL_TABLE_POSITION.x, 3.6, FOOSBALL_TABLE_POSITION.z]}
        intensity={gameModeActive ? 10 : 13}
        distance={8}
        decay={2}
        color="#ffc777"
      />
      <pointLight
        position={[POOL_TABLE_POSITION.x, 3.6, POOL_TABLE_POSITION.z]}
        intensity={gameModeActive ? 14 : 18}
        distance={9}
        decay={2}
        color="#ffc777"
      />
      <pointLight position={[0, 3, -3]} intensity={gameModeActive ? 5.2 : 10} color="#ffc777" />

      <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60}>
        <StaticColliders gameModeActive={gameModeActive} />
        <BarGeometry gameModeActive={gameModeActive} />
        <FoosballMatchVisual
          snapshot={props.snapshot}
          localTeam={props.localTeam}
          matchCameraActive={props.matchCameraActive}
        />
        <PoolMatchVisual
          snapshot={props.poolSnapshot}
          matchCameraActive={props.poolCameraActive}
          localTeam={props.localTeam}
          showPreview={!gameModeActive}
          aimAngle={props.poolAimAngle}
          shotPower={props.poolShotPower}
          cueBallPlacement={props.poolCueBallPlacement}
          canPlaceCueBall={props.poolCanPlaceCueBall}
        />
        <FoosballScoreboardHud
          snapshot={props.snapshot}
          matchCameraActive={props.matchCameraActive}
          homePlayerName={props.homePlayerName}
          awayPlayerName={props.awayPlayerName}
        />
        <PoolStatusHud
          snapshot={props.poolSnapshot}
          matchCameraActive={props.poolCameraActive}
          homePlayerName={props.homePlayerName}
          awayPlayerName={props.awayPlayerName}
        />
        <PlayerController
          onPlayerMove={props.onPlayerMove}
          onNearFoosballChange={props.onNearFoosballChange}
          onNearPoolChange={props.onNearPoolChange}
          onNearBarChange={props.onNearBarChange}
          cameraMode={cameraMode}
          gameModeActive={gameModeActive}
        />
      </Physics>
    </Canvas>
  );
}
