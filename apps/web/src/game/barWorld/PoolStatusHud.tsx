import { useEffect, useMemo } from 'react';
import { FontLoader, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import helvetikerRegular from 'three/examples/fonts/helvetiker_regular.typeface.json';

import { POOL_HUD_POSITION } from './constants';
import type { PoolSnapshotPayload } from './types';
import { toDigitalName } from './utils';

type TextAlign = 'left' | 'center' | 'right';

function createLabelGeometry(
  font: ReturnType<FontLoader['parse']>,
  text: string,
  size: number,
  align: TextAlign,
): TextGeometry {
  const geometry = new TextGeometry(text, {
    font,
    size,
    depth: 0.009,
    curveSegments: 8,
    bevelEnabled: false,
  });
  geometry.computeBoundingBox();

  const bounds = geometry.boundingBox;
  if (bounds !== null) {
    const width = bounds.max.x - bounds.min.x;
    const offsetX = align === 'left' ? 0 : align === 'right' ? -width : -width * 0.5;
    const centerY = -(bounds.min.y + bounds.max.y) * 0.5;
    geometry.translate(offsetX, centerY, 0);
  }

  return geometry;
}

function groupLabel(group: 'solids' | 'stripes' | null): string {
  if (group === null) {
    return 'OPEN';
  }
  return group === 'solids' ? 'SOLIDS' : 'STRIPES';
}

function remainingForTeam(snapshot: PoolSnapshotPayload, team: 'home' | 'away'): number | null {
  const group = snapshot.groups[team];
  if (group === null) {
    return null;
  }

  const targetKind = group === 'solids' ? 'solid' : 'stripe';
  return snapshot.balls.filter((ball) => !ball.pocketed && ball.kind === targetKind).length;
}

function HudLabel(props: {
  font: ReturnType<FontLoader['parse']>;
  text: string;
  size: number;
  align: TextAlign;
  position: [number, number, number];
  color: string;
  emissive: string;
  emissiveIntensity: number;
}) {
  const geometry = useMemo(
    () => createLabelGeometry(props.font, props.text, props.size, props.align),
    [props.align, props.font, props.size, props.text],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh geometry={geometry} position={props.position}>
      <meshStandardMaterial
        color={props.color}
        emissive={props.emissive}
        emissiveIntensity={props.emissiveIntensity}
        roughness={0.35}
        metalness={0.1}
      />
    </mesh>
  );
}

export function PoolStatusHud(props: {
  snapshot: PoolSnapshotPayload | null;
  matchCameraActive: boolean;
  homePlayerName: string;
  awayPlayerName: string;
}) {
  const font = useMemo(() => new FontLoader().parse(helvetikerRegular as FontData), []);

  if (!props.matchCameraActive || props.snapshot === null) {
    return null;
  }

  const homeLabel = toDigitalName(props.homePlayerName, 'HOME');
  const awayLabel = toDigitalName(props.awayPlayerName, 'AWAY');
  const homeGroup = groupLabel(props.snapshot.groups.home);
  const awayGroup = groupLabel(props.snapshot.groups.away);
  const homeRemaining = remainingForTeam(props.snapshot, 'home');
  const awayRemaining = remainingForTeam(props.snapshot, 'away');
  const turnLabel = props.snapshot.currentTurn === 'home' ? homeLabel : awayLabel;

  return (
    <group position={[POOL_HUD_POSITION.x, POOL_HUD_POSITION.y, POOL_HUD_POSITION.z]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.52, 0.58, 0.09]} />
        <meshStandardMaterial color="#121212" emissive="#161616" emissiveIntensity={0.2} roughness={0.46} metalness={0.26} />
      </mesh>
      <mesh position={[0, 0, 0.047]}>
        <boxGeometry args={[1.34, 0.46, 0.01]} />
        <meshStandardMaterial color="#07140d" emissive="#0a2015" emissiveIntensity={0.34} roughness={0.58} />
      </mesh>

      <HudLabel
        font={font}
        text={`H ${homeLabel}`}
        size={0.066}
        align="left"
        position={[-0.58, 0.145, 0.055]}
        color="#a8ff85"
        emissive="#4eef6e"
        emissiveIntensity={0.7}
      />
      <HudLabel
        font={font}
        text={`GROUP ${homeGroup}`}
        size={0.045}
        align="left"
        position={[-0.58, 0.045, 0.055]}
        color="#85d9ff"
        emissive="#4fb4ff"
        emissiveIntensity={0.48}
      />
      <HudLabel
        font={font}
        text={`LEFT ${homeRemaining ?? '--'}`}
        size={0.045}
        align="left"
        position={[-0.58, -0.065, 0.055]}
        color="#85d9ff"
        emissive="#4fb4ff"
        emissiveIntensity={0.48}
      />

      <HudLabel
        font={font}
        text={`A ${awayLabel}`}
        size={0.066}
        align="right"
        position={[0.58, 0.145, 0.055]}
        color="#a8ff85"
        emissive="#4eef6e"
        emissiveIntensity={0.7}
      />
      <HudLabel
        font={font}
        text={`GROUP ${awayGroup}`}
        size={0.045}
        align="right"
        position={[0.58, 0.045, 0.055]}
        color="#85d9ff"
        emissive="#4fb4ff"
        emissiveIntensity={0.48}
      />
      <HudLabel
        font={font}
        text={`LEFT ${awayRemaining ?? '--'}`}
        size={0.045}
        align="right"
        position={[0.58, -0.065, 0.055]}
        color="#85d9ff"
        emissive="#4fb4ff"
        emissiveIntensity={0.48}
      />

      <HudLabel
        font={font}
        text={`TURN ${turnLabel}`}
        size={0.05}
        align="center"
        position={[0, -0.2, 0.056]}
        color="#f8e888"
        emissive="#f2cb5f"
        emissiveIntensity={0.56}
      />
    </group>
  );
}
