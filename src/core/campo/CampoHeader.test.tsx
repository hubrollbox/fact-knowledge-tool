import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CampoHeader } from './CampoHeader';

describe('CampoHeader', () => {
  it('renders the shared Campo identity and the module-specific task context', () => {
    render(
      <CampoHeader
        moduleName="FKT Works"
        title="Acções atribuídas"
        description="Trabalho autorizado para executar no terreno."
      />,
    );

    expect(screen.getByRole('banner', { name: 'Cabeçalho FKT Campo' })).toBeInTheDocument();
    expect(screen.getByText('FKT · CAMPO')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Acções atribuídas' })).toBeInTheDocument();
    expect(screen.getByText('FKT Works')).toBeInTheDocument();
    expect(screen.getByText('Trabalho autorizado para executar no terreno.')).toBeInTheDocument();
  });
});
