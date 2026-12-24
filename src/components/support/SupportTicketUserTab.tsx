import { Plus, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SupportTicketFilters } from './SupportTicketFilters';
import { SupportTicketList } from './SupportTicketList';
import { SupportTicketDetail } from './SupportTicketDetail';
import { NewTicketForm } from './NewTicketForm';
import type { ModuleKey, SupportAttachment, SupportMessage, SupportTicket, TicketEvent, TicketStatus } from './supportConfig';

export function SupportTicketUserTab({ tickets, filteredTickets, selectedTicket, messages, events, attachments, isGlobalAdmin, newTicketOpen, form, files, reply, saving, filters, onFilter, onClearFilters, onOpen, onBack, onNew, onCancelNew, onForm, onFiles, onSubmit, onReply, onReplyChange, onStatus }: {
  tickets: SupportTicket[]; filteredTickets: SupportTicket[]; selectedTicket: SupportTicket | null; messages: SupportMessage[]; events: TicketEvent[]; attachments: SupportAttachment[];
  isGlobalAdmin: boolean; newTicketOpen: boolean; form: { module: ModuleKey; category: string; subject: string; description: string }; files: File[]; reply: string; saving: boolean;
  filters: { status: 'all' | TicketStatus; module: 'all' | ModuleKey; category: string; categories: string[] };
  onFilter: (key: 'status' | 'module' | 'category', value: string) => void; onClearFilters: () => void; onOpen: (ticket: SupportTicket) => void; onBack: () => void;
  onNew: () => void; onCancelNew: () => void; onForm: (v: typeof form) => void; onFiles: (v: File[]) => void; onSubmit: (e: React.FormEvent) => void; onReply: (e: React.FormEvent) => void; onReplyChange: (v: string) => void; onStatus: (v: TicketStatus) => void;
}) {
  if (selectedTicket) return <SupportTicketDetail ticket={selectedTicket} messages={messages} events={events} attachments={attachments} reply={reply} saving={saving} isGlobalAdmin={isGlobalAdmin} onBack={onBack} onReply={onReply} onReplyChange={onReplyChange} onStatus={onStatus} />;
  return <section className="space-y-4">
    {!newTicketOpen && <div className="flex justify-end"><Button type="button" onClick={onNew}><Plus className="h-4 w-4" /> Novo pedido</Button></div>}
    {newTicketOpen && <NewTicketForm form={form} files={files} saving={saving} onForm={onForm} onFiles={onFiles} onSubmit={onSubmit} onCancel={onCancelNew} />}
    <SupportTicketFilters status={filters.status} module={filters.module} category={filters.category} categories={filters.categories} isGlobalAdmin={isGlobalAdmin} onStatus={v => onFilter('status',v)} onModule={v => onFilter('module',v)} onCategory={v => onFilter('category',v)} onClear={onClearFilters} />
    <SupportTicketList tickets={filteredTickets} isGlobalAdmin={isGlobalAdmin} onOpen={onOpen} />
  </section>;
}
