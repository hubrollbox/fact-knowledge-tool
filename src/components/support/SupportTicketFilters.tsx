import { Button } from '@/components/ui/button';
import { getVisibleSupportModules } from '@/lib/supportFaq';
import { inputClass, modules, statusLabels, type ModuleKey, type TicketStatus } from './supportConfig';

export function SupportTicketFilters({ status, module, category, categories, isGlobalAdmin, onStatus, onModule, onCategory, onClear }: {
  status: 'all' | TicketStatus; module: 'all' | ModuleKey; category: string; categories: string[]; isGlobalAdmin: boolean;
  onStatus: (value: 'all' | TicketStatus) => void; onModule: (value: 'all' | ModuleKey) => void; onCategory: (value: string) => void; onClear: () => void;
}) {
  const active = status !== 'all' || module !== 'all' || category !== 'all';
  return <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3">
    <label className="min-w-36 flex-1 space-y-1 text-sm">Estado<select className={inputClass} value={status} onChange={e => onStatus(e.target.value as 'all' | TicketStatus)}><option value="all">Todos os estados</option>{Object.entries(statusLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <label className="min-w-36 flex-1 space-y-1 text-sm">Módulo<select className={inputClass} value={module} onChange={e => onModule(e.target.value as 'all' | ModuleKey)}><option value="all">Todos os módulos</option>{getVisibleSupportModules(modules, isGlobalAdmin).map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
    <label className="min-w-36 flex-1 space-y-1 text-sm">Tipo de pedido<select className={inputClass} value={category} onChange={e => onCategory(e.target.value)}><option value="all">Todas as categorias</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
    {active && <Button type="button" variant="ghost" size="sm" onClick={onClear}>Limpar filtros</Button>}
  </div>;
}
