import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT', () => {
  it('apresenta os três preços de referência sem os tratar como oferta contratual', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: /Preços por módulo/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'FKT Works' })).toBeInTheDocument();
    expect(screen.getAllByText('29 €')).toHaveLength(2);
    expect(screen.getByText('79 €')).toBeInTheDocument();
    expect(screen.getByText('149 €')).toBeInTheDocument();
    expect(screen.getByText(/não constituem, nesta fase, uma oferta comercial vinculativa/i)).toBeInTheDocument();
    expect(screen.getByText(/limites de utilização.*estão a ser fechados/i)).toBeInTheDocument();
  });

  it('apresenta o modelo comercial do FKT Inspect sem prometer funcionalidades não validadas', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'FKT Inspect' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Piloto fundador' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Operador' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Multi-site' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Inspect Pro' })).toBeInTheDocument();
    expect(screen.getByText('39 €')).toBeInTheDocument();
    expect(screen.getByText(/2–5 locais/)).toBeInTheDocument();
    expect(screen.getByText('32 €')).toBeInTheDocument();
    expect(screen.getByText(/6–20 locais/)).toBeInTheDocument();
    expect(screen.getByText(/15 €\/mês/)).toBeInTheDocument();
    expect(screen.getByText(/não certifica o estabelecimento/i)).toBeInTheDocument();
    expect(screen.getByText(/única fase de entrada recomendada neste momento/i)).toBeInTheDocument();
  });

  it('explica o modelo por workspace, desconto anual, piloto e condições ainda em definição', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByText('Porque é que o preço é por workspace?')).toBeInTheDocument();
    expect(screen.getByText('Existe desconto anual?')).toBeInTheDocument();
    expect(screen.getByText('Como posso participar no piloto?')).toBeInTheDocument();
    expect(screen.getByText('Como funciona o cancelamento?')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Ajuda e Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
  });
});
