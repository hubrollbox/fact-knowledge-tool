import { describe, expect, it } from 'vitest';
import {
  isWorksOfflineSnapshotFresh,
  WORKS_OFFLINE_SNAPSHOT_TTL_MS,
} from './offlineStore';

describe('isWorksOfflineSnapshotFresh', () => {
  const now = Date.parse('2026-12-04T15:00:00.000Z');

  it('accepts a snapshot within the 24-hour window', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now - 60 * 60 * 1000).toISOString(),
    }, now)).toBe(true);
  });

  it('accepts the exact 24-hour boundary', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now - WORKS_OFFLINE_SNAPSHOT_TTL_MS).toISOString(),
    }, now)).toBe(true);
  });

  it('rejects a snapshot older than 24 hours', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now - WORKS_OFFLINE_SNAPSHOT_TTL_MS - 1).toISOString(),
    }, now)).toBe(false);
  });

  it('rejects future timestamps when the device clock moved backwards', () => {
    expect(isWorksOfflineSnapshotFresh({
      savedAt: new Date(now + 1).toISOString(),
    }, now)).toBe(false);
  });

  it('rejects invalid timestamps', () => {
    expect(isWorksOfflineSnapshotFresh({ savedAt: 'not-a-date' }, now)).toBe(false);
  });
});
