import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
import PortalHome from './PortalHome';

// Operational tests are preserved alongside the absent RPC source, not silently relaxed.
describe('PortalHome: unavailable connected capabilities', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each(['', '?token=' + 'A'.repeat(48)])('does not read private data or grant access for %s', (query) => {
    render(<MemoryRouter initialEntries={['/pending' + query]}><Routes><Route path="/pending" element={<PortalHome />} /><Route path="/dashboard" element={<p>Returned</p>} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('link', { name:/^Voltar$/ }));
    expect(screen.getByText('Returned')).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
