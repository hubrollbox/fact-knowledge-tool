import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, LifeBuoy, MessageSquare, Plus, Search, Send, ShieldCheck, Ticket, ChevronLeft, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';

type ModuleKey = 'core' | 'works' | 'lex' | 'vet' | 'dev' | 'inspect';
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

const db = supabase as any;
const modules: { value: ModuleKey; label: string; description: string; status: string }[] = [
  { value: 'core', label: 'Geral / Plataforma', description: 'Conta, workspace, equipa, permissões e utilização da plataforma.', status: 'Base comum' },
  { value: 'works', label: 'FKT Works', description: 'Diário da obra, ocorrências, fotografias, decisões e ações de fiscalização.', status: 'Piloto fechado' },
  { value: 'lex', label: 'FKT Lex', description: 'Processos, factos, documentos, análise jurídica e prazos.', status: 'Em preparação' },
  { value: 'vet', label: 'FKT Vet', description: 'Fichas de animais, histórico sanitário, ninhadas e alojamento.', status: 'Em preparação' },
  { value: 'dev', label: 'FKT Dev', description: 'Projetos, tarefas técnicas, documentação e decisões de arquitetura.', status: 'Em preparação' },
  { value: 'inspect', label: 'FKT Inspect', description: 'Âmbito previsto de HACCP diário em restauração: temperaturas, higienização, receção, rastreabilidade, validades e ações corretivas.', status: 'Próximo MVP · ainda indisponível' },
];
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
const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButton = 'inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50';


