import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import CampoAccessChoice from './CampoAccessChoice';

describe('FKT Campo access choice', () => {
  it('keeps internal staff and external portal entry points separate', () => {
    render(
      <MemoryRouter>
        <CampoAccessChoice />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /sou colaborador/i })).toHaveAttribute('href', '/campo');
    expect(screen.getByRole('link', { name: /tenho acesso externo/i })).toHaveAttribute('href', '/portal');
    expect(screen.getByText(/os acessos são independentes/i)).toBeInTheDocument();
  });
});
