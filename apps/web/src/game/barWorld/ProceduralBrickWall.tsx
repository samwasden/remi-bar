import { useEffect, useMemo, useRef } from 'react';
import { Color, Matrix4, type InstancedMesh as ThreeInstancedMesh } from 'three';

interface BrickTransform {
  position: [number, number, number];
  scale: [number, number, number];
  colorHex: number;
}

export interface ProceduralBrickWallProps {
  position: [number, number, number];
  width: number;
  height: number;
  thickness: number;
  axis: 'x' | 'z';
  courseCount?: number;
  faces?: 'single' | 'both';
  outwardNormal?: -1 | 1;
}

function seededUnit(seed: number): number {
  const value = Math.sin(seed * 183.113 + 11.17) * 43758.5453;
  return value - Math.floor(value);
}

function buildFaceTransforms(
  props: Pick<ProceduralBrickWallProps, 'axis' | 'courseCount' | 'height' | 'thickness' | 'width'>,
  normal: -1 | 1,
): BrickTransform[] {
  const courseCount = Math.max(1, Math.round(props.courseCount ?? 16));
  const mortarThickness = 0.018;
  const courseHeight = Math.max(0.08, (props.height - mortarThickness * (courseCount + 1)) / courseCount);
  const targetBrickWidth = courseHeight * 2.35;
  const brickColumns = Math.max(
    1,
    Math.floor((props.width + mortarThickness) / (targetBrickWidth + mortarThickness)),
  );
  const brickWidth = Math.max(0.16, (props.width - mortarThickness * (brickColumns + 1)) / brickColumns);
  const brickDepthBase = Math.min(0.125, props.thickness * 0.38);
  const minSpan = -props.width * 0.5 + mortarThickness;
  const maxSpan = props.width * 0.5 - mortarThickness;
  const wallFaceHalf = props.thickness * 0.5;
  const transforms: BrickTransform[] = [];

  for (let row = 0; row < courseCount; row += 1) {
    const rowYBase =
      -props.height * 0.5 +
      mortarThickness +
      courseHeight * 0.5 +
      row * (courseHeight + mortarThickness);
    const rowShift = row % 2 === 1 ? (brickWidth + mortarThickness) * 0.5 : 0;
    const maxColumnCount = brickColumns + 2;

    for (let column = -1; column <= maxColumnCount; column += 1) {
      const nominalCenterX =
        -props.width * 0.5 +
        mortarThickness +
        brickWidth * 0.5 +
        column * (brickWidth + mortarThickness) +
        rowShift;
      const nominalLeft = nominalCenterX - brickWidth * 0.5;
      const nominalRight = nominalCenterX + brickWidth * 0.5;
      if (nominalRight <= minSpan || nominalLeft >= maxSpan) {
        continue;
      }

      const left = Math.max(nominalLeft, minSpan);
      const right = Math.min(nominalRight, maxSpan);
      const clampedWidth = right - left;
      if (clampedWidth < 0.1) {
        continue;
      }

      const seedBase = row * 409 + column * 37 + (normal > 0 ? 1 : 2) * 71;
      const depthScale = 0.92 + seededUnit(seedBase + 1) * 0.2;
      const brickDepth = brickDepthBase * depthScale;
      const protrusion = 0.006 + seededUnit(seedBase + 2) * 0.014;
      const verticalJitter = (seededUnit(seedBase + 3) - 0.5) * 0.008;
      const brickFaceOffset = wallFaceHalf - brickDepth * 0.5 + protrusion;
      const hue = 0.03 + (seededUnit(seedBase + 4) - 0.5) * 0.018;
      const saturation = 0.5 + seededUnit(seedBase + 5) * 0.16;
      const lightness = 0.18 + seededUnit(seedBase + 6) * 0.12;
      const brickColorHex = new Color().setHSL(hue, saturation, lightness).getHex();
      const centerX = (left + right) * 0.5;
      const centerY = rowYBase + verticalJitter;

      if (props.axis === 'x') {
        transforms.push({
          position: [centerX, centerY, normal * brickFaceOffset],
          scale: [clampedWidth, courseHeight, brickDepth],
          colorHex: brickColorHex,
        });
      } else {
        transforms.push({
          position: [normal * brickFaceOffset, centerY, centerX],
          scale: [brickDepth, courseHeight, clampedWidth],
          colorHex: brickColorHex,
        });
      }
    }
  }

  return transforms;
}

function applyTransforms(mesh: ThreeInstancedMesh | null, transforms: BrickTransform[]): void {
  if (mesh === null) {
    return;
  }

  const matrix = new Matrix4();
  const color = new Color();
  transforms.forEach((transform, index) => {
    matrix.makeScale(transform.scale[0], transform.scale[1], transform.scale[2]);
    matrix.setPosition(transform.position[0], transform.position[1], transform.position[2]);
    mesh.setMatrixAt(index, matrix);
    color.setHex(transform.colorHex);
    mesh.setColorAt(index, color);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor !== null) {
    mesh.instanceColor.needsUpdate = true;
  }
}

export function ProceduralBrickWall(props: ProceduralBrickWallProps) {
  const firstFaceRef = useRef<ThreeInstancedMesh | null>(null);
  const secondFaceRef = useRef<ThreeInstancedMesh | null>(null);
  const faces = props.faces ?? 'both';
  const outwardNormal = props.outwardNormal ?? 1;
  const normals: ReadonlyArray<-1 | 1> = faces === 'both' ? [-1, 1] : [outwardNormal];

  const transformsByFace = useMemo(() => {
    return normals.map((normal) =>
      buildFaceTransforms(
        {
          axis: props.axis,
          courseCount: props.courseCount,
          height: props.height,
          thickness: props.thickness,
          width: props.width,
        },
        normal,
      ),
    );
  }, [normals, props.axis, props.courseCount, props.height, props.thickness, props.width]);

  const firstFaceTransforms = transformsByFace[0] ?? [];
  const secondFaceTransforms = transformsByFace[1] ?? [];

  useEffect(() => {
    applyTransforms(firstFaceRef.current, firstFaceTransforms);
    applyTransforms(secondFaceRef.current, secondFaceTransforms);
  }, [firstFaceTransforms, secondFaceTransforms]);

  return (
    <group position={props.position}>
      <mesh castShadow receiveShadow>
        {props.axis === 'x' ? (
          <boxGeometry args={[props.width, props.height, props.thickness]} />
        ) : (
          <boxGeometry args={[props.thickness, props.height, props.width]} />
        )}
        <meshStandardMaterial color="#cfbaa6" roughness={0.96} metalness={0.01} />
      </mesh>

      {firstFaceTransforms.length > 0 ? (
        <instancedMesh
          ref={firstFaceRef}
          args={[undefined, undefined, firstFaceTransforms.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial vertexColors color="#7a3f2e" roughness={0.86} metalness={0.03} />
        </instancedMesh>
      ) : null}

      {secondFaceTransforms.length > 0 ? (
        <instancedMesh
          ref={secondFaceRef}
          args={[undefined, undefined, secondFaceTransforms.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial vertexColors color="#7a3f2e" roughness={0.86} metalness={0.03} />
        </instancedMesh>
      ) : null}
    </group>
  );
}
