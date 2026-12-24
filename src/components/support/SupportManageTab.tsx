import { RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SupportTicketFilters } from './SupportTicketFilters';
import { SupportTicketList } from './SupportTicketList';
import { SupportFaqForm } from './SupportFaqForm';
import type { FAQ, SupportTicket, ModuleKey, TicketStatus } from './supportConfig';

export function SupportManageTab({ tickets, faqs, filteredTickets, filters, isGlobalAdmin, faqForm, editingFaq, saving, onFilter, onClearFilters, onFaqChange, onFaqSave, onFaqEdit, onFaqCancel, onFaqDelete, onOpenTicket, onRefresh }: {
  tickets: SupportTicket[]; faqs: FAQ[]; filteredTickets: SupportTicket[];
  filters: { status: 'all' | TicketStatus; module: 'all' | ModuleKey; category: string; categories: string[] };
  isGlobalAdmin: boolean; faqForm: { id: string; module: ModuleKey; category: string; question: string; answer: string; is_published: boolean; sort_order: number };
  editingFaq: boolean; saving: boolean; onFilter: (key: 'status' | 'module' | 'category', value: string) => void; onClearFilters: () => void;
  onFaqChange: (v: typeof faqForm) => void; onFaqSave: (e: React.FormEvent) => void; onFaqEdit: (faq: FAQ) => void; onFaqCancel: () => void; onFaqDelete: (faq: FAQ) => void; onOpenTicket: (ticket: SupportTicket) => void; onRefresh: () => void;
}) {
  return <section className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Pedidos de suporte</h2><p className="text-sm text-muted-foreground">Apenas o Administrador Global pode gerir FAQ e pedidos.</p></div><Button type="button" variant="outline" onClick={onRefresh}><RefreshCw className="h-4 w-4" /> Actualizar</Button></div>
    <div id="support" className="scroll-mt-24 space-y-3"><h3 className="font-semibold">Pedidos recebidos ({tickets.length})</h3><SupportTicketFilters status={filters.status} module={filters.module} category={filters.category} categories={filters.categories} isGlobalAdmin={isGlobalAdmin} onStatus={v => onFilter('status',v)} onModule={v => onFilter('module',v)} onCategory={v => onFilter('category',v)} onClear={onClearFilters} /><SupportTicketList tickets={filteredTickets} isGlobalAdmin={isGlobalAdmin} onOpen={onOpenTicket} /></div>
    <SupportFaqForm value={faqForm} editing={editingFaq} saving={saving} faqs={faqs} onChange={onFaqChange} onSave={onFaqSave} onEdit={onFaqEdit} onCancel={onFaqCancel} onDelete={onFaqDelete} />
  </section>;
}
