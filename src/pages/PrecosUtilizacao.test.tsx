import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT', () => {
  it('apresenta a arquitectura comercial sem divulgar preços ou limites por aprovar', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/12 meses de utilização gratuita/i);
    expect(main).toHaveTextContent(/Solo/);
    expect(main).toHaveTextContent(/Pro/);
    expect(main).toHaveTextContent(/Enterprise/);
    expect(main).toHaveTextContent(/preços, limites e condições comerciais ainda não estão definidos/i);
    expect(main).not.toHaveTextContent(/19\s*€/i);
    expect(main).not.toHaveTextContent(/59\s*€/i);
    expect(main).not.toHaveTextContent(/199\s*€/i);
    expect(main).not.toHaveTextContent(/5 GB|50 GB|10 utilizadores/i);
  });

  it('divulga o período inicial aprovado sem expor condições comerciais não aprovadas', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/período inicial de 12 meses/i);
    expect(main).toHaveTextContent(/continuidade depende das condições aplicáveis/i);
    expect(main).not.toHaveTextContent(/10 mensalidades por ano/i);
    expect(main).not.toHaveTextContent(/janela de 30 dias após o cancelamento/i);
    expect(main).toHaveTextContent(/Não existe checkout nem cobrança automática/i);
    expect(main).toHaveTextContent(/condições de pagamento, renovação, cancelamento e exportação de dados serão comunicadas/i);
  });

  it('explica a relação entre Core, níveis comerciais e módulos especializados', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/módulos especializados são add-ons contratados separadamente/i);
    expect(main).toHaveTextContent(/Finance é uma capacidade do FKT Core/i);
    expect(main).toHaveTextContent(/não é um módulo comercial/i);
  });

  it('mantém ligações para privacidade, suporte e catálogo', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Ajuda e Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
    expect(screen.getByRole('link', { name: /Conhecer os módulos FKT/i })).toHaveAttribute('href', '/modulos');
  });
});
