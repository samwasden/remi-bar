import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { useRef, useState } from 'react';
import type { Group } from 'three';

import {
  FLOOR_HALF_SIZE,
  FRONT_DOOR_CLOSED_ANGLE,
  FRONT_DOOR_FRAME_THICKNESS,
  FRONT_DOOR_HEIGHT,
  FRONT_DOOR_OPEN_ANGLE,
  FRONT_DOOR_PANEL_CENTER_Z,
  FRONT_DOOR_PANEL_DEPTH,
  FRONT_DOOR_PANEL_HEIGHT,
  FRONT_DOOR_PANEL_WIDTH,
  FRONT_DOOR_WIDTH,
  FRONT_WALL_SIDE_WIDTH,
  FRONT_WALL_TOP_HEIGHT,
  FRONT_WALL_Z,
  OUTSIDE_GROUND_CENTER_Z,
  OUTSIDE_GROUND_DEPTH,
  OUTSIDE_GROUND_WIDTH,
  ROOM_SIDE_WALL_SPAN_Z,
  ROOM_WALL_HEIGHT,
  ROOM_WALL_THICKNESS,
  ROOM_WALL_WIDTH,
  SIDE_WALL_X,
  BACK_WALL_Z,
} from './constants';
import { NeonWordmark } from './NeonWordmark';
import { ProceduralBrickWall } from './ProceduralBrickWall';

