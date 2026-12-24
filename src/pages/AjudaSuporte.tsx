import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { QueryState } from '@/components/common/QueryState';
import { Button } from '@/components/ui/button';
import { AppLayout } from '@/components/layout/AppLayout';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setPublicPageMetadata } from '@/lib/seo';
import { useAuth } from '@/contexts/AuthContext';
import { useSearchParams } from 'react-router-dom';
import { Search, Ticket, ShieldCheck } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { SupportHelpTab } from '@/components/support/SupportHelpTab';
import { SupportTicketUserTab } from '@/components/support/SupportTicketUserTab';
import { SupportManageTab } from '@/components/support/SupportManageTab';
import { SupportVisitorCta } from '@/components/support/SupportVisitorCta';
import { useSupportData } from '@/components/support/useSupportData';
import { type FAQ, type ModuleKey, type SupportTicket, type TicketStatus } from '@/components/support/supportConfig';

type SupportTab = 'help' | 'tickets' | 'manage';

export default function AjudaSuporte() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const support = useSupportData();
  const [tab, setTab] = useState<SupportTab>('help');
  const [knowledgeQuery, setKnowledgeQuery] = useState('');
  const [knowledgeModule, setKnowledgeModule] = useState<'all' | ModuleKey>('all');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'all' | TicketStatus>('all');
  const [ticketModuleFilter, setTicketModuleFilter] = useState<'all' | ModuleKey>('all');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState('all');
  const [faqToDelete, setFaqToDelete] = useState<FAQ | null>(null);

  useEffect(() => {
    setPublicPageMetadata(
      'Ajuda e Suporte — FKT',
      'Consulte as respostas frequentes públicas e saiba como obter apoio para utilizar o FKT.',
    );
  }, []);

  useEffect(() => {
    const requested = searchParams.get('tab');
    const next: SupportTab = requested === 'tickets' ? 'tickets' : requested === 'manage' && support.isGlobalAdmin ? 'manage' : 'help';
    setTab(user ? next : 'help');
  }, [searchParams, support.isGlobalAdmin, user]);

  const changeTab = (next: SupportTab) => {
    setTab(next);
    const params = new URLSearchParams(searchParams);
    if (next === 'help') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
    if (next === 'manage') support.setSelectedTicket(null);
  };

  const categories = useMemo(
    () => [...new Set(support.tickets.map(ticket => ticket.category))].sort((a, b) => a.localeCompare(b, 'pt-PT')),
    [support.tickets],
  );
  const filteredTickets = useMemo(() => support.tickets.filter(ticket =>
    (ticketStatusFilter === 'all' || ticket.status === ticketStatusFilter) &&
    (ticketModuleFilter === 'all' || ticket.module === ticketModuleFilter) &&
    (ticketCategoryFilter === 'all' || ticket.category === ticketCategoryFilter)
  ), [support.tickets, ticketStatusFilter, ticketModuleFilter, ticketCategoryFilter]);
  const filterProps = {
    status: ticketStatusFilter, module: ticketModuleFilter, category: ticketCategoryFilter, categories,
  };
  const onFilter = (key: 'status' | 'module' | 'category', value: string) => {
    if (key === 'status') setTicketStatusFilter(value as 'all' | TicketStatus);
    if (key === 'module') setTicketModuleFilter(value as 'all' | ModuleKey);
    if (key === 'category') setTicketCategoryFilter(value);
  };
  const clearFilters = () => {
    setTicketStatusFilter('all'); setTicketModuleFilter('all'); setTicketCategoryFilter('all');
  };
  const cancelFaqEdit = () => {
    support.setEditingFaq(false);
    support.setFaqForm({ id: '', module: 'core', category: 'Utilização', question: '', answer: '', is_published: false, sort_order: 10 });
  };
  const confirmDeleteFaq = async () => {
    if (!faqToDelete) return;
    await support.deleteFaq(faqToDelete);
    setFaqToDelete(null);
  };

  const page = (
    <div className={user ? 'flex flex-col space-y-6' : 'mx-auto flex w-full max-w-6xl flex-col space-y-6 px-4 py-6 sm:px-6'}>
      <PageHeader title="Ajuda e Suporte" description={user ? 'Consulte as respostas frequentes e acompanhe os seus pedidos de suporte.' : 'Consulte as respostas públicas sobre o FKT e saiba como contactar o suporte.'} />
      {user && <nav aria-label="Separadores de suporte" className="flex flex-wrap gap-2 border-b border-border pb-3">
        <Button type="button" variant={tab === 'help' ? 'default' : 'outline'} onClick={() => changeTab('help')}><Search className="h-4 w-4" /> Respostas frequentes</Button>
        <Button type="button" variant={tab === 'tickets' ? 'default' : 'outline'} onClick={() => changeTab('tickets')}><Ticket className="h-4 w-4" /> Os meus pedidos</Button>
        {support.isGlobalAdmin && <Button type="button" variant={tab === 'manage' ? 'default' : 'outline'} onClick={() => changeTab('manage')}><ShieldCheck className="h-4 w-4" /> Gestão de suporte</Button>}
      </nav>}
      <QueryState loading={support.loading} skeletonRows={3}>
        {tab === 'help' && <SupportHelpTab faqs={support.faqs} user={Boolean(user)} query={knowledgeQuery} module={knowledgeModule} onQuery={setKnowledgeQuery} onModule={setKnowledgeModule} />}
        {tab === 'tickets' && user && <SupportTicketUserTab
          tickets={support.tickets} filteredTickets={filteredTickets} selectedTicket={support.selectedTicket}
          messages={support.messages} events={support.ticketEvents} attachments={support.attachments}
          isGlobalAdmin={support.isGlobalAdmin} newTicketOpen={support.newTicketOpen} form={support.ticketForm}
          files={support.selectedFiles} reply={support.reply} saving={support.saving}
          filters={{ ...filterProps }} onFilter={onFilter} onClearFilters={clearFilters}
          onOpen={ticket => void support.openTicket(ticket)} onBack={() => support.setSelectedTicket(null)}
          onNew={() => support.setNewTicketOpen(true)} onCancelNew={() => support.setNewTicketOpen(false)}
          onForm={support.setTicketForm} onFiles={support.setSelectedFiles}
          onSubmit={event => { void support.submitTicket(event).then(ticket => { if (ticket) changeTab('tickets'); }); }}
          onReply={event => void support.submitReply(event)} onReplyChange={support.setReply}
          onStatus={status => void support.changeStatus(status)}
        />}
        {tab === 'manage' && support.isGlobalAdmin && <SupportManageTab
          tickets={support.tickets} faqs={support.faqs} filteredTickets={filteredTickets}
          filters={{ ...filterProps }} isGlobalAdmin={support.isGlobalAdmin} faqForm={support.faqForm}
          editingFaq={support.editingFaq} saving={support.saving} onFilter={onFilter} onClearFilters={clearFilters}
          onFaqChange={support.setFaqForm} onFaqSave={event => void support.saveFaq(event)}
          onFaqEdit={support.editFaq} onFaqCancel={cancelFaqEdit} onFaqDelete={setFaqToDelete}
          onOpenTicket={ticket => { changeTab('tickets'); void support.openTicket(ticket); }}
          onRefresh={() => void support.refresh()}
        />}
      </QueryState>
      {!user && <SupportVisitorCta />}
      <AlertDialog open={Boolean(faqToDelete)} onOpenChange={open => { if (!open) setFaqToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar FAQ?</AlertDialogTitle>
            <AlertDialogDescription>Esta operação elimina definitivamente a pergunta e a resposta seleccionadas. Não pode ser anulada.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={event => { event.preventDefault(); void confirmDeleteFaq(); }}>Eliminar FAQ</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

  return user ? <AppLayout>{page}</AppLayout> : (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">{page}</main>
      <Footer />
    </div>
  );
}
