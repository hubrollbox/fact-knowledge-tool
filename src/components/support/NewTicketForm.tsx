import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { inputClass, ticketModules, type ModuleKey } from './supportConfig';

export function NewTicketForm({ form, files, saving, onForm, onFiles, onSubmit, onCancel }: {
  form: { module: ModuleKey; category: string; subject: string; description: string }; files: File[]; saving: boolean;
  onForm: (value: { module: ModuleKey; category: string; subject: string; description: string }) => void;
  onFiles: (files: File[]) => void; onSubmit: (event: React.FormEvent) => void; onCancel: () => void;
}) {
  return <form onSubmit={onSubmit} className="space-y-4 rounded-lg border border-border bg-card p-5">
    <div className="flex items-center justify-between"><h2 className="font-semibold">Novo pedido de suporte</h2><Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm">Módulo<select className={inputClass} value={form.module} onChange={e => onForm({ ...form, module: e.target.value as ModuleKey })}>{ticketModules.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
      <label className="space-y-1 text-sm">Tipo de pedido<select className={inputClass} value={form.category} onChange={e => onForm({ ...form, category: e.target.value })}>{['Dúvida','Problema técnico','Acesso e permissões','Sugestão','Outro'].map(v => <option key={v}>{v}</option>)}</select></label>
    </div>
    <label className="block space-y-1 text-sm">Assunto<Input className={inputClass} value={form.subject} onChange={e => onForm({ ...form, subject: e.target.value })} maxLength={160} required /></label>
    <label className="block space-y-1 text-sm">Descrição<Textarea className={inputClass} rows={5} value={form.description} onChange={e => onForm({ ...form, description: e.target.value })} required /></label>
    <label className="block space-y-1 text-sm">Anexos (PDF, JPG, PNG, WEBP ou TXT; até 10 MB por ficheiro)<Input className={inputClass} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/jpeg,image/png,image/webp,text/plain" onChange={e => onFiles(Array.from(e.target.files ?? []))} />{files.length > 0 && <span className="block text-xs text-muted-foreground">{files.map(f => f.name).join(', ')}</span>}</label>
    <Button type="submit" disabled={saving}><Send className="h-4 w-4" /> Submeter pedido</Button>
  </form>;
}
