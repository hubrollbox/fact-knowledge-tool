import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CampoShell } from './CampoShell';

describe('CampoShell', () => {
  it('renders the shared Campo identity, module and workspace context', () => {
    render(
      <MemoryRouter>
        <CampoShell moduleName="FKT Obras" workspaceName="Obra Norte" onSignOut={vi.fn()}>
          <p>Conteúdo operacional</p>
        </CampoShell>
      </MemoryRouter>,
    );

    expect(screen.getByText('FKT · CAMPO')).toBeInTheDocument();
    expect(screen.getByText('FKT Obras')).toBeInTheDocument();
    expect(screen.getByText('Obra Norte')).toBeInTheDocument();
    expect(screen.getByText('Conteúdo operacional')).toBeInTheDocument();
    const helpLinks = screen.getAllByRole('link', { name: 'Ajuda' });
    expect(helpLinks).toHaveLength(2);
    helpLinks.forEach((link) => expect(link).toHaveAttribute('href', '/ajuda-suporte'));
  });

  it('requests session termination from the shared action', () => {
    const onSignOut = vi.fn();
    render(
      <MemoryRouter>
        <CampoShell moduleName="FKT Inspecção" onSignOut={onSignOut}>
          <p>Conteúdo</p>
        </CampoShell>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Terminar sessão' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
