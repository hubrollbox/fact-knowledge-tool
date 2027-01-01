import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT', () => {
  it('apresenta o Core gratuito e os preços aprovados dos três níveis', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/FKT Core/i);
    expect(main).toHaveTextContent(/Gratuito/i);
    expect(main).toHaveTextContent(/Solo/);
    expect(main).toHaveTextContent(/19 €/);
    expect(main).toHaveTextContent(/190 €/);
    expect(main).toHaveTextContent(/Pro/);
    expect(main).toHaveTextContent(/59 €/);
    expect(main).toHaveTextContent(/590 €/);
    expect(main).toHaveTextContent(/Enterprise/);
    expect(main).toHaveTextContent(/Desde 199 €/);
    expect(main).toHaveTextContent(/Desde 1 990 €/);
    expect(main).toHaveTextContent(/acresce IVA à taxa legal/i);
  });

  it('apresenta os limites de utilizadores, workspaces e armazenamento acordados', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/1 utilizador/);
    expect(main).toHaveTextContent(/1 espaço de trabalho/);
    expect(main).toHaveTextContent(/5 GB/);
    expect(main).toHaveTextContent(/Até 5 utilizadores/);
    expect(main).toHaveTextContent(/Até 3 espaços de trabalho/);
    expect(main).toHaveTextContent(/50 GB/);
    expect(main).toHaveTextContent(/Desde 10 utilizadores/);
    expect(main).toHaveTextContent(/Definidos por contrato/);
  });

  it('explica a modalidade anual de dez mensalidades', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/modalidade anual corresponde ao pagamento de 10 mensalidades/i);
    expect(main).toHaveTextContent(/2 mensalidades sem cobrança/i);
  });

  it('mantém o Core gratuito e não o apresenta como período experimental', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/FKT Core é gratuito/i);
    expect(main).toHaveTextContent(/Sem período experimental/i);
    expect(main).toHaveTextContent(/12 meses consecutivos sem actividade funcional/i);
    expect(main).toHaveTextContent(/não existe contratação, checkout ou pagamento online/i);
    expect(main).toHaveTextContent(/Iniciar sessão, navegar ou consultar informação não reinicia esse prazo/i);
  });

  it('explica que os módulos são add-ons e o armazenamento adicional é transversal', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/Todos os módulos especializados são add-ons/i);
    expect(main).toHaveTextContent(/Capacidade adicional: preço a definir/i);
    expect(main).toHaveTextContent(/Tesouraria/i);
  });
});
