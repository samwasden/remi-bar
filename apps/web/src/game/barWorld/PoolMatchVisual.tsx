import { DoubleSide } from 'three';

import {
  POOL_PLAYFIELD_Y,
  POOL_SIM_HALF_LENGTH,
  POOL_SIM_HALF_WIDTH,
  POOL_TABLE_HALF_LENGTH,
  POOL_TABLE_HALF_WIDTH,
  POOL_TABLE_POSITION,
} from './constants';
import type { PoolSnapshotPayload, Team } from './types';

const PREVIEW_BALLS = [
  { x: 0.0, z: 0.48, kind: 'cue', number: null },
  { x: 0.0, z: -0.36, kind: 'eight', number: 8 },
  { x: -0.045, z: -0.29, kind: 'solid', number: 1 },
  { x: 0.045, z: -0.29, kind: 'solid', number: 3 },
  { x: -0.09, z: -0.22, kind: 'solid', number: 2 },
  { x: 0.0, z: -0.22, kind: 'solid', number: 9 },
  { x: 0.09, z: -0.22, kind: 'solid', number: 4 },
] as const;

const FELT_HALF_WIDTH = POOL_TABLE_HALF_WIDTH - 0.08;
const FELT_HALF_LENGTH = POOL_TABLE_HALF_LENGTH - 0.08;
const VISUAL_BALL_RADIUS = 0.032;

function simToWorldX(x: number): number {
  return POOL_TABLE_POSITION.x + (x / POOL_SIM_HALF_WIDTH) * FELT_HALF_WIDTH;
}

function simToWorldZ(z: number): number {
  return POOL_TABLE_POSITION.z + (z / POOL_SIM_HALF_LENGTH) * FELT_HALF_LENGTH;
}

function ballColor(kind: 'cue' | 'solid' | 'stripe' | 'eight', number: number | null): string {
  if (kind === 'cue') {
    return '#f8f8f8';
  }
  if (kind === 'eight') {
    return '#131313';
  }

  const palette: Record<number, string> = {
    1: '#f1c40f',
    2: '#2e86de',
    3: '#c0392b',
    4: '#8e44ad',
    5: '#e67e22',
    6: '#2ecc71',
    7: '#8d4b2e',
    9: '#f1c40f',
    10: '#2e86de',
    11: '#c0392b',
    12: '#8e44ad',
    13: '#e67e22',
    14: '#2ecc71',
    15: '#8d4b2e',
  };

  return number !== null ? palette[number] ?? '#cccccc' : '#cccccc';
}

function PoolBall(props: {
  x: number;
  z: number;
  kind: 'cue' | 'solid' | 'stripe' | 'eight';
  number: number | null;
  ghost?: boolean;
}) {
  const color = ballColor(props.kind, props.number);
  const worldX = simToWorldX(props.x);
  const worldZ = simToWorldZ(props.z);
  const opacity = props.ghost === true ? 0.45 : 1;

  const isStripe = props.kind === 'stripe' || (props.kind === 'solid' && props.number !== null && props.number >= 9);

  return (
    <group position={[worldX, POOL_PLAYFIELD_Y + VISUAL_BALL_RADIUS, worldZ]}>
      <mesh castShadow>
        <sphereGeometry args={[VISUAL_BALL_RADIUS, 20, 20]} />
        <meshStandardMaterial
          color={isStripe ? '#fbfbfb' : color}
          roughness={0.24}
          metalness={0.08}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>

      {isStripe ? (
        <mesh rotation={[Math.PI * 0.5, 0, 0]}>
          <cylinderGeometry
            args={[VISUAL_BALL_RADIUS * 0.94, VISUAL_BALL_RADIUS * 0.94, VISUAL_BALL_RADIUS * 0.9, 24, 1, true]}
          />
          <meshStandardMaterial
            color={color}
            side={DoubleSide}
            roughness={0.24}
            metalness={0.06}
            transparent={opacity < 1}
            opacity={opacity}
          />
        </mesh>
      ) : null}
    </group>
  );
}

export function PoolMatchVisual(props: {
  snapshot: PoolSnapshotPayload | null;
  matchCameraActive: boolean;
  localTeam: Team | null;
  showPreview: boolean;
  aimAngle: number;
  shotPower: number;
  cueBallPlacement: { x: number; z: number };
  canPlaceCueBall: boolean;
}) {
  if (props.snapshot === null && !props.showPreview) {
    return null;
  }

  const cueBall = props.snapshot?.balls.find((ball) => ball.kind === 'cue') ?? null;
  const showAimGuide =
    props.matchCameraActive &&
    props.localTeam !== null &&
    props.snapshot !== null &&
    props.snapshot.phase === 'countdown' &&
    props.snapshot.currentTurn === props.localTeam;

  const aimOrigin =
    props.canPlaceCueBall || cueBall === null || cueBall.pocketed
      ? props.cueBallPlacement
      : { x: cueBall.x, z: cueBall.z };
  const aimLength = 0.5 + props.shotPower * 0.75;
  const aimDirection = {
    x: Math.cos(props.aimAngle),
    z: Math.sin(props.aimAngle),
  };
  const aimMid = {
    x: aimOrigin.x + aimDirection.x * aimLength * 0.5,
    z: aimOrigin.z + aimDirection.z * aimLength * 0.5,
  };

  const balls =
    props.snapshot === null
      ? PREVIEW_BALLS.map((ball, index) => ({ ballId: `preview-${index}`, ...ball, pocketed: false }))
      : props.snapshot.balls.filter((ball) => !ball.pocketed);

  return (
    <group>
      {balls.map((ball) => (
        <PoolBall key={ball.ballId} x={ball.x} z={ball.z} kind={ball.kind} number={ball.number} />
      ))}

      {props.canPlaceCueBall ? (
        <PoolBall
          x={props.cueBallPlacement.x}
          z={props.cueBallPlacement.z}
          kind="cue"
          number={null}
          ghost
        />
      ) : null}

      {showAimGuide ? (
        <mesh
          position={[simToWorldX(aimMid.x), POOL_PLAYFIELD_Y + VISUAL_BALL_RADIUS * 0.65, simToWorldZ(aimMid.z)]}
          rotation={[0, Math.atan2(aimDirection.x, aimDirection.z), 0]}
        >
          <boxGeometry args={[0.012, 0.008, (aimLength / POOL_SIM_HALF_LENGTH) * FELT_HALF_LENGTH * 2]} />
          <meshStandardMaterial color="#9bff7a" emissive="#5bff34" emissiveIntensity={0.72} roughness={0.42} />
        </mesh>
      ) : null}

      {showAimGuide ? (
        <mesh position={[simToWorldX(aimOrigin.x), POOL_PLAYFIELD_Y + VISUAL_BALL_RADIUS * 0.62, simToWorldZ(aimOrigin.z)]}>
          <sphereGeometry args={[VISUAL_BALL_RADIUS * 0.25, 16, 16]} />
          <meshStandardMaterial color="#a6ff8b" emissive="#67f340" emissiveIntensity={0.66} roughness={0.3} />
        </mesh>
      ) : null}
    </group>
  );
}
