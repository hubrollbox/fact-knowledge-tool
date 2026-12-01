import { describe, expect, it } from 'vitest';
import { isDemoWorkspace } from './demoAccess';

describe('isDemoWorkspace', () => {
  it('accepts a server-marked demo user in the exact demo workspace', () => {
    expect(isDemoWorkspace({
      app_metadata: {
        fkt_demo: true,
        fkt_demo_workspace_id: 'workspace-demo-1',
      },
    }, 'workspace-demo-1')).toBe(true);
  });

  it('rejects a different workspace even when the account is marked demo', () => {
    expect(isDemoWorkspace({
      app_metadata: {
        fkt_demo: true,
        fkt_demo_workspace_id: 'workspace-demo-1',
      },
    }, 'workspace-other')).toBe(false);
  });

  it('rejects missing workspace ids and missing server metadata', () => {
    expect(isDemoWorkspace({ app_metadata: { fkt_demo: true } }, 'workspace-demo-1')).toBe(false);
    expect(isDemoWorkspace({ app_metadata: { fkt_demo: true, fkt_demo_workspace_id: 'workspace-demo-1' } }, null)).toBe(false);
    expect(isDemoWorkspace(null, 'workspace-demo-1')).toBe(false);
  });

  it('does not trust user_metadata or string values for the demo flag', () => {
    const userMetadataOnly = {
      user_metadata: { fkt_demo: true, fkt_demo_workspace_id: 'workspace-demo-1' },
    } as unknown as { app_metadata?: Record<string, unknown> };
    expect(isDemoWorkspace(userMetadataOnly, 'workspace-demo-1')).toBe(false);
    expect(isDemoWorkspace({
      app_metadata: { fkt_demo: 'true', fkt_demo_workspace_id: 'workspace-demo-1' },
    }, 'workspace-demo-1')).toBe(false);
  });
});
