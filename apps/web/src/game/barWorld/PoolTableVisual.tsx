import {
  POOL_POCKET_RADIUS,
  POOL_RAIL_HEIGHT,
  POOL_RAIL_THICKNESS,
  POOL_TABLE_HALF_HEIGHT,
  POOL_TABLE_HALF_LENGTH,
  POOL_TABLE_HALF_WIDTH,
  POOL_TABLE_POSITION,
} from './constants';

const CORNER_POCKETS = [
  { x: -POOL_TABLE_HALF_WIDTH + 0.05, z: -POOL_TABLE_HALF_LENGTH + 0.05 },
  { x: POOL_TABLE_HALF_WIDTH - 0.05, z: -POOL_TABLE_HALF_LENGTH + 0.05 },
  { x: -POOL_TABLE_HALF_WIDTH + 0.05, z: POOL_TABLE_HALF_LENGTH - 0.05 },
  { x: POOL_TABLE_HALF_WIDTH - 0.05, z: POOL_TABLE_HALF_LENGTH - 0.05 },
] as const;

export function PoolTableVisual() {
  const bodyTopY = POOL_TABLE_POSITION.y + POOL_TABLE_HALF_HEIGHT;
  const feltY = bodyTopY + 0.01;
  const railCenterY = feltY + POOL_RAIL_HEIGHT * 0.5;
  const railHalfSpanX = POOL_TABLE_HALF_WIDTH - POOL_RAIL_THICKNESS;
  const railHalfSpanZ = POOL_TABLE_HALF_LENGTH - POOL_RAIL_THICKNESS;
  const pocketY = feltY + 0.002;

  return (
    <group>
      <mesh
        position={[POOL_TABLE_POSITION.x, POOL_TABLE_POSITION.y, POOL_TABLE_POSITION.z]}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[POOL_TABLE_HALF_WIDTH * 2, POOL_TABLE_HALF_HEIGHT * 2, POOL_TABLE_HALF_LENGTH * 2]}
        />
        <meshStandardMaterial color="#432717" roughness={0.62} metalness={0.2} />
      </mesh>

      <mesh position={[POOL_TABLE_POSITION.x, feltY, POOL_TABLE_POSITION.z]} receiveShadow>
        <boxGeometry args={[POOL_TABLE_HALF_WIDTH * 2 - 0.16, 0.02, POOL_TABLE_HALF_LENGTH * 2 - 0.16]} />
        <meshStandardMaterial color="#2f7b55" roughness={0.86} metalness={0.08} />
      </mesh>

      <mesh position={[POOL_TABLE_POSITION.x, railCenterY, POOL_TABLE_POSITION.z - railHalfSpanZ]} castShadow>
        <boxGeometry args={[railHalfSpanX * 2, POOL_RAIL_HEIGHT, POOL_RAIL_THICKNESS]} />
        <meshStandardMaterial color="#5d351e" roughness={0.52} metalness={0.15} />
      </mesh>
      <mesh position={[POOL_TABLE_POSITION.x, railCenterY, POOL_TABLE_POSITION.z + railHalfSpanZ]} castShadow>
        <boxGeometry args={[railHalfSpanX * 2, POOL_RAIL_HEIGHT, POOL_RAIL_THICKNESS]} />
        <meshStandardMaterial color="#5d351e" roughness={0.52} metalness={0.15} />
      </mesh>
      <mesh position={[POOL_TABLE_POSITION.x - railHalfSpanX, railCenterY, POOL_TABLE_POSITION.z]} castShadow>
        <boxGeometry args={[POOL_RAIL_THICKNESS, POOL_RAIL_HEIGHT, railHalfSpanZ * 2]} />
        <meshStandardMaterial color="#5d351e" roughness={0.52} metalness={0.15} />
      </mesh>
      <mesh position={[POOL_TABLE_POSITION.x + railHalfSpanX, railCenterY, POOL_TABLE_POSITION.z]} castShadow>
        <boxGeometry args={[POOL_RAIL_THICKNESS, POOL_RAIL_HEIGHT, railHalfSpanZ * 2]} />
        <meshStandardMaterial color="#5d351e" roughness={0.52} metalness={0.15} />
      </mesh>

      {CORNER_POCKETS.map((pocket, index) => (
        <mesh
          key={`pocket-${index}`}
          position={[POOL_TABLE_POSITION.x + pocket.x, pocketY, POOL_TABLE_POSITION.z + pocket.z]}
          rotation={[-Math.PI * 0.5, 0, 0]}
        >
          <circleGeometry args={[POOL_POCKET_RADIUS, 24]} />
          <meshBasicMaterial color="#090909" />
        </mesh>
      ))}
      {([-1, 1] as const).map((xSign) => (
        <mesh
          key={`middle-pocket-${xSign}`}
          position={[POOL_TABLE_POSITION.x + xSign * (POOL_TABLE_HALF_WIDTH - 0.03), pocketY, POOL_TABLE_POSITION.z]}
          rotation={[-Math.PI * 0.5, 0, 0]}
        >
          <circleGeometry args={[POOL_POCKET_RADIUS * 0.88, 24]} />
          <meshBasicMaterial color="#090909" />
        </mesh>
      ))}
    </group>
  );
}
