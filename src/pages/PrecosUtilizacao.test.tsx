import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT', () => {
  it('apresenta os valores propostos e identifica-os como sujeitos a aprovação', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/19 €/);
    expect(main).toHaveTextContent(/59 €/);
    expect(main).toHaveTextContent(/199 €/);
    expect(main).toHaveTextContent(/proposta comercial para validação/i);
    expect(main).toHaveTextContent(/carecem de aprovação antes da publicação/i);
    expect(main).toHaveTextContent(/Acresce IVA à taxa legal aplicável/i);
  });

  it('explica periodicidade, cancelamento, exportação e acesso sem cobrança automática', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/pagamento mensal ou anual/i);
    expect(main).toHaveTextContent(/10 mensalidades por ano/i);
    expect(main).toHaveTextContent(/cancelamento produz efeitos no fim do período pago/i);
    expect(main).toHaveTextContent(/janela de 30 dias após o cancelamento/i);
    expect(main).toHaveTextContent(/Não existe checkout nem cobrança automática na V1/i);
    expect(main).toHaveTextContent(/o acesso segue os controlos de elegibilidade e o estado da conta em vigor/i);
  });

  it('mantém ligações para privacidade, suporte e catálogo', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Ajuda e Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
    expect(screen.getByRole('link', { name: /Conhecer os módulos FKT/i })).toHaveAttribute('href', '/modulos');
  });
});