function moduleToneClass(key: ModuleKey) {
  const tones: Record<ModuleKey, string> = {
    core: 'border-l-slate-300 bg-muted/40 text-foreground',
    works: 'border-l-blue-900 bg-blue-50 text-blue-950 dark:border-l-blue-400 dark:bg-blue-950/40 dark:text-blue-100',
    vet: 'border-l-amber-800 bg-amber-50 text-amber-950 dark:border-l-amber-400 dark:bg-amber-950/40 dark:text-amber-100',
    dev: 'border-l-slate-700 bg-slate-100 text-slate-900 dark:border-l-slate-400 dark:bg-slate-800/60 dark:text-slate-100',
    inspect: 'border-l-[hsl(96_18%_25%)] bg-[hsl(90_14%_93%)] text-[hsl(96_18%_22%)] dark:border-l-[hsl(96_20%_48%)] dark:bg-[hsl(96_14%_17%)] dark:text-[hsl(90_18%_88%)]',
    lex: 'border-l-rose-950 bg-rose-50 text-rose-950 dark:border-l-rose-400 dark:bg-rose-950/40 dark:text-rose-100',
  };
  return tones[key];
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export default function AjudaSuporte() {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'faq' | 'tickets' | 'manage'>('faq');
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<ModuleKey | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [ticketEvents, setTicketEvents] = useState<TicketEvent[]>([]);
  const [reply, setReply] = useState('');
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({ module: 'core' as ModuleKey, category: 'Dúvida', subject: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [attachments, setAttachments] = useState<Array<{id:string;file_name:string;storage_path:string;file_size:number}>>([]);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string,string>>({});
  const [faqForm, setFaqForm] = useState({ id: '', module: 'core' as ModuleKey, category: 'Utilização', question: '', answer: '', is_published: false });
  const [editingFaq, setEditingFaq] = useState(false);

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
      setIsAdmin(adminValue === true);
      await Promise.all([loadFaqs(), loadTickets()]);
    } catch (error: any) {
      toast.error(error.message || 'Não foi possível carregar a área de suporte.');
    } finally {
      setLoading(false);
    }
  }, [loadFaqs, loadTickets]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadFaqs().catch((error: any) => toast.error(error.message || 'Não foi possível carregar as FAQ.')).finally(() => { if (active) setLoading(false); });
    if (user) {
      void (async () => {
        try {
          const { data, error } = await db.rpc('is_fkt_global_admin');
          if (error) throw error;
          if (active) setIsAdmin(data === true);
          await loadTickets();
        } catch (error: any) {
          if (active) toast.error(error.message || 'Não foi possível carregar os pedidos de suporte.');
        }
      })();
    } else {
      setIsAdmin(false); setTickets([]); setSelectedTicket(null); setTab('faq');
    }
    return () => { active = false; };
  }, [user, loadFaqs, loadTickets]);

  const filteredFaqs = useMemo(() => {
    const terms = query.trim().toLocaleLowerCase('pt-PT').split(/\s+/).filter(Boolean);
    return faqs.filter(faq => {
      const matchesModule = moduleFilter === 'all' || faq.module === moduleFilter;
      const matchesCategory = categoryFilter === 'all' || faq.category === categoryFilter;
      const text = `${faq.question} ${faq.answer} ${faq.category} ${moduleName(faq.module)}`.toLocaleLowerCase('pt-PT');
      return faq.is_published && matchesModule && matchesCategory && terms.every(term => text.includes(term));
    });
  }, [faqs, moduleFilter, categoryFilter, query]);

  const moduleCounts = useMemo(() => modules.map(item => ({ ...item, count: faqs.filter(faq => faq.module === item.value && faq.is_published).length })), [faqs]);
  const categories = useMemo(() => Array.from(new Set(faqs.filter(faq => faq.is_published && (moduleFilter === 'all' || faq.module === moduleFilter)).map(faq => faq.category))).sort((a,b) => a.localeCompare(b, 'pt-PT')), [faqs, moduleFilter]);
  const groupedFaqs = useMemo(() => {
    const groups = new Map<string, { module: ModuleKey; category: string; items: FAQ[] }>();
    filteredFaqs.filter(faq => faq.is_published).forEach(faq => {
      const key = `${faq.module}::${faq.category}`;
      const group = groups.get(key) ?? { module: faq.module, category: faq.category, items: [] };
      group.items.push(faq);
      groups.set(key, group);
    });
    return Array.from(groups.values());
  }, [filteredFaqs]);

  const openTicket = async (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    const [{ data, error }, events] = await Promise.all([
      db.from('fkt_support_messages').select('*').eq('ticket_id', ticket.id).order('created_at'),
      db.from('fkt_support_ticket_events').select('*').eq('ticket_id', ticket.id).order('created_at'),
    ]);
    if (error) { toast.error('Não foi possível carregar as mensagens.'); return; }
    if (events.error) { toast.error('Não foi possível carregar o histórico do pedido.'); return; }
    setMessages((data ?? []) as SupportMessage[]);
    setTicketEvents((events.data ?? []) as TicketEvent[]);
    const { data: fileRows, error: fileError } = await db.from('fkt_support_attachments').select('*').eq('ticket_id', ticket.id).order('created_at');
    if (fileError) { toast.error('Não foi possível carregar os anexos.'); return; }
    const storedFiles = (fileRows ?? []) as Array<{id:string;file_name:string;storage_path:string;file_size:number}>;
    setAttachments(storedFiles);
    const urls: Record<string,string> = {};
    await Promise.all(storedFiles.map(async file => {
      const result = await db.storage.from('fkt-support-attachments').createSignedUrl(file.storage_path, 3600);
      if (result.data?.signedUrl) urls[file.id] = result.data.signedUrl;
    }));
    setAttachmentUrls(urls);
  };

  const submitTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !ticketForm.subject.trim() || !ticketForm.description.trim()) return;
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
        if (record.error) toast.error('Pedido criado, mas não foi possível registar o anexo ' + file.name + '.');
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
    if (selectedTicket.status === 'resolved' && !isAdmin) {
      toast.message('A resposta foi enviada. O pedido ficará visível para análise.');
    }
    await openTicket(selectedTicket);
    await loadTickets();
  };

  const changeStatus = async (status: TicketStatus) => {
    if (!isAdmin || !selectedTicket) return;
    const { error } = await db.from('fkt_support_tickets').update({ status }).eq('id', selectedTicket.id);
    if (error) { toast.error(error.message || 'Não foi possível alterar o estado.'); return; }
    const updated = { ...selectedTicket, status };
    setSelectedTicket(updated);
    setTickets(current => current.map(ticket => ticket.id === updated.id ? updated : ticket));
    toast.success('Estado actualizado.');
  };

  const saveFaq = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isAdmin || !user || !faqForm.question.trim() || !faqForm.answer.trim() || !faqForm.category.trim()) return;
    setSaving(true);
    const payload = {
      module: faqForm.module, category: faqForm.category.trim(), question: faqForm.question.trim(),
      answer: faqForm.answer.trim(), is_published: faqForm.is_published,
      updated_by: user.id, reviewed_at: faqForm.is_published ? new Date().toISOString() : null,
      ...(faqForm.id ? {} : { created_by: user.id }),
    };
    const result = faqForm.id
      ? await db.from('fkt_support_faq').update(payload).eq('id', faqForm.id)
      : await db.from('fkt_support_faq').insert(payload);
    setSaving(false);
    if (result.error) { toast.error(result.error.message || 'Não foi possível guardar a FAQ.'); return; }
    setFaqForm({ id: '', module: 'core', category: 'Utilização', question: '', answer: '', is_published: false });
    setEditingFaq(false);
    await loadFaqs();
    toast.success('FAQ guardada.');
  };

  const editFaq = (faq: FAQ) => {
    setFaqForm({ id: faq.id, module: faq.module, category: faq.category, question: faq.question, answer: faq.answer, is_published: faq.is_published });
    setEditingFaq(true);
  };

  const deleteFaq = async (faq: FAQ) => {
    if (!isAdmin || !window.confirm('Eliminar definitivamente esta FAQ?')) return;
    const { error } = await db.from('fkt_support_faq').delete().eq('id', faq.id);
    if (error) { toast.error(error.message || 'Não foi possível eliminar a FAQ.'); return; }
    await loadFaqs();
    toast.success('FAQ eliminada.');
  };

  const visibleTickets = tickets;
  const moduleName = (key: ModuleKey) => modules.find(item => item.value === key)?.label ?? key;

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">A carregar Ajuda e Suporte…</div>;

  const page = (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><LifeBuoy className="h-4 w-4" /> FKT · Área comum</div>
          <h1 className="text-2xl font-semibold tracking-tight">Ajuda e Suporte</h1>
          <p className="mt-1 text-sm text-muted-foreground">Respostas, orientações e acompanhamento de pedidos para toda a plataforma FKT.</p>
        </div>
        {user ? <button className={buttonClass} onClick={() => { setNewTicketOpen(true); setTab('tickets'); }}><Plus className="h-4 w-4" /> Novo pedido</button> : <Link className={buttonClass} to="/login">Entrar para pedir suporte</Link>}
      </header>

      <nav className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button className={tab === 'faq' ? buttonClass : secondaryButton} onClick={() => { setTab('faq'); setSelectedTicket(null); }}>Ajuda e FAQ</button>
        {user && <button className={tab === 'tickets' ? buttonClass : secondaryButton} onClick={() => setTab('tickets')}><Ticket className="h-4 w-4" /> Os meus pedidos</button>}
        {isAdmin && <button className={tab === 'manage' ? buttonClass : secondaryButton} onClick={() => { setTab('manage'); setSelectedTicket(null); }}><ShieldCheck className="h-4 w-4" /> Administração</button>}
      </nav>

      {tab === 'faq' && (
        <section className="space-y-8">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-primary">Uma plataforma. Uma forma organizada de trabalhar.</p>
              <h2 className="text-2xl font-semibold tracking-tight">Conheça o FKT</h2>
              <p className="text-sm leading-6 text-muted-foreground">O FKT é uma plataforma modular para organizar informação, registos, referências, decisões e ações. O Core fornece a estrutura comum; cada módulo responde a uma área de trabalho. A disponibilidade não é igual em todos os módulos: consulte o respetivo estado antes de contar com uma funcionalidade.</p>
            </div>
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input className={inputClass + ' pl-9 py-3'} placeholder="Pesquise uma dúvida, tarefa ou funcionalidade…" value={query} onChange={event => { setQuery(event.target.value); setCategoryFilter('all'); }} /></div>
          </div>

          {query.trim() === '' && moduleFilter === 'all' ? (
            <div className="mx-auto max-w-3xl space-y-8">
              <div className="space-y-3">
                <h3 className="text-base font-semibold">Ajuda sobre as ferramentas do FKT</h3>
                <p className="text-sm text-muted-foreground">Quando já souber o que pretende fazer, consulte as orientações da ferramenta correspondente.</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {modules.map(item => (
                    <button key={item.value} onClick={() => { setModuleFilter(item.value); setCategoryFilter('all'); }} className={`flex min-h-32 flex-col items-start justify-between gap-4 rounded-lg border border-border border-l-4 p-4 text-left transition-shadow hover:shadow-sm ${moduleToneClass(item.value)}`}>
                      <span>
                        <span className="block font-semibold">{item.label}</span>
                        <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide opacity-75">{item.status}</span>
                        <span className="mt-2 block text-sm opacity-80">{item.description}</span>
                      </span>
                      <span className="text-xs font-medium underline underline-offset-4">Consultar ajuda</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-semibold">Não encontrou o que procurava?</h3>
                <p className="text-sm text-muted-foreground">Pode pesquisar em toda a plataforma ou criar um pedido de suporte.</p>
                {user ? <button className={secondaryButton} onClick={() => { setTab('tickets'); setNewTicketOpen(true); }}>Criar pedido de suporte</button> : <Link className={secondaryButton} to="/login">Entrar para pedir suporte</Link>}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(moduleFilter !== 'all' || query.trim() !== '') && <button className={secondaryButton} onClick={() => { setModuleFilter('all'); setCategoryFilter('all'); setQuery(''); }}>← Ajuda geral</button>}
                  <h2 className={moduleFilter === 'all' ? 'font-semibold' : `rounded-sm border-l-4 px-3 py-1 font-semibold ${moduleToneClass(moduleFilter)}`}>{moduleFilter === 'all' ? 'Resultados da pesquisa' : moduleName(moduleFilter)}</h2>
                </div>
                <span className="text-xs text-muted-foreground">{filteredFaqs.length} {filteredFaqs.length === 1 ? 'resposta' : 'respostas'}</span>
              </div>
              {moduleFilter !== 'all' && (
                <div className="flex flex-wrap gap-2">
                  <button className={categoryFilter === 'all' ? buttonClass : secondaryButton} onClick={() => setCategoryFilter('all')}>Todas as categorias</button>
                  {categories.map(category => <button key={category} className={categoryFilter === category ? buttonClass : secondaryButton} onClick={() => setCategoryFilter(category)}>{category}</button>)}
                </div>
              )}
              <div className="space-y-3">
                {groupedFaqs.map(group => (
                  <details key={`${group.module}::${group.category}`} className="group rounded-lg border border-border bg-card">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold marker:hidden sm:px-5">
                      <span>{group.category}<span className="ml-2 text-xs font-normal text-muted-foreground">{moduleName(group.module)} · {group.items.length} {group.items.length === 1 ? 'resposta' : 'respostas'}</span></span>
                      <span className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
                    </summary>
                    <div className="divide-y divide-border border-t border-border">
                      {group.items.map(faq => (
                        <details key={faq.id} className="group/item p-4 sm:px-5">
                          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-medium marker:hidden">
                            <span>{faq.question}</span>
                            <span className="shrink-0 text-muted-foreground transition-transform group-open/item:rotate-180" aria-hidden="true">⌄</span>
                          </summary>
                          <div className="mt-3 whitespace-pre-wrap border-t border-border pt-3 text-sm leading-7 text-muted-foreground">{faq.answer}</div>
                          <p className="mt-2 text-xs text-muted-foreground">Revisto: {faq.reviewed_at ? formatDate(faq.reviewed_at) : 'Data não indicada'}</p>
                        </details>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
              {filteredFaqs.filter(faq => faq.is_published).length === 0 && <div className="rounded-lg border border-dashed border-border p-10 text-center"><BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">{moduleFilter !== 'all' && query.trim() === '' ? 'Ainda não existem respostas publicadas para esta área.' : 'Não encontrámos resultados.'}</p><p className="mt-1 text-sm text-muted-foreground">{moduleFilter !== 'all' && query.trim() === '' ? 'Pode consultar outra área ou enviar um pedido de suporte.' : 'Experimente outros termos ou altere os filtros.'}</p>{user && <button className={secondaryButton + ' mt-4'} onClick={() => { setTab('tickets'); setNewTicketOpen(true); }}>Criar pedido de suporte</button>}</div>}
            </div>
          )}
        </section>
      )}

      {tab === 'tickets' && (
        <section className="space-y-4">
          {!user && <div className="rounded-lg border border-border bg-card p-5"><h2 className="font-semibold">Precisa de ajuda da equipa FKT?</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Entre na sua conta para criar pedidos de suporte e acompanhar as respostas. Para consultar instruções e respostas sobre o produto, utilize a Base de Conhecimento.</p><Link className={buttonClass + ' mt-4'} to="/login">Entrar na conta</Link></div>}
          {selectedTicket ? (
            <div className="space-y-4">
              <button className={secondaryButton} onClick={() => setSelectedTicket(null)}><ChevronLeft className="h-4 w-4" /> Voltar aos pedidos</button>
              <div className="rounded-lg border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{selectedTicket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(selectedTicket.module)}`}>{moduleName(selectedTicket.module)}</span><span>· {selectedTicket.category}</span></p><h2 className="mt-1 text-lg font-semibold">{selectedTicket.subject}</h2></div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[selectedTicket.status]}`}>{statusLabels[selectedTicket.status]}</span>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6">{selectedTicket.description}</p>
                <p className="mt-3 text-xs text-muted-foreground">Criado em {formatDate(selectedTicket.created_at)}</p>
                {attachments.length > 0 && <div className="mt-4 border-t border-border pt-4"><h3 className="mb-2 text-sm font-medium">Anexos</h3><ul className="space-y-2">{attachments.map(file => <li key={file.id} className="text-sm">{attachmentUrls[file.id] ? <a className="text-primary underline" href={attachmentUrls[file.id]} target="_blank" rel="noreferrer">{file.file_name}</a> : <span>{file.file_name}</span>} <span className="text-xs text-muted-foreground">({(file.file_size / 1024).toFixed(0)} KB)</span></li>)}</ul></div>}
                {isAdmin && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4"><label htmlFor="ticket-status" className="text-sm font-medium">Estado:</label><select id="ticket-status" className={inputClass + ' max-w-xs'} value={selectedTicket.status} onChange={event => void changeStatus(event.target.value as TicketStatus)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>}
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
                <textarea id="support-reply" className={inputClass} rows={4} value={reply} onChange={event => setReply(event.target.value)} placeholder="Escreva a sua mensagem…" required />
                <button className={buttonClass} disabled={saving || !reply.trim()}><Send className="h-4 w-4" /> Enviar resposta</button>
              </form>
            </div>
          ) : (
            <>
              {newTicketOpen && <form onSubmit={submitTicket} className="space-y-4 rounded-lg border border-border bg-card p-5">
                <div className="flex items-center justify-between"><h2 className="font-semibold">Novo pedido de suporte</h2><button type="button" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => setNewTicketOpen(false)}>Cancelar</button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">Módulo<select className={inputClass} value={ticketForm.module} onChange={event => setTicketForm({ ...ticketForm, module: event.target.value as ModuleKey })}>{modules.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                  <label className="space-y-1 text-sm">Tipo de pedido<select className={inputClass} value={ticketForm.category} onChange={event => setTicketForm({ ...ticketForm, category: event.target.value })}>{['Dúvida', 'Problema técnico', 'Acesso e permissões', 'Sugestão', 'Outro'].map(item => <option key={item}>{item}</option>)}</select></label>
                </div>
                <label className="block space-y-1 text-sm">Assunto<input className={inputClass} value={ticketForm.subject} onChange={event => setTicketForm({ ...ticketForm, subject: event.target.value })} maxLength={160} required /></label>
                <label className="block space-y-1 text-sm">Descrição<textarea className={inputClass} rows={5} value={ticketForm.description} onChange={event => setTicketForm({ ...ticketForm, description: event.target.value })} required /></label>
                <label className="block space-y-1 text-sm">Anexos (PDF, JPG, PNG, WEBP ou TXT; até 10 MB por ficheiro)<input className={inputClass} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/jpeg,image/png,image/webp,text/plain" onChange={event => setSelectedFiles(Array.from(event.target.files ?? []))} />{selectedFiles.length > 0 && <span className="block text-xs text-muted-foreground">{selectedFiles.map(file => file.name).join(', ')}</span>}</label>
                <button className={buttonClass} disabled={saving}><Send className="h-4 w-4" /> Submeter pedido</button>
              </form>}
              <div className="space-y-2">
                {visibleTickets.map(ticket => <button key={ticket.id} onClick={() => void openTicket(ticket)} className="flex w-full flex-col gap-2 rounded-lg border border-border bg-card p-4 text-left hover:bg-accent/50 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{ticket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(ticket.module)}`}>{moduleName(ticket.module)}</span><span>· {ticket.category}</span></p><p className="mt-1 font-medium">{ticket.subject}</p><p className="mt-1 text-xs text-muted-foreground">Actualizado em {formatDate(ticket.updated_at)}</p></div>
                  <span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}>{statusLabels[ticket.status]}</span>
                </button>)}
                {tickets.length === 0 && <div className="rounded-lg border border-dashed border-border p-10 text-center"><MessageSquare className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Ainda não existem pedidos.</p><p className="mt-1 text-sm text-muted-foreground">Quando submeter um pedido, poderá acompanhar aqui o estado e as respostas.</p></div>}
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'manage' && isAdmin && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Gestão central</h2><p className="text-sm text-muted-foreground">Apenas o Administrador Global pode gerir FAQ e pedidos.</p></div><button className={secondaryButton} onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /> Actualizar</button></div>
          <form onSubmit={saveFaq} className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{editingFaq ? 'Editar FAQ' : 'Criar FAQ'}</h3>{editingFaq && <button type="button" className="text-sm text-muted-foreground" onClick={() => { setEditingFaq(false); setFaqForm({ id: '', module: 'core', category: 'Utilização', question: '', answer: '', is_published: false }); }}>Cancelar edição</button>}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm">Módulo<select className={inputClass} value={faqForm.module} onChange={event => setFaqForm({ ...faqForm, module: event.target.value as ModuleKey })}>{modules.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label className="space-y-1 text-sm">Categoria<input className={inputClass} value={faqForm.category} onChange={event => setFaqForm({ ...faqForm, category: event.target.value })} required /></label>
            </div>
            <label className="block space-y-1 text-sm">Pergunta<input className={inputClass} value={faqForm.question} onChange={event => setFaqForm({ ...faqForm, question: event.target.value })} required /></label>
            <label className="block space-y-1 text-sm">Resposta<textarea className={inputClass} rows={5} value={faqForm.answer} onChange={event => setFaqForm({ ...faqForm, answer: event.target.value })} required /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={faqForm.is_published} onChange={event => setFaqForm({ ...faqForm, is_published: event.target.checked })} /> Publicar FAQ</label>
            <button className={buttonClass} disabled={saving}><Plus className="h-4 w-4" /> Guardar FAQ</button>
          </form>
          <div className="space-y-2"><h3 className="font-semibold">FAQ existentes ({faqs.length})</h3>{faqs.map(faq => <div key={faq.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{faq.question}</p><p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(faq.module)}`}>{moduleName(faq.module)}</span><span>{faq.category} · {faq.is_published ? 'Publicada' : 'Rascunho'}</span></p></div><div className="flex gap-2"><button className={secondaryButton} onClick={() => editFaq(faq)}>Editar</button><button className={secondaryButton} onClick={() => void deleteFaq(faq)}>Eliminar</button></div></div>)}</div>
          <div className="space-y-2"><h3 className="font-semibold">Pedidos de todos os utilizadores ({tickets.length})</h3>{tickets.map(ticket => <button key={ticket.id} onClick={() => { setTab('tickets'); void openTicket(ticket); }} className="flex w-full flex-col gap-2 rounded-lg border border-border bg-card p-4 text-left hover:bg-accent/50 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{ticket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(ticket.module)}`}>{moduleName(ticket.module)}</span></p><p className="font-medium">{ticket.subject}</p></div><span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}>{statusLabels[ticket.status]}</span></button>)}</div>
        </section>
      )}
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
