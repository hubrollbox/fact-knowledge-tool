import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  workspace: { id: 'workspace-a', user_id: 'owner-a' },
  from: vi.fn(),
}));

vi.mock('@/hooks/useModuloActivo', () => ({
  useModuloActivo: () => ({ workspace: mocks.workspace }),
}));

vi.mock('@/hooks/useWorkspaceRole', () => ({
  useWorkspaceRole: () => ({ canWrite: true, isLoading: false }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from },
}));

import ComplianceDashboard from './ComplianceDashboard';

const profileA = {
  legal_name: 'Organização A',
  trading_name: null,
  country_code: 'PT',
  tax_id: null,
  registered_address: null,
  contact_email: null,
  contact_phone: null,
};

const treatmentA = {
  id: 'treatment-a',
  reference: 'TR-001',
  name: 'Tratamento A',
  description: null,
  organisation_role: 'controller',
  purposes: ['Gestão'],
  data_subject_categories: [],
  personal_data_categories: [],
  recipient_categories: [],
  third_country_transfers: false,
  transfer_destinations: [],
  transfer_safeguards: null,
  retention_period: null,
  security_measures: null,
  article_30_exception_claimed: false,
  article_30_exception_reason: null,
  status: 'draft',
  updated_at: '2026-12-13T10:00:00.000Z',
};

function setupSupabaseQueries() {
  mocks.from.mockImplementation((table: string) => {
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockImplementation(async () => ({
        data: mocks.workspace.id === 'workspace-a' && table === 'compliance_profiles' ? profileA : null,
        error: null,
      })),
      order: vi.fn().mockImplementation(async () => ({
        data: mocks.workspace.id === 'workspace-a' && table === 'compliance_treatments' ? [treatmentA] : [],
        error: null,
      })),
    };
    return builder;
  });
}

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter><QueryClientProvider client={queryClient}>{children}</QueryClientProvider></MemoryRouter>
  );
  return render(<ComplianceDashboard />, { wrapper });
}

describe('ComplianceDashboard workspace isolation', () => {
  beforeEach(() => {
    mocks.workspace = { id: 'workspace-a', user_id: 'owner-a' };
    mocks.from.mockReset();
    setupSupabaseQueries();
  });

  it('clears profile, selected treatment and edit form when switching to a workspace without a profile', async () => {
    const view = renderDashboard();

    fireEvent.click(await screen.findByRole('tab', { name: 'Organização' }));
    expect(await screen.findByDisplayValue('Organização A')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('tab', { name: 'Tratamentos' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    expect(await screen.findByText('Editar actividade de tratamento')).toBeInTheDocument();

    mocks.workspace = { id: 'workspace-b', user_id: 'owner-b' };
    view.rerender(<ComplianceDashboard />);

    await waitFor(() => {
      expect(screen.queryByText('Editar actividade de tratamento')).not.toBeInTheDocument();
    });
    fireEvent.click(await screen.findByRole('tab', { name: 'Organização' }));
    expect(screen.getByLabelText('Denominação social')).toHaveValue('');
    fireEvent.click(await screen.findByRole('tab', { name: 'Tratamentos' }));
    expect(screen.queryByText('Histórico de revisões')).not.toBeInTheDocument();
  });
});
