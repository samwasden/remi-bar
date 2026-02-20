import {
  BAR_ZONE_CENTER,
  BAR_ZONE_RADIUS,
  FOOSBALL_TABLE_POSITION,
  FOOSBALL_ZONE_CENTER,
  FOOSBALL_ZONE_RADIUS,
  POOL_ZONE_CENTER,
  POOL_ZONE_RADIUS,
  TABLE_BODY_HALF_HEIGHT,
  TABLE_BODY_HALF_LENGTH,
  TABLE_BODY_HALF_WIDTH,
} from './constants';
import { BarDecor } from './BarDecor';
import { BarStructure } from './BarStructure';
import { PoolTableVisual } from './PoolTableVisual';

export function BarGeometry(props: { gameModeActive: boolean }) {
  return (
    <>
      <BarStructure />

      {!props.gameModeActive ? <BarDecor /> : null}

      <mesh
        position={[FOOSBALL_TABLE_POSITION.x, FOOSBALL_TABLE_POSITION.y, FOOSBALL_TABLE_POSITION.z]}
        castShadow
      >
        <boxGeometry args={[TABLE_BODY_HALF_WIDTH * 2, TABLE_BODY_HALF_HEIGHT * 2, TABLE_BODY_HALF_LENGTH * 2]} />
        <meshStandardMaterial color="#2b6f46" metalness={0.12} roughness={0.6} />
      </mesh>
      <PoolTableVisual />

      {!props.gameModeActive ? (
        <>
          <mesh
            position={[FOOSBALL_ZONE_CENTER.x, 0.03, FOOSBALL_ZONE_CENTER.z]}
            rotation={[-Math.PI * 0.5, 0, 0]}
          >
            <ringGeometry args={[FOOSBALL_ZONE_RADIUS - 0.3, FOOSBALL_ZONE_RADIUS, 64]} />
            <meshBasicMaterial color="#f2b25e" transparent opacity={0.28} />
          </mesh>
          <mesh position={[BAR_ZONE_CENTER.x, 0.03, BAR_ZONE_CENTER.z]} rotation={[-Math.PI * 0.5, 0, 0]}>
            <ringGeometry args={[BAR_ZONE_RADIUS - 0.26, BAR_ZONE_RADIUS, 64]} />
            <meshBasicMaterial color="#7cc0ef" transparent opacity={0.24} />
          </mesh>
          <mesh
            position={[POOL_ZONE_CENTER.x, 0.03, POOL_ZONE_CENTER.z]}
            rotation={[-Math.PI * 0.5, 0, 0]}
          >
            <ringGeometry args={[POOL_ZONE_RADIUS - 0.26, POOL_ZONE_RADIUS, 64]} />
            <meshBasicMaterial color="#8fd9a4" transparent opacity={0.23} />
          </mesh>
        </>
      ) : null}
    </>
  );
}
