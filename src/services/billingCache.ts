import {
  type BillingStatusResponse,
  fetchBillingStatus,
} from './api';
import { AUTH_SESSION_EXPIRED_EVENT } from './authStorage';

const CACHE_TTL_MS = 60_000; // 1 minuto de cache fresco entre navegações

type BillingListener = (data: BillingStatusResponse | null) => void;

let cachedStatus: BillingStatusResponse | null = null;
let cachedAtMs = 0;
let inFlightPromise: Promise<BillingStatusResponse> | null = null;
const listeners = new Set<BillingListener>();

function notifyListeners(data: BillingStatusResponse | null) {
  listeners.forEach((listener) => {
    try {
      listener(data);
    } catch {
      // Isola erro de assinantes individuais
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, () => {
    invalidateBillingStatusCache();
  });
}

export function subscribeBillingStatus(listener: BillingListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishBillingStatus(data: BillingStatusResponse): void {
  cachedStatus = data;
  cachedAtMs = Date.now();
  notifyListeners(data);
}

export function invalidateBillingStatusCache(): void {
  cachedStatus = null;
  cachedAtMs = 0;
  inFlightPromise = null;
  notifyListeners(null);
}

/**
 * Retorna o BillingStatus com cache em memória (TTL 60s) e deduplicação
 * de requisições em voo — evita refetches redundantes a cada mudança de rota no AppShell.
 */
export async function getCachedBillingStatus(options?: {
  force?: boolean;
}): Promise<BillingStatusResponse> {
  const now = Date.now();
  if (
    !options?.force &&
    cachedStatus !== null &&
    now - cachedAtMs < CACHE_TTL_MS
  ) {
    return cachedStatus;
  }

  if (!options?.force && inFlightPromise) {
    return inFlightPromise;
  }

  const req = fetchBillingStatus()
    .then((data) => {
      cachedStatus = data;
      cachedAtMs = Date.now();
      notifyListeners(data);
      return data;
    })
    .finally(() => {
      if (inFlightPromise === req) {
        inFlightPromise = null;
      }
    });

  inFlightPromise = req;
  return req;
}
