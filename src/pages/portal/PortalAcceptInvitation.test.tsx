import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
import PortalAcceptInvitation from './PortalAcceptInvitation';

// Operational tests are preserved alongside the absent RPC source, not silently relaxed.
describe('PortalAcceptInvitation: unavailable connected capabilities', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each(['', '?token=' + 'A'.repeat(48)])('does not read private data or grant access for %s', (query) => {
    render(<MemoryRouter initialEntries={['/pending' + query]}><Routes><Route path="/pending" element={<PortalAcceptInvitation />} /><Route path="/portal" element={<p>Returned</p>} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('link', { name:/^Voltar$/ }));
    expect(screen.getByText('Returned')).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
