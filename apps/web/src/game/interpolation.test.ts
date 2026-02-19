import { describe, expect, it } from 'vitest';

import type { ServerMessage } from '@hack/protocol';

import {
  appendSnapshotToBuffer,
  interpolateSnapshot,
  pruneSnapshotBuffer,
  resolveInterpolatedSnapshot,
} from './interpolation';

type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];

function makeSnapshot(serverTick: number, position: number): SnapshotPayload {
  return {
    roomId: 'room-test',
    serverTick,
    phase: 'live',
    phaseEndsAtMs: null,
    homeScore: 0,
    awayScore: 0,
    ball: {
      x: position,
      z: position * 0.5,
      vx: 1,
      vz: 1,
    },
    rods: [
      {
        rodId: 'home_goalie',
        team: 'home',
        z: -1,
        slide: position,
        spin: position * 0.2,
      },
    ],
    lastProcessedSeqByPlayer: {
      'player-home': serverTick,
    },
  };
}

describe('interpolation utilities', () => {
  it('interpolates snapshot fields consistently', () => {
    const older = makeSnapshot(10, 0);
    const newer = makeSnapshot(11, 8);
    const interpolated = interpolateSnapshot(older, newer, 0.25);

    expect(interpolated.ball.x).toBeCloseTo(2);
    expect(interpolated.ball.z).toBeCloseTo(1);
    expect(interpolated.rods[0]?.slide).toBeCloseTo(2);
    expect(interpolated.rods[0]?.spin).toBeCloseTo(0.4);
  });

  it('appends only strictly newer snapshots and caps buffer size', () => {
    let buffer = appendSnapshotToBuffer([], makeSnapshot(2, 2), 20, 2);
    buffer = appendSnapshotToBuffer(buffer, makeSnapshot(1, 1), 10, 2);
    expect(buffer).toHaveLength(1);
    expect(buffer[0]?.snapshot.serverTick).toBe(2);

    buffer = appendSnapshotToBuffer(buffer, makeSnapshot(3, 3), 30, 2);
    buffer = appendSnapshotToBuffer(buffer, makeSnapshot(4, 4), 40, 2);
    expect(buffer).toHaveLength(2);
    expect(buffer[0]?.snapshot.serverTick).toBe(3);
    expect(buffer[1]?.snapshot.serverTick).toBe(4);
  });

  it('resolves stable interpolation across jittered receive times', () => {
    const buffer = [
      { receivedAtMs: 0, snapshot: makeSnapshot(1, 0) },
      { receivedAtMs: 57, snapshot: makeSnapshot(2, 5) },
      { receivedAtMs: 111, snapshot: makeSnapshot(3, 10) },
      { receivedAtMs: 164, snapshot: makeSnapshot(4, 15) },
    ];

    const samples = [20, 40, 70, 95, 130, 150].map((target) =>
      resolveInterpolatedSnapshot(buffer, target),
    );
    const xValues = samples.map((snapshot) => snapshot?.ball.x ?? 0);

    for (let index = 1; index < xValues.length; index += 1) {
      expect(xValues[index]).toBeGreaterThanOrEqual(xValues[index - 1] ?? 0);
    }

    expect(samples.every((snapshot) => snapshot !== null)).toBe(true);
    expect(xValues[0]).toBeGreaterThanOrEqual(0);
    expect(xValues[xValues.length - 1]).toBeLessThanOrEqual(15);
  });

  it('prunes old entries while retaining the latest sample', () => {
    const buffer = [
      { receivedAtMs: 0, snapshot: makeSnapshot(1, 0) },
      { receivedAtMs: 30, snapshot: makeSnapshot(2, 5) },
      { receivedAtMs: 60, snapshot: makeSnapshot(3, 10) },
    ];

    const pruned = pruneSnapshotBuffer(buffer, 400, 50);
    expect(pruned).toHaveLength(1);
    expect(pruned[0]?.snapshot.serverTick).toBe(3);
  });
});
