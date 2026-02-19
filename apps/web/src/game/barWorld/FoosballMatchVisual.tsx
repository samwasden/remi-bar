import { FOOSBALL_TABLE_POSITION } from './constants';
import { FoosballCornerLights } from './FoosballCornerLights';
import { FoosballFieldMarkings } from './FoosballFieldMarkings';
import { FoosballGoalsVisual } from './FoosballGoalsVisual';
import { FoosballRodsVisual } from './FoosballRodsVisual';
import { FoosballTableWalls } from './FoosballTableWalls';
import type { SnapshotPayload, Team } from './types';

export function FoosballMatchVisual(props: {
  snapshot: SnapshotPayload | null;
  localTeam: Team | null;
  matchCameraActive: boolean;
}) {
  if (props.snapshot === null) {
    return null;
  }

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
        <FoosballRodsVisual snapshot={props.snapshot} localTeam={props.localTeam} />
        <FoosballCornerLights active={props.matchCameraActive} />
      </group>
    </group>
  );
}
