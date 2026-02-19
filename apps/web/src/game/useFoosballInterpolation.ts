import { useEffect, useRef, useState } from 'react';

import type { ServerMessage } from '@hack/protocol';
import {
  INTERPOLATION_DELAY_MS,
  appendSnapshotToBuffer,
  pruneSnapshotBuffer,
  resolveInterpolatedSnapshot,
  type BufferedSnapshot,
} from './interpolation';

type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];

export function useFoosballInterpolation(snapshot: SnapshotPayload | null): SnapshotPayload | null {
  const bufferRef = useRef<BufferedSnapshot[]>([]);
  const [interpolatedSnapshot, setInterpolatedSnapshot] = useState<SnapshotPayload | null>(snapshot);

  useEffect(() => {
    if (snapshot === null) {
      bufferRef.current = [];
      setInterpolatedSnapshot(null);
      return;
    }

    bufferRef.current = appendSnapshotToBuffer(bufferRef.current, snapshot, performance.now());
  }, [snapshot]);

  useEffect(() => {
    let frame = 0;

    const run = () => {
      const buffer = bufferRef.current;
      if (buffer.length === 0) {
        frame = window.requestAnimationFrame(run);
        return;
      }

      const targetTime = performance.now() - INTERPOLATION_DELAY_MS;
      const next = resolveInterpolatedSnapshot(buffer, targetTime);
      if (next !== null) {
        setInterpolatedSnapshot(next);
      }
      bufferRef.current = pruneSnapshotBuffer(buffer, targetTime);
      frame = window.requestAnimationFrame(run);
    };

    frame = window.requestAnimationFrame(run);
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return interpolatedSnapshot;
}
