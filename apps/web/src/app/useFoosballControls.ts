import { useEffect, useRef, useState } from 'react';

import { CLIENT_INPUT_RATE_HZ } from '@hack/shared';

import type { PayloadFor, SnapshotPayload } from '../network/gameSocketTypes';
import type { InputState, Team } from './appTypes';
import { isEditableTarget } from './appUtils';

interface UseFoosballControlsOptions {
  roomId: string | null;
  localTeam: Team | null;
  activePlayerPresent: boolean;
  controlsEnabled: boolean;
  socketState: 'connecting' | 'open' | 'closed';
  latestSnapshot: SnapshotPayload | null;
  sendPlayerInput: (payload: PayloadFor<'player_input'>) => void;
}

export function useFoosballControls(options: UseFoosballControlsOptions) {
  const [lastSentSeq, setLastSentSeq] = useState(0);
  const inputStateRef = useRef<InputState>({
    slideLeft: false,
    slideRight: false,
    spinNegative: false,
    spinPositive: false,
  });
  const seqRef = useRef(0);

  useEffect(() => {
    seqRef.current = 0;
    setLastSentSeq(0);
  }, [options.localTeam, options.roomId]);

  useEffect(() => {
    if (!options.controlsEnabled) {
      inputStateRef.current.slideLeft = false;
      inputStateRef.current.slideRight = false;
      inputStateRef.current.spinNegative = false;
      inputStateRef.current.spinPositive = false;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target) || !options.controlsEnabled) {
        return;
      }

      switch (event.code) {
        case 'KeyA':
          inputStateRef.current.slideLeft = true;
          return;
        case 'KeyD':
          inputStateRef.current.slideRight = true;
          return;
        case 'KeyS':
          inputStateRef.current.spinNegative = true;
          return;
        case 'KeyW':
          inputStateRef.current.spinPositive = true;
          return;
        default:
          return;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (!options.controlsEnabled) {
        return;
      }

      switch (event.code) {
        case 'KeyA':
          inputStateRef.current.slideLeft = false;
          return;
        case 'KeyD':
          inputStateRef.current.slideRight = false;
          return;
        case 'KeyS':
          inputStateRef.current.spinNegative = false;
          return;
        case 'KeyW':
          inputStateRef.current.spinPositive = false;
          return;
        default:
          return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [options.controlsEnabled]);

  useEffect(() => {
    const inputInterval = window.setInterval(() => {
      if (
        options.roomId === null ||
        options.localTeam === null ||
        !options.activePlayerPresent ||
        options.socketState !== 'open' ||
        options.latestSnapshot === null ||
        !options.controlsEnabled
      ) {
        return;
      }

      if (
        options.latestSnapshot.phase !== 'countdown' &&
        options.latestSnapshot.phase !== 'live' &&
        options.latestSnapshot.phase !== 'goal_pause'
      ) {
        return;
      }

      const inputState = inputStateRef.current;
      const slideDirection = options.localTeam === 'home' ? -1 : 1;
      const slide =
        (Number(inputState.slideRight) - Number(inputState.slideLeft)) * slideDirection;
      const spin = Number(inputState.spinPositive) - Number(inputState.spinNegative);

      const nextSeq = seqRef.current + 1;
      seqRef.current = nextSeq;

      options.sendPlayerInput({
        roomId: options.roomId,
        seq: nextSeq,
        rodId: 'all',
        slide,
        spin,
      });
      setLastSentSeq(nextSeq);
    }, 1000 / CLIENT_INPUT_RATE_HZ);

    return () => {
      window.clearInterval(inputInterval);
    };
  }, [
    options.activePlayerPresent,
    options.controlsEnabled,
    options.latestSnapshot,
    options.localTeam,
    options.roomId,
    options.sendPlayerInput,
    options.socketState,
  ]);

  return { lastSentSeq };
}
