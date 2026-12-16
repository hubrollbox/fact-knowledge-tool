import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { QueryState } from '@/components/common/QueryState';
import { useCallback, useEffect, useRef, useState } from 'react';
import { setPublicPageMetadata } from '@/lib/seo';
import { MessageSquare, Plus, Send, ShieldCheck, Ticket, ChevronLeft, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useAuth } from '@/contexts/AuthContext';
import { openPrivateStorageFile } from '@/lib/openPrivateStorageFile';
import { Link, useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { AdminShell } from '@/components/admin/AdminShell';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { UserManual } from '@/components/support/UserManual';
import { filterKnowledgeFaqs, getPublicKnowledgeFaqs, getSupportModuleLabel, getVisibleSupportModules } from '@/lib/supportFaq';

type ModuleKey = 'core' | 'works' | 'lex' | 'vet' | 'dev' | 'inspect' | 'perito' | 'compliance';
type TicketStatus = 'open' | 'in_progress' | 'waiting_user' | 'resolved';
type FAQ = {
  id: string; module: ModuleKey; category: string; question: string; answer: string;
  is_published: boolean; sort_order: number; reviewed_at: string | null;
};
type SupportTicket = {
  id: string; reference_code: string; created_by: string; module: ModuleKey;
  category: string; subject: string; description: string; status: TicketStatus;
  created_at: string; updated_at: string;
};
type SupportMessage = { id: string; ticket_id: string; author_id: string; body: string; created_at: string };
type TicketEvent = { id: string; ticket_id: string; actor_id: string | null; event_type: 'created' | 'status_changed'; old_status: TicketStatus | null; new_status: TicketStatus; created_at: string };

const db = supabase as unknown as SupabaseClient;
const modules: { value: ModuleKey; label: string; description: string; status: string }[] = [
  { value: 'core', label: 'FKT Core (inclui Finance)', description: 'Conta, workspace, equipa, permissões e tesouraria Finance.', status: 'Base comum' },
  { value: 'works', label: 'FKT Works', description: 'Diário da obra, ocorrências, fotografias, decisões e ações de fiscalização.', status: 'Piloto controlado' },
  { value: 'inspect', label: 'FKT Inspect', description: 'Organização e acompanhamento dos processos HACCP, procedimentos, monitorização, higienização, receção, rastreabilidade e ações corretivas.', status: 'Acesso não aberto' },
  { value: 'perito', label: 'FKT Perito', description: 'Vistorias imobiliárias, observações, evidências e relatórios técnicos.', status: 'Acesso não aberto' },
  { value: 'lex', label: 'FKT Lex', description: 'Dossiers, clientes e conflitos, factos, documentos, análise FIRAC, prazos e cronologia.', status: 'Avaliação por convite' },
  { value: 'vet', label: 'FKT Vet', description: 'Fichas de animais, histórico sanitário, ninhadas e alojamento.', status: 'Acesso não aberto' },
  { value: 'compliance', label: 'FKT Compliance', description: 'Organização de obrigações, controlos, evidências e avaliações humanas no âmbito RGPD e Lei n.º 58/2019.', status: 'Não disponível para pedido de activação' },
  { value: 'dev', label: 'FKT Dev (histórico)', description: 'Classificação preservada apenas para consultar pedidos e FAQ históricos.', status: 'Histórico · não disponível para novos pedidos' },
];
const ticketModules = modules.filter(item => item.value !== 'dev');

const statusLabels: Record<TicketStatus, string> = {
  open: 'Aberto', in_progress: 'Em análise', waiting_user: 'A aguardar resposta', resolved: 'Resolvido',
};
const statusStyles: Record<TicketStatus, string> = {
  open: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  in_progress: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  waiting_user: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  resolved: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
};
const inputClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';


function moduleToneClass(key: ModuleKey) {
  const tones: Record<ModuleKey, string> = {
    core: 'border-l-slate-300 bg-muted/40 text-foreground',
    works: 'border-l-blue-900 bg-blue-50 text-blue-950 dark:border-l-blue-400 dark:bg-blue-950/40 dark:text-blue-100',
    vet: 'border-l-amber-800 bg-amber-50 text-amber-950 dark:border-l-amber-400 dark:bg-amber-950/40 dark:text-amber-100',
    dev: 'border-l-slate-700 bg-slate-100 text-slate-900 dark:border-l-slate-400 dark:bg-slate-800/60 dark:text-slate-100',
    perito: 'border-l-cyan-800 bg-cyan-50 text-cyan-950 dark:border-l-cyan-400 dark:bg-cyan-950/40 dark:text-cyan-100',
    inspect: 'border-l-[hsl(96_18%_25%)] bg-[hsl(90_14%_93%)] text-[hsl(96_18%_22%)] dark:border-l-[hsl(96_20%_48%)] dark:bg-[hsl(96_14%_17%)] dark:text-[hsl(90_18%_88%)]',
    lex: 'border-l-rose-950 bg-rose-50 text-rose-950 dark:border-l-rose-400 dark:bg-rose-950/40 dark:text-rose-100',
    compliance: 'border-l-violet-800 bg-violet-50 text-violet-950 dark:border-l-violet-400 dark:bg-violet-950/40 dark:text-violet-100',
  };
  return tones[key];
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function formatReviewDate(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium' }).format(new Date(value));
}

export default function AjudaSuporte() {
  useEffect(() => {
    setPublicPageMetadata(
      'Ajuda e Suporte — FKT',
      'Consulte o manual, pesquise respostas frequentes e encontre apoio para utilizar o FKT e os seus módulos.',
    );
  }, []);
  const { user, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const [isGlobalAdmin, setIsGlobalAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'help' | 'tickets' | 'manage'>(() => user && searchParams.get('tab') === 'manage' ? 'manage' : user && searchParams.get('tab') === 'tickets' ? 'tickets' : 'help');
  const [knowledgeQuery, setKnowledgeQuery] = useState('');
  const [knowledgeModule, setKnowledgeModule] = useState<'all' | ModuleKey>('all');
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'all' | TicketStatus>('all');
  const [ticketModuleFilter, setTicketModuleFilter] = useState<'all' | ModuleKey>('all');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState('all');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const ticketLoadRequest = useRef(0);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [ticketEvents, setTicketEvents] = useState<TicketEvent[]>([]);
  const [reply, setReply] = useState('');
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({ module: 'core' as ModuleKey, category: 'Dúvida', subject: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [attachments, setAttachments] = useState<Array<{id:string;file_name:string;storage_path:string;file_size:number}>>([]);
  const [faqForm, setFaqForm] = useState({ id: '', module: 'core' as ModuleKey, category: 'Utilização', question: '', answer: '', is_published: false, sort_order: 10 });
  const [editingFaq, setEditingFaq] = useState(false);
  const faqModules = modules.filter(item => item.value !== 'dev' || (editingFaq && faqForm.module === 'dev'));

  const loadFaqs = useCallback(async () => {
    const { data, error } = await db.from('fkt_support_faq').select('*').order('sort_order').order('created_at', { ascending: false });
    if (error) throw error;
    setFaqs((data ?? []) as FAQ[]);
  }, []);

  const loadTickets = useCallback(async () => {
    const { data, error } = await db.from('fkt_support_tickets').select('*').order('updated_at', { ascending: false });
    if (error) throw error;
    setTickets((data ?? []) as SupportTicket[]);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: adminValue, error: adminError }] = await Promise.all([
        db.rpc('is_fkt_global_admin'),
      ]);
      if (adminError) throw adminError;
      setIsGlobalAdmin(adminValue === true);
      await Promise.all([loadFaqs(), loadTickets()]);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível carregar a área de suporte.');
    } finally {
      setLoading(false);
    }
  }, [loadFaqs, loadTickets]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        await loadFaqs();
        if (user) {
          const { data, error } = await db.rpc('is_fkt_global_admin');
          if (error) throw error;
          if (active) {
            setIsGlobalAdmin(data === true);
            if (data !== true && searchParams.get('tab') === 'manage') setTab('help');
          }
          await loadTickets();
        } else {
          setIsGlobalAdmin(false);
          setTickets([]);
          setSelectedTicket(null);
          setMessages([]);
          setTicketEvents([]);
          setAttachments([]);
          setTab('help');
        }
      } catch (error: unknown) {
        if (active) toast.error(error instanceof Error ? error.message : 'Não foi possível carregar a área de suporte.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user, loadFaqs, loadTickets]);

  const openTicket = async (ticket: SupportTicket) => {
    const requestId = ++ticketLoadRequest.current;
    setMessages([]);
    setTicketEvents([]);
    setAttachments([]);
    setSelectedTicket(ticket);
    const [{ data, error }, events] = await Promise.all([
      db.from('fkt_support_messages').select('*').eq('ticket_id', ticket.id).order('created_at'),
      db.from('fkt_support_ticket_events').select('*').eq('ticket_id', ticket.id).order('created_at'),
    ]);
    if (requestId !== ticketLoadRequest.current) return;
    if (error) { toast.error('Não foi possível carregar as mensagens.'); return; }
    if (events.error) { toast.error('Não foi possível carregar o histórico do pedido.'); return; }
    setMessages((data ?? []) as SupportMessage[]);
    setTicketEvents((events.data ?? []) as TicketEvent[]);
    const { data: fileRows, error: fileError } = await db.from('fkt_support_attachments').select('*').eq('ticket_id', ticket.id).order('created_at');
    if (requestId !== ticketLoadRequest.current) return;
    if (fileError) { toast.error('Não foi possível carregar os anexos.'); return; }
    const storedFiles = (fileRows ?? []) as Array<{id:string;file_name:string;storage_path:string;file_size:number}>;
    setAttachments(storedFiles);
    // File access is checked by Storage RLS only when the user opens it.
  };

  const submitTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || ticketForm.module === 'dev' || !ticketForm.subject.trim() || !ticketForm.description.trim()) return;
    if (selectedFiles.some(file => file.size > 10 * 1024 * 1024)) { toast.error('Cada anexo deve ter no máximo 10 MB.'); return; }
    setSaving(true);
    const { data, error } = await db.from('fkt_support_tickets').insert({
      created_by: user.id, module: ticketForm.module, category: ticketForm.category,
      subject: ticketForm.subject.trim(), description: ticketForm.description.trim(),
    }).select('*').single();
    if (!error && data && selectedFiles.length) {
      for (const file of selectedFiles) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = user.id + '/' + data.id + '/' + crypto.randomUUID() + '-' + safeName;
        const upload = await db.storage.from('fkt-support-attachments').upload(storagePath, file, { contentType: file.type || 'application/octet-stream', upsert: false });
        if (upload.error) { toast.error('Pedido criado, mas o anexo ' + file.name + ' não foi enviado.'); continue; }
        const record = await db.from('fkt_support_attachments').insert({ ticket_id: data.id, uploaded_by: user.id, file_name: file.name, storage_path: storagePath, content_type: file.type || null, file_size: file.size });
        if (record.error) {
          const cleanup = await db.storage.from('fkt-support-attachments').remove([storagePath]);
          if (cleanup.error) {
            toast.error('Não foi possível registar nem remover o anexo ' + file.name + '. Contacte o suporte para limpeza.');
          } else {
            toast.error('Pedido criado; o anexo ' + file.name + ' não foi registado e foi removido.');
          }
        }
      }
    }
    setSaving(false);
    if (error) { toast.error(error.message || 'Não foi possível enviar o pedido.'); return; }
    setSelectedFiles([]);
    setTicketForm({ module: 'core', category: 'Dúvida', subject: '', description: '' });
    setNewTicketOpen(false);
    await loadTickets();
    toast.success(`Pedido ${data.reference_code} criado.`);
    await openTicket(data as SupportTicket);
    setTab('tickets');
  };

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !selectedTicket || !reply.trim()) return;
    setSaving(true);
    const { error } = await db.from('fkt_support_messages').insert({
      ticket_id: selectedTicket.id, author_id: user.id, body: reply.trim(),
    });
    setSaving(false);
    if (error) { toast.error(error.message || 'Não foi possível enviar a resposta.'); return; }
    setReply('');
    await loadTickets();
    const { data: refreshedTicket, error: refreshError } = await db
      .from('fkt_support_tickets').select('*').eq('id', selectedTicket.id).single();
    if (refreshError) {
      toast.error('Resposta enviada, mas não foi possível actualizar o estado apresentado.');
      return;
    }
    await openTicket(refreshedTicket as SupportTicket);
  };

  const changeStatus = async (status: TicketStatus) => {
    if (!isGlobalAdmin || !selectedTicket) return;
    const { error } = await db.from('fkt_support_tickets').update({ status }).eq('id', selectedTicket.id);
    if (error) { toast.error(error.message || 'Não foi possível alterar o estado.'); return; }
    const updated = { ...selectedTicket, status };
    setSelectedTicket(updated);
    setTickets(current => current.map(ticket => ticket.id === updated.id ? updated : ticket));
    // The database trigger records the status transition; reload the ticket
    // so its history reflects the event immediately.
    await openTicket(updated);
    toast.success('Estado actualizado.');
  };

  const saveFaq = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isGlobalAdmin || !user || !faqForm.question.trim() || !faqForm.answer.trim() || !faqForm.category.trim()) return;
    if (!Number.isSafeInteger(Number(faqForm.sort_order)) || Number(faqForm.sort_order) < 0) {
      toast.error('A ordem deve ser um número inteiro igual ou superior a zero.');
      return;
    }
    if (faqForm.module === 'dev' && faqForm.is_published) { toast.error('As FAQ históricas do FKT Dev não podem voltar a ser publicadas.'); return; }
    setSaving(true);
    const payload = {
      module: faqForm.module, category: faqForm.category.trim(), question: faqForm.question.trim(),
      answer: faqForm.answer.trim(), is_published: faqForm.is_published,
      sort_order: Number(faqForm.sort_order),
      updated_by: user.id, reviewed_at: faqForm.is_published ? new Date().toISOString() : null,
      ...(faqForm.id ? {} : { created_by: user.id }),
    };
    const result = faqForm.id
      ? await db.from('fkt_support_faq').update(payload).eq('id', faqForm.id)
      : await db.from('fkt_support_faq').insert(payload);
    setSaving(false);
    if (result.error) { toast.error(result.error.message || 'Não foi possível guardar a FAQ.'); return; }
    setFaqForm({ id: '', module: 'core', category: 'Utilização', question: '', answer: '', is_published: false, sort_order: 10 });
    setEditingFaq(false);
    await loadFaqs();
    toast.success('FAQ guardada.');
  };

  const editFaq = (faq: FAQ) => {
    setFaqForm({ id: faq.id, module: faq.module, category: faq.category, question: faq.question, answer: faq.answer, is_published: faq.is_published, sort_order: faq.sort_order });
    setEditingFaq(true);
  };

  const deleteFaq = async (faq: FAQ) => {
    if (!isGlobalAdmin) return;
    if (faq.module === 'dev') { toast.error('As FAQ históricas do FKT Dev são preservadas e não podem ser eliminadas.'); return; }
    if (!window.confirm('Eliminar definitivamente esta FAQ?')) return;
    const { error } = await db.from('fkt_support_faq').delete().eq('id', faq.id);
    if (error) { toast.error(error.message || 'Não foi possível eliminar a FAQ.'); return; }
    await loadFaqs();
    toast.success('FAQ eliminada.');
  };

  const ticketCategories = [...new Set(tickets.map(ticket => ticket.category))].sort((a, b) => a.localeCompare(b, 'pt-PT'));
  const visibleTickets = tickets.filter(ticket =>
    (ticketStatusFilter === 'all' || ticket.status === ticketStatusFilter) &&
    (ticketModuleFilter === 'all' || ticket.module === ticketModuleFilter) &&
    (ticketCategoryFilter === 'all' || ticket.category === ticketCategoryFilter)
  );
  const hasTicketFilters = ticketStatusFilter !== 'all' || ticketModuleFilter !== 'all' || ticketCategoryFilter !== 'all';
  const ticketFilters = (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3">
      <label className="min-w-36 flex-1 space-y-1 text-sm">Estado
        <select className={inputClass} value={ticketStatusFilter} onChange={event => setTicketStatusFilter(event.target.value as 'all' | TicketStatus)}>
          <option value="all">Todos os estados</option>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="min-w-36 flex-1 space-y-1 text-sm">Módulo
        <select className={inputClass} value={ticketModuleFilter} onChange={event => setTicketModuleFilter(event.target.value as 'all' | ModuleKey)}>
          <option value="all">Todos os módulos</option>
          {getVisibleSupportModules(modules, isGlobalAdmin).map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className="min-w-36 flex-1 space-y-1 text-sm">Tipo de pedido
        <select className={inputClass} value={ticketCategoryFilter} onChange={event => setTicketCategoryFilter(event.target.value)}>
          <option value="all">Todas as categorias</option>
          {ticketCategories.map(category => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      {hasTicketFilters && <Button type="button" variant="ghost" size="sm" onClick={() => { setTicketStatusFilter('all'); setTicketModuleFilter('all'); setTicketCategoryFilter('all'); }}>Limpar filtros</Button>}
    </div>
  );
  const hasKnowledgeFilter = Boolean(knowledgeQuery.trim()) || knowledgeModule !== 'all';
  const visibleKnowledgeFaqs = filterKnowledgeFaqs(getPublicKnowledgeFaqs(faqs), { query: knowledgeQuery, module: knowledgeModule, moduleLabel: key => modules.find(item => item.value === key)?.label ?? key });
  const moduleName = (key: ModuleKey) => getSupportModuleLabel(key, isGlobalAdmin, modules.find(item => item.value === key)?.label ?? key);



  const page = (
    <div className={user ? "space-y-6" : "mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6"}>
      <PageHeader title="Ajuda e Suporte" description={user ? "Consulte o manual, as respostas frequentes e os seus pedidos de suporte." : "Consulte as respostas públicas sobre o FKT. O manual operacional e os pedidos de suporte estão disponíveis após iniciar sessão."}
        actions={user ? (tab === 'help' ? <Button onClick={() => setTab('tickets')}><Ticket className="h-4 w-4" />Pedidos de suporte</Button> : <Button onClick={() => { setNewTicketOpen(true); setTab('tickets'); }}><Plus className="h-4 w-4" />Novo pedido</Button>) : <Button asChild><Link to="/login">Entrar para pedir suporte</Link></Button>}
      />
      {!user && (
        <section aria-labelledby="visitor-help-title" className="rounded-xl border border-border bg-secondary/30 p-5 sm:p-7">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Está a conhecer o FKT?</p>
              <h2 id="visitor-help-title" className="text-xl font-semibold tracking-tight sm:text-2xl">Ainda não utiliza o FKT?</h2>
              <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
                Veja como funciona o acesso, conheça o Works e peça uma conversa sobre o piloto. Esta informação é dirigida a quem ainda está a avaliar a plataforma; o manual e o suporte operacional destinam-se aos utilizadores com conta.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button asChild><Link to="/">O que é o FKT</Link></Button>
              <Button asChild variant="outline"><Link to="/modulos">Conhecer os módulos</Link></Button>
              <Button asChild variant="outline"><Link to="/login?mode=register">Criar conta</Link></Button>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Para conhecer as condições de acesso e o estado de cada módulo, consulte o catálogo. A criação de conta não garante, por si só, a activação de um módulo.
            </p>
          </div>
        </section>
      )}
      {user && <nav className="flex flex-wrap gap-2 border-b border-border pb-3">
        {user && <Button type="button" variant={tab === 'help' ? 'default' : 'outline'} onClick={() => setTab('help')}><Search className="h-4 w-4" /> Ajuda e manual</Button>}
        {user && <Button type="button" variant={tab === 'tickets' ? 'default' : 'outline'} onClick={() => setTab('tickets')}><Ticket className="h-4 w-4" /> Os meus pedidos</Button>}
        {isGlobalAdmin && <Button type="button" variant={tab === 'manage' ? 'default' : 'outline'} onClick={() => { setTab('manage'); setSelectedTicket(null); }}><ShieldCheck className="h-4 w-4" /> Administração</Button>}
      </nav>}
      {tab === 'help' && <section aria-label="Pesquisa de ajuda" className="space-y-4">
        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <label htmlFor="knowledge-search" className="mb-2 block text-sm font-medium">{user ? "Pesquisar no manual e nas respostas" : "Pesquisar nas respostas frequentes"}</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="knowledge-search" aria-label={user ? "Pesquisar no manual e nas respostas" : "Pesquisar nas respostas frequentes"} className="pl-9" placeholder="Escreva uma dúvida, palavra ou expressão…" value={knowledgeQuery} onChange={event => setKnowledgeQuery(event.target.value)} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label htmlFor="knowledge-module" className="text-sm text-muted-foreground">Filtrar respostas por módulo</label>
            <select id="knowledge-module" className={inputClass + ' max-w-xs'} value={knowledgeModule} onChange={event => setKnowledgeModule(event.target.value as 'all' | ModuleKey)}>
              <option value="all">Todos os módulos</option>
              {modules.filter(item => item.value !== 'dev').map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            {(knowledgeQuery || knowledgeModule !== 'all') && <Button type="button" variant="ghost" size="sm" onClick={() => { setKnowledgeQuery(''); setKnowledgeModule('all'); }}>Limpar pesquisa</Button>}
          </div>
        </div>
        <div className="space-y-3">
          <div><h2 className="font-semibold">Respostas frequentes</h2><p className="mt-1 text-sm text-muted-foreground">{user ? "A pesquisa procura no manual e nas respostas. O filtro por módulo aplica-se às respostas frequentes." : "Consulte as respostas publicadas para conhecer melhor o FKT e os seus módulos."}</p></div>
          {hasKnowledgeFilter ? (
            visibleKnowledgeFaqs.length ? <div className="space-y-2">{visibleKnowledgeFaqs.map(faq => <details key={faq.id} className="rounded-md border border-border bg-card p-3"><summary className="cursor-pointer text-sm font-medium">{faq.question}<span className="ml-2 text-xs font-normal text-muted-foreground">{modules.find(item => item.value === faq.module)?.label ?? faq.module} · {faq.category}</span></summary><p className="mt-3 whitespace-pre-wrap border-t border-border pt-3 text-sm leading-6 text-muted-foreground">{faq.answer}</p>{faq.reviewed_at && <p className="mt-2 text-xs text-muted-foreground">Revista em {formatReviewDate(faq.reviewed_at)}</p>}</details>)}</div> : <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">Não foram encontradas respostas publicadas com estes critérios.</p>
          ) : <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">Introduza um termo de pesquisa ou seleccione um módulo para consultar os conteúdos relevantes.</p>}
        </div>
        {user && <UserManual query={knowledgeQuery} />}
      </section>}
      <QueryState loading={loading} skeletonRows={3}>
      
      {tab === 'tickets' && user && (
        <section className="space-y-4">
          {!user && <div className="rounded-lg border border-border bg-card p-5"><h2 className="font-semibold">Precisa de ajuda da equipa FKT?</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Entre na sua conta para criar pedidos de suporte e acompanhar as respostas. Para consultar instruções e respostas sobre o produto, consulte o manual e as respostas publicadas acima.</p><Button asChild className="mt-4"><Link to="/login">Entrar na conta</Link></Button></div>}
          {selectedTicket ? (
            <div className="space-y-4">
              <Button type="button" variant="outline" onClick={() => setSelectedTicket(null)}><ChevronLeft className="h-4 w-4" /> Voltar aos pedidos</Button>
              <div className="rounded-lg border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{selectedTicket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(selectedTicket.module)}`}>{moduleName(selectedTicket.module)}</span><span>· {selectedTicket.category}</span></p><h2 className="mt-1 text-lg font-semibold">{selectedTicket.subject}</h2></div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[selectedTicket.status]}`}>{statusLabels[selectedTicket.status]}</span>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6">{selectedTicket.description}</p>
                <p className="mt-3 text-xs text-muted-foreground">Criado em {formatDate(selectedTicket.created_at)}</p>
                {attachments.length > 0 && <div className="mt-4 border-t border-border pt-4"><h3 className="mb-2 text-sm font-medium">Anexos</h3><ul className="space-y-2">{attachments.map(file => <li key={file.id} className="text-sm"><button type="button" className="text-primary underline" onClick={() => void openPrivateStorageFile('fkt-support-attachments', file.storage_path)}>{file.file_name}</button> <span className="text-xs text-muted-foreground">({(file.file_size / 1024).toFixed(0)} KB)</span></li>)}</ul></div>}
                {isGlobalAdmin && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4"><label htmlFor="ticket-status" className="text-sm font-medium">Estado:</label><select id="ticket-status" className={inputClass + ' max-w-xs'} value={selectedTicket.status} onChange={event => void changeStatus(event.target.value as TicketStatus)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>}
              </div>
              <div className="space-y-3">
                <h3 className="font-semibold">Histórico do pedido</h3>
                <div className="space-y-2 rounded-lg border border-border bg-card p-4">
                  {ticketEvents.map(event => <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{event.event_type === 'created' ? 'Pedido submetido' : 'Estado alterado: ' + (event.old_status ? statusLabels[event.old_status] : '—') + ' → ' + statusLabels[event.new_status]}</span><span className="text-xs text-muted-foreground">{formatDate(event.created_at)}</span></div>)}
                </div>
                <h3 className="font-semibold">Conversação</h3>
                {messages.map(message => <div key={message.id} className={`max-w-3xl rounded-lg border border-border p-4 ${message.author_id === selectedTicket.created_by ? 'bg-card' : 'bg-muted/60'}`}><div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>{message.author_id === selectedTicket.created_by ? 'Utilizador' : 'Suporte FKT'}</span><span>{formatDate(message.created_at)}</span></div><p className="whitespace-pre-wrap text-sm leading-6">{message.body}</p></div>)}
                {messages.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem respostas neste pedido.</p>}
              </div>
              <form onSubmit={submitReply} className="space-y-3 rounded-lg border border-border bg-card p-4">
                <label className="text-sm font-medium" htmlFor="support-reply">Escrever resposta</label>
                <Textarea id="support-reply" className={inputClass} rows={4} value={reply} onChange={event => setReply(event.target.value)} placeholder="Escreva a sua mensagem…" required />
                <Button type="submit" disabled={saving || !reply.trim()}><Send className="h-4 w-4" /> Enviar resposta</Button>
              </form>
            </div>
          ) : (
            <>
              {newTicketOpen && <form onSubmit={submitTicket} className="space-y-4 rounded-lg border border-border bg-card p-5">
                <div className="flex items-center justify-between"><h2 className="font-semibold">Novo pedido de suporte</h2><Button type="button" variant="ghost" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => setNewTicketOpen(false)}>Cancelar</Button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">Módulo<select className={inputClass} value={ticketForm.module} onChange={event => setTicketForm({ ...ticketForm, module: event.target.value as ModuleKey })}>{ticketModules.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                  <label className="space-y-1 text-sm">Tipo de pedido<select className={inputClass} value={ticketForm.category} onChange={event => setTicketForm({ ...ticketForm, category: event.target.value })}>{['Dúvida', 'Problema técnico', 'Acesso e permissões', 'Sugestão', 'Outro'].map(item => <option key={item}>{item}</option>)}</select></label>
                </div>
                <label className="block space-y-1 text-sm">Assunto<Input className={inputClass} value={ticketForm.subject} onChange={event => setTicketForm({ ...ticketForm, subject: event.target.value })} maxLength={160} required /></label>
                <label className="block space-y-1 text-sm">Descrição<Textarea className={inputClass} rows={5} value={ticketForm.description} onChange={event => setTicketForm({ ...ticketForm, description: event.target.value })} required /></label>
                <label className="block space-y-1 text-sm">Anexos (PDF, JPG, PNG, WEBP ou TXT; até 10 MB por ficheiro)<Input className={inputClass} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/jpeg,image/png,image/webp,text/plain" onChange={event => setSelectedFiles(Array.from(event.target.files ?? []))} />{selectedFiles.length > 0 && <span className="block text-xs text-muted-foreground">{selectedFiles.map(file => file.name).join(', ')}</span>}</label>
                <Button type="submit" disabled={saving}><Send className="h-4 w-4" /> Submeter pedido</Button>
              </form>}
              <div className="space-y-3">
                {ticketFilters}
                <p className="text-xs text-muted-foreground">A mostrar {visibleTickets.length} de {tickets.length} pedidos.</p>
                {visibleTickets.map(ticket => <Button type="button" key={ticket.id} onClick={() => void openTicket(ticket)} variant="outline" className="flex h-auto w-full flex-col items-start gap-2 whitespace-normal rounded-lg border-border bg-card p-4 text-left hover:bg-accent/50 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{ticket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(ticket.module)}`}>{moduleName(ticket.module)}</span><span>· {ticket.category}</span></p><p className="mt-1 font-medium">{ticket.subject}</p><p className="mt-1 text-xs text-muted-foreground">Actualizado em {formatDate(ticket.updated_at)}</p></div>
                  <span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}>{statusLabels[ticket.status]}</span>
                </Button>)}
                {tickets.length === 0 && <div className="rounded-lg border border-dashed border-border p-10 text-center"><MessageSquare className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Ainda não existem pedidos.</p><p className="mt-1 text-sm text-muted-foreground">Quando submeter um pedido, poderá acompanhar aqui o estado e as respostas.</p></div>}
                {tickets.length > 0 && visibleTickets.length === 0 && <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Não existem pedidos com os filtros seleccionados.</p>}
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'manage' && isGlobalAdmin && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Gestão central</h2><p className="text-sm text-muted-foreground">Apenas o Administrador Global pode gerir FAQ e pedidos.</p></div><Button type="button" variant="outline" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /> Actualizar</Button></div>
          <form onSubmit={saveFaq} className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{editingFaq ? 'Editar FAQ' : 'Criar FAQ'}</h3>{editingFaq && <Button type="button" variant="ghost" className="text-sm text-muted-foreground" onClick={() => { setEditingFaq(false); setFaqForm({ id: '', module: 'core', category: 'Utilização', question: '', answer: '', is_published: false, sort_order: 10 }); }}>Cancelar edição</Button>}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm">Módulo<select className={inputClass} value={faqForm.module} onChange={event => setFaqForm({ ...faqForm, module: event.target.value as ModuleKey })}>{faqModules.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label className="space-y-1 text-sm">Categoria<Input className={inputClass} value={faqForm.category} onChange={event => setFaqForm({ ...faqForm, category: event.target.value })} required /></label>
              <label className="space-y-1 text-sm">Ordem de apresentação<Input className={inputClass} type="number" min={0} step={1} value={faqForm.sort_order} onChange={event => setFaqForm({ ...faqForm, sort_order: Number(event.target.value) })} required /></label>
            </div>
            <label className="block space-y-1 text-sm">Pergunta<Input className={inputClass} value={faqForm.question} onChange={event => setFaqForm({ ...faqForm, question: event.target.value })} required /></label>
            <label className="block space-y-1 text-sm">Resposta<Textarea className={inputClass} rows={5} value={faqForm.answer} onChange={event => setFaqForm({ ...faqForm, answer: event.target.value })} required /></label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={faqForm.is_published} onCheckedChange={checked => setFaqForm({ ...faqForm, is_published: checked === true })} /> Publicar FAQ</label>
            <Button type="submit" disabled={saving}><Plus className="h-4 w-4" /> Guardar FAQ</Button>
          </form>
          <div className="space-y-2"><h3 className="font-semibold">FAQ existentes ({faqs.length})</h3>{faqs.map(faq => <div key={faq.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{faq.question}</p><p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(faq.module)}`}>{moduleName(faq.module)}</span><span>{faq.category} · {faq.is_published ? 'Publicada' : 'Rascunho'}</span><span>Ordem: {faq.sort_order}</span>{faq.reviewed_at && <span>Revista em {formatReviewDate(faq.reviewed_at)}</span>}</p></div><div className="flex gap-2"><Button type="button" variant="outline" onClick={() => editFaq(faq)}>Editar</Button>{faq.module !== 'dev' && <Button type="button" variant="outline" onClick={() => void deleteFaq(faq)}>Eliminar</Button>}</div></div>)}</div>
          <div className="space-y-3"><h3 className="font-semibold">Pedidos de todos os utilizadores ({tickets.length})</h3>{ticketFilters}<p className="text-xs text-muted-foreground">A mostrar {visibleTickets.length} de {tickets.length} pedidos.</p>{visibleTickets.map(ticket => <Button type="button" key={ticket.id} onClick={() => { setTab('tickets'); void openTicket(ticket); }} variant="outline" className="flex h-auto w-full flex-col items-start gap-2 whitespace-normal rounded-lg border-border bg-card p-4 text-left hover:bg-accent/50 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{ticket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(ticket.module)}`}>{moduleName(ticket.module)}</span></p><p className="font-medium">{ticket.subject}</p></div><span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}>{statusLabels[ticket.status]}</span></Button>)}{tickets.length > 0 && visibleTickets.length === 0 && <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Não existem pedidos com os filtros seleccionados.</p>}</div>
        </section>
      )}
      </QueryState>
    </div>
  );

  const adminSupportMode = Boolean(user && searchParams.get('tab') === 'manage');

  if (adminSupportMode && loading && !isGlobalAdmin) {
    return <main className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">A carregar a gestão de suporte…</main>;
  }

  if (adminSupportMode && isGlobalAdmin && tab === 'manage') {
    return (
      <AdminShell onSignOut={async () => { await signOut(); }}>
        <div id="support" className="scroll-mt-24">{page}</div>
      </AdminShell>
    );
  }

  return user ? <AppLayout>{page}</AppLayout> : (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1">{page}</main>
      <Footer />
    </div>
  );
}
