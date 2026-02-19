import { useEffect, useRef } from 'react';

import type { MovementState } from './types';

export function useMovementState() {
  const movement = useRef<MovementState>({
    forward: false,
    back: false,
    left: false,
    right: false,
  });

  useEffect(() => {
    function setKey(code: string, pressed: boolean): void {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          movement.current.forward = pressed;
          return;
        case 'KeyS':
        case 'ArrowDown':
          movement.current.back = pressed;
          return;
        case 'KeyA':
        case 'ArrowLeft':
          movement.current.left = pressed;
          return;
        case 'KeyD':
        case 'ArrowRight':
          movement.current.right = pressed;
          return;
        default:
          return;
      }
    }

    const onKeyDown = (event: KeyboardEvent) => setKey(event.code, true);
    const onKeyUp = (event: KeyboardEvent) => setKey(event.code, false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return movement;
}
