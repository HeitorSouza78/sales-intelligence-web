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

  it('força atualização de créditos quando force: true é usado após checkout confirmado', async () => {
    const updatedStatus = {
      ...sampleStatus,
      creditMinutesBalance: 420,
    } as unknown as api.BillingStatusResponse;

    const spy = vi
      .spyOn(api, 'fetchBillingStatus')
      .mockResolvedValueOnce(sampleStatus)
      .mockResolvedValueOnce(updatedStatus);

    const first = await getCachedBillingStatus();
    const forced = await getCachedBillingStatus({ force: true });

    expect(first.creditMinutesBalance).toBe(120);
    expect(forced.creditMinutesBalance).toBe(420);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('deduplica chamadas simultâneas em voo (evita refetches redundantes entre AppShell e BillingPage)', async () => {
    const spy = vi
      .spyOn(api, 'fetchBillingStatus')
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve(sampleStatus), 20);
          }),
      );

    const [a, b] = await Promise.all([
      getCachedBillingStatus(),
      getCachedBillingStatus(),
    ]);

    expect(a).toEqual(sampleStatus);
    expect(b).toEqual(sampleStatus);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
