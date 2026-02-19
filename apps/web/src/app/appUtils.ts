import { BAR_ITEM_CATALOG, type VitalId } from '@hack/shared';

import type { MatchPhase, PingQuality } from './appTypes';

export const VITAL_LABELS: Record<VitalId, string> = {
  beer: 'Beer',
  caffeine: 'Caffeine',
  nicotine: 'Nicotine',
  water: 'Water',
};

export const BAR_ITEMS = Object.values(BAR_ITEM_CATALOG);
export type BarItemId = (typeof BAR_ITEMS)[number]['itemId'];

export function websocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.hostname}:3001`;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (element === null) {
    return false;
  }

  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
    return true;
  }

  return element.isContentEditable;
}

export function phaseLabel(phase: MatchPhase): string {
  switch (phase) {
    case 'goal_pause':
      return 'Goal Pause';
    case 'countdown':
      return 'Countdown';
    case 'finished':
      return 'Finished';
    case 'waiting':
      return 'Waiting';
    default:
      return 'Live';
  }
}

export function pingQuality(
  latencyMs: number | null,
  socketState: 'connecting' | 'open' | 'closed',
): PingQuality {
  if (socketState !== 'open') {
    return {
      label: socketState === 'closed' ? 'offline' : 'connecting',
      tone: socketState === 'closed' ? 'bad' : 'warn',
    };
  }

  if (latencyMs === null) {
    return { label: 'measuring', tone: 'neutral' };
  }

  if (latencyMs <= 45) {
    return { label: 'excellent', tone: 'good' };
  }
  if (latencyMs <= 85) {
    return { label: 'good', tone: 'good' };
  }
  if (latencyMs <= 150) {
    return { label: 'fair', tone: 'warn' };
  }
  return { label: 'poor', tone: 'bad' };
}

export function formatPhaseTimer(remainingMs: number): string {
  const seconds = Math.max(0, remainingMs) / 1000;
  return `${seconds.toFixed(1)}s`;
}

export function formatCash(cashCents: number): string {
  return `$${(cashCents / 100).toFixed(2)}`;
}