export function BarStructure() {
  const frontWallLeftCenterX = -FRONT_DOOR_WIDTH * 0.5 - FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallRightCenterX = FRONT_DOOR_WIDTH * 0.5 + FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallTopCenterY = FRONT_DOOR_HEIGHT + FRONT_WALL_TOP_HEIGHT * 0.5;
  const frontDoorPanelCenterY = FRONT_DOOR_PANEL_HEIGHT * 0.5 + 0.02;
  const leftDoorHingeX = -FRONT_DOOR_WIDTH * 0.5 + FRONT_DOOR_FRAME_THICKNESS * 0.35;
  const rightDoorHingeX = FRONT_DOOR_WIDTH * 0.5 - FRONT_DOOR_FRAME_THICKNESS * 0.35;
  const leftLanternX = -FRONT_DOOR_WIDTH * 0.5 - 0.38;
  const rightLanternX = FRONT_DOOR_WIDTH * 0.5 + 0.38;
  const lanternY = 1.52;
  const lanternZ = FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 + 0.14;

  const leftDoorRef = useRef<Group>(null);
  const rightDoorRef = useRef<Group>(null);
  const [doorProximityActive, setDoorProximityActive] = useState(false);

  useFrame((_, delta) => {
    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;
    if (leftDoor === null || rightDoor === null) {
      return;
    }

    const targetLeft = doorProximityActive ? FRONT_DOOR_OPEN_ANGLE : FRONT_DOOR_CLOSED_ANGLE;
    const targetRight = doorProximityActive ? -FRONT_DOOR_OPEN_ANGLE : -FRONT_DOOR_CLOSED_ANGLE;
    const alpha = 1 - Math.exp(-delta * 9);
    leftDoor.rotation.y += (targetLeft - leftDoor.rotation.y) * alpha;
    rightDoor.rotation.y += (targetRight - rightDoor.rotation.y) * alpha;
  });

  return (
    <>
      <mesh receiveShadow position={[0, -0.05, 0]}>
        <boxGeometry args={[FLOOR_HALF_SIZE * 2, 0.1, FLOOR_HALF_SIZE * 2]} />
        <meshStandardMaterial color="#3a2d1e" roughness={0.9} metalness={0.08} />
      </mesh>

      <ProceduralBrickWall position={[0, ROOM_WALL_HEIGHT * 0.5, BACK_WALL_Z]} width={ROOM_WALL_WIDTH} height={ROOM_WALL_HEIGHT} thickness={ROOM_WALL_THICKNESS} axis="x" faces="both" />
      <ProceduralBrickWall position={[frontWallLeftCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]} width={FRONT_WALL_SIDE_WIDTH} height={ROOM_WALL_HEIGHT} thickness={ROOM_WALL_THICKNESS} axis="x" faces="both" />
      <ProceduralBrickWall position={[frontWallRightCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]} width={FRONT_WALL_SIDE_WIDTH} height={ROOM_WALL_HEIGHT} thickness={ROOM_WALL_THICKNESS} axis="x" faces="both" />
      <ProceduralBrickWall position={[0, frontWallTopCenterY, FRONT_WALL_Z]} width={FRONT_DOOR_WIDTH} height={FRONT_WALL_TOP_HEIGHT} thickness={ROOM_WALL_THICKNESS} axis="x" courseCount={4} faces="both" />
      <ProceduralBrickWall position={[-SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]} width={ROOM_SIDE_WALL_SPAN_Z} height={ROOM_WALL_HEIGHT} thickness={ROOM_WALL_THICKNESS} axis="z" faces="both" />
      <ProceduralBrickWall position={[SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]} width={ROOM_SIDE_WALL_SPAN_Z} height={ROOM_WALL_HEIGHT} thickness={ROOM_WALL_THICKNESS} axis="z" faces="both" />

      <mesh position={[0, 0.02, FRONT_WALL_Z + 0.95]} receiveShadow>
        <boxGeometry args={[6.2, 0.04, 1.8]} />
        <meshStandardMaterial color="#2c2a29" roughness={0.82} metalness={0.06} />
      </mesh>
      <mesh position={[0, -0.05, OUTSIDE_GROUND_CENTER_Z]} receiveShadow>
        <boxGeometry args={[OUTSIDE_GROUND_WIDTH, 0.1, OUTSIDE_GROUND_DEPTH]} />
        <meshStandardMaterial color="#23292f" roughness={0.88} metalness={0.06} />
      </mesh>
      <pointLight
        position={[SIDE_WALL_X - 1.2, 3.15, OUTSIDE_GROUND_CENTER_Z + OUTSIDE_GROUND_DEPTH * 0.92]}
        intensity={2.35}
        distance={15}
        color="#ffd0a8"
      />

      <mesh position={[leftLanternX, lanternY, lanternZ]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.2, 12]} />
        <meshStandardMaterial color="#3a2a1f" roughness={0.5} metalness={0.35} />
      </mesh>
      <mesh position={[rightLanternX, lanternY, lanternZ]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.2, 12]} />
        <meshStandardMaterial color="#3a2a1f" roughness={0.5} metalness={0.35} />
      </mesh>
      <pointLight position={[leftLanternX, lanternY, lanternZ + 0.03]} intensity={2.0} distance={4.8} color="#ffc88c" />
      <pointLight position={[rightLanternX, lanternY, lanternZ + 0.03]} intensity={2.0} distance={4.8} color="#ffc88c" />

      <NeonWordmark />

      <mesh position={[-FRONT_DOOR_WIDTH * 0.5, FRONT_DOOR_HEIGHT * 0.5, FRONT_WALL_Z]} castShadow>
        <boxGeometry args={[FRONT_DOOR_FRAME_THICKNESS, FRONT_DOOR_HEIGHT, ROOM_WALL_THICKNESS * 0.92]} />
        <meshStandardMaterial color="#2c1d13" roughness={0.62} metalness={0.2} />
      </mesh>
      <mesh position={[FRONT_DOOR_WIDTH * 0.5, FRONT_DOOR_HEIGHT * 0.5, FRONT_WALL_Z]} castShadow>
        <boxGeometry args={[FRONT_DOOR_FRAME_THICKNESS, FRONT_DOOR_HEIGHT, ROOM_WALL_THICKNESS * 0.92]} />
        <meshStandardMaterial color="#2c1d13" roughness={0.62} metalness={0.2} />
      </mesh>
      <mesh position={[0, FRONT_DOOR_HEIGHT + FRONT_DOOR_FRAME_THICKNESS * 0.5, FRONT_WALL_Z]} castShadow>
        <boxGeometry args={[FRONT_DOOR_WIDTH + FRONT_DOOR_FRAME_THICKNESS * 2, FRONT_DOOR_FRAME_THICKNESS, ROOM_WALL_THICKNESS * 0.92]} />
        <meshStandardMaterial color="#2c1d13" roughness={0.62} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.025, FRONT_WALL_Z]} receiveShadow>
        <boxGeometry args={[FRONT_DOOR_WIDTH + FRONT_DOOR_FRAME_THICKNESS * 2, 0.05, ROOM_WALL_THICKNESS * 0.94]} />
        <meshStandardMaterial color="#473427" roughness={0.7} metalness={0.08} />
      </mesh>

      <group ref={leftDoorRef} position={[leftDoorHingeX, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z]} rotation={[0, FRONT_DOOR_CLOSED_ANGLE, 0]}>
        <mesh position={[FRONT_DOOR_PANEL_WIDTH * 0.5, 0, 0]} castShadow>
          <boxGeometry args={[FRONT_DOOR_PANEL_WIDTH, FRONT_DOOR_PANEL_HEIGHT, FRONT_DOOR_PANEL_DEPTH]} />
          <meshStandardMaterial color="#2a1e18" roughness={0.56} metalness={0.24} />
        </mesh>
        <mesh position={[FRONT_DOOR_PANEL_WIDTH * 0.5, 0.03, FRONT_DOOR_PANEL_DEPTH * 0.5 + 0.001]} castShadow>
          <planeGeometry args={[FRONT_DOOR_PANEL_WIDTH * 0.72, FRONT_DOOR_PANEL_HEIGHT * 0.72]} />
          <meshStandardMaterial color="#a8d2e7" transparent opacity={0.24} roughness={0.06} metalness={0.24} />
        </mesh>
      </group>

      <group ref={rightDoorRef} position={[rightDoorHingeX, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z]} rotation={[0, -FRONT_DOOR_CLOSED_ANGLE, 0]}>
        <mesh position={[-FRONT_DOOR_PANEL_WIDTH * 0.5, 0, 0]} castShadow>
          <boxGeometry args={[FRONT_DOOR_PANEL_WIDTH, FRONT_DOOR_PANEL_HEIGHT, FRONT_DOOR_PANEL_DEPTH]} />
          <meshStandardMaterial color="#2a1e18" roughness={0.56} metalness={0.24} />
        </mesh>
        <mesh position={[-FRONT_DOOR_PANEL_WIDTH * 0.5, 0.03, FRONT_DOOR_PANEL_DEPTH * 0.5 + 0.001]} castShadow>
          <planeGeometry args={[FRONT_DOOR_PANEL_WIDTH * 0.72, FRONT_DOOR_PANEL_HEIGHT * 0.72]} />
          <meshStandardMaterial color="#a8d2e7" transparent opacity={0.24} roughness={0.06} metalness={0.24} />
        </mesh>
      </group>

      <mesh position={[-0.2, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z + 0.05]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.18, 14]} />
        <meshStandardMaterial color="#d7b17b" roughness={0.36} metalness={0.44} />
      </mesh>
      <mesh position={[0.2, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z + 0.05]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.18, 14]} />
        <meshStandardMaterial color="#d7b17b" roughness={0.36} metalness={0.44} />
      </mesh>

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          sensor
          args={[FRONT_DOOR_WIDTH * 0.65, FRONT_DOOR_HEIGHT * 0.56, 1.45]}
          position={[0, FRONT_DOOR_HEIGHT * 0.56, FRONT_WALL_Z + 0.88]}
          onIntersectionEnter={() => setDoorProximityActive(true)}
          onIntersectionExit={() => setDoorProximityActive(false)}
        />
      </RigidBody>
    </>
  );
}
