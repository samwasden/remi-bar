import { useEffect, useMemo } from 'react';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

import {
  CHECKER_COLUMNS,
  CHECKER_ROWS,
  FIELD_LINE_WIDTH,
  FOOSBALL_TABLE_POSITION,
  PLAYFIELD_HALF_LENGTH_WORLD,
  PLAYFIELD_HALF_WIDTH_WORLD,
  PLAYFIELD_Y,
} from './constants';

export function FoosballFieldMarkings() {
  const lineHeight = 0.003;
  const lineY = PLAYFIELD_Y + 0.006;
  const fieldInset = FIELD_LINE_WIDTH * 1.4;
  const fieldMinX = FOOSBALL_TABLE_POSITION.x - PLAYFIELD_HALF_WIDTH_WORLD + fieldInset;
  const fieldMaxX = FOOSBALL_TABLE_POSITION.x + PLAYFIELD_HALF_WIDTH_WORLD - fieldInset;
  const fieldMinZ = FOOSBALL_TABLE_POSITION.z - PLAYFIELD_HALF_LENGTH_WORLD + fieldInset;
  const fieldMaxZ = FOOSBALL_TABLE_POSITION.z + PLAYFIELD_HALF_LENGTH_WORLD - fieldInset;
  const fieldSpanX = fieldMaxX - fieldMinX;
  const fieldSpanZ = fieldMaxZ - fieldMinZ;
  const centerCircleRadius = PLAYFIELD_HALF_WIDTH_WORLD * 0.27;
  const penaltyDepth = PLAYFIELD_HALF_LENGTH_WORLD * 0.34;
  const penaltyHalfWidth = PLAYFIELD_HALF_WIDTH_WORLD * 0.58;
  const goalBoxDepth = PLAYFIELD_HALF_LENGTH_WORLD * 0.17;
  const goalBoxHalfWidth = PLAYFIELD_HALF_WIDTH_WORLD * 0.3;
  const penaltySpotOffset = PLAYFIELD_HALF_LENGTH_WORLD * 0.23;

  const checkerTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (context !== null) {
      context.fillStyle = '#4aa866';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#68c383';
      context.fillRect(0, 0, canvas.width * 0.5, canvas.height * 0.5);
      context.fillRect(canvas.width * 0.5, canvas.height * 0.5, canvas.width * 0.5, canvas.height * 0.5);
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(CHECKER_COLUMNS * 0.5, CHECKER_ROWS * 0.5);
    texture.needsUpdate = true;
    return texture;
  }, []);

  useEffect(() => {
    return () => {
      checkerTexture.dispose();
    };
  }, [checkerTexture]);

  return (
    <>
      <mesh
        position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + 0.001, FOOSBALL_TABLE_POSITION.z]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[PLAYFIELD_HALF_WIDTH_WORLD * 2, PLAYFIELD_HALF_LENGTH_WORLD * 2]} />
        <meshStandardMaterial color="#5bb876" map={checkerTexture} roughness={0.6} metalness={0.04} />
      </mesh>

      {[
        <mesh key="top" position={[FOOSBALL_TABLE_POSITION.x, lineY, fieldMinZ]}>
          <boxGeometry args={[fieldSpanX, lineHeight, FIELD_LINE_WIDTH]} />
          <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
        </mesh>,
        <mesh key="bottom" position={[FOOSBALL_TABLE_POSITION.x, lineY, fieldMaxZ]}>
          <boxGeometry args={[fieldSpanX, lineHeight, FIELD_LINE_WIDTH]} />
          <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
        </mesh>,
        <mesh key="left" position={[fieldMinX, lineY, FOOSBALL_TABLE_POSITION.z]}>
          <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, fieldSpanZ]} />
          <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
        </mesh>,
        <mesh key="right" position={[fieldMaxX, lineY, FOOSBALL_TABLE_POSITION.z]}>
          <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, fieldSpanZ]} />
          <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
        </mesh>,
        <mesh key="center-line" position={[FOOSBALL_TABLE_POSITION.x, lineY, FOOSBALL_TABLE_POSITION.z]}>
          <boxGeometry args={[fieldSpanX, lineHeight, FIELD_LINE_WIDTH]} />
          <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
        </mesh>,
      ]}

      <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, FOOSBALL_TABLE_POSITION.z]} rotation={[-Math.PI * 0.5, 0, 0]}>
        <ringGeometry args={[centerCircleRadius - FIELD_LINE_WIDTH * 0.5, centerCircleRadius + FIELD_LINE_WIDTH * 0.5, 64]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY + lineHeight * 0.5, FOOSBALL_TABLE_POSITION.z]}>
        <cylinderGeometry args={[FIELD_LINE_WIDTH * 0.55, FIELD_LINE_WIDTH * 0.55, lineHeight, 18]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>

      {([-1, 1] as const).map((direction) => {
        const goalLineZ = FOOSBALL_TABLE_POSITION.z + direction * (PLAYFIELD_HALF_LENGTH_WORLD - fieldInset);
        const penaltyFrontZ = goalLineZ - direction * penaltyDepth;
        const goalBoxFrontZ = goalLineZ - direction * goalBoxDepth;
        const penaltySpanZ = Math.abs(goalLineZ - penaltyFrontZ);
        const goalBoxSpanZ = Math.abs(goalLineZ - goalBoxFrontZ);
        const penaltySideCenterZ = (goalLineZ + penaltyFrontZ) * 0.5;
        const goalBoxSideCenterZ = (goalLineZ + goalBoxFrontZ) * 0.5;
        const penaltySpotZ = goalLineZ - direction * penaltySpotOffset;

        return (
          <group key={`field-markings-${direction}`}>
            <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, penaltyFrontZ]}>
              <boxGeometry args={[penaltyHalfWidth * 2, lineHeight, FIELD_LINE_WIDTH]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x - penaltyHalfWidth, lineY, penaltySideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, penaltySpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x + penaltyHalfWidth, lineY, penaltySideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, penaltySpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, goalBoxFrontZ]}>
              <boxGeometry args={[goalBoxHalfWidth * 2, lineHeight, FIELD_LINE_WIDTH]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x - goalBoxHalfWidth, lineY, goalBoxSideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, goalBoxSpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x + goalBoxHalfWidth, lineY, goalBoxSideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, goalBoxSpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY + lineHeight * 0.5, penaltySpotZ]}>
              <cylinderGeometry args={[FIELD_LINE_WIDTH * 0.48, FIELD_LINE_WIDTH * 0.48, lineHeight, 16]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
