import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';

import { CAMERA_DISTANCE, CAMERA_HEIGHT } from './barWorld/constants';
import { BarGeometry } from './barWorld/BarGeometry';
import { FoosballMatchVisual } from './barWorld/FoosballMatchVisual';
import { FoosballScoreboardHud } from './barWorld/FoosballScoreboardHud';
import { PlayerController } from './barWorld/PlayerController';
import { StaticColliders } from './barWorld/StaticColliders';
import type { BarWorldProps } from './barWorld/types';

export function BarWorld(props: BarWorldProps) {
  const gameModeActive = props.matchCameraActive;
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
        position={[0, 12, 3]}
        intensity={gameModeActive ? 220 : 180}
        angle={0.45}
        penumbra={0.55}
        color="#f4d9ad"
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
        <FoosballScoreboardHud
          snapshot={props.snapshot}
          matchCameraActive={props.matchCameraActive}
          homePlayerName={props.homePlayerName}
          awayPlayerName={props.awayPlayerName}
        />
        <PlayerController
          onPlayerMove={props.onPlayerMove}
          onNearFoosballChange={props.onNearFoosballChange}
          onNearBarChange={props.onNearBarChange}
          matchCameraActive={props.matchCameraActive}
        />
      </Physics>
    </Canvas>
  );
}
