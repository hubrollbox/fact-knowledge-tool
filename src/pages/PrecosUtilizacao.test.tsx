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

    expect(screen.getByRole('heading', { name: /Um modelo claro para cada espaço de trabalho/i })).toBeInTheDocument();
    expect(screen.getByText(/O FKT reúne módulos especializados numa única plataforma/i)).toBeInTheDocument();
    expect(screen.getByText(/Não publicamos valores indicativos como se fossem uma oferta comercial definitiva/i)).toBeInTheDocument();
    expect(screen.queryByText('29 €')).not.toBeInTheDocument();
    expect(screen.queryByText('79 €')).not.toBeInTheDocument();
    expect(screen.queryByText('149 €')).not.toBeInTheDocument();
  });

  it('explica que os preços e limites serão apresentados antes da contratação', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Perguntas frequentes' })).toBeInTheDocument();
    expect(screen.getByText('Os preços já estão disponíveis?')).toBeInTheDocument();
    expect(screen.getByText(/Serão apresentados antes de qualquer adesão paga/i)).toBeInTheDocument();
    expect(screen.getByText(/o preço, a periodicidade, o IVA aplicável e os limites concretos do plano/i)).toBeInTheDocument();
    expect(screen.getByText(/regras de membros, armazenamento, funcionalidades incluídas/i)).toBeInTheDocument();
  });

  it('mantém ligações para privacidade, suporte e catálogo', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Ajuda e Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
    expect(screen.getByRole('link', { name: /Conhecer os seis módulos FKT/i })).toHaveAttribute('href', '/modulos');
  });
});
