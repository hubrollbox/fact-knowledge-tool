import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  support: {
    user: { id: 'user-1' },
    isGlobalAdmin: false,
    loading: false,
    faqs: [],
    tickets: [],
    selectedTicket: null,
    messages: [],
    ticketEvents: [],
    attachments: [],
    reply: '',
    setReply: vi.fn(),
    newTicketOpen: false,
    setNewTicketOpen: vi.fn(),
    ticketForm: { module: 'core', category: 'Dúvida', subject: '', description: '' },
    setTicketForm: vi.fn(),
    selectedFiles: [],
    setSelectedFiles: vi.fn(),
    faqForm: { id: '', module: 'core', category: 'Utilização', question: '', answer: '', is_published: false, sort_order: 10 },
    setFaqForm: vi.fn(),
    editingFaq: false,
    setEditingFaq: vi.fn(),
    saving: false,
    refresh: vi.fn(),
    loadTickets: vi.fn(),
    openTicket: vi.fn(),
    submitTicket: vi.fn(),
    submitReply: vi.fn(),
    changeStatus: vi.fn(),
    saveFaq: vi.fn(),
    editFaq: vi.fn(),
    deleteFaq: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.support.user }) }));
vi.mock('@/components/support/useSupportData', async () => {
  const React = await import('react');
  return {
    useSupportData: () => {
      const [newTicketOpen, setNewTicketOpen] = React.useState(false);
      return { ...mocks.support, newTicketOpen, setNewTicketOpen };
    },
  };
});
vi.mock('@/components/layout/AppLayout', () => ({ AppLayout: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

import AjudaSuporte from './AjudaSuporte';

function LocationDisplay() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

describe('Ajuda e Suporte', () => {
  beforeEach(() => {
    mocks.support.newTicketOpen = false;
    mocks.support.isGlobalAdmin = false;
  });

  it('sincroniza o separador de pedidos e disponibiliza a abertura de novo pedido', () => {
    render(<MemoryRouter initialEntries={['/ajuda-suporte']}><AjudaSuporte /><LocationDisplay /></MemoryRouter>);

    expect(screen.getByRole('button', { name: /Respostas frequentes/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Os meus pedidos/i }));
    expect(screen.getByTestId('location')).toHaveTextContent('/ajuda-suporte?tab=tickets');
    fireEvent.click(screen.getByRole('button', { name: /Novo pedido/i }));
    expect(screen.getByRole('heading', { name: /Novo pedido de suporte/i })).toBeInTheDocument();
  });
});
