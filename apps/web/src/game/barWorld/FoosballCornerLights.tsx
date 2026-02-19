import {
  CORNER_LIGHT_BULB_COLUMNS,
  CORNER_LIGHT_BULB_RADIUS,
  CORNER_LIGHT_BULB_ROWS,
  CORNER_LIGHT_PANEL_DEPTH,
  CORNER_LIGHT_PANEL_GAP,
  CORNER_LIGHT_PANEL_HEIGHT,
  CORNER_LIGHT_PANEL_TILT,
  CORNER_LIGHT_PANEL_WIDTH,
  CORNER_LIGHT_POST_HEIGHT,
  FOOSBALL_TABLE_POSITION,
  PLAYFIELD_Y,
  TABLE_BODY_HALF_LENGTH,
  TABLE_BODY_HALF_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from './constants';

export function FoosballCornerLights(props: { active: boolean }) {
  const cornerLightBaseY = PLAYFIELD_Y + WALL_HEIGHT;
  const cornerLightPositions = [
    {
      x: FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
    {
      x: FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
    {
      x: FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
    {
      x: FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
  ];

  return (
    <>
      {cornerLightPositions.map((corner, index) => {
        const panelYaw = Math.atan2(
          FOOSBALL_TABLE_POSITION.x - corner.x,
          FOOSBALL_TABLE_POSITION.z - corner.z,
        );

        return (
          <group key={`corner-light-${index}`}>
            <mesh position={[corner.x, cornerLightBaseY + 0.006, corner.z]} castShadow>
              <boxGeometry args={[0.038, 0.012, 0.038]} />
              <meshStandardMaterial color="#2f2117" metalness={0.45} roughness={0.45} />
            </mesh>
            <mesh
              position={[corner.x, cornerLightBaseY + CORNER_LIGHT_POST_HEIGHT * 0.5, corner.z]}
              castShadow
            >
              <cylinderGeometry args={[0.012, 0.014, CORNER_LIGHT_POST_HEIGHT, 14]} />
              <meshStandardMaterial color="#2c1f15" metalness={0.62} roughness={0.33} />
            </mesh>

            <group
              position={[
                corner.x,
                cornerLightBaseY + CORNER_LIGHT_POST_HEIGHT + CORNER_LIGHT_PANEL_HEIGHT * 0.15,
                corner.z,
              ]}
              rotation={[0, panelYaw, 0]}
            >
              <mesh position={[0, 0.004, -0.012]} castShadow>
                <boxGeometry args={[CORNER_LIGHT_PANEL_WIDTH * 2 + CORNER_LIGHT_PANEL_GAP + 0.04, 0.018, 0.028]} />
                <meshStandardMaterial color="#3a2c1f" metalness={0.5} roughness={0.4} />
              </mesh>

              {([-1, 1] as const).map((side) => (
                <group
                  key={`light-panel-${side}`}
                  position={[side * (CORNER_LIGHT_PANEL_WIDTH * 0.5 + CORNER_LIGHT_PANEL_GAP * 0.5), 0, 0]}
                  rotation={[CORNER_LIGHT_PANEL_TILT, 0, 0]}
                >
                  <mesh castShadow>
                    <boxGeometry args={[CORNER_LIGHT_PANEL_WIDTH, CORNER_LIGHT_PANEL_HEIGHT, CORNER_LIGHT_PANEL_DEPTH]} />
                    <meshStandardMaterial color="#292929" metalness={0.62} roughness={0.34} />
                  </mesh>

                  {Array.from({ length: CORNER_LIGHT_BULB_ROWS * CORNER_LIGHT_BULB_COLUMNS }, (_, bulbIndex) => {
                    const row = Math.floor(bulbIndex / CORNER_LIGHT_BULB_COLUMNS);
                    const column = bulbIndex % CORNER_LIGHT_BULB_COLUMNS;
                    const bulbX =
                      ((column / (CORNER_LIGHT_BULB_COLUMNS - 1)) * 2 - 1) * CORNER_LIGHT_PANEL_WIDTH * 0.32;
                    const bulbY =
                      (1 - (row / (CORNER_LIGHT_BULB_ROWS - 1)) * 2) * CORNER_LIGHT_PANEL_HEIGHT * 0.3;
                    return (
                      <mesh
                        key={`bulb-${side}-${row}-${column}`}
                        position={[bulbX, bulbY, CORNER_LIGHT_PANEL_DEPTH * 0.58]}
                        castShadow
                      >
                        <sphereGeometry args={[CORNER_LIGHT_BULB_RADIUS, 10, 10]} />
                        <meshStandardMaterial
                          color="#ffe7bc"
                          emissive="#ffc97c"
                          emissiveIntensity={props.active ? 0.48 : 0.03}
                          metalness={0.15}
                          roughness={0.3}
                        />
                      </mesh>
                    );
                  })}
                </group>
              ))}
            </group>

            <pointLight
              position={[corner.x, cornerLightBaseY + CORNER_LIGHT_POST_HEIGHT + 0.02, corner.z]}
              intensity={props.active ? 4.9 : 0}
              distance={3.2}
              decay={2}
              color="#ffd59c"
            />
          </group>
        );
      })}
    </>
  );
}
