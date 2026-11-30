import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — informação pública', () => {
  it('não publica preços nem limites não aprovados', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Preços e utilização' })).toBeInTheDocument();
    expect(screen.getByText(/Os preços finais e os limites de cada plano ainda não estão publicados/i)).toBeInTheDocument();
    expect(screen.getByText(/workspace como unidade comercial de referência/i)).toBeInTheDocument();
    expect(screen.queryByText(/29\s*€/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/19\s*€/i)).not.toBeInTheDocument();
  });

  it('explica as regras do piloto, cancelamento e dados pessoais', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByText('Como posso participar no piloto?')).toBeInTheDocument();
    expect(screen.getByText('Como funciona o cancelamento?')).toBeInTheDocument();
    expect(screen.getByText('Como são tratados os meus dados e onde obtenho ajuda?')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Ajuda e Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
  });
});
