import {
  BACK_BAR_DEPTH,
  BACK_BAR_HEIGHT,
  BACK_BAR_POSITION,
  BACK_BAR_WIDTH,
  BAR_COUNTER_DEPTH,
  BAR_COUNTER_HEIGHT,
  BAR_COUNTER_POSITION,
  BAR_COUNTER_WIDTH,
} from './constants';
import { BarCustomerNpc, BartenderNpc } from './BarNpcs';
import { RoundBottleMeshes, SquareBottleMeshes } from './BottleMeshes';
import { CounterDecor, DraftStation } from './CounterDecor';
import { useBottleProps } from './barDecorData';

export function BarDecor() {
  const shelfLevels = [1.08, 1.58, 2.08] as const;
  const shelfFrontZ = BACK_BAR_POSITION.z + BACK_BAR_DEPTH * 0.5 + 0.11;
  const { roundProps, squareProps } = useBottleProps();

  return (
    <>
      <mesh
        position={[BAR_COUNTER_POSITION.x, BAR_COUNTER_POSITION.y, BAR_COUNTER_POSITION.z]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[BAR_COUNTER_WIDTH, BAR_COUNTER_HEIGHT, BAR_COUNTER_DEPTH]} />
        <meshStandardMaterial color="#2d1d13" roughness={0.65} metalness={0.08} />
      </mesh>
      <mesh
        position={[
          BAR_COUNTER_POSITION.x,
          BAR_COUNTER_POSITION.y + BAR_COUNTER_HEIGHT * 0.48,
          BAR_COUNTER_POSITION.z,
        ]}
        castShadow
      >
        <boxGeometry args={[BAR_COUNTER_WIDTH, 0.09, BAR_COUNTER_DEPTH]} />
        <meshStandardMaterial color="#5f3d25" roughness={0.46} metalness={0.22} />
      </mesh>
      <mesh position={[BACK_BAR_POSITION.x, BACK_BAR_POSITION.y, BACK_BAR_POSITION.z]} castShadow receiveShadow>
        <boxGeometry args={[BACK_BAR_WIDTH, BACK_BAR_HEIGHT, BACK_BAR_DEPTH]} />
        <meshStandardMaterial color="#3b271a" roughness={0.6} metalness={0.12} />
      </mesh>

      {shelfLevels.map((levelY) => (
        <mesh key={`back-shelf-${levelY}`} position={[BACK_BAR_POSITION.x, levelY, shelfFrontZ]} castShadow>
          <boxGeometry args={[BACK_BAR_WIDTH * 0.95, 0.07, 0.22]} />
          <meshStandardMaterial color="#6e4a2f" roughness={0.48} metalness={0.14} />
        </mesh>
      ))}

      <DraftStation />
      <RoundBottleMeshes bottles={roundProps} />
      <SquareBottleMeshes bottles={squareProps} />
      <CounterDecor />

      <BartenderNpc />
      <BarCustomerNpc
        baseX={-2.2}
        baseZ={-7.55}
        bodyColor="#cdb296"
        outfitColor="#3b4e65"
        drinkColor="#a95f2f"
        phaseOffset={0.4}
        scale={1.04}
      />
      <BarCustomerNpc
        baseX={0.5}
        baseZ={-7.35}
        bodyColor="#d3b99f"
        outfitColor="#5f3f4b"
        drinkColor="#d19b47"
        phaseOffset={1.3}
        scale={0.96}
      />
      <BarCustomerNpc
        baseX={2.35}
        baseZ={-7.62}
        bodyColor="#c4ad95"
        outfitColor="#385d44"
        drinkColor="#cc7037"
        phaseOffset={2.2}
        scale={1.08}
      />

      <pointLight position={[-3.5, 2.1, -9.5]} intensity={4.2} distance={6.3} color="#ffc886" />
      <pointLight position={[3.5, 2.1, -9.5]} intensity={4.2} distance={6.3} color="#ffc886" />
    </>
  );
}
