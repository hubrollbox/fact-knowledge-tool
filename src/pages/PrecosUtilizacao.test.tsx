import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import PrecosUtilizacao from './PrecosUtilizacao';

describe('Preços e utilização — FKT', () => {
  it('apresenta o Core gratuito e os níveis comerciais sem inventar preços ou limites', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/FKT Core/i);
    expect(main).toHaveTextContent(/Gratuito\./i);
    expect(main).toHaveTextContent(/FKT Core é gratuito/i);
    expect(main).toHaveTextContent(/Solo/);
    expect(main).toHaveTextContent(/Pro/);
    expect(main).toHaveTextContent(/Enterprise/);
    expect(main).toHaveTextContent(/preços gerais, limites e condições comerciais ainda estão por definir/i);
    expect(main).not.toHaveTextContent(/12 meses/i);
    expect(main).not.toHaveTextContent(/19\s*€/i);
    expect(main).not.toHaveTextContent(/59\s*€/i);
    expect(main).not.toHaveTextContent(/199\s*€/i);
    expect(main).not.toHaveTextContent(/5 GB|50 GB|10 utilizadores/i);
  });

  it('não apresenta o Core como período experimental nem sugere cobrança automática', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/O FKT Core é gratuito\. Pode começar a utilizá-lo sem contratar um módulo especializado/i);
    expect(main).toHaveTextContent(/não existe, nesta fase, cobrança ou checkout automático na plataforma/i);
    expect(main).not.toHaveTextContent(/12 meses|período experimental|período inicial/i);
  });

  it('explica a relação entre o Core, Tesouraria e módulos especializados', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/Tesouraria integrada/i);
    expect(main).toHaveTextContent(/módulos especializados são contratados separadamente/i);
    expect(main).toHaveTextContent(/Core é a base transversal da plataforma e tem utilidade própria/i);
  });

  it('mantém ligações para privacidade, suporte e catálogo', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Aplicações' }).some(link => link.getAttribute('href') === '/modulos')).toBe(true);
  });
});
