import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

import { BARTENDER_POSITION, PLAYER_HEIGHT, PLAYER_RADIUS, PLAYER_Y } from './constants';

type NpcAccessory = 'drink' | 'cigarette';

export function FullDrinkGlass(props: {
  position: [number, number, number];
  radius: number;
  height: number;
  liquidColor: string;
}) {
  const liquidHeight = props.height * 0.6;
  return (
    <group position={props.position}>
      <mesh castShadow>
        <cylinderGeometry args={[props.radius * 0.74, props.radius, props.height, 16, 1, true]} />
        <meshStandardMaterial color="#dbe8ef" transparent opacity={0.34} roughness={0.12} metalness={0.28} />
      </mesh>
      <mesh position={[0, -props.height * 0.18, 0]} castShadow>
        <cylinderGeometry args={[props.radius * 0.64, props.radius * 0.68, liquidHeight, 14]} />
        <meshStandardMaterial
          color={props.liquidColor}
          transparent
          opacity={0.76}
          roughness={0.38}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[0, -props.height * 0.5 + 0.008, 0]} castShadow>
        <cylinderGeometry args={[props.radius * 0.7, props.radius * 0.7, 0.016, 14]} />
        <meshStandardMaterial color="#dbe8ef" transparent opacity={0.48} roughness={0.2} metalness={0.22} />
      </mesh>
    </group>
  );
}

function CigaretteModel() {
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[0.007, 0.007, 0.11, 10]} />
        <meshStandardMaterial color="#f0efe8" roughness={0.78} metalness={0.02} />
      </mesh>
      <mesh position={[0, -0.046, 0]} castShadow>
        <cylinderGeometry args={[0.0075, 0.0075, 0.02, 10]} />
        <meshStandardMaterial color="#d9a066" roughness={0.72} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.054, 0]}>
        <sphereGeometry args={[0.005, 8, 8]} />
        <meshStandardMaterial color="#ff973e" emissive="#ff4e1f" emissiveIntensity={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
}

function CigaretteAtMouth() {
  return (
    <group position={[0.07, 0.34, PLAYER_RADIUS * 1.01]} rotation={[Math.PI * 0.5, 0, 0]}>
      <CigaretteModel />
    </group>
  );
}

export function BartenderNpc() {
  const ref = useRef<Group>(null);

  useFrame((state) => {
    const npc = ref.current;
    if (npc === null) {
      return;
    }

    const time = state.clock.getElapsedTime();
    const patrolX = Math.sin(time * 0.46) * 0.84;
    const patrolZ = Math.cos(time * 0.32) * 0.16;
    const bob = Math.sin(time * 1.6) * 0.014;

    npc.position.set(
      BARTENDER_POSITION.x + patrolX,
      BARTENDER_POSITION.y + bob,
      BARTENDER_POSITION.z + patrolZ,
    );
    npc.rotation.y = Math.sin(time * 0.46) * 0.2;
  });

  return (
    <group ref={ref} position={[BARTENDER_POSITION.x, BARTENDER_POSITION.y, BARTENDER_POSITION.z]}>
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS, PLAYER_HEIGHT, 10, 18]} />
        <meshStandardMaterial color="#d0d0d0" metalness={0.2} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.34, PLAYER_RADIUS * 0.73]} castShadow>
        <boxGeometry args={[PLAYER_RADIUS * 0.74, PLAYER_HEIGHT * 0.26, PLAYER_RADIUS * 0.46]} />
        <meshStandardMaterial color="#dbdedf" roughness={0.8} metalness={0.04} />
      </mesh>
    </group>
  );
}

interface BarCustomerNpcProps {
  baseX: number;
  baseZ: number;
  bodyColor: string;
  drinkColor: string;
  phaseOffset: number;
  scale?: number;
  accessory?: NpcAccessory;
}

export function BarCustomerNpc(props: BarCustomerNpcProps) {
  const ref = useRef<Group>(null);
  const scale = props.scale ?? 1;

  useFrame((state) => {
    const npc = ref.current;
    if (npc === null) {
      return;
    }

    const time = state.clock.getElapsedTime() + props.phaseOffset;
    const swayX = Math.sin(time * 0.9) * 0.05;
    const swayZ = Math.cos(time * 0.7) * 0.03;
    const bob = Math.sin(time * 1.8) * 0.012;

    npc.position.set(props.baseX + swayX, PLAYER_Y + bob, props.baseZ + swayZ);
    npc.rotation.y = Math.PI + swayX * 0.5;
  });

  return (
    <group ref={ref} scale={[scale, scale, scale]} position={[props.baseX, PLAYER_Y, props.baseZ]}>
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS * 0.94, PLAYER_HEIGHT * 0.98, 10, 18]} />
        <meshStandardMaterial color={props.bodyColor} metalness={0.16} roughness={0.74} />
      </mesh>
      {props.accessory === 'cigarette' ? (
        <CigaretteAtMouth />
      ) : (
        <FullDrinkGlass
          position={[0.34, -0.06, 0.32]}
          radius={0.062}
          height={0.17}
          liquidColor={props.drinkColor}
        />
      )}
    </group>
  );
}

interface RoamingBarNpcProps {
  baseX: number;
  baseZ: number;
  roamRadiusX: number;
  roamRadiusZ: number;
  bodyColor: string;
  drinkColor: string;
  phaseOffset: number;
  pace?: number;
  accessory: NpcAccessory;
  scale?: number;
}

export function RoamingBarNpc(props: RoamingBarNpcProps) {
  const ref = useRef<Group>(null);
  const scale = props.scale ?? 1;
  const pace = props.pace ?? 0.48;

  useFrame((state) => {
    const npc = ref.current;
    if (npc === null) {
      return;
    }

    const t = state.clock.getElapsedTime() + props.phaseOffset;
    const xWaveA = Math.sin(t * pace) * props.roamRadiusX;
    const xWaveB = Math.sin(t * pace * 0.53) * props.roamRadiusX * 0.28;
    const zWaveA = Math.cos(t * pace * 0.82) * props.roamRadiusZ;
    const zWaveB = Math.cos(t * pace * 0.37) * props.roamRadiusZ * 0.22;
    const x = props.baseX + xWaveA + xWaveB;
    const z = props.baseZ + zWaveA + zWaveB;
    const bob = Math.sin(t * 2.1) * 0.012;

    const velocityX =
      Math.cos(t * pace) * pace * props.roamRadiusX +
      Math.cos(t * pace * 0.53) * pace * 0.53 * props.roamRadiusX * 0.28;
    const velocityZ =
      -Math.sin(t * pace * 0.82) * pace * 0.82 * props.roamRadiusZ -
      Math.sin(t * pace * 0.37) * pace * 0.37 * props.roamRadiusZ * 0.22;
    const heading = Math.atan2(velocityX, velocityZ);

    npc.position.set(x, PLAYER_Y + bob, z);
    npc.rotation.y = heading;
  });

  return (
    <group ref={ref} scale={[scale, scale, scale]} position={[props.baseX, PLAYER_Y, props.baseZ]}>
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS * 0.94, PLAYER_HEIGHT * 0.98, 10, 18]} />
        <meshStandardMaterial color={props.bodyColor} metalness={0.16} roughness={0.74} />
      </mesh>
      {props.accessory === 'cigarette' ? (
        <CigaretteAtMouth />
      ) : (
        <FullDrinkGlass
          position={[0.33, -0.07, 0.31]}
          radius={0.058}
          height={0.16}
          liquidColor={props.drinkColor}
        />
      )}
    </group>
  );
}
