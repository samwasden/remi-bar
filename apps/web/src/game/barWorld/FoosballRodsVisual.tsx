import {
  BALL_RADIUS_VISUAL,
  BALL_Y_OFFSET,
  FIGURE_DEPTH,
  FIGURE_HEIGHT,
  FIGURE_WIDTH,
  FIGURE_Y_OFFSET,
  PLAYFIELD_HALF_WIDTH_WORLD,
  PLAYFIELD_Y,
  ROD_FIGURE_OFFSETS,
  ROD_HANDLE_INSET,
  ROD_HANDLE_LENGTH,
  ROD_HANDLE_RADIUS,
  ROD_OVERHANG,
  ROD_RADIUS,
  ROD_Y_OFFSET,
} from './constants';
import type { Team } from './types';
import { simToWorldX, simToWorldZ } from './utils';

type FoosballRodsAndBallSnapshot = {
  rods: Array<{
    rodId: string;
    team: 'home' | 'away';
    z: number;
    slide: number;
    spin: number;
  }>;
  ball: {
    x: number;
    z: number;
  };
};

export function FoosballRodsVisual(props: {
  snapshot: FoosballRodsAndBallSnapshot;
  localTeam: Team | null;
}) {
  return (
    <>
      {props.snapshot.rods.map((rod) => {
        const rodX = simToWorldX(rod.slide);
        const rodZ = simToWorldZ(rod.z);
        const rodY = PLAYFIELD_Y + ROD_Y_OFFSET;
        const isLocalTeamRod = props.localTeam !== null && rod.team === props.localTeam;
        const figureOffsets = ROD_FIGURE_OFFSETS[rod.rodId] ?? [];
        const figurePivotY = FIGURE_Y_OFFSET - ROD_Y_OFFSET;
        const rodLength = PLAYFIELD_HALF_WIDTH_WORLD * 2 + ROD_OVERHANG;

        return (
          <group key={rod.rodId} position={[rodX, rodY, rodZ]}>
            <mesh rotation={[0, 0, Math.PI * 0.5]} castShadow>
              <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, rodLength, 24]} />
              <meshStandardMaterial
                color={isLocalTeamRod ? '#f2be74' : '#5a4128'}
                emissive={isLocalTeamRod ? '#8f4f10' : '#1a1108'}
                emissiveIntensity={isLocalTeamRod ? 0.24 : 0.05}
                metalness={0.35}
                roughness={0.4}
              />
            </mesh>

            <group rotation={[rod.spin, 0, 0]}>
              <mesh
                position={[rodLength * 0.5 - ROD_HANDLE_LENGTH * 0.5 - ROD_HANDLE_INSET, 0, 0]}
                rotation={[0, 0, Math.PI * 0.5]}
                castShadow
              >
                <cylinderGeometry args={[ROD_HANDLE_RADIUS, ROD_HANDLE_RADIUS, ROD_HANDLE_LENGTH, 20]} />
                <meshStandardMaterial
                  color={isLocalTeamRod ? '#d19950' : '#4b3522'}
                  emissive={isLocalTeamRod ? '#7d470f' : '#1a1108'}
                  emissiveIntensity={isLocalTeamRod ? 0.14 : 0.03}
                  metalness={0.16}
                  roughness={0.62}
                />
              </mesh>
              <mesh
                position={[-rodLength * 0.5 + ROD_HANDLE_LENGTH * 0.5 + ROD_HANDLE_INSET, 0, 0]}
                rotation={[0, 0, Math.PI * 0.5]}
                castShadow
              >
                <cylinderGeometry args={[ROD_HANDLE_RADIUS, ROD_HANDLE_RADIUS, ROD_HANDLE_LENGTH, 20]} />
                <meshStandardMaterial
                  color={isLocalTeamRod ? '#d19950' : '#4b3522'}
                  emissive={isLocalTeamRod ? '#7d470f' : '#1a1108'}
                  emissiveIntensity={isLocalTeamRod ? 0.14 : 0.03}
                  metalness={0.16}
                  roughness={0.62}
                />
              </mesh>

              {figureOffsets.map((offset) => {
                const figureX = simToWorldX(rod.slide + offset);
                return (
                  <group key={`${rod.rodId}-${offset}`} position={[figureX - rodX, figurePivotY, 0]}>
                    <mesh castShadow>
                      <boxGeometry args={[FIGURE_WIDTH, FIGURE_HEIGHT, FIGURE_DEPTH]} />
                      <meshStandardMaterial
                        color={rod.team === 'home' ? '#ffbf78' : '#77baf7'}
                        emissive={isLocalTeamRod ? '#4d2805' : '#091723'}
                        emissiveIntensity={isLocalTeamRod ? 0.22 : 0.08}
                        roughness={0.5}
                      />
                    </mesh>
                    <mesh position={[0, -FIGURE_HEIGHT * 0.42, FIGURE_DEPTH * 0.32]} castShadow>
                      <boxGeometry args={[FIGURE_WIDTH * 0.72, FIGURE_HEIGHT * 0.24, FIGURE_DEPTH * 0.78]} />
                      <meshStandardMaterial
                        color={rod.team === 'home' ? '#f5b468' : '#67aee8'}
                        emissive={isLocalTeamRod ? '#4d2805' : '#091723'}
                        emissiveIntensity={isLocalTeamRod ? 0.18 : 0.06}
                        roughness={0.58}
                      />
                    </mesh>
                  </group>
                );
              })}
            </group>
          </group>
        );
      })}

      <mesh
        position={[
          simToWorldX(props.snapshot.ball.x),
          PLAYFIELD_Y + BALL_Y_OFFSET,
          simToWorldZ(props.snapshot.ball.z),
        ]}
        castShadow
      >
        <sphereGeometry args={[BALL_RADIUS_VISUAL, 20, 20]} />
        <meshStandardMaterial color="#f6f6f6" metalness={0.3} roughness={0.25} />
      </mesh>
    </>
  );
}
