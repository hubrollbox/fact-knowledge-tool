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
    expect(main).toHaveTextContent(/Comece pelo FKT Core\. Gratuito\./i);
    expect(main).toHaveTextContent(/base gratuita do FKT/i);
    expect(main).toHaveTextContent(/Solo/);
    expect(main).toHaveTextContent(/Pro/);
    expect(main).toHaveTextContent(/Enterprise/);
    expect(main).toHaveTextContent(/preços, limites e condições de cada nível e módulo são apresentados antes de qualquer contratação/i);
    expect(main).not.toHaveTextContent(/12 meses/i);
    expect(main).not.toHaveTextContent(/19\s*€/i);
    expect(main).not.toHaveTextContent(/59\s*€/i);
    expect(main).not.toHaveTextContent(/199\s*€/i);
    expect(main).not.toHaveTextContent(/5 GB|50 GB|10 utilizadores/i);
  });

  it('não apresenta o Core como período experimental nem sugere cobrança automática', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/O FKT Core é gratuito e pode ser utilizado sem contratar módulos especializados/i);
    expect(main).toHaveTextContent(/Não existe checkout nem cobrança automática nesta versão/i);
    expect(main).not.toHaveTextContent(/12 meses|período experimental|período inicial/i);
  });

  it('explica a relação entre o Core, Tesouraria e módulos especializados', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/Tesouraria integrada/i);
    expect(main).toHaveTextContent(/módulos especializados são contratados separadamente/i);
    expect(main).toHaveTextContent(/Pode utilizar o Core autonomamente/i);
  });

  it('mantém ligações para privacidade, suporte e catálogo', () => {
    render(<MemoryRouter><PrecosUtilizacao /></MemoryRouter>);

    expect(screen.getAllByRole('link', { name: 'Política de Privacidade' }).some(link => link.getAttribute('href') === '/privacidade')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Suporte' }).some(link => link.getAttribute('href') === '/ajuda-suporte')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Módulos' }).some(link => link.getAttribute('href') === '/modulos')).toBe(true);
  });
});
