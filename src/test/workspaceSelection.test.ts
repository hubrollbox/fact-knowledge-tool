import { describe, expect, it } from 'vitest';
import { resolveWorkspaceId } from '@/hooks/workspaceSelection';

const workspaces = [
  { id: 'owned', user_id: 'user-1' },
  { id: 'member-a', user_id: 'owner-a' },
  { id: 'member-b', user_id: 'owner-b' },
];

describe('resolveWorkspaceId', () => {
  it('returns null when the user has no accessible workspace', () => {
    expect(resolveWorkspaceId([], null, 'user-1')).toBeNull();
  });

  it('selects the only available membership without requiring a manual choice', () => {
    expect(resolveWorkspaceId([workspaces[1]], null, 'user-1')).toBe('member-a');
  });

  it('defaults to the owned workspace when the user also has memberships', () => {
    expect(resolveWorkspaceId(workspaces, null, 'user-1')).toBe('owned');
  });

  it('uses the explicitly selected membership when several are available', () => {
    expect(resolveWorkspaceId(workspaces.slice(1), 'member-b', 'user-1')).toBe('member-b');
  });

  it('allows an explicit membership selection to override the owned workspace', () => {
    expect(resolveWorkspaceId(workspaces, 'member-a', 'user-1')).toBe('member-a');
  });

  it('falls back to the owned workspace when a previous selection is no longer accessible', () => {
    expect(resolveWorkspaceId([workspaces[0]], 'revoked-workspace', 'user-1')).toBe('owned');
  });

  it('does not choose an arbitrary membership when several exist', () => {
    expect(resolveWorkspaceId(workspaces.slice(1), null, 'user-1')).toBeNull();
  });

  it('ignores a persisted selection the user can no longer access', () => {
    expect(resolveWorkspaceId(workspaces.slice(1), 'revoked-workspace', 'user-1')).toBeNull();
  });
});
