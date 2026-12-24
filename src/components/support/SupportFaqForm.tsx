import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { emptyFaqForm, inputClass, modules, type FAQ, type ModuleKey } from './supportConfig';

type FormValue = ReturnType<typeof emptyFaqForm> & { id: string };
export function SupportFaqForm({ value, editing, saving, faqs, onChange, onSave, onEdit, onCancel, onDelete }: {
  value: FormValue; editing: boolean; saving: boolean; faqs: FAQ[]; onChange: (v: FormValue) => void; onSave: (e: React.FormEvent) => void;
  onEdit: (faq: FAQ) => void; onCancel: () => void; onDelete: (faq: FAQ) => void;
}) {
  const choices = modules.filter(m => m.value !== 'dev' || (editing && value.module === 'dev'));
  return <div className="space-y-5">
    <form onSubmit={onSave} className="space-y-4 rounded-lg border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{editing ? 'Editar FAQ' : 'Criar FAQ'}</h3>{editing && <Button type="button" variant="ghost" onClick={onCancel}>Cancelar edição</Button>}</div>
      <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">Módulo<select className={inputClass} value={value.module} onChange={e => onChange({ ...value, module: e.target.value as ModuleKey })}>{choices.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
        <label className="space-y-1 text-sm">Categoria<Input className={inputClass} value={value.category} onChange={e => onChange({ ...value, category: e.target.value })} required /></label>
        <label className="space-y-1 text-sm">Ordem de apresentação<Input className={inputClass} type="number" min={0} step={1} value={value.sort_order} onChange={e => onChange({ ...value, sort_order: Number(e.target.value) })} required /></label></div>
      <label className="block space-y-1 text-sm">Pergunta<Input className={inputClass} value={value.question} onChange={e => onChange({ ...value, question: e.target.value })} required /></label>
      <label className="block space-y-1 text-sm">Resposta<Textarea className={inputClass} rows={5} value={value.answer} onChange={e => onChange({ ...value, answer: e.target.value })} required /></label>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={value.is_published} onCheckedChange={checked => onChange({ ...value, is_published: checked === true })} /> Publicar FAQ</label>
      <Button type="submit" disabled={saving}><Plus className="h-4 w-4" /> Guardar FAQ</Button>
    </form>
    <div className="space-y-2"><h3 className="font-semibold">FAQ existentes ({faqs.length})</h3>{faqs.map(faq => <div key={faq.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{faq.question}</p><p className="mt-2 text-xs text-muted-foreground">{modules.find(m => m.value === faq.module)?.label ?? faq.module} · {faq.category} · {faq.is_published ? 'Publicada' : 'Rascunho'} · Ordem: {faq.sort_order}</p></div><div className="flex gap-2"><Button type="button" variant="outline" onClick={() => onEdit(faq)}>Editar</Button>{faq.module !== 'dev' && <Button type="button" variant="outline" onClick={() => onDelete(faq)}>Eliminar</Button>}</div></div>)}</div>
  </div>;
}
