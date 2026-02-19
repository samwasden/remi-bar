import {
  FOOSBALL_TABLE_POSITION,
  GOAL_OPENING_HALF_WORLD,
  PLAYFIELD_Y,
  TABLE_BODY_HALF_LENGTH,
  TABLE_BODY_HALF_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from './constants';

export function FoosballTableWalls() {
  const railSpanZ = TABLE_BODY_HALF_LENGTH * 2;
  const endWallSegmentWidth = TABLE_BODY_HALF_WIDTH - GOAL_OPENING_HALF_WORLD;
  const endWallSegmentCenterX = (TABLE_BODY_HALF_WIDTH + GOAL_OPENING_HALF_WORLD) * 0.5;

  return (
    <>
      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
        castShadow
      >
        <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, railSpanZ]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
        castShadow
      >
        <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, railSpanZ]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>

      {([-1, 1] as const).flatMap((direction) => {
        const z = FOOSBALL_TABLE_POSITION.z + direction * (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5);
        return [
          <mesh
            key={`end-left-${direction}`}
            position={[
              FOOSBALL_TABLE_POSITION.x - endWallSegmentCenterX,
              PLAYFIELD_Y + WALL_HEIGHT * 0.5,
              z,
            ]}
            castShadow
          >
            <boxGeometry args={[endWallSegmentWidth, WALL_HEIGHT, WALL_THICKNESS]} />
            <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
          </mesh>,
          <mesh
            key={`end-right-${direction}`}
            position={[
              FOOSBALL_TABLE_POSITION.x + endWallSegmentCenterX,
              PLAYFIELD_Y + WALL_HEIGHT * 0.5,
              z,
            ]}
            castShadow
          >
            <boxGeometry args={[endWallSegmentWidth, WALL_HEIGHT, WALL_THICKNESS]} />
            <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
          </mesh>,
        ];
      })}
    </>
  );
}
