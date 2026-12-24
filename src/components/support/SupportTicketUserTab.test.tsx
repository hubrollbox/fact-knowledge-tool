import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SupportTicketUserTab } from './SupportTicketUserTab';
import type { TicketFormValue } from './supportConfig';

function Harness() {
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [form, setForm] = useState<TicketFormValue>({ module: 'core', category: 'Dúvida', subject: '', description: '' });
  return <SupportTicketUserTab
    filteredTickets={[]} selectedTicket={null} messages={[]} events={[]} attachments={[]}
    isGlobalAdmin={false} newTicketOpen={newTicketOpen} form={form} files={[]} reply="" saving={false}
    filters={{ status: 'all', module: 'all', category: 'all', categories: [] }}
    onFilter={() => {}} onClearFilters={() => {}} onOpen={() => {}} onBack={() => {}}
    onNew={() => setNewTicketOpen(true)} onCancelNew={() => setNewTicketOpen(false)}
    onForm={setForm} onFiles={() => {}} onSubmit={event => event.preventDefault()}
    onReply={event => event.preventDefault()} onReplyChange={() => {}} onStatus={() => {}}
  />;
}

describe('Support ticket user view', () => {
  it('opens the new ticket form from the visible action', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /Novo pedido/i }));
    expect(screen.getByRole('heading', { name: /Novo pedido de suporte/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Assunto')).toBeInTheDocument();
  });
});
