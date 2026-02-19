import { DoubleSide } from 'three';

import { BAR_COUNTER_HEIGHT, BAR_COUNTER_POSITION } from './constants';
import {
  CIGARETTE_BOX_PROPS,
  COASTER_PROPS,
  COUNTER_GLASS_PROPS,
  LOOSE_CIGARETTE_PROPS,
  NAPKIN_PROPS,
  PACK_CIGARETTE_OFFSETS,
  ZYN_TIN_PROPS,
  counterTopY,
} from './barDecorData';

export function DraftStation() {
  return (
    <group
      position={[-2.9, BAR_COUNTER_POSITION.y + BAR_COUNTER_HEIGHT * 0.5 + 0.03, BAR_COUNTER_POSITION.z]}
    >
      <mesh castShadow>
        <boxGeometry args={[0.52, 0.08, 0.28]} />
        <meshStandardMaterial color="#2a2a2a" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.07, 0.4, 16]} />
        <meshStandardMaterial color="#b4b7ba" metalness={0.74} roughness={0.22} />
      </mesh>
      <mesh position={[0.1, 0.41, 0]} castShadow>
        <boxGeometry args={[0.24, 0.08, 0.16]} />
        <meshStandardMaterial color="#c0c4c7" metalness={0.7} roughness={0.24} />
      </mesh>
      {[-0.08, 0, 0.08].map((tapX) => (
        <group key={`draft-tap-${tapX}`} position={[tapX, 0.36, 0.07]}>
          <mesh castShadow>
            <boxGeometry args={[0.02, 0.11, 0.02]} />
            <meshStandardMaterial color="#8e9498" metalness={0.72} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.085, 0]} castShadow>
            <boxGeometry args={[0.045, 0.06, 0.03]} />
            <meshStandardMaterial color="#9b5c2d" roughness={0.5} metalness={0.1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function CounterDecor() {
  return (
    <>
      {CIGARETTE_BOX_PROPS.map((prop) => (
        <mesh key={prop.key} position={[prop.x, prop.y, prop.z]} castShadow>
          <boxGeometry args={[prop.width, prop.height, prop.depth]} />
          <meshStandardMaterial color={prop.color} roughness={0.58} metalness={0.08} />
        </mesh>
      ))}

      {PACK_CIGARETTE_OFFSETS.map((offset) => (
        <group
          key={`pack-cigarette-${offset}`}
          position={[1.22 + offset, counterTopY + 0.062, BAR_COUNTER_POSITION.z + 0.32]}
          rotation={[Math.PI * 0.04, 0, offset * 2]}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.009, 0.009, 0.1, 10]} />
            <meshStandardMaterial color="#f1f0ea" roughness={0.82} metalness={0.02} />
          </mesh>
          <mesh position={[0, 0.042, 0]} castShadow>
            <cylinderGeometry args={[0.0094, 0.0094, 0.024, 10]} />
            <meshStandardMaterial color="#cd9a63" roughness={0.74} metalness={0.04} />
          </mesh>
        </group>
      ))}

      {ZYN_TIN_PROPS.map((prop) => (
        <mesh key={prop.key} position={[prop.x, prop.y, prop.z]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.04, 18]} />
          <meshStandardMaterial color={prop.color} roughness={0.52} metalness={0.2} />
        </mesh>
      ))}

      {COASTER_PROPS.map((coaster) => (
        <mesh key={coaster.key} position={[coaster.x, counterTopY - 0.016, coaster.z]} castShadow>
          <cylinderGeometry args={[coaster.radius, coaster.radius, 0.006, 20]} />
          <meshStandardMaterial color="#8e6b48" roughness={0.92} metalness={0.02} />
        </mesh>
      ))}

      {COUNTER_GLASS_PROPS.map((glass) => (
        <group key={glass.key} position={[glass.x, counterTopY, glass.z]}>
          <mesh castShadow>
            <cylinderGeometry args={[glass.radius * 0.74, glass.radius, glass.height, 16, 1, true]} />
            <meshStandardMaterial color="#dbe8ef" transparent opacity={0.34} roughness={0.12} metalness={0.28} />
          </mesh>
          <mesh position={[0, -glass.height * 0.5 + 0.008, 0]} castShadow>
            <cylinderGeometry args={[glass.radius * 0.66, glass.radius * 0.66, 0.016, 14]} />
            <meshStandardMaterial color="#dbe8ef" transparent opacity={0.48} roughness={0.2} metalness={0.22} />
          </mesh>
        </group>
      ))}

      {NAPKIN_PROPS.map((napkin) => (
        <mesh
          key={napkin.key}
          position={[napkin.x, counterTopY - 0.014, napkin.z]}
          rotation={[-Math.PI * 0.5, napkin.rotationY, 0]}
          castShadow
        >
          <planeGeometry args={[0.17, 0.15]} />
          <meshStandardMaterial color="#e5ddcf" side={DoubleSide} roughness={0.94} metalness={0} />
        </mesh>
      ))}

      {LOOSE_CIGARETTE_PROPS.map((cigarette) => (
        <group
          key={cigarette.key}
          position={[cigarette.x, cigarette.y, cigarette.z]}
          rotation={[Math.PI * 0.5, 0, cigarette.rz]}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.01, 0.01, 0.2, 10]} />
            <meshStandardMaterial color="#f1f0ea" roughness={0.8} metalness={0.02} />
          </mesh>
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.0105, 0.0105, 0.026, 10]} />
            <meshStandardMaterial color="#cd9a63" roughness={0.74} metalness={0.04} />
          </mesh>
        </group>
      ))}
    </>
  );
}
