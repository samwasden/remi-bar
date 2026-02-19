import type { ServerMessage } from '@hack/protocol';

type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];

export interface BufferedSnapshot {
  receivedAtMs: number;
  snapshot: SnapshotPayload;
}

export const INTERPOLATION_DELAY_MS = 100;
export const MAX_BUFFER_ENTRIES = 120;
const BUFFER_PRUNE_LAG_MS = 250;

export function lerp(start: number, end: number, alpha: number): number {
  return start + (end - start) * alpha;
}

export function interpolateSnapshot(
  older: SnapshotPayload,
  newer: SnapshotPayload,
  alpha: number,
): SnapshotPayload {
  const rodById = new Map(newer.rods.map((rod) => [rod.rodId, rod]));
  const rods = older.rods.map((oldRod) => {
    const newRod = rodById.get(oldRod.rodId);
    if (newRod === undefined) {
      return oldRod;
    }

    return {
      ...newRod,
      slide: lerp(oldRod.slide, newRod.slide, alpha),
      spin: lerp(oldRod.spin, newRod.spin, alpha),
      z: lerp(oldRod.z, newRod.z, alpha),
    };
  });

  return {
    ...newer,
    ball: {
      x: lerp(older.ball.x, newer.ball.x, alpha),
      z: lerp(older.ball.z, newer.ball.z, alpha),
      vx: lerp(older.ball.vx, newer.ball.vx, alpha),
      vz: lerp(older.ball.vz, newer.ball.vz, alpha),
    },
    rods,
  };
}

export function appendSnapshotToBuffer(
  buffer: BufferedSnapshot[],
  snapshot: SnapshotPayload,
  receivedAtMs: number,
  maxEntries = MAX_BUFFER_ENTRIES,
): BufferedSnapshot[] {
  const last = buffer.at(-1);
  if (last !== undefined && snapshot.serverTick <= last.snapshot.serverTick) {
    return buffer;
  }

  const next = [...buffer, { receivedAtMs, snapshot }];
  if (next.length <= maxEntries) {
    return next;
  }

  return next.slice(next.length - maxEntries);
}

export function resolveInterpolatedSnapshot(
  buffer: BufferedSnapshot[],
  targetTimeMs: number,
): SnapshotPayload | null {
  if (buffer.length === 0) {
    return null;
  }

  const first = buffer[0];
  const last = buffer[buffer.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }

  if (buffer.length === 1 || targetTimeMs <= first.receivedAtMs) {
    return first.snapshot;
  }

  if (targetTimeMs >= last.receivedAtMs) {
    return last.snapshot;
  }

  let older = first;
  let newer = last;

  for (let index = 0; index < buffer.length - 1; index += 1) {
    const current = buffer[index];
    const upcoming = buffer[index + 1];
    if (current === undefined || upcoming === undefined) {
      continue;
    }

    if (targetTimeMs >= current.receivedAtMs && targetTimeMs <= upcoming.receivedAtMs) {
      older = current;
      newer = upcoming;
      break;
    }
  }

  const span = Math.max(1, newer.receivedAtMs - older.receivedAtMs);
  const alpha = Math.min(1, Math.max(0, (targetTimeMs - older.receivedAtMs) / span));
  return interpolateSnapshot(older.snapshot, newer.snapshot, alpha);
}

export function pruneSnapshotBuffer(
  buffer: BufferedSnapshot[],
  targetTimeMs: number,
  pruneLagMs = BUFFER_PRUNE_LAG_MS,
): BufferedSnapshot[] {
  if (buffer.length <= 1) {
    return buffer;
  }

  return buffer.filter(
    (entry, index) => index === buffer.length - 1 || entry.receivedAtMs >= targetTimeMs - pruneLagMs,
  );
}
