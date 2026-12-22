import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from './api';
import {
  getCachedBillingStatus,
  invalidateBillingStatusCache,
  publishBillingStatus,
  subscribeBillingStatus,
} from './billingCache';

describe('billingCache (Etapa 3 — Otimização de billingStatus)', () => {
  const sampleStatus = {
    plan: 'GROWTH',
    subscriptionStatus: 'ACTIVE',
    trialDaysRemaining: null,
    creditMinutesBalance: 120,
    monthlyMinutesLimit: 3000,
    monthlyMinutesUsed: 45,
    limits: {
      uploadMinutesPerCycle: 3000,
      botMinutesPerCycle: 0,
      maxUsers: 5,
      roleplaySessionsPerCycle: 0,
    },
    usage: {
      uploadMinutes: 45,
      botMinutes: 0,
      usersCount: 2,
      roleplaySessions: 0,
    },
  } as unknown as api.BillingStatusResponse;

  beforeEach(() => {
    invalidateBillingStatusCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    invalidateBillingStatusCache();
  });

  it('reaproveita cache dentro do TTL sem disparar novo fetchBillingStatus em navegações seguidas', async () => {
    const spy = vi
      .spyOn(api, 'fetchBillingStatus')
      .mockResolvedValue(sampleStatus);

    const first = await getCachedBillingStatus();
    const second = await getCachedBillingStatus();

    expect(first).toEqual(sampleStatus);
    expect(second).toEqual(sampleStatus);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('notifica assinantes quando publishBillingStatus ou invalidateBillingStatusCache é chamado', async () => {
    const received: Array<api.BillingStatusResponse | null> = [];
    const unsubscribe = subscribeBillingStatus((data) => received.push(data));

    publishBillingStatus(sampleStatus);
    invalidateBillingStatusCache();
    unsubscribe();

    expect(received).toEqual([sampleStatus, null]);
  });
});
