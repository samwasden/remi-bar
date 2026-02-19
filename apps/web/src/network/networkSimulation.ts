import type { NetworkSimulationConfig } from './gameSocketTypes';

const MAX_SIMULATED_LATENCY_MS = 2_000;
const MAX_SIMULATED_JITTER_MS = 1_000;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function readNumberParam(searchParams: URLSearchParams, key: string, fallback = 0): number {
  const raw = searchParams.get(key);
  if (raw === null) {
    return fallback;
  }

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function readNetworkSimulationConfig(): NetworkSimulationConfig {
  const searchParams = new URLSearchParams(window.location.search);
  const latencyMs = clamp(
    Math.floor(readNumberParam(searchParams, 'netLatencyMs', 0)),
    0,
    MAX_SIMULATED_LATENCY_MS,
  );
  const jitterMs = clamp(
    Math.floor(readNumberParam(searchParams, 'netJitterMs', 0)),
    0,
    MAX_SIMULATED_JITTER_MS,
  );
  const dropPct = clamp(readNumberParam(searchParams, 'netDropPct', 0), 0, 100);
  const dropRate = dropPct / 100;

  return {
    enabled: latencyMs > 0 || jitterMs > 0 || dropRate > 0,
    latencyMs,
    jitterMs,
    dropRate,
  };
}

export function simulateInboundDelay(config: NetworkSimulationConfig): number | null {
  if (!config.enabled) {
    return 0;
  }

  if (Math.random() < config.dropRate) {
    return null;
  }

  const jitter = config.jitterMs === 0 ? 0 : (Math.random() * 2 - 1) * config.jitterMs;
  return Math.max(0, Math.floor(config.latencyMs + jitter));
}
