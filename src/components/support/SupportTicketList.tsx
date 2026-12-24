import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate, moduleToneClass, modules, statusLabels, statusStyles, type SupportTicket } from './supportConfig';
import { getSupportModuleLabel } from '@/lib/supportFaq';

export function SupportTicketList({ tickets, isGlobalAdmin, onOpen }: { tickets: SupportTicket[]; isGlobalAdmin: boolean; onOpen: (ticket: SupportTicket) => void }) {
  const label = (key: SupportTicket['module']) => getSupportModuleLabel(key, isGlobalAdmin, modules.find(m => m.value === key)?.label ?? key);
  return <div className="space-y-3">
    <p className="text-xs text-muted-foreground">A mostrar {tickets.length} pedido(s).</p>
    {tickets.map(ticket => <Button type="button" key={ticket.id} onClick={() => onOpen(ticket)} variant="outline" className="flex h-auto w-full flex-col items-start gap-2 whitespace-normal rounded-lg border-border bg-card p-4 text-left hover:bg-accent/50 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{ticket.reference_code}</span><span className={`rounded-sm border-l-2 px-2 py-1 font-medium ${moduleToneClass(ticket.module)}`}>{label(ticket.module)}</span><span>· {ticket.category}</span></p><p className="mt-1 font-medium">{ticket.subject}</p><p className="mt-1 text-xs text-muted-foreground">Actualizado em {formatDate(ticket.updated_at)}</p></div>
      <span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}>{statusLabels[ticket.status]}</span>
    </Button>)}
    {tickets.length === 0 && <div className="rounded-lg border border-dashed border-border p-10 text-center"><MessageSquare className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Ainda não existem pedidos.</p><p className="mt-1 text-sm text-muted-foreground">Quando submeter um pedido, poderá acompanhar aqui o estado e as respostas.</p></div>}
  </div>;
}
