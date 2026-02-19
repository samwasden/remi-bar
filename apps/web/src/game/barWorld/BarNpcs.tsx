import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

import { BARTENDER_POSITION, PLAYER_HEIGHT, PLAYER_RADIUS, PLAYER_Y } from './constants';

export function FullDrinkGlass(props: {
  position: [number, number, number];
  radius: number;
  height: number;
  liquidColor: string;
}) {
  return (
    <group position={props.position}>
      <mesh castShadow>
        <cylinderGeometry args={[props.radius * 0.84, props.radius, props.height, 16, 1, true]} />
        <meshStandardMaterial color="#deecf4" transparent opacity={0.34} roughness={0.15} metalness={0.26} />
      </mesh>
      <mesh position={[0, -props.height * 0.12, 0]} castShadow>
        <cylinderGeometry args={[props.radius * 0.74, props.radius * 0.74, props.height * 0.72, 14]} />
        <meshStandardMaterial color={props.liquidColor} roughness={0.35} metalness={0.08} />
      </mesh>
      <mesh position={[0, -props.height * 0.5 + 0.008, 0]} castShadow>
        <cylinderGeometry args={[props.radius * 0.7, props.radius * 0.7, 0.016, 14]} />
        <meshStandardMaterial color="#deecf4" transparent opacity={0.5} roughness={0.26} metalness={0.2} />
      </mesh>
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
      <mesh position={[0, 0.05, PLAYER_RADIUS * 0.77]} castShadow>
        <boxGeometry args={[PLAYER_RADIUS * 0.96, PLAYER_HEIGHT * 0.62, PLAYER_RADIUS * 0.54]} />
        <meshStandardMaterial color="#1f2a35" roughness={0.78} metalness={0.04} />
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
  outfitColor: string;
  drinkColor: string;
  phaseOffset: number;
  scale?: number;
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
      <mesh position={[0, 0.05, PLAYER_RADIUS * 0.77]} castShadow>
        <boxGeometry args={[PLAYER_RADIUS * 0.95, PLAYER_HEIGHT * 0.6, PLAYER_RADIUS * 0.52]} />
        <meshStandardMaterial color={props.outfitColor} roughness={0.75} metalness={0.04} />
      </mesh>
      <mesh position={[0.28, 0.02, 0.35]} castShadow>
        <capsuleGeometry args={[0.08, 0.15, 6, 8]} />
        <meshStandardMaterial color={props.bodyColor} roughness={0.68} metalness={0.08} />
      </mesh>
      <FullDrinkGlass
        position={[0.29, -0.03, 0.38]}
        radius={0.062}
        height={0.17}
        liquidColor={props.drinkColor}
      />
    </group>
  );
}
