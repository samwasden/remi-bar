import { describe, expect, it } from 'vitest';

import { createRateLimitState, evaluateRateLimit } from './rate-limit';

describe('evaluateRateLimit', () => {
  const config = {
    windowMs: 1000,
    maxMessagesPerWindow: 3,
    maxInputMessagesPerWindow: 2,
    maxPurchaseMessagesPerWindow: 2,
  };

  it('allows messages within configured limits', () => {
    const state = createRateLimitState(0);

    expect(evaluateRateLimit(state, 'ping', 10, config).allowed).toBe(true);
    expect(evaluateRateLimit(state, 'hello', 20, config).allowed).toBe(true);
    expect(evaluateRateLimit(state, 'player_input', 30, config).allowed).toBe(true);
  });

  it('blocks when total message limit is exceeded', () => {
    const state = createRateLimitState(0);

    evaluateRateLimit(state, 'ping', 10, config);
    evaluateRateLimit(state, 'hello', 20, config);
    evaluateRateLimit(state, 'set_ready', 30, config);
    const blocked = evaluateRateLimit(state, 'join_room', 40, config);

    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe('rate_limited');
  });

  it('blocks when player_input limit is exceeded', () => {
    const state = createRateLimitState(0);

    evaluateRateLimit(state, 'player_input', 10, config);
    evaluateRateLimit(state, 'player_input', 20, config);
    const blocked = evaluateRateLimit(state, 'player_input', 30, config);

    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe('input_rate_limited');
  });

  it('counts pool_shot against the input message limit', () => {
    const state = createRateLimitState(0);

    evaluateRateLimit(state, 'pool_shot', 10, config);
    evaluateRateLimit(state, 'pool_shot', 20, config);
    const blocked = evaluateRateLimit(state, 'pool_shot', 30, config);

    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe('input_rate_limited');
  });

  it('resets counters after window elapses', () => {
    const state = createRateLimitState(0);

    evaluateRateLimit(state, 'ping', 10, config);
    evaluateRateLimit(state, 'player_input', 20, config);
    const afterWindow = evaluateRateLimit(state, 'player_input', 1_020, config);

    expect(afterWindow.allowed).toBe(true);
  });

  it('blocks when bar_purchase limit is exceeded', () => {
    const state = createRateLimitState(0);

    evaluateRateLimit(state, 'bar_purchase', 10, config);
    evaluateRateLimit(state, 'bar_purchase', 20, config);
    const blocked = evaluateRateLimit(state, 'bar_purchase', 30, config);

    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe('purchase_rate_limited');
  });
});
