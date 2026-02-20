import { useEffect, useRef, useState } from 'react';

import type { PayloadFor, PoolSnapshotPayload } from '../network/gameSocketTypes';
import {
  POOL_BALL_RADIUS,
  POOL_SIM_HALF_LENGTH,
  POOL_SIM_HALF_WIDTH,
} from '../game/barWorld/constants';
import type { Team } from './appTypes';
import { isEditableTarget } from './appUtils';

const DEFAULT_AIM_ANGLE = -Math.PI * 0.5;
const DEFAULT_SHOT_POWER = 0.62;
const DEFAULT_CUE_BALL_PLACEMENT = { x: 0, z: 0.55 };
const ANGLE_STEP = 0.08;
const POWER_STEP = 0.05;
const CUE_PLACEMENT_STEP = 0.05;

type CueBallPlacement = { x: number; z: number };

interface UsePoolControlsOptions {
  roomId: string | null;
  localTeam: Team | null;
  activePlayerPresent: boolean;
  controlsEnabled: boolean;
  socketState: 'connecting' | 'open' | 'closed';
  poolSnapshot: PoolSnapshotPayload | null;
  sendPoolShot: (payload: PayloadFor<'pool_shot'>) => void;
  sendPoolCueBallPlacement: (payload: PayloadFor<'pool_place_cue_ball'>) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampCuePlacement(placement: CueBallPlacement): CueBallPlacement {
  return {
    x: clamp(placement.x, -POOL_SIM_HALF_WIDTH + POOL_BALL_RADIUS, POOL_SIM_HALF_WIDTH - POOL_BALL_RADIUS),
    z: clamp(placement.z, -POOL_SIM_HALF_LENGTH + POOL_BALL_RADIUS, POOL_SIM_HALF_LENGTH - POOL_BALL_RADIUS),
  };
}

export function usePoolControls(options: UsePoolControlsOptions) {
  const [aimAngle, setAimAngle] = useState(DEFAULT_AIM_ANGLE);
  const [shotPower, setShotPower] = useState(DEFAULT_SHOT_POWER);
  const [cueBallPlacement, setCueBallPlacement] = useState<CueBallPlacement>(DEFAULT_CUE_BALL_PLACEMENT);

  const aimAngleRef = useRef(DEFAULT_AIM_ANGLE);
  const shotPowerRef = useRef(DEFAULT_SHOT_POWER);
  const cueBallPlacementRef = useRef<CueBallPlacement>(DEFAULT_CUE_BALL_PLACEMENT);
  const seqRef = useRef(0);

  useEffect(() => {
    seqRef.current = 0;
    aimAngleRef.current = DEFAULT_AIM_ANGLE;
    shotPowerRef.current = DEFAULT_SHOT_POWER;
    cueBallPlacementRef.current = DEFAULT_CUE_BALL_PLACEMENT;
    setAimAngle(DEFAULT_AIM_ANGLE);
    setShotPower(DEFAULT_SHOT_POWER);
    setCueBallPlacement(DEFAULT_CUE_BALL_PLACEMENT);
  }, [options.localTeam, options.roomId]);

  useEffect(() => {
    if (options.poolSnapshot === null || options.localTeam === null) {
      return;
    }

    const cueBall = options.poolSnapshot.balls.find((ball) => ball.kind === 'cue');
    if (cueBall === undefined) {
      return;
    }

    const localTeamHasBallInHand = options.poolSnapshot.ballInHandTeam === options.localTeam && options.poolSnapshot.phase === 'countdown';
    if (localTeamHasBallInHand) {
      return;
    }

    const nextPlacement = clampCuePlacement({ x: cueBall.x, z: cueBall.z });
    cueBallPlacementRef.current = nextPlacement;
    setCueBallPlacement(nextPlacement);
  }, [options.localTeam, options.poolSnapshot]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target) || !options.controlsEnabled) {
        return;
      }

      const canShoot = options.roomId !== null && options.localTeam !== null && options.activePlayerPresent && options.socketState === 'open' && options.poolSnapshot !== null && options.poolSnapshot.phase === 'countdown' && options.poolSnapshot.currentTurn === options.localTeam;
      const canPlaceCueBall = canShoot && options.poolSnapshot?.ballInHandTeam === options.localTeam;

