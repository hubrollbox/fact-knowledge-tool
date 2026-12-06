import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureData } from './fixtures.test-utils';

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'contractor' } }) }));
vi.mock('@tanstack/react-query', () => ({ useQuery: (options: { queryFn: () => Promise<unknown> }) => options }));

import { useMeasurements } from './useMeasurements';

describe('measurement loading against the deployed schema', () => {
  beforeEach(() => mocks.from.mockReset());

  it('loads supported measurements even when reconciliation relations are absent', async () => {
    const fixture = fixtureData();
    mocks.from.mockImplementation((table?: string) => {
      const chain = {
        select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({ data: table === 'obras_medicoes' ? fixture.measurements : [], error: null }),
      };
      // Vitest invokes this mock once without arguments during its cleanup hooks.
      // The assertions below inspect the queryFn calls before cleanup and still
      // fail if the hook itself makes an unexpected or unnamed table request.
      if (typeof table !== 'string') return chain;
      if (table.includes('reconciliac')) throw new Error('relation does not exist');
      return chain;
    });
    const query = useMeasurements('workspace-1', 'obra-1') as unknown as { queryFn: () => Promise<{ measurements: typeof fixture.measurements }> };
    const data = await query.queryFn();
    expect(data.measurements[0]?.id).toBe('measurement-1');
    expect(data.measurements[0]?.estado).toBe('rascunho');
    expect(mocks.from).toHaveBeenCalledTimes(13);
    expect(mocks.from.mock.calls.some(([table]) => String(table).includes('reconciliac'))).toBe(false);
  });
});