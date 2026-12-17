import { describe, expect, it } from 'vitest';
import { getWorkspaceScopedItems } from '@/components/dashboard/workspaceScopedItems';

describe('getWorkspaceScopedItems', () => {
  const items = [{ id: 'countdown-a' }];

  it('returns items only for the workspace they were loaded from', () => {
    expect(getWorkspaceScopedItems(items, 'workspace-a', 'workspace-a')).toEqual(items);
  });

  it('hides previously loaded items immediately after switching workspaces', () => {
    expect(getWorkspaceScopedItems(items, 'workspace-a', 'workspace-b')).toEqual([]);
  });

  it('hides cached items while the active workspace is unresolved', () => {
    expect(getWorkspaceScopedItems(items, 'workspace-a', null)).toEqual([]);
  });

  it('does not expose items when their source workspace is unknown', () => {
    expect(getWorkspaceScopedItems(items, null, 'workspace-a')).toEqual([]);
  });
});
