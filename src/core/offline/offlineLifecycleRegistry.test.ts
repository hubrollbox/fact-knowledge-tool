import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearOfflineReadCachesForUser,
  countPendingOfflineOperationsForUser,
  registerOfflineDomainLifecycleAdapter,
  type OfflineDomainLifecycleAdapter,
} from './offlineLifecycleRegistry';

const unregister: Array<() => void> = [];

function register(adapter: OfflineDomainLifecycleAdapter) {
  unregister.push(registerOfflineDomainLifecycleAdapter(adapter));
}

afterEach(() => {
  unregister.splice(0).forEach((remove) => remove());
});

describe('Core offline lifecycle registry', () => {
  it('aggregates pending operations across registered domains for the same identity', async () => {
    const works: OfflineDomainLifecycleAdapter = {
      domain: 'works',
      countPendingForUser: vi.fn().mockResolvedValue(2),
      clearReadCachesForUser: vi.fn().mockResolvedValue(undefined),
    };
    const inspect: OfflineDomainLifecycleAdapter = {
      domain: 'inspect',
      countPendingForUser: vi.fn().mockResolvedValue(3),
      clearReadCachesForUser: vi.fn().mockResolvedValue(undefined),
    };
    register(works);
    register(inspect);

    await expect(countPendingOfflineOperationsForUser('user-1')).resolves.toBe(5);
    expect(works.countPendingForUser).toHaveBeenCalledWith('user-1');
    expect(inspect.countPendingForUser).toHaveBeenCalledWith('user-1');
  });

  it('clears only read caches in each domain and leaves pending-operation counts untouched', async () => {
    const countWorks = vi.fn().mockResolvedValue(2);
    const clearWorks = vi.fn().mockResolvedValue(undefined);
    const countInspect = vi.fn().mockResolvedValue(1);
    const clearInspect = vi.fn().mockResolvedValue(undefined);
    register({ domain: 'works', countPendingForUser: countWorks, clearReadCachesForUser: clearWorks });
    register({ domain: 'inspect', countPendingForUser: countInspect, clearReadCachesForUser: clearInspect });

    await clearOfflineReadCachesForUser('user-1');

    expect(clearWorks).toHaveBeenCalledWith('user-1');
    expect(clearInspect).toHaveBeenCalledWith('user-1');
    expect(countWorks).not.toHaveBeenCalled();
    expect(countInspect).not.toHaveBeenCalled();
  });

  it('supports removing a domain adapter without affecting other domains', async () => {
    const works: OfflineDomainLifecycleAdapter = {
      domain: 'works',
      countPendingForUser: vi.fn().mockResolvedValue(2),
      clearReadCachesForUser: vi.fn().mockResolvedValue(undefined),
    };
    const inspect: OfflineDomainLifecycleAdapter = {
      domain: 'inspect',
      countPendingForUser: vi.fn().mockResolvedValue(3),
      clearReadCachesForUser: vi.fn().mockResolvedValue(undefined),
    };
    const unregisterWorks = registerOfflineDomainLifecycleAdapter(works);
    register(inspect);
    unregisterWorks();

    await expect(countPendingOfflineOperationsForUser('user-1')).resolves.toBe(3);
    expect(works.countPendingForUser).not.toHaveBeenCalled();
  });

  it('rejects an empty user identity before calling any adapter', async () => {
    const adapter: OfflineDomainLifecycleAdapter = {
      domain: 'works',
      countPendingForUser: vi.fn().mockResolvedValue(0),
      clearReadCachesForUser: vi.fn().mockResolvedValue(undefined),
    };
    register(adapter);

    await expect(countPendingOfflineOperationsForUser(' ')).rejects.toThrow('identificar o utilizador');
    expect(adapter.countPendingForUser).not.toHaveBeenCalled();
  });
});
