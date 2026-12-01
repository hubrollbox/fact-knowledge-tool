import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT Works', () => {
  it('apresenta os três preços de referência sem os tratar como oferta contratual', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: /Preços simples\. Por equipa/i })).toBeInTheDocument();
    expect(screen.getByText('29 €')).toBeInTheDocument();
    expect(screen.getByText('79 €')).toBeInTheDocument();
    expect(screen.getByText('149 €')).toBeInTheDocument();
    expect(screen.getByText(/não constituem, nesta fase, uma oferta comercial vinculativa/i)).toBeInTheDocument();
    expect(screen.getByText(/limites de utilização.*estão a ser fechados/i)).toBeInTheDocument();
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