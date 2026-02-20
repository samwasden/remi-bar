import { FOOSBALL_TABLE_POSITION } from './constants';
import { FoosballCornerLights } from './FoosballCornerLights';
import { FoosballFieldMarkings } from './FoosballFieldMarkings';
import { FoosballGoalsVisual } from './FoosballGoalsVisual';
import { FoosballRodsVisual } from './FoosballRodsVisual';
import { FoosballTableWalls } from './FoosballTableWalls';
import type { SnapshotPayload, Team } from './types';

const IDLE_SNAPSHOT: Pick<SnapshotPayload, 'ball' | 'rods'> = {
  ball: {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
  },
  rods: [
    { rodId: 'home_goalie', team: 'home', z: -1, slide: 0, spin: 0 },
    { rodId: 'home_defense', team: 'home', z: -0.66, slide: 0, spin: 0 },
    { rodId: 'home_midfield', team: 'home', z: -0.18, slide: 0, spin: 0 },
    { rodId: 'home_striker', team: 'home', z: 0.46, slide: 0, spin: 0 },
    { rodId: 'away_goalie', team: 'away', z: 1, slide: 0, spin: 0 },
    { rodId: 'away_defense', team: 'away', z: 0.66, slide: 0, spin: 0 },
    { rodId: 'away_midfield', team: 'away', z: 0.18, slide: 0, spin: 0 },
    { rodId: 'away_striker', team: 'away', z: -0.46, slide: 0, spin: 0 },
  ],
};

export function FoosballMatchVisual(props: {
  snapshot: SnapshotPayload | null;
  localTeam: Team | null;
  matchCameraActive: boolean;
}) {
  const snapshot = props.snapshot ?? IDLE_SNAPSHOT;
  const tableRotationY = props.localTeam === 'home' ? Math.PI : 0;

  return (
    <group
      position={[FOOSBALL_TABLE_POSITION.x, 0, FOOSBALL_TABLE_POSITION.z]}
      rotation={[0, tableRotationY, 0]}
    >
      <group position={[-FOOSBALL_TABLE_POSITION.x, 0, -FOOSBALL_TABLE_POSITION.z]}>
        <FoosballFieldMarkings />
        <FoosballTableWalls />
        <FoosballGoalsVisual />
        <FoosballRodsVisual snapshot={snapshot} localTeam={props.localTeam} />
        <FoosballCornerLights active={props.matchCameraActive} />
      </group>
    </group>
  );
}
