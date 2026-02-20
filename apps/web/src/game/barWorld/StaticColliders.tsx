import { CuboidCollider, RigidBody } from '@react-three/rapier';

import {
  BACK_BAR_DEPTH,
  BACK_BAR_HEIGHT,
  BACK_BAR_POSITION,
  BACK_BAR_WIDTH,
  BACK_WALL_Z,
  BAR_COUNTER_DEPTH,
  BAR_COUNTER_HEIGHT,
  BAR_COUNTER_POSITION,
  BAR_COUNTER_WIDTH,
  FLOOR_HALF_SIZE,
  FOOSBALL_TABLE_POSITION,
  FRONT_DOOR_HEIGHT,
  FRONT_DOOR_WIDTH,
  FRONT_WALL_SIDE_WIDTH,
  FRONT_WALL_TOP_HEIGHT,
  FRONT_WALL_Z,
  GOAL_DEPTH,
  GOAL_FRAME_THICKNESS,
  GOAL_HEIGHT,
  GOAL_OPENING_HALF_WORLD,
  OUTSIDE_GROUND_CENTER_Z,
  OUTSIDE_GROUND_DEPTH,
  OUTSIDE_GROUND_WIDTH,
  PLAYFIELD_HALF_LENGTH_WORLD,
  PLAYFIELD_Y,
  POOL_TABLE_HALF_HEIGHT,
  POOL_TABLE_HALF_LENGTH,
  POOL_TABLE_HALF_WIDTH,
  POOL_TABLE_POSITION,
  ROOM_SIDE_WALL_SPAN_Z,
  ROOM_WALL_HEIGHT,
  ROOM_WALL_THICKNESS,
  ROOM_WALL_WIDTH,
  SIDE_WALL_X,
  TABLE_BODY_HALF_HEIGHT,
  TABLE_BODY_HALF_LENGTH,
  TABLE_BODY_HALF_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from './constants';

export function StaticColliders(props: { gameModeActive: boolean }) {
  const endWallSegmentWidth = TABLE_BODY_HALF_WIDTH - GOAL_OPENING_HALF_WORLD;
  const endWallSegmentCenterX = (TABLE_BODY_HALF_WIDTH + GOAL_OPENING_HALF_WORLD) * 0.5;
  const goalColliderDepth = GOAL_DEPTH - GOAL_FRAME_THICKNESS;
  const goalColliderCenterY = PLAYFIELD_Y + GOAL_HEIGHT * 0.5;
  const frontWallLeftCenterX = -FRONT_DOOR_WIDTH * 0.5 - FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallRightCenterX = FRONT_DOOR_WIDTH * 0.5 + FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallTopCenterY = FRONT_DOOR_HEIGHT + FRONT_WALL_TOP_HEIGHT * 0.5;

  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[FLOOR_HALF_SIZE, 0.2, FLOOR_HALF_SIZE]} position={[0, -0.2, 0]} />
      <CuboidCollider
        args={[OUTSIDE_GROUND_WIDTH * 0.5, 0.2, OUTSIDE_GROUND_DEPTH * 0.5]}
        position={[0, -0.2, OUTSIDE_GROUND_CENTER_Z]}
      />
      <CuboidCollider
        args={[ROOM_WALL_WIDTH * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[0, ROOM_WALL_HEIGHT * 0.5, BACK_WALL_Z]}
      />
      <CuboidCollider
        args={[FRONT_WALL_SIDE_WIDTH * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[frontWallLeftCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]}
      />
      <CuboidCollider
        args={[FRONT_WALL_SIDE_WIDTH * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[frontWallRightCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]}
      />
      <CuboidCollider
        args={[FRONT_DOOR_WIDTH * 0.5, FRONT_WALL_TOP_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[0, frontWallTopCenterY, FRONT_WALL_Z]}
      />
      <CuboidCollider
        args={[ROOM_WALL_THICKNESS * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_SIDE_WALL_SPAN_Z * 0.5]}
        position={[-SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]}
      />
      <CuboidCollider
        args={[ROOM_WALL_THICKNESS * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_SIDE_WALL_SPAN_Z * 0.5]}
        position={[SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]}
      />
      <CuboidCollider
        args={[TABLE_BODY_HALF_WIDTH, TABLE_BODY_HALF_HEIGHT, TABLE_BODY_HALF_LENGTH]}
        position={[FOOSBALL_TABLE_POSITION.x, FOOSBALL_TABLE_POSITION.y, FOOSBALL_TABLE_POSITION.z]}
      />
      <CuboidCollider
        args={[POOL_TABLE_HALF_WIDTH, POOL_TABLE_HALF_HEIGHT, POOL_TABLE_HALF_LENGTH]}
        position={[POOL_TABLE_POSITION.x, POOL_TABLE_POSITION.y, POOL_TABLE_POSITION.z]}
      />
      {!props.gameModeActive ? (
        <>
          <CuboidCollider
            args={[BAR_COUNTER_WIDTH * 0.5, BAR_COUNTER_HEIGHT * 0.5, BAR_COUNTER_DEPTH * 0.5]}
            position={[BAR_COUNTER_POSITION.x, BAR_COUNTER_POSITION.y, BAR_COUNTER_POSITION.z]}
          />
          <CuboidCollider
            args={[BACK_BAR_WIDTH * 0.5, BACK_BAR_HEIGHT * 0.5, BACK_BAR_DEPTH * 0.5]}
            position={[BACK_BAR_POSITION.x, BACK_BAR_POSITION.y, BACK_BAR_POSITION.z]}
          />
        </>
      ) : null}
      <CuboidCollider
        args={[WALL_THICKNESS * 0.5, WALL_HEIGHT * 0.5, TABLE_BODY_HALF_LENGTH]}
        position={[
          FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
      />
      <CuboidCollider
        args={[WALL_THICKNESS * 0.5, WALL_HEIGHT * 0.5, TABLE_BODY_HALF_LENGTH]}
        position={[
          FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
      />
      {([-1, 1] as const).flatMap((direction) => {
        const goalLineInteriorZ = FOOSBALL_TABLE_POSITION.z + direction * PLAYFIELD_HALF_LENGTH_WORLD;
        const mouthZ = goalLineInteriorZ + direction * GOAL_FRAME_THICKNESS * 0.5;
        const backZ = mouthZ + direction * goalColliderDepth;
        const goalCenterZ = (mouthZ + backZ) * 0.5;
        const leftX = FOOSBALL_TABLE_POSITION.x - GOAL_OPENING_HALF_WORLD;
        const rightX = FOOSBALL_TABLE_POSITION.x + GOAL_OPENING_HALF_WORLD;
        const endZ = FOOSBALL_TABLE_POSITION.z + direction * (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5);

        return [
          <CuboidCollider
            key={`end-left-${direction}`}
            args={[endWallSegmentWidth * 0.5, WALL_HEIGHT * 0.5, WALL_THICKNESS * 0.5]}
            position={[FOOSBALL_TABLE_POSITION.x - endWallSegmentCenterX, PLAYFIELD_Y + WALL_HEIGHT * 0.5, endZ]}
          />,
          <CuboidCollider
            key={`end-right-${direction}`}
            args={[endWallSegmentWidth * 0.5, WALL_HEIGHT * 0.5, WALL_THICKNESS * 0.5]}
            position={[FOOSBALL_TABLE_POSITION.x + endWallSegmentCenterX, PLAYFIELD_Y + WALL_HEIGHT * 0.5, endZ]}
          />,
          <CuboidCollider
            key={`goal-back-${direction}`}
            args={[GOAL_OPENING_HALF_WORLD, GOAL_HEIGHT * 0.5, GOAL_FRAME_THICKNESS * 0.5]}
            position={[FOOSBALL_TABLE_POSITION.x, goalColliderCenterY, backZ]}
          />,
          <CuboidCollider
            key={`goal-side-left-${direction}`}
            args={[GOAL_FRAME_THICKNESS * 0.5, GOAL_HEIGHT * 0.5, goalColliderDepth * 0.5]}
            position={[leftX, goalColliderCenterY, goalCenterZ]}
          />,
          <CuboidCollider
            key={`goal-side-right-${direction}`}
            args={[GOAL_FRAME_THICKNESS * 0.5, GOAL_HEIGHT * 0.5, goalColliderDepth * 0.5]}
            position={[rightX, goalColliderCenterY, goalCenterZ]}
          />,
        ];
      })}
    </RigidBody>
  );
}
