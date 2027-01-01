import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList,
  BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { toast } from '@/hooks/use-toast';
import { useAnimais } from '../hooks/useAnimais';
import { useCreateReserva } from '../hooks/useReservaCreate';
import { useEspacos } from '../hooks/useAlojamento';

export function NovaReserva() {
  const navigate = useNavigate();
  const { data: animais, isLoading: animaisLoading, isError: animaisError, refetch: refetchAnimais } = useAnimais();
  const create = useCreateReserva();
  const { data: espacos, isLoading: espacosLoading, isError: espacosError, refetch: refetchEspacos } = useEspacos();
  const espacosOperacionais = (espacos ?? []).filter((espaco) => espaco.estado === 'operacional' && espaco.instalacao?.activo);
  const [form, setForm] = useState({
    animal_id: '', data_entrada: '', data_saida: '', espaco_id: '', box: '',
    preco_dia: '', instrucoes: '',
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.animal_id || !form.data_entrada || !form.data_saida) {
      toast({ title: 'Preenche animal e datas', variant: 'destructive' });
      return;
    }
    if (form.data_saida <= form.data_entrada) {
      toast({ title: 'Data de saída inválida', description: 'A saída tem de ser posterior à entrada.', variant: 'destructive' });
      return;
    }
    if (espacosError || espacosLoading) {
      toast({ title: 'Espaços indisponíveis', description: 'Aguarda pelo carregamento ou tenta novamente.', variant: 'destructive' });
      return;
    }
    if (espacosOperacionais.length > 0 && !form.espaco_id) {
      toast({ title: 'Espaço obrigatório', description: 'Selecciona um espaço de alojamento para esta estadia.', variant: 'destructive' });
      return;
    }
    const preco = form.preco_dia.trim() === '' ? null : Number(form.preco_dia);
    if (preco !== null && (!Number.isFinite(preco) || preco < 0)) {
      toast({ title: 'Preço por dia inválido', description: 'Indica um valor igual ou superior a zero.', variant: 'destructive' });
      return;
    }
    if (animaisError || animaisLoading || !animais?.some((animal) => animal.id === form.animal_id)) {
      toast({ title: 'Animal indisponível', description: 'Actualiza a lista e selecciona um animal válido.', variant: 'destructive' });
      return;
    }
    try {
      await create.mutateAsync({
        animal_id: form.animal_id,
        data_entrada: form.data_entrada,
        data_saida: form.data_saida,
        espaco_id: form.espaco_id || null,
        box: form.espaco_id ? (espacos?.find((espaco) => espaco.id === form.espaco_id)?.nome ?? null) : (form.box || null),
        preco_dia: preco,
        instrucoes: form.instrucoes || null,
      });
      toast({ title: 'Reserva criada' });
      navigate('/canil/agenda');
    } catch (err: unknown) {
      toast({ title: 'Erro', description: err instanceof Error ? err.message : 'Não foi possível guardar', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Nova reserva" backTo="/canil" breadcrumbs={[{ label: "FKT Veterinária", href: "/canil" }, { label: "Nova reserva" }]} />

      <Card>
        <CardContent className="p-6">
          <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="animal">Animal *</Label>
              <Select disabled={animaisLoading || animaisError || !animais?.length} value={form.animal_id} onValueChange={(v) => set('animal_id', v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar animal" /></SelectTrigger>
                <SelectContent>
                  {animais?.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.nome}{a.raca ? ` · ${a.raca}` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {animaisLoading && <p className="mt-1 text-xs text-muted-foreground">A carregar animais…</p>}
              {animaisError && <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-destructive"><span>Não foi possível carregar os animais.</span><Button type="button" size="sm" variant="outline" onClick={() => void refetchAnimais()}>Tentar novamente</Button></div>}
              {!animaisLoading && !animaisError && !animais?.length && <p className="mt-1 text-xs text-muted-foreground">Não existem animais activos para reservar.</p>}
            </div>
            <div>
              <Label htmlFor="entrada">Data de entrada *</Label>
              <Input id="entrada" type="date" value={form.data_entrada} onChange={(e) => set('data_entrada', e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="saida">Data de saída *</Label>
              <Input id="saida" type="date" value={form.data_saida} onChange={(e) => set('data_saida', e.target.value)} required />
            </div>
            {espacosLoading && <p className="text-sm text-muted-foreground">A carregar espaços de alojamento…</p>}
            {espacosError && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível carregar os espaços.</span><Button type="button" size="sm" variant="outline" onClick={() => void refetchEspacos()}>Tentar novamente</Button></div>}
            {!espacosLoading && !espacosError && espacosOperacionais.length > 0 ? (
              <div>
                <Label htmlFor="espaco">Espaço de alojamento *</Label>
                <Select value={form.espaco_id} onValueChange={(v) => set('espaco_id', v)}>
                  <SelectTrigger id="espaco"><SelectValue placeholder="Seleccionar espaço" /></SelectTrigger>
                  <SelectContent>
                    {espacosOperacionais.map((espaco) => (
                      <SelectItem key={espaco.id} value={espaco.id}>{espaco.instalacao?.nome} · {espaco.nome} · capacidade {espaco.capacidade}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : !espacosLoading && !espacosError ? (
              <div>
                <Label htmlFor="box">Box (identificação legada)</Label>
                <Input id="box" value={form.box} onChange={(e) => set('box', e.target.value)} />
                <p className="mt-1 text-xs text-muted-foreground">Não existem espaços operacionais disponíveis. A reserva ficará identificada pelo campo legado e sem controlo automático de capacidade.</p>
              </div>
            ) : null}
            <div>
              <Label htmlFor="preco">Preço/dia (€)</Label>
              <Input id="preco" type="number" step="0.01" value={form.preco_dia} onChange={(e) => set('preco_dia', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="instr">Instruções</Label>
              <Textarea id="instr" value={form.instrucoes} onChange={(e) => set('instrucoes', e.target.value)} rows={3} />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => navigate('/canil')}>Cancelar</Button>
              <Button type="submit" disabled={create.isPending || animaisLoading || animaisError || !animais?.length || espacosLoading || espacosError || (espacosOperacionais.length > 0 && !form.espaco_id)}>
                {create.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Criar reserva
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
