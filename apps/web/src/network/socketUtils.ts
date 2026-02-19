const RECONNECT_STORAGE_KEY = 'hack.foosball.reconnect_token';

export function toTimestamp(): number {
  return Math.floor(Date.now());
}

export function randomNonce(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function readStoredReconnectToken(): string | undefined {
  try {
    const token = window.localStorage.getItem(RECONNECT_STORAGE_KEY);
    return token === null || token.length === 0 ? undefined : token;
  } catch {
    return undefined;
  }
}

export function storeReconnectToken(token: string): void {
  try {
    window.localStorage.setItem(RECONNECT_STORAGE_KEY, token);
  } catch {
    // Ignore storage failures in restrictive browser contexts.
  }
}
