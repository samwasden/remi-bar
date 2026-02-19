import { DoubleSide } from 'three';

import {
  FOOSBALL_TABLE_POSITION,
  GOAL_DEPTH,
  GOAL_FRAME_THICKNESS,
  GOAL_HEIGHT,
  GOAL_NET_COLUMNS,
  GOAL_NET_DEPTH_COLUMNS,
  GOAL_NET_LINE_THICKNESS,
  GOAL_NET_ROWS,
  GOAL_OPENING_HALF_WORLD,
  PLAYFIELD_HALF_LENGTH_WORLD,
  PLAYFIELD_Y,
} from './constants';

export function FoosballGoalsVisual() {
  return (
    <>
      {([-1, 1] as const).map((direction) => {
        const goalLineInteriorZ = FOOSBALL_TABLE_POSITION.z + direction * PLAYFIELD_HALF_LENGTH_WORLD;
        const mouthZ = goalLineInteriorZ + direction * GOAL_FRAME_THICKNESS * 0.5;
        const backZ = mouthZ + direction * (GOAL_DEPTH - GOAL_FRAME_THICKNESS);
        const goalCenterZ = (mouthZ + backZ) * 0.5;
        const goalCenterY = PLAYFIELD_Y + GOAL_HEIGHT * 0.5;
        const leftX = FOOSBALL_TABLE_POSITION.x - GOAL_OPENING_HALF_WORLD;
        const rightX = FOOSBALL_TABLE_POSITION.x + GOAL_OPENING_HALF_WORLD;
        const goalDepthSpan = Math.abs(backZ - mouthZ);
        const targetCellSize = GOAL_HEIGHT / GOAL_NET_ROWS;
        const backNetColumns = Math.max(GOAL_NET_COLUMNS, Math.round((GOAL_OPENING_HALF_WORLD * 2) / targetCellSize));
        const sideNetColumns = Math.max(GOAL_NET_DEPTH_COLUMNS, Math.round(goalDepthSpan / targetCellSize));
        const topY = PLAYFIELD_Y + GOAL_HEIGHT;

        return (
          <group key={`goal-net-${direction}`}>
            {[
              <mesh key="mouth-left" position={[leftX, goalCenterY, mouthZ]} castShadow><boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} /><meshStandardMaterial color="#d0d0c0" metalness={0.16} roughness={0.48} /></mesh>,
              <mesh key="mouth-right" position={[rightX, goalCenterY, mouthZ]} castShadow><boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} /><meshStandardMaterial color="#d0d0c0" metalness={0.16} roughness={0.48} /></mesh>,
              <mesh key="mouth-top" position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + GOAL_HEIGHT - GOAL_FRAME_THICKNESS * 0.5, mouthZ]} castShadow><boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2 + GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS]} /><meshStandardMaterial color="#d0d0c0" metalness={0.16} roughness={0.48} /></mesh>,
              <mesh key="back-left" position={[leftX, goalCenterY, backZ]} castShadow><boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} /><meshStandardMaterial color="#b8b8aa" metalness={0.12} roughness={0.6} /></mesh>,
              <mesh key="back-right" position={[rightX, goalCenterY, backZ]} castShadow><boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} /><meshStandardMaterial color="#b8b8aa" metalness={0.12} roughness={0.6} /></mesh>,
              <mesh key="back-top" position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + GOAL_HEIGHT - GOAL_FRAME_THICKNESS * 0.5, backZ]} castShadow><boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2 + GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS]} /><meshStandardMaterial color="#b8b8aa" metalness={0.12} roughness={0.6} /></mesh>,
              <mesh key="back-bottom" position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + GOAL_FRAME_THICKNESS * 0.5, backZ]}><boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2 + GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS]} /><meshStandardMaterial color="#b8b8aa" metalness={0.1} roughness={0.62} /></mesh>,
            ]}

            <mesh position={[FOOSBALL_TABLE_POSITION.x, goalCenterY, backZ]}>
              <planeGeometry args={[GOAL_OPENING_HALF_WORLD * 2, GOAL_HEIGHT]} />
              <meshStandardMaterial color="#ddd8c8" transparent opacity={0.1} side={DoubleSide} roughness={0.8} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x, topY, goalCenterZ]} rotation={[-Math.PI * 0.5, 0, 0]}>
              <planeGeometry args={[GOAL_OPENING_HALF_WORLD * 2, goalDepthSpan]} />
              <meshStandardMaterial color="#ddd8c8" transparent opacity={0.08} side={DoubleSide} roughness={0.8} />
            </mesh>
            <mesh position={[leftX, goalCenterY, goalCenterZ]} rotation={[0, Math.PI * 0.5, 0]}>
              <planeGeometry args={[goalDepthSpan, GOAL_HEIGHT]} />
              <meshStandardMaterial color="#ddd8c8" transparent opacity={0.08} side={DoubleSide} roughness={0.8} />
            </mesh>
            <mesh position={[rightX, goalCenterY, goalCenterZ]} rotation={[0, Math.PI * 0.5, 0]}>
              <planeGeometry args={[goalDepthSpan, GOAL_HEIGHT]} />
              <meshStandardMaterial color="#ddd8c8" transparent opacity={0.08} side={DoubleSide} roughness={0.8} />
            </mesh>

            {Array.from({ length: backNetColumns + 1 }, (_, column) => {
              const x = leftX + (column / backNetColumns) * (rightX - leftX);
              return (
                <mesh key={`goal-v-${direction}-${column}`} position={[x, goalCenterY, backZ]}>
                  <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_HEIGHT, GOAL_NET_LINE_THICKNESS]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}
            {Array.from({ length: GOAL_NET_ROWS + 1 }, (_, row) => {
              const y = PLAYFIELD_Y + (row / GOAL_NET_ROWS) * GOAL_HEIGHT;
              return (
                <mesh key={`goal-h-${direction}-${row}`} position={[FOOSBALL_TABLE_POSITION.x, y, backZ]}>
                  <boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2, GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}

            {([-1, 1] as const).map((side) => {
              const sideX = FOOSBALL_TABLE_POSITION.x + side * GOAL_OPENING_HALF_WORLD;
              return (
                <group key={`goal-side-net-${direction}-${side}`}>
                  {Array.from({ length: sideNetColumns + 1 }, (_, column) => {
                    const z = mouthZ + direction * (column / sideNetColumns) * goalDepthSpan;
                    return (
                      <mesh key={`goal-side-v-${direction}-${side}-${column}`} position={[sideX, goalCenterY, z]}>
                        <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_HEIGHT, GOAL_NET_LINE_THICKNESS]} />
                        <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                      </mesh>
                    );
                  })}
                  {Array.from({ length: GOAL_NET_ROWS + 1 }, (_, row) => {
                    const y = PLAYFIELD_Y + (row / GOAL_NET_ROWS) * GOAL_HEIGHT;
                    return (
                      <mesh key={`goal-side-h-${direction}-${side}-${row}`} position={[sideX, y, goalCenterZ]}>
                        <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS, goalDepthSpan]} />
                        <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                      </mesh>
                    );
                  })}
                </group>
              );
            })}

            {Array.from({ length: backNetColumns + 1 }, (_, column) => {
              const x = leftX + (column / backNetColumns) * (rightX - leftX);
              return (
                <mesh key={`goal-top-v-${direction}-${column}`} position={[x, topY, goalCenterZ]}>
                  <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS, goalDepthSpan]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}
            {Array.from({ length: sideNetColumns + 1 }, (_, row) => {
              const z = mouthZ + direction * (row / sideNetColumns) * goalDepthSpan;
              return (
                <mesh key={`goal-top-h-${direction}-${row}`} position={[FOOSBALL_TABLE_POSITION.x, topY, z]}>
                  <boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2, GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </>
  );
}
