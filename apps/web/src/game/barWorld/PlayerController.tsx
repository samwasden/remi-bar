import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { useMemo, useRef } from 'react';
import { Vector3, type Group } from 'three';

import {
  BAR_ZONE_CENTER,
  BAR_ZONE_RADIUS,
  BARTENDER_POSITION,
  CAMERA_DISTANCE,
  CAMERA_HEIGHT,
  FOOSBALL_ZONE_CENTER,
  FOOSBALL_ZONE_RADIUS,
  MATCH_CAMERA_POSITION,
  MATCH_LOOK_TARGET,
  POOL_MATCH_CAMERA_POSITION,
  POOL_MATCH_LOOK_TARGET,
  POOL_ZONE_CENTER,
  POOL_ZONE_RADIUS,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_SPAWN_X,
  PLAYER_SPAWN_Z,
  PLAYER_WORLD_MAX_X,
  PLAYER_WORLD_MAX_Z,
  PLAYER_WORLD_MIN_X,
  PLAYER_WORLD_MIN_Z,
  PLAYER_Y,
} from './constants';
import type { Position2D } from './types';
import { useBarMusic } from './useBarMusic';
import { useMovementState } from './useMovementState';
import { clamp } from './utils';

export function PlayerController(props: {
  onPlayerMove: (position: Position2D) => void;
  onNearFoosballChange: (near: boolean) => void;
  onNearPoolChange: (near: boolean) => void;
  onNearBarChange: (near: boolean) => void;
  cameraMode: 'explore' | 'foosball' | 'pool';
  gameModeActive: boolean;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const movement = useMovementState();
  const nearFoosballRef = useRef(false);
  const nearPoolRef = useRef(false);
  const nearBarRef = useRef(false);
  const cameraGoal = useMemo(() => new Vector3(), []);
  const lookTarget = useMemo(() => new Vector3(), []);
  const lookGoal = useMemo(() => new Vector3(), []);
  const playerPosition = useRef<Position2D | null>(null);
  const playerVisualRef = useRef<Group>(null);
  const leanXRef = useRef(0);
  const leanZRef = useRef(0);
  const updateBarMusicVolume = useBarMusic();

  useFrame((state, delta) => {
    const body = bodyRef.current;
    if (body === null) {
      return;
    }

    const translation = body.translation();
    if (playerPosition.current === null) {
      playerPosition.current = { x: translation.x, z: translation.z };
      lookTarget.set(translation.x, 0.85, translation.z);
    }

    const currentX = playerPosition.current.x;
    const currentZ = playerPosition.current.z;
    const canMove = !props.gameModeActive;
    const directionX = canMove ? Number(movement.current.right) - Number(movement.current.left) : 0;
    const directionZ = canMove ? Number(movement.current.back) - Number(movement.current.forward) : 0;
    const length = Math.hypot(directionX, directionZ);
    const normalize = length > 0 ? 1 / length : 0;

    const nextX = clamp(
      currentX + directionX * normalize * PLAYER_SPEED * delta,
      PLAYER_WORLD_MIN_X,
      PLAYER_WORLD_MAX_X,
    );
    const nextZ = clamp(
      currentZ + directionZ * normalize * PLAYER_SPEED * delta,
      PLAYER_WORLD_MIN_Z,
      PLAYER_WORLD_MAX_Z,
    );
    playerPosition.current = { x: nextX, z: nextZ };
    body.setNextKinematicTranslation({ x: nextX, y: PLAYER_Y, z: nextZ });

    const nearFoosball = props.cameraMode === 'foosball'
      ? true
      : Math.hypot(nextX - FOOSBALL_ZONE_CENTER.x, nextZ - FOOSBALL_ZONE_CENTER.z) <= FOOSBALL_ZONE_RADIUS;
    if (nearFoosballRef.current !== nearFoosball) {
      nearFoosballRef.current = nearFoosball;
      props.onNearFoosballChange(nearFoosball);
    }

    const nearPool = props.cameraMode === 'pool'
      ? true
      : !props.gameModeActive
      ? Math.hypot(nextX - POOL_ZONE_CENTER.x, nextZ - POOL_ZONE_CENTER.z) <= POOL_ZONE_RADIUS
      : false;
    if (nearPoolRef.current !== nearPool) {
      nearPoolRef.current = nearPool;
      props.onNearPoolChange(nearPool);
    }

    const nearBar = !props.gameModeActive
      ? Math.hypot(nextX - BAR_ZONE_CENTER.x, nextZ - BAR_ZONE_CENTER.z) <= BAR_ZONE_RADIUS
      : false;
    if (nearBarRef.current !== nearBar) {
      nearBarRef.current = nearBar;
      props.onNearBarChange(nearBar);
    }

    props.onPlayerMove({ x: nextX, z: nextZ });
    updateBarMusicVolume(Math.hypot(nextX - BARTENDER_POSITION.x, nextZ - BARTENDER_POSITION.z));

    if (props.cameraMode === 'foosball') {
      cameraGoal.set(MATCH_CAMERA_POSITION.x, MATCH_CAMERA_POSITION.y, MATCH_CAMERA_POSITION.z);
      lookGoal.set(MATCH_LOOK_TARGET.x, MATCH_LOOK_TARGET.y, MATCH_LOOK_TARGET.z);
    } else if (props.cameraMode === 'pool') {
      cameraGoal.set(
        POOL_MATCH_CAMERA_POSITION.x,
        POOL_MATCH_CAMERA_POSITION.y,
        POOL_MATCH_CAMERA_POSITION.z,
      );
      lookGoal.set(POOL_MATCH_LOOK_TARGET.x, POOL_MATCH_LOOK_TARGET.y, POOL_MATCH_LOOK_TARGET.z);
    } else {
      cameraGoal.set(nextX, CAMERA_HEIGHT, nextZ + CAMERA_DISTANCE);
      lookGoal.set(nextX, 0.85, nextZ);
    }

    state.camera.position.lerp(cameraGoal, 1 - Math.exp(-delta * 10));
    lookTarget.lerp(lookGoal, 1 - Math.exp(-delta * 14));
    state.camera.lookAt(lookTarget);

    const playerVisual = playerVisualRef.current;
    if (playerVisual !== null) {
      const movingAmount = canMove ? normalize : 0;
      const leanMax = 0.14;
      const targetLeanX = directionZ * normalize * leanMax;
      const targetLeanZ = -directionX * normalize * leanMax;
      const leanAlpha = 1 - Math.exp(-delta * 10);

      leanXRef.current += (targetLeanX - leanXRef.current) * leanAlpha;
      leanZRef.current += (targetLeanZ - leanZRef.current) * leanAlpha;

      const elapsed = state.clock.getElapsedTime();
      const bounceFrequency = 4.2 + movingAmount * 1.2;
      const bounceAmplitude = 0.01 + movingAmount * 0.006;
      const bounceOffset = Math.sin(elapsed * bounceFrequency) * bounceAmplitude;

      playerVisual.position.y = bounceOffset;
      playerVisual.rotation.x = leanXRef.current;
      playerVisual.rotation.z = leanZRef.current;
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      colliders={false}
      position={[PLAYER_SPAWN_X, PLAYER_Y, PLAYER_SPAWN_Z]}
      canSleep={false}
      enabledRotations={[false, false, false]}
    >
      <CapsuleCollider args={[PLAYER_HEIGHT * 0.5, PLAYER_RADIUS]} />
      {!props.gameModeActive ? (
        <group ref={playerVisualRef}>
          <mesh castShadow>
            <capsuleGeometry args={[PLAYER_RADIUS, PLAYER_HEIGHT, 10, 18]} />
            <meshStandardMaterial color="#d0d0d0" metalness={0.2} roughness={0.7} />
          </mesh>
        </group>
      ) : null}
    </RigidBody>
  );
}
