import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT', () => {
  it('explica o modelo de subscrição sem publicar valores não confirmados', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const content = screen.getByRole('main');
    expect(content).toHaveTextContent(/Os preços mantêm-se sob consulta\. Os valores e limites comerciais serão comunicados individualmente quando estiverem definidos e confirmados/i);
    expect(content.textContent).not.toMatch(/(?:\d[\d.,\s]*\s*(?:€|EUR\b)|(?:€|EUR\b)\s*\d)/i);
  });

  it('explica que os preços e limites serão apresentados antes da contratação', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByText(/Serão apresentados antes de qualquer adesão paga/i)).toBeInTheDocument();
    const conditions = screen.getAllByText(/Antes de qualquer contratação/i).find(element => element.textContent?.includes('periodicidade'));
    for (const requirement of ['preço', 'periodicidade', 'IVA', 'limites', 'funcionalidades', 'suporte', 'cancelamento']) {
      expect(conditions).toHaveTextContent(requirement);
    }
    expect(screen.getByText(/Na V1 não existem pagamentos nem checkout/i)).toBeInTheDocument();
    expect(screen.getByText(/Depois da confirmação do email, cada conta aguarda aprovação do Administrador Global/i)).toBeInTheDocument();
  });

  it('mantém ligações para privacidade, suporte e catálogo', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Ajuda e Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
    expect(screen.getByRole('link', { name: /Conhecer os módulos FKT/i })).toHaveAttribute('href', '/modulos');
  });
});
