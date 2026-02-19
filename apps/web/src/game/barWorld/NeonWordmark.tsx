import { useEffect, useMemo } from 'react';
import { FontLoader, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import helvetikerRegular from 'three/examples/fonts/helvetiker_regular.typeface.json';

import { NEON_SIGN_POSITION } from './constants';

function centeredGeometry(
  font: ReturnType<FontLoader['parse']>,
  text: string,
  size: number,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
) {
  const geometry = new TextGeometry(text, {
    font,
    size,
    depth,
    curveSegments: 32,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelOffset: 0,
    bevelSegments: 8,
  });
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (bounds !== null) {
    geometry.translate(-(bounds.min.x + bounds.max.x) * 0.5, -(bounds.min.y + bounds.max.y) * 0.5, 0);
    return { geometry, width: bounds.max.x - bounds.min.x };
  }
  return { geometry, width: 0 };
}

export function NeonWordmark() {
  const [{ geometry: remiTextGeometry, width: remiWordWidth }, { geometry: barTextGeometry, width: barWordWidth }] = useMemo(() => {
    const font = new FontLoader().parse(helvetikerRegular as FontData);
    return [
      centeredGeometry(font, 'remi', 0.3, 0.045, 0.007, 0.004),
      centeredGeometry(font, 'BAR', 0.29, 0.04, 0.006, 0.003),
    ] as const;
  }, []);

  useEffect(() => {
    return () => {
      remiTextGeometry.dispose();
      barTextGeometry.dispose();
    };
  }, [barTextGeometry, remiTextGeometry]);

  const barWordScaleX = 0.88;
  const signWordGap = 0.16;
  const barWordEffectiveWidth = barWordWidth * barWordScaleX;
  const signWordTotalWidth = remiWordWidth + signWordGap + barWordEffectiveWidth;
  const remiWordCenterX = -signWordTotalWidth * 0.5 + remiWordWidth * 0.5;
  const barWordCenterX = signWordTotalWidth * 0.5 - barWordEffectiveWidth * 0.5;

  return (
    <>
      <group
        position={[NEON_SIGN_POSITION.x + remiWordCenterX, NEON_SIGN_POSITION.y - 0.02, NEON_SIGN_POSITION.z + 0.02]}
        renderOrder={40}
      >
        <mesh geometry={remiTextGeometry} castShadow>
          <meshStandardMaterial color="#f6f6f6" emissive="#ffffff" emissiveIntensity={1.45} roughness={0.22} metalness={0.06} />
        </mesh>
        <mesh geometry={remiTextGeometry} scale={[1.06, 1.06, 1.01]} position={[0, 0, -0.004]} renderOrder={39}>
          <meshBasicMaterial color="#ffffff" transparent opacity={0.24} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>

      <group
        position={[NEON_SIGN_POSITION.x + barWordCenterX, NEON_SIGN_POSITION.y - 0.02, NEON_SIGN_POSITION.z + 0.02]}
        scale={[barWordScaleX, 1, 1]}
        renderOrder={42}
      >
        <mesh geometry={barTextGeometry} castShadow>
          <meshStandardMaterial color="#ff7575" emissive="#ff2d2d" emissiveIntensity={1.55} roughness={0.2} metalness={0.05} />
        </mesh>
        <mesh geometry={barTextGeometry} scale={[1.08, 1.08, 1.01]} position={[0, 0, -0.004]} renderOrder={41}>
          <meshBasicMaterial color="#ff4d4d" transparent opacity={0.26} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}
