import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UserManual } from './UserManual';

describe('FKT public user manual', () => {
  it('shows the manual chapters and lets the reader open one', () => {
    render(<UserManual />);

    fireEvent.click(screen.getByRole('button', { name: /Mostrar capítulos/i }));
    const worksChapter = screen.getByRole('button', { name: /FKT Works — manual operacional/i });
    expect(worksChapter).toBeInTheDocument();

    fireEvent.click(worksChapter);
    expect(screen.getByRole('article')).toBeInTheDocument();
    expect(screen.getByText(/2\\.1 Abrir uma obra/)).toBeInTheDocument();
  });

  it('searches inside chapter content, not only chapter titles', () => {
    render(<UserManual query="recuperação palavra-passe" />);

    expect(screen.getByRole('button', { name: /Conhecer a plataforma/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /FKT Works — manual operacional/i })).not.toBeInTheDocument();
  });

  it('does not expose a chapter when its content does not match the search', () => {
    render(<UserManual query="termo sem correspondência" />);

    expect(screen.getByText(/Não encontrámos capítulos do manual/i)).toBeInTheDocument();
  });
});
