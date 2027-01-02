import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT', () => {
  it('apresenta o Core gratuito e deixa claro que não existe subscrição sem módulos', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);
    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/FKT Core/i);
    expect(main).toHaveTextContent(/0 €/);
    expect(main).toHaveTextContent(/Não existe uma subscrição paga apenas pelo acesso à plataforma/i);
    expect(main).toHaveTextContent(/Não existe cobrança de subscrição sem módulos/i);
  });

  it('apresenta os preços mensais aprovados por módulo e escalão', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);
    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/FKT Obras/);
    expect(main).toHaveTextContent(/29 €/);
    expect(main).toHaveTextContent(/69 €/);
    expect(main).toHaveTextContent(/FKT Inspeção/);
    expect(main).toHaveTextContent(/19 €/);
    expect(main).toHaveTextContent(/39 €/);
    expect(main).toHaveTextContent(/FKT Conformidade/);
    expect(main).toHaveTextContent(/49 €/);
    expect(main).toHaveTextContent(/FKT Vistoria/);
    expect(main).toHaveTextContent(/15 €/);
    expect(main).toHaveTextContent(/FKT Jurídico/);
    expect(main).toHaveTextContent(/FKT Veterinária/);
    expect(main).toHaveTextContent(/FKT Frotas/);
    expect(main).toHaveTextContent(/Sob proposta/);
  });

  it('apresenta descontos progressivos e regra de não acumulação', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);
    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/2 módulos/);
    expect(main).toHaveTextContent(/3 a 4 módulos/);
    expect(main).toHaveTextContent(/5 ou mais módulos/);
    expect(main).toHaveTextContent(/5%/);
    expect(main).toHaveTextContent(/10%/);
    expect(main).toHaveTextContent(/15%/);
    expect(main).toHaveTextContent(/aplica-se apenas o desconto mais vantajoso/i);
  });

  it('inclui Campo e Escritório sem cobrança separada e explicita o IVA', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);
    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/FKT Campo e o FKT Escritório/);
    expect(main).toHaveTextContent(/não têm cobrança separada/i);
    expect(main).toHaveTextContent(/acresce IVA à taxa legal/i);
  });

  it('mantém o Programa Fundador sem divulgar benefícios quantitativos', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);
    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/Programa Fundador/);
    expect(main).toHaveTextContent(/condições comerciais especiais/i);
  });

  it('não anuncia checkout nem cobrança automática', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);
    expect(screen.getByRole('main')).toHaveTextContent(/Não existe checkout nem cobrança automática/i);
  });
});
