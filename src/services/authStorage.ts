let accessTokenInMemory: string | null = null;

export const AUTH_TOKEN_UPDATED_EVENT = 'si:token-updated';
export const AUTH_SESSION_EXPIRED_EVENT = 'si:session-expired';

export function getAccessToken(): string | null {
  return accessTokenInMemory;
}

export function setAccessToken(accessToken: string): void {
  accessTokenInMemory = accessToken;
  window.dispatchEvent(new Event(AUTH_TOKEN_UPDATED_EVENT));
}

export function clearAuthTokens(notifyExpired = false): void {
  accessTokenInMemory = null;
  if (notifyExpired) {
    window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
  }
}
