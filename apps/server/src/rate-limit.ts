import type { ClientMessage } from '@hack/protocol';

export interface RateLimitState {
  windowStartedAtMs: number;
  totalMessageCount: number;
  inputMessageCount: number;
  purchaseMessageCount: number;
}

export interface RateLimitConfig {
  windowMs: number;
  maxMessagesPerWindow: number;
  maxInputMessagesPerWindow: number;
  maxPurchaseMessagesPerWindow: number;
}

export interface RateLimitResult {
  allowed: boolean;
  code?: string;
  message?: string;
}

export function createRateLimitState(nowMs: number): RateLimitState {
  return {
    windowStartedAtMs: nowMs,
    totalMessageCount: 0,
    inputMessageCount: 0,
    purchaseMessageCount: 0,
  };
}

function resetWindow(state: RateLimitState, nowMs: number): void {
  state.windowStartedAtMs = nowMs;
  state.totalMessageCount = 0;
  state.inputMessageCount = 0;
  state.purchaseMessageCount = 0;
}

export function evaluateRateLimit(
  state: RateLimitState,
  messageType: ClientMessage['type'],
  nowMs: number,
  config: RateLimitConfig,
): RateLimitResult {
  if (nowMs - state.windowStartedAtMs >= config.windowMs) {
    resetWindow(state, nowMs);
  }

  state.totalMessageCount += 1;
  if (state.totalMessageCount > config.maxMessagesPerWindow) {
    return {
      allowed: false,
      code: 'rate_limited',
      message: 'Too many messages in a short time window.',
    };
  }

  if (
    messageType === 'player_input' ||
    messageType === 'pool_shot' ||
    messageType === 'pool_place_cue_ball'
  ) {
    state.inputMessageCount += 1;
    if (state.inputMessageCount > config.maxInputMessagesPerWindow) {
      return {
        allowed: false,
        code: 'input_rate_limited',
        message: 'Too many player_input messages in a short time window.',
      };
    }
  }

  if (messageType === 'bar_purchase') {
    state.purchaseMessageCount += 1;
    if (state.purchaseMessageCount > config.maxPurchaseMessagesPerWindow) {
      return {
        allowed: false,
        code: 'purchase_rate_limited',
        message: 'Too many bar_purchase messages in a short time window.',
      };
    }
  }

  return { allowed: true };
}
