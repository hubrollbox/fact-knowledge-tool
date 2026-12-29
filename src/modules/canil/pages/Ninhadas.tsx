import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QueryState } from '@/components/common/QueryState';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useAnimais } from '../hooks/useAnimais';
import { useCreateNinhada, useNinhadas } from '../hooks/useGestaoNinhadas';
import { toast } from '@/hooks/use-toast';

export function Ninhadas() {
  const navigate = useNavigate();
  const { canWrite } = useWorkspaceRole();
  const { data: ninhadas, isLoading, isError, refetch } = useNinhadas();
  const { data: animais, isLoading: animaisLoading, isError: animaisError, refetch: refetchAnimais } = useAnimais();
  const create = useCreateNinhada();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ mae_id: '', pai_id: '', data_cobertura: '', data_parto: '', numero_cachorros: '', numero_sobreviventes: '', observacoes: '' });
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.mae_id && !animais?.some((animal) => animal.id === form.mae_id && animal.sexo === 'femea')) {
      toast({ title: 'Mãe inválida', description: 'Seleccione uma fêmea existente no workspace.', variant: 'destructive' }); return;
    }
    if (form.pai_id && !animais?.some((animal) => animal.id === form.pai_id && animal.sexo === 'macho')) {
      toast({ title: 'Pai inválido', description: 'Seleccione um macho existente no workspace.', variant: 'destructive' }); return;
    }
    if (form.mae_id && form.mae_id === form.pai_id) {
      toast({ title: 'Progenitores inválidos', description: 'A mãe e o pai têm de ser animais diferentes.', variant: 'destructive' }); return;
    }
    if (form.data_cobertura && form.data_parto && form.data_parto < form.data_cobertura) {
      toast({ title: 'Datas inválidas', description: 'A data de parto não pode ser anterior à data de cobertura.', variant: 'destructive' }); return;
    }
    const total = form.numero_cachorros === '' ? null : Number(form.numero_cachorros);
    const survivors = form.numero_sobreviventes === '' ? null : Number(form.numero_sobreviventes);
    if (total !== null && (!Number.isInteger(total) || total < 0)) {
      toast({ title: 'Número de cachorros inválido', variant: 'destructive' }); return;
    }
    if (survivors !== null && (!Number.isInteger(survivors) || survivors < 0 || (total !== null && survivors > total))) {
      toast({ title: 'Número de sobreviventes inválido', description: 'Não pode exceder o número total de cachorros.', variant: 'destructive' }); return;
    }
    try {
      const row = await create.mutateAsync({
        mae_id: form.mae_id || null,
        pai_id: form.pai_id || null,
        data_cobertura: form.data_cobertura || null,
        data_parto: form.data_parto || null,
        numero_cachorros: total,
        numero_sobreviventes: survivors,
        observacoes: form.observacoes.trim() || null,
      });
      toast({ title: 'Ninhada criada' });
      navigate(`/canil/ninhada/${row.id}`);
    } catch (error) {
      toast({ title: 'Não foi possível criar a ninhada', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Ninhadas" description="Registo de ninhadas, progenitores e acompanhamento dos cachorros." backTo="/canil" breadcrumbs={[{ label: 'FKT Veterinária', href: '/canil' }, { label: 'Ninhadas' }]} />
      {canWrite && <div className="flex justify-end"><Button onClick={() => setShowForm((value) => !value)}>{showForm ? 'Fechar formulário' : 'Nova ninhada'}</Button></div>}
      {showForm && canWrite && (
        <Card><CardContent className="p-5">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div><Label>Mãe</Label><Select disabled={animaisLoading || animaisError} value={form.mae_id || 'none'} onValueChange={(v) => set('mae_id', v === 'none' ? '' : v)}><SelectTrigger><SelectValue placeholder="Seleccionar mãe" /></SelectTrigger><SelectContent><SelectItem value="none">Não indicada</SelectItem>{(animais ?? []).filter((a) => a.sexo === 'femea').map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Pai</Label><Select disabled={animaisLoading || animaisError} value={form.pai_id || 'none'} onValueChange={(v) => set('pai_id', v === 'none' ? '' : v)}><SelectTrigger><SelectValue placeholder="Seleccionar pai" /></SelectTrigger><SelectContent><SelectItem value="none">Não indicado</SelectItem>{(animais ?? []).filter((a) => a.sexo === 'macho').map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent></Select></div>
            <div><Label htmlFor="cobertura">Data de cobertura</Label><Input id="cobertura" type="date" value={form.data_cobertura} onChange={(e) => set('data_cobertura', e.target.value)} /></div>
            <div><Label htmlFor="parto">Data de parto</Label><Input id="parto" type="date" value={form.data_parto} onChange={(e) => set('data_parto', e.target.value)} /></div>
            <div><Label htmlFor="total">Número total de cachorros</Label><Input id="total" type="number" min="0" step="1" value={form.numero_cachorros} onChange={(e) => set('numero_cachorros', e.target.value)} /></div>
            <div><Label htmlFor="sobreviventes">Número de sobreviventes</Label><Input id="sobreviventes" type="number" min="0" step="1" value={form.numero_sobreviventes} onChange={(e) => set('numero_sobreviventes', e.target.value)} /></div>
            <div className="sm:col-span-2"><Label htmlFor="obs">Observações</Label><Textarea id="obs" rows={3} value={form.observacoes} onChange={(e) => set('observacoes', e.target.value)} /></div>
            {animaisError && <div className="sm:col-span-2 flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar os animais para seleccionar os progenitores.</span><Button type="button" size="sm" variant="outline" onClick={() => void refetchAnimais()}>Tentar novamente</Button></div>}
            {animaisLoading && <p className="sm:col-span-2 text-sm text-muted-foreground">A carregar animais…</p>}
            <div className="sm:col-span-2 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button><Button type="submit" disabled={create.isPending || animaisLoading || animaisError || (!!form.mae_id && form.mae_id === form.pai_id)}>Criar ninhada</Button></div>
          </form>
        </CardContent></Card>
      )}
      {isLoading ? <QueryState loading skeletonRows={3}>{null}</QueryState> : isError ? (
        <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="text-sm text-destructive">Não foi possível carregar as ninhadas. A lista não está confirmada como vazia.</p><Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></CardContent></Card>
      ) : !ninhadas?.length ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Ainda não existem ninhadas registadas.</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {ninhadas.map((n) => <Card key={n.id} className="transition-colors hover:bg-accent/30"><CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0"><div className="font-medium">{n.data_parto ? new Date(`${n.data_parto}T12:00:00`).toLocaleDateString('pt-PT') : 'Parto por registar'}</div><div className="text-sm text-muted-foreground">Mãe: {n.mae?.nome ?? '—'} · Pai: {n.pai?.nome ?? '—'}</div><div className="text-xs text-muted-foreground">{n.numero_cachorros ?? '—'} cachorros registados · {n.numero_sobreviventes ?? '—'} sobreviventes</div></div>
            <Button asChild variant="outline" size="sm"><Link to={`/canil/ninhada/${n.id}`}>Abrir</Link></Button>
          </CardContent></Card>)}
        </div>
      )}
    </div>
  );
}
