import { Send, ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { openPrivateStorageFile } from '@/lib/openPrivateStorageFile';
import { formatDate, inputClass, moduleToneClass, modules, statusLabels, statusStyles, type SupportAttachment, type SupportMessage, type SupportTicket, type TicketEvent, type TicketStatus } from './supportConfig';
import { getSupportModuleLabel } from '@/lib/supportFaq';

export function SupportTicketDetail({ ticket, messages, events, attachments, reply, saving, isGlobalAdmin, onBack, onReplyChange, onReply, onStatus }: {
  ticket: SupportTicket; messages: SupportMessage[]; events: TicketEvent[]; attachments: SupportAttachment[]; reply: string; saving: boolean; isGlobalAdmin: boolean;
  onBack: () => void; onReplyChange: (value: string) => void; onReply: (event: React.FormEvent) => void; onStatus: (value: TicketStatus) => void;
}) {
  const moduleName = getSupportModuleLabel(ticket.module, isGlobalAdmin, modules.find(m => m.value === ticket.module)?.label ?? ticket.module);
  return <div className="space-y-4">
    <Button type="button" variant="outline" onClick={onBack}><ChevronLeft className="h-4 w-4" /> Voltar aos pedidos</Button>
    <div className="rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{ticket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(ticket.module)}`}>{moduleName}</span><span>· {ticket.category}</span></p><h2 className="mt-1 text-lg font-semibold">{ticket.subject}</h2></div><span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}>{statusLabels[ticket.status]}</span></div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-6">{ticket.description}</p><p className="mt-3 text-xs text-muted-foreground">Criado em {formatDate(ticket.created_at)}</p>
      {attachments.length > 0 && <div className="mt-4 border-t border-border pt-4"><h3 className="mb-2 text-sm font-medium">Anexos</h3><ul className="space-y-2">{attachments.map(file => <li key={file.id} className="text-sm"><button type="button" className="text-primary underline" onClick={() => void openPrivateStorageFile('fkt-support-attachments', file.storage_path)}>{file.file_name}</button> <span className="text-xs text-muted-foreground">({(file.file_size / 1024).toFixed(0)} KB)</span></li>)}</ul></div>}
      {isGlobalAdmin && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4"><label htmlFor="ticket-status" className="text-sm font-medium">Estado:</label><select id="ticket-status" className={inputClass + ' max-w-xs'} value={ticket.status} onChange={e => onStatus(e.target.value as TicketStatus)}>{Object.entries(statusLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></div>}
    </div>
    <div className="space-y-3"><h3 className="font-semibold">Histórico do pedido</h3><div className="space-y-2 rounded-lg border border-border bg-card p-4">{events.map(event => <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{event.event_type === 'created' ? 'Pedido submetido' : `Estado alterado: ${event.old_status ? statusLabels[event.old_status] : '—'} → ${statusLabels[event.new_status]}`}</span><span className="text-xs text-muted-foreground">{formatDate(event.created_at)}</span></div>)}</div><h3 className="font-semibold">Conversação</h3>
      {messages.map(message => <div key={message.id} className={`max-w-3xl rounded-lg border border-border p-4 ${message.author_id === ticket.created_by ? 'bg-card' : 'bg-muted/60'}`}><div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>{message.author_id === ticket.created_by ? 'Utilizador' : 'Suporte FKT'}</span><span>{formatDate(message.created_at)}</span></div><p className="whitespace-pre-wrap text-sm leading-6">{message.body}</p></div>)}
      {messages.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem respostas neste pedido.</p>}
    </div>
    <form onSubmit={onReply} className="space-y-3 rounded-lg border border-border bg-card p-4"><label className="text-sm font-medium" htmlFor="support-reply">Escrever resposta</label><Textarea id="support-reply" className={inputClass} rows={4} value={reply} onChange={e => onReplyChange(e.target.value)} placeholder="Escreva a sua mensagem…" required /><Button type="submit" disabled={saving || !reply.trim()}><Send className="h-4 w-4" /> Enviar resposta</Button></form>
  </div>;
}