      switch (event.code) {
        case 'KeyA': {
          event.preventDefault();
          if (event.shiftKey && canPlaceCueBall) {
            const nextPlacement = clampCuePlacement({
              x: cueBallPlacementRef.current.x - CUE_PLACEMENT_STEP,
              z: cueBallPlacementRef.current.z,
            });
            cueBallPlacementRef.current = nextPlacement;
            setCueBallPlacement(nextPlacement);
            return;
          }

          const nextAngle = aimAngleRef.current - ANGLE_STEP;
          aimAngleRef.current = nextAngle;
          setAimAngle(nextAngle);
          return;
        }
        case 'KeyD': {
          event.preventDefault();
          if (event.shiftKey && canPlaceCueBall) {
            const nextPlacement = clampCuePlacement({
              x: cueBallPlacementRef.current.x + CUE_PLACEMENT_STEP,
              z: cueBallPlacementRef.current.z,
            });
            cueBallPlacementRef.current = nextPlacement;
            setCueBallPlacement(nextPlacement);
            return;
          }

          const nextAngle = aimAngleRef.current + ANGLE_STEP;
          aimAngleRef.current = nextAngle;
          setAimAngle(nextAngle);
          return;
        }
        case 'KeyW': {
          event.preventDefault();
          if (event.shiftKey && canPlaceCueBall) {
            const nextPlacement = clampCuePlacement({
              x: cueBallPlacementRef.current.x,
              z: cueBallPlacementRef.current.z - CUE_PLACEMENT_STEP,
            });
            cueBallPlacementRef.current = nextPlacement;
            setCueBallPlacement(nextPlacement);
            return;
          }

          const nextPower = clamp(shotPowerRef.current + POWER_STEP, 0, 1);
          shotPowerRef.current = nextPower;
          setShotPower(nextPower);
          return;
        }
        case 'KeyS': {
          event.preventDefault();
          if (event.shiftKey && canPlaceCueBall) {
            const nextPlacement = clampCuePlacement({
              x: cueBallPlacementRef.current.x,
              z: cueBallPlacementRef.current.z + CUE_PLACEMENT_STEP,
            });
            cueBallPlacementRef.current = nextPlacement;
            setCueBallPlacement(nextPlacement);
            return;
          }

          const nextPower = clamp(shotPowerRef.current - POWER_STEP, 0, 1);
          shotPowerRef.current = nextPower;
          setShotPower(nextPower);
          return;
        }
        case 'Enter': {
          if (!canPlaceCueBall || event.repeat || options.roomId === null) return;

          event.preventDefault();
          options.sendPoolCueBallPlacement({
            roomId: options.roomId,
            x: cueBallPlacementRef.current.x,
            z: cueBallPlacementRef.current.z,
          });
          return;
        }
        case 'Space': {
          if (!canShoot || event.repeat || options.roomId === null || options.poolSnapshot === null) return;

          const cueBall = options.poolSnapshot.balls.find((ball) => ball.kind === 'cue');
          if (cueBall === undefined || cueBall.pocketed) return;

          event.preventDefault();
          const nextSeq = seqRef.current + 1;
          seqRef.current = nextSeq;

          if (canPlaceCueBall) {
            options.sendPoolCueBallPlacement({ roomId: options.roomId, x: cueBallPlacementRef.current.x, z: cueBallPlacementRef.current.z });
          }

          options.sendPoolShot({
            roomId: options.roomId,
            seq: nextSeq,
            angle: aimAngleRef.current,
            power: shotPowerRef.current,
          });
          return;
        }
        default:
          return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    options.activePlayerPresent,
    options.controlsEnabled,
    options.localTeam,
    options.poolSnapshot,
    options.roomId,
    options.sendPoolCueBallPlacement,
    options.sendPoolShot,
    options.socketState,
  ]);

  const canControlTurn = options.controlsEnabled && options.roomId !== null && options.localTeam !== null && options.activePlayerPresent && options.socketState === 'open' && options.poolSnapshot !== null && options.poolSnapshot.phase === 'countdown' && options.poolSnapshot.currentTurn === options.localTeam;
  const canPlaceCueBall = canControlTurn && options.poolSnapshot?.ballInHandTeam === options.localTeam;

  return {
    aimAngle,
    shotPower,
    cueBallPlacement,
    canControlTurn,
    canPlaceCueBall,
  };
}
