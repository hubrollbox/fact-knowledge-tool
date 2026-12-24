import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { emptyFaqForm, emptyTicketForm, type FAQ, type ModuleKey, type SupportAttachment, type SupportMessage, type SupportTicket, type TicketEvent, type TicketStatus } from './supportConfig';

export function useSupportData() {
  const { user } = useAuth();
  const [isGlobalAdmin, setIsGlobalAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [ticketEvents, setTicketEvents] = useState<TicketEvent[]>([]);
  const [attachments, setAttachments] = useState<SupportAttachment[]>([]);
  const [reply, setReply] = useState('');
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState(emptyTicketForm());
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [faqForm, setFaqForm] = useState(emptyFaqForm());
  const [editingFaq, setEditingFaq] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);

  const loadFaqs = useCallback(async () => {
    const { data, error } = await supabase.from('fkt_support_faq').select('*').order('sort_order').order('created_at', { ascending: false });
    if (error) throw error;
    setFaqs((data ?? []) as FAQ[]);
  }, []);
  const loadTickets = useCallback(async () => {
    if (!user) { setTickets([]); return; }
    const { data, error } = await supabase.from('fkt_support_tickets').select('*').order('updated_at', { ascending: false });
    if (error) throw error;
    setTickets((data ?? []) as SupportTicket[]);
  }, [user]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        const { data, error } = await supabase.rpc('is_fkt_global_admin');
        if (error) throw error;
        setIsGlobalAdmin(data === true);
      } else {
        setIsGlobalAdmin(false);
      }
      await Promise.all([loadFaqs(), loadTickets()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível carregar a área de suporte.');
    } finally { setLoading(false); }
  }, [loadFaqs, loadTickets, user]);

  useEffect(() => { void refresh(); }, [refresh]);

  const openTicket = useCallback(async (ticket: SupportTicket) => {
    const current = ++requestId.current;
    setSelectedTicket(ticket);
    setMessages([]); setTicketEvents([]); setAttachments([]);
    const [messageResult, eventResult, fileResult] = await Promise.all([
      supabase.from('fkt_support_messages').select('*').eq('ticket_id', ticket.id).order('created_at'),
      supabase.from('fkt_support_ticket_events').select('*').eq('ticket_id', ticket.id).order('created_at'),
      supabase.from('fkt_support_attachments').select('*').eq('ticket_id', ticket.id).order('created_at'),
    ]);
    if (current !== requestId.current) return;
    if (messageResult.error || eventResult.error || fileResult.error) {
      toast.error('Não foi possível carregar todo o conteúdo do pedido.');
      return;
    }
    setMessages((messageResult.data ?? []) as SupportMessage[]);
    setTicketEvents((eventResult.data ?? []) as TicketEvent[]);
    setAttachments((fileResult.data ?? []) as SupportAttachment[]);
  }, []);

  const submitTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || ticketForm.module === 'dev' || !ticketForm.subject.trim() || !ticketForm.description.trim()) return;
    if (selectedFiles.some(file => file.size > 10 * 1024 * 1024)) { toast.error('Cada anexo deve ter no máximo 10 MB.'); return; }
    setSaving(true);
    const { data, error } = await supabase.from('fkt_support_tickets').insert({
      created_by: user.id, module: ticketForm.module, category: ticketForm.category,
      subject: ticketForm.subject.trim(), description: ticketForm.description.trim(),
    }).select('*').single();
    if (error || !data) {
      setSaving(false); toast.error(error?.message || 'Não foi possível enviar o pedido.'); return;
    }
    let attachmentWarning = false;
    for (const file of selectedFiles) {
      const form = new FormData(); form.append('ticket_id', data.id); form.append('file', file, file.name);
      const upload = await supabase.functions.invoke('upload-support-attachment', { body: form });
      if (upload.error || upload.data?.security_status !== 'clean') {
        attachmentWarning = true;
        toast.error(`Pedido criado, mas o anexo ${file.name} não foi validado nem anexado.`);
      }
    }
    setSaving(false); setSelectedFiles([]); setTicketForm(emptyTicketForm()); setNewTicketOpen(false);
    await loadTickets();
    if (!attachmentWarning) toast.success(`Pedido ${data.reference_code} criado.`);
    await openTicket(data as SupportTicket);
    return data as SupportTicket;
  };

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !selectedTicket || !reply.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('fkt_support_messages').insert({ ticket_id: selectedTicket.id, author_id: user.id, body: reply.trim() });
    setSaving(false);
    if (error) { toast.error(error.message || 'Não foi possível enviar a resposta.'); return; }
    setReply(''); await loadTickets();
    const { data, error: refreshError } = await supabase.from('fkt_support_tickets').select('*').eq('id', selectedTicket.id).single();
    if (refreshError || !data) { toast.error('Resposta enviada, mas não foi possível actualizar o pedido.'); return; }
    await openTicket(data as SupportTicket);
  };

  const changeStatus = async (status: TicketStatus) => {
    if (!isGlobalAdmin || !selectedTicket) return;
    const { error } = await supabase.from('fkt_support_tickets').update({ status }).eq('id', selectedTicket.id);
    if (error) { toast.error(error.message || 'Não foi possível alterar o estado.'); return; }
    const updated = { ...selectedTicket, status };
    setSelectedTicket(updated); setTickets(current => current.map(item => item.id === updated.id ? updated : item));
    await openTicket(updated); toast.success('Estado actualizado.');
  };

  const saveFaq = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isGlobalAdmin || !user || !faqForm.question.trim() || !faqForm.answer.trim() || !faqForm.category.trim()) return;
    if (!Number.isSafeInteger(Number(faqForm.sort_order)) || Number(faqForm.sort_order) < 0) { toast.error('A ordem deve ser um número inteiro igual ou superior a zero.'); return; }
    if (faqForm.module === 'dev' && faqForm.is_published) { toast.error('As FAQ de registos legados não podem voltar a ser publicadas.'); return; }
    setSaving(true);
    const payload = {
      module: faqForm.module, category: faqForm.category.trim(), question: faqForm.question.trim(),
      answer: faqForm.answer.trim(), is_published: faqForm.is_published, sort_order: Number(faqForm.sort_order),
      updated_by: user.id, reviewed_at: faqForm.is_published ? new Date().toISOString() : null,
      ...(faqForm.id ? {} : { created_by: user.id }),
    };
    const result = faqForm.id
      ? await supabase.from('fkt_support_faq').update(payload).eq('id', faqForm.id)
      : await supabase.from('fkt_support_faq').insert(payload);
    setSaving(false);
    if (result.error) { toast.error(result.error.message || 'Não foi possível guardar a FAQ.'); return; }
    setFaqForm(emptyFaqForm()); setEditingFaq(false); await loadFaqs(); toast.success('FAQ guardada.');
  };

  const editFaq = (faq: FAQ) => {
    setFaqForm({ id: faq.id, module: faq.module, category: faq.category, question: faq.question, answer: faq.answer, is_published: faq.is_published, sort_order: faq.sort_order });
    setEditingFaq(true);
  };
  const deleteFaq = async (faq: FAQ) => {
    if (!isGlobalAdmin) return;
    if (faq.module === 'dev') { toast.error('As FAQ de registos legados são preservadas e não podem ser eliminadas.'); return; }
    const { error } = await supabase.from('fkt_support_faq').delete().eq('id', faq.id);
    if (error) { toast.error(error.message || 'Não foi possível eliminar a FAQ.'); return; }
    await loadFaqs(); toast.success('FAQ eliminada.');
  };

  return {
    user, isGlobalAdmin, loading, faqs, tickets, selectedTicket, setSelectedTicket, messages, ticketEvents, attachments,
    reply, setReply, newTicketOpen, setNewTicketOpen, ticketForm, setTicketForm, selectedFiles, setSelectedFiles,
    faqForm, setFaqForm, editingFaq, setEditingFaq, saving, refresh, loadTickets, openTicket, submitTicket,
    submitReply, changeStatus, saveFaq, editFaq, deleteFaq,
  };
}
