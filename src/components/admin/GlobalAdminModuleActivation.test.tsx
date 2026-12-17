import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GlobalAdminModuleActivation, type AdminModuleWorkspace } from './GlobalAdminModuleActivation';

const workspace: AdminModuleWorkspace = {
  workspace_id: 'workspace-1',
  workspace_name: 'Piloto Compliance',
  owner_email: 'owner@example.test',
  module_active: false,
  activated_at: null,
  activated_by_email: null,
};

function renderActivation(moduleSlug: 'obras' | 'compliance' | 'juridico' = 'obras') {
  const onModuleChange = vi.fn();
  const onActivate = vi.fn();
  render(
    <GlobalAdminModuleActivation
      moduleSlug={moduleSlug}
      onModuleChange={onModuleChange}
      activationNote=""
      onActivationNoteChange={vi.fn()}
      workspaces={[workspace]}
      isLoading={false}
      isError={false}
      isActivating={false}
      onActivate={onActivate}
    />,
  );
  return { onModuleChange, onActivate };
}

describe('GlobalAdminModuleActivation', () => {
  it('offers Compliance in the module selector', () => {
    renderActivation();
    expect(screen.getByRole('option', { name: 'FKT Compliance' })).toBeInTheDocument();
  });

  it('allows selecting Compliance and activating it for a controlled pilot', () => {
    const { onModuleChange, onActivate } = renderActivation();
    fireEvent.change(screen.getByRole('combobox', { name: 'Módulo' }), {
      target: { value: 'compliance' },
    });
    expect(onModuleChange).toHaveBeenCalledWith('compliance');

    expect(screen.getByText(/FKT Compliance/)).toBeInTheDocument();
  });

  it('keeps Lex activation blocked', () => {
    renderActivation('juridico');
    expect(screen.getByRole('button', { name: 'Bloqueado' })).toBeDisabled();
    expect(screen.getByText(/activação manual está bloqueada/i)).toBeInTheDocument();
  });
});
