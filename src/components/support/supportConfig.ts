import type { Database } from '@/integrations/supabase/types';

export type ModuleKey = 'core' | 'works' | 'lex' | 'vet' | 'dev' | 'inspect' | 'perito' | 'compliance' | 'fleet';
export type TicketStatus = 'open' | 'in_progress' | 'waiting_user' | 'resolved';
type Tables = Database['public']['Tables'];
export type FAQ = Tables['fkt_support_faq']['Row'] & { module: ModuleKey };
export type SupportTicket = Tables['fkt_support_tickets']['Row'] & { module: ModuleKey; status: TicketStatus };
export type SupportMessage = Tables['fkt_support_messages']['Row'];
export type TicketEvent = Tables['fkt_support_ticket_events']['Row'] & {
  event_type: 'created' | 'status_changed';
  old_status: TicketStatus | null;
  new_status: TicketStatus;
};
export type SupportAttachment = Tables['fkt_support_attachments']['Row'];

export const modules: { value: ModuleKey; label: string; description: string; status: string }[] = [
  { value: 'core', label: 'FKT Core (inclui Tesouraria)', description: 'Conta, workspace, equipa, permissões e Tesouraria.', status: 'Base comum' },
  { value: 'works', label: 'FKT Obras', description: 'Diário da obra, ocorrências, fotografias, decisões e ações de fiscalização.', status: 'Em preparação' },
  { value: 'inspect', label: 'FKT Inspecção', description: 'Organização e acompanhamento dos processos HACCP, procedimentos, monitorização, higienização, receção, rastreabilidade e ações corretivas.', status: 'Em preparação' },
  { value: 'perito', label: 'FKT Vistoria', description: 'Vistorias imobiliárias, observações, evidências e relatórios técnicos.', status: 'Em preparação' },
  { value: 'lex', label: 'FKT Jurídico', description: 'Dossiers, clientes e conflitos, factos, documentos, análise FIRAC, prazos e cronologia.', status: 'Avaliação exclusivamente por convite' },
  { value: 'vet', label: 'FKT Veterinária', description: 'Fichas de animais, histórico sanitário, ninhadas e alojamento.', status: 'Em preparação' },
  { value: 'compliance', label: 'FKT Conformidade', description: 'Organização de obrigações, controlos, evidências e avaliações humanas no âmbito RGPD e Lei n.º 58/2019.', status: 'Em preparação' },
  { value: 'fleet', label: 'FKT Frotas', description: 'Activos, pessoas, afectações, contratos, eventos, manutenção e compromissos de custo na Tesouraria.', status: 'Activação controlada pelo Administrador Global; integrações complementares em desenvolvimento' },
  { value: 'dev', label: 'Registo legado', description: 'Classificação preservada apenas para consultar pedidos e FAQ históricos.', status: 'Histórico · não disponível para novos pedidos' },
];
export const ticketModules = modules.filter(item => item.value !== 'dev');
export const statusLabels: Record<TicketStatus, string> = {
  open: 'Aberto', in_progress: 'Em análise', waiting_user: 'A aguardar resposta', resolved: 'Resolvido',
};
export const statusStyles: Record<TicketStatus, string> = {
  open: 'bg-muted text-foreground',
  in_progress: 'bg-accent text-accent-foreground',
  waiting_user: 'bg-secondary text-secondary-foreground',
  resolved: 'border border-border bg-background text-muted-foreground',
};
export const inputClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';
export function moduleToneClass(key: ModuleKey) {
  const tones: Record<ModuleKey, string> = {
    core: 'border-l-muted-foreground bg-muted/40 text-foreground',
    works: 'border-l-primary bg-muted/40 text-foreground',
    inspect: 'border-l-accent-foreground bg-muted/40 text-foreground',
    perito: 'border-l-ring bg-muted/40 text-foreground',
    lex: 'border-l-secondary-foreground bg-muted/40 text-foreground',
    vet: 'border-l-muted-foreground bg-muted/40 text-foreground',
    compliance: 'border-l-destructive bg-muted/40 text-foreground',
    fleet: 'border-l-foreground bg-muted/40 text-foreground',
    dev: 'border-l-border bg-muted/40 text-foreground',
  };
  return tones[key];
}
export function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
export function formatReviewDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium' }).format(date);
}
export const emptyFaqForm = () => ({ id: '', module: 'core' as ModuleKey, category: 'Utilização', question: '', answer: '', is_published: false, sort_order: 10 });
export const emptyTicketForm = () => ({ module: 'core' as ModuleKey, category: 'Dúvida', subject: '', description: '' });
export type SupportFaqFormValue = ReturnType<typeof emptyFaqForm>;
export type TicketFormValue = ReturnType<typeof emptyTicketForm>;
