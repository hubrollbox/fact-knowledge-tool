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

function renderActivation(moduleSlug: 'obras' | 'compliance' | 'juridico' | 'fleet' = 'obras') {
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
    const { onModuleChange } = renderActivation();
    expect(screen.getByRole('option', { name: 'FKT Conformidade' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Módulo' }), {
      target: { value: 'compliance' },
    });
    expect(onModuleChange).toHaveBeenCalledWith('compliance');
  });

  it('offers Fleet in the module selector', () => {
    const { onModuleChange } = renderActivation();
    expect(screen.getByRole('option', { name: 'FKT Frotas' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Módulo' }), {
      target: { value: 'fleet' },
    });
    expect(onModuleChange).toHaveBeenCalledWith('fleet');
  });

  it('shows Fleet as restricted to authorised pilots', () => {
    const { onActivate } = renderActivation('fleet');
    expect(screen.getByText(/está em desenvolvimento.*workspaces autorizados para piloto/i)).toBeInTheDocument();
    const activateButton = screen.getByRole('button', { name: 'Activar módulo' });
    expect(activateButton).toBeEnabled();
    fireEvent.click(activateButton);
    expect(onActivate).toHaveBeenCalledWith(workspace);
  });

  it('shows Compliance as available for controlled pilots', () => {
    const { onActivate } = renderActivation('compliance');
    expect(screen.getByText(/pode ser activado manualmente para demonstrações, pilotos ou testes controlados/i)).toBeInTheDocument();
    const activateButton = screen.getByRole('button', { name: 'Activar módulo' });
    expect(activateButton).toBeEnabled();
    fireEvent.click(activateButton);
    expect(onActivate).toHaveBeenCalledWith(workspace);
  });

  it('keeps Lex activation blocked', () => {
    renderActivation('juridico');
    expect(screen.getByRole('button', { name: 'Bloqueado' })).toBeDisabled();
    expect(screen.getByText(/activação manual está bloqueada/i)).toBeInTheDocument();
  });
});
