import { QueryState } from '@/components/common/QueryState';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, Dog, Archive, RotateCcw, Pencil } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { useAnimal, useUpdateAnimal } from '../hooks/useAnimais';
import { useRegistosClinicos } from '../hooks/useClinico';
import { useNinhadasDoAnimal } from '../hooks/useNinhadas';
import { useReservasDoAnimal } from '../hooks/useReservasDoAnimal';
import { useHistoricoLongitudinal } from '../hooks/useHistoricoLongitudinal';
import { useEventosReprodutivosDoAnimal } from '../hooks/useEventosReprodutivos';
import { filtrarEventosCronologia, ordenarEventosCronologia, type EventoCronologia, type TipoEventoCronologia } from '../lib/cronologia';
import { RegistoClinicoForm } from '../components/RegistoClinicoForm';
import { toast } from '@/hooks/use-toast';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import type { NinhadaComProgenitores, RegistoClinico } from '../types/canil';

const CAMPOS_HISTORICO: Record<string, string> = {
  nome: 'Nome', raca: 'Raça', sexo: 'Sexo', data_nascimento: 'Nascimento',
  numero_chip: 'Microchip', numero_lop: 'LOP', proprietario_nome: 'Responsável',
  proprietario_contacto: 'Contacto do responsável', observacoes: 'Observações', activo: 'Estado', tipo: 'Tipo', descricao: 'Descrição',
  data_registo: 'Data do registo', data_proxima: 'Próxima data', produto: 'Produto',
  veterinario: 'Veterinário', custo: 'Custo', estado_acompanhamento: 'Acompanhamento',
  data_conclusao: 'Conclusão',
};

function valorHistorico(valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return 'vazio';
  if (typeof valor === 'boolean') return valor ? 'activo' : 'arquivado';
  return String(valor).slice(0, 90);
}

function resumirHistorico(anterior: unknown, novo: unknown, eliminado: boolean): string {
  const antes = anterior && typeof anterior === 'object' ? anterior as Record<string, unknown> : {};
  const depois = novo && typeof novo === 'object' ? novo as Record<string, unknown> : {};
  const chaves = Object.keys(eliminado ? antes : depois)
    .filter((chave) => CAMPOS_HISTORICO[chave] && JSON.stringify(antes[chave]) !== JSON.stringify(depois[chave]));
  if (!chaves.length) return eliminado ? 'Registo eliminado; os dados anteriores permanecem preservados.' : 'Alteração registada no histórico longitudinal.';
  return chaves.slice(0, 4).map((chave) => {
    const nome = CAMPOS_HISTORICO[chave];
    return eliminado
      ? nome + ': ' + valorHistorico(antes[chave])
      : nome + ': ' + valorHistorico(antes[chave]) + ' → ' + valorHistorico(depois[chave]);
  }).join(' · ');
}

export function AnimalDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: animal, isLoading, isError: animalError, refetch: refetchAnimal } = useAnimal(id);
  const updateAnimal = useUpdateAnimal();
  const { canWrite } = useWorkspaceRole();
  const { data: registos, isLoading: registosLoading, isError: registosError, refetch: refetchRegistos } = useRegistosClinicos(id);
  const { data: ninhadas, isLoading: ninhadasLoading, isError: ninhadasError, refetch: refetchNinhadas } = useNinhadasDoAnimal(id);
  const { data: reservas, isLoading: reservasLoading, isError: reservasError, refetch: refetchReservas } = useReservasDoAnimal(id);
  const { data: historico, isLoading: historicoLoading, isError: historicoError, refetch: refetchHistorico } = useHistoricoLongitudinal(id);
  const { data: eventosReprodutivos, isLoading: reproducaoLoading, isError: reproducaoError, refetch: refetchReproducao } = useEventosReprodutivosDoAnimal(id);
  const [activeTab, setActiveTab] = useState('cronologia');
  const [tipoCronologia, setTipoCronologia] = useState<EventoCronologia['tipo'] | 'todos'>('todos');
  const [dataDesde, setDataDesde] = useState('');
  const [dataAte, setDataAte] = useState('');
  const [tipoClinico, setTipoClinico] = useState('todos');
  const [estadoClinico, setEstadoClinico] = useState('todos');
  const [dataClinicoDesde, setDataClinicoDesde] = useState('');
  const [dataClinicoAte, setDataClinicoAte] = useState('');
  const [eventoSelecionado, setEventoSelecionado] = useState<string | null>(null);
  const [novoRegisto, setNovoRegisto] = useState(false);
  const [registoAEditar, setRegistoAEditar] = useState<RegistoClinico | null>(null);
  const [aEditar, setAEditar] = useState(false);
  const [form, setForm] = useState({ nome: '', raca: '', sexo: '', data_nascimento: '', numero_chip: '', numero_lop: '', proprietario_nome: '', proprietario_contacto: '', observacoes: '' });
  const setCampo = (campo: keyof typeof form, valor: string) => setForm((actual) => ({ ...actual, [campo]: valor }));
  const iniciarEdicao = () => {
    if (!animal) return;
    setForm({ nome: animal.nome ?? '', raca: animal.raca ?? '', sexo: animal.sexo ?? '', data_nascimento: animal.data_nascimento ?? '', numero_chip: animal.numero_chip ?? '', numero_lop: animal.numero_lop ?? '', proprietario_nome: animal.proprietario_nome ?? '', proprietario_contacto: animal.proprietario_contacto ?? '', observacoes: animal.observacoes ?? '' });
    setAEditar(true);
  };
  const guardarEdicao = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!animal || !form.nome.trim()) { toast({ title: 'O nome do animal é obrigatório', variant: 'destructive' }); return; }
    try {
      await updateAnimal.mutateAsync({ id: animal.id, nome: form.nome.trim(), raca: form.raca.trim() || null, sexo: form.sexo || null, data_nascimento: form.data_nascimento || null, numero_chip: form.numero_chip.trim() || null, numero_lop: form.numero_lop.trim() || null, proprietario_nome: form.proprietario_nome.trim() || null, proprietario_contacto: form.proprietario_contacto.trim() || null, observacoes: form.observacoes.trim() || null });
      setAEditar(false);
      toast({ title: 'Ficha do animal actualizada' });
    } catch (error) {
      toast({ title: 'Não foi possível actualizar a ficha', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
    }
  };

  const eventos = useMemo(() => {
    const items: EventoCronologia[] = [];
    if (animal?.data_nascimento || animal?.created_at) items.push({ id: 'nascimento-' + animal.id, tipo: 'identificacao', titulo: 'Nascimento / identificação', dataAcontecimento: animal.data_nascimento ?? null, dataRegisto: animal.created_at ?? null, dataIndicada: null, detalhe: 'Dados da ficha individual', origem: 'Ficha do animal', destino: 'ficha' });
    (ninhadas ?? []).forEach((n) => items.push({ id: 'ninhada-' + n.id, tipo: 'ninhada', titulo: n.data_parto ? 'Parto / ninhada' : 'Ninhada registada', dataAcontecimento: n.data_parto ?? null, dataRegisto: n.created_at ?? null, dataIndicada: null, detalhe: (n.mae_id === id ? 'Mãe' : 'Pai') + (n.numero_cachorros != null ? ' · ' + n.numero_cachorros + ' crias' : ''), origem: 'Ninhadas', destino: 'ninhadas' }));
    (reservas ?? []).forEach((r) => {
      const detalhe = [r.box ? 'Espaço: ' + r.box : null, r.estado ? 'Estado: ' + r.estado : null].filter(Boolean).join(' · ') || 'Reserva / estadia';
      items.push({ id: 'entrada-' + r.id, tipo: 'estadia', titulo: 'Entrada prevista em estadia', dataAcontecimento: null, dataRegisto: r.created_at ?? null, dataIndicada: r.data_entrada ?? null, detalhe, origem: 'Alojamento', destino: 'agenda', estado: r.estado ?? null });
      items.push({ id: 'saida-' + r.id, tipo: 'estadia', titulo: 'Saída prevista da estadia', dataAcontecimento: null, dataRegisto: r.created_at ?? null, dataIndicada: r.data_saida ?? null, detalhe, origem: 'Alojamento', destino: 'agenda', estado: r.estado ?? null });
    });
    (registos ?? []).forEach((r) => items.push({ id: 'clinico-' + r.id, tipo: 'sanitario', titulo: r.tipo ? 'Registo sanitário: ' + r.tipo : 'Registo sanitário', dataAcontecimento: r.data_registo ?? null, dataRegisto: r.created_at ?? null, dataIndicada: r.data_proxima ?? null, detalhe: [r.descricao, r.produto, r.veterinario].filter(Boolean).join(' · ') || 'Sem descrição adicional', origem: 'Historial clínico', destino: 'clinico', estado: r.estado_acompanhamento ?? null }));
    (eventosReprodutivos ?? []).forEach((evento) => {
      const animalPrincipal = evento.animal_id === id;
      const tipo = evento.tipo === 'cio_inicio' ? 'Início de cio'
        : evento.tipo === 'cio_fim' ? 'Fim de cio'
        : evento.tipo === 'acasalamento' ? 'Acasalamento'
        : evento.tipo === 'gestacao_confirmada' ? 'Gestação confirmada'
        : evento.tipo === 'nao_gestante' ? 'Não gestante'
        : 'Acompanhamento terminado';
      const detalheAnimal = animalPrincipal
        ? (evento.parceiro?.nome ? 'Parceiro: ' + evento.parceiro.nome : 'Animal principal')
        : 'Fêmea: ' + (evento.animal?.nome ?? 'não identificada');
      items.push({
        id: 'reproducao-' + evento.id,
        tipo: 'reproducao',
        titulo: 'Reprodução: ' + tipo,
        dataAcontecimento: evento.data_evento,
        dataRegisto: evento.created_at,
        dataIndicada: evento.data_prevista ?? null,
        detalhe: [detalheAnimal, evento.observacoes].filter(Boolean).join(' · '),
        origem: 'Reprodução',
        destino: 'reproducao',
        referenciaId: evento.id,
      });
    });
    (historico ?? []).filter((h) => h.evento !== 'created').forEach((h) => {
      const tipoEntidade = h.entidade === 'animal' ? 'Ficha do animal' : 'Registo clínico';
      const acao = h.evento === 'created' ? 'criado' : h.evento === 'updated' ? 'alterado' : h.evento === 'archived' ? 'arquivado' : h.evento === 'restored' ? 'restaurado' : 'eliminado';
      const apagado = h.evento === 'deleted';
      items.push({
        id: 'historico-' + h.id,
        tipo: 'alteracao',
        titulo: tipoEntidade + ' ' + acao,
        dataAcontecimento: h.occurred_at.slice(0, 10),
        dataRegisto: h.occurred_at,
        dataIndicada: null,
        detalhe: resumirHistorico(h.valores_anteriores, h.valores_novos, apagado),
        origem: 'Histórico de alterações',
        destino: apagado && h.entidade === 'registo_clinico' ? 'sem-registo' : h.entidade === 'animal' ? 'ficha' : 'clinico',
        referenciaId: h.entidade === 'animal' ? 'nascimento-' + animal?.id : 'clinico-' + h.entidade_id,
        estado: acao,
      });
    });
    return ordenarEventosCronologia(items);
  }, [animal, ninhadas, reservas, registos, historico, eventosReprodutivos, id]);
  const eventosFiltrados = filtrarEventosCronologia(eventos, tipoCronologia, dataDesde, dataAte);
  const registosClinicosFiltrados = useMemo(() => (registos ?? []).filter((registo) => {
    if (tipoClinico !== 'todos' && registo.tipo !== tipoClinico) return false;
    if (estadoClinico !== 'todos' && (registo.estado_acompanhamento || 'pending') !== estadoClinico) return false;
    if (dataClinicoDesde && registo.data_registo < dataClinicoDesde) return false;
    if (dataClinicoAte && registo.data_registo > dataClinicoAte) return false;
    return true;
  }), [registos, tipoClinico, estadoClinico, dataClinicoDesde, dataClinicoAte]);
  const cronologiaError = reservasError || ninhadasError || registosError || historicoError || reproducaoError;
  const retryCronologia = () => void Promise.all([refetchReservas(), refetchNinhadas(), refetchRegistos(), refetchHistorico(), refetchReproducao()]);

  useEffect(() => {
    if (!eventoSelecionado || (activeTab !== 'clinico' && activeTab !== 'ninhadas' && activeTab !== 'ficha')) return;
    document.getElementById(eventoSelecionado)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeTab, eventoSelecionado]);


  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <QueryState loading skeletonRows={3}>{null}</QueryState>
      </div>
    );
  }


  if (animalError) {
    return <div className="space-y-3"><p className="text-destructive">Não foi possível carregar a ficha do animal.</p><Button variant="outline" onClick={() => void refetchAnimal()}>Tentar novamente</Button></div>;
  }

  if (!animal) {
    return <p className="text-muted-foreground">Animal não encontrado</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/dashboard">Dashboard</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/canil">FKT Veterinária</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{animal.nome}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {canWrite && <Button variant="outline" size="sm" onClick={iniciarEdicao} disabled={updateAnimal.isPending}><Pencil className="mr-1.5 h-4 w-4" />Editar ficha</Button>}
          {animal && canWrite && (
            <Button
              variant="outline"
              size="sm"
              disabled={updateAnimal.isPending}
              onClick={async () => {
                const nextActive = !animal.activo;
                const action = nextActive ? 'restaurar' : 'arquivar';
                if (!window.confirm(`Pretende ${action} este animal?`)) return;
                try {
                  await updateAnimal.mutateAsync({ id: animal.id, activo: nextActive });
                  toast({ title: nextActive ? 'Animal restaurado' : 'Animal arquivado' });
                } catch (error) {
                  toast({ title: 'Não foi possível alterar o estado do animal', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' });
                }
              }}
            >
              {animal.activo ? <Archive className="mr-1.5 h-4 w-4" /> : <RotateCcw className="mr-1.5 h-4 w-4" />}
              {animal.activo ? 'Arquivar' : 'Restaurar'}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => navigate('/canil')}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Voltar
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-4">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
          {animal.foto_url ? (
            <img src={animal.foto_url} alt={animal.nome} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Dog className="h-10 w-10 text-muted-foreground/40" />
            </div>
          )}
        </div>
        <PageHeader title={animal.nome} titleAside={<>{animal.raca && <Badge variant="outline">{animal.raca}</Badge>}{animal.sexo && <Badge variant="outline" className="capitalize">{animal.sexo}</Badge>}</>} />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="cronologia">Cronologia</TabsTrigger>
          <TabsTrigger value="ficha">Ficha</TabsTrigger>
          <TabsTrigger value="clinico">Historial clínico</TabsTrigger>
          <TabsTrigger value="ninhadas">Ninhadas</TabsTrigger>
        </TabsList>

        <TabsContent value="cronologia" className="mt-4 space-y-4">
          <Card><CardContent className="flex flex-wrap items-end gap-3 p-4">
            <div className="min-w-40 flex-1 space-y-1"><Label>Tipo de acontecimento</Label>
              <Select value={tipoCronologia} onValueChange={(value) => setTipoCronologia(value as 'todos' | TipoEventoCronologia)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
                <SelectItem value="todos">Todos</SelectItem><SelectItem value="identificacao">Identificação</SelectItem><SelectItem value="ninhada">Ninhadas</SelectItem><SelectItem value="estadia">Estadias</SelectItem><SelectItem value="sanitario">Histórico sanitário</SelectItem><SelectItem value="reproducao">Reprodução</SelectItem><SelectItem value="alteracao">Alterações e arquivo</SelectItem>
              </SelectContent></Select>
            </div>
            <div className="space-y-1"><Label htmlFor="cronologia-desde">Desde</Label><Input id="cronologia-desde" type="date" max={dataAte || undefined} value={dataDesde} onChange={(e) => setDataDesde(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="cronologia-ate">Até</Label><Input id="cronologia-ate" type="date" min={dataDesde || undefined} value={dataAte} onChange={(e) => setDataAte(e.target.value)} /></div>
            {(tipoCronologia !== "todos" || dataDesde || dataAte) && <Button variant="ghost" size="sm" onClick={() => { setTipoCronologia("todos"); setDataDesde(""); setDataAte(""); }}>Limpar filtros</Button>}
          </CardContent></Card>
          {(reservasLoading || ninhadasLoading || registosLoading || historicoLoading || reproducaoLoading) && <p className="text-sm text-muted-foreground">A carregar acontecimentos…</p>}
          {cronologiaError && <div className="flex flex-wrap items-center gap-3 text-sm text-destructive"><span>Não foi possível carregar todos os acontecimentos da cronologia.</span><Button variant="outline" size="sm" onClick={retryCronologia}>Tentar novamente</Button></div>}
          {!cronologiaError && !reservasLoading && !ninhadasLoading && !registosLoading && !historicoLoading && !reproducaoLoading && !eventosFiltrados.length ? <p className="text-sm text-muted-foreground">Não existem acontecimentos para os filtros seleccionados.</p> : (
            <div className="space-y-3">{eventosFiltrados.map((evento) => <Card key={evento.id}><CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1 space-y-1"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{evento.origem}</Badge><span className="font-medium">{evento.titulo}</span>{evento.estado && <Badge variant="secondary">{evento.estado}</Badge>}</div>
                <p className="text-sm text-muted-foreground">{evento.detalhe}</p><div className="space-y-0.5 text-xs text-muted-foreground">
                  <div>{evento.dataAcontecimento ? "Acontecimento: " + format(parseISO(evento.dataAcontecimento), "d MMM yyyy", { locale: pt }) : "Data do acontecimento não disponível"}</div>
                  {evento.dataIndicada && <div>Data prevista: {format(parseISO(evento.dataIndicada), "d MMM yyyy", { locale: pt })}</div>}
                  {evento.dataRegisto && <div>Registado em: {format(parseISO(evento.dataRegisto), "d MMM yyyy", { locale: pt })}</div>}
                </div>
              </div><Button size="sm" variant="outline" disabled={evento.destino === "sem-registo"} onClick={() => { if (evento.destino === "sem-registo") return; if (evento.destino === "agenda") { navigate("/canil/agenda?reserva=" + evento.id.replace(/^(entrada|saida)-/, "")); return; } if (evento.destino === "ninhadas") { navigate("/canil/ninhada/" + evento.id.replace(/^ninhada-/, "")); return; } if (evento.destino === "reproducao") { navigate("/canil/reproducao"); return; } setEventoSelecionado(evento.referenciaId ?? evento.id); setActiveTab(evento.destino); }}>{evento.destino === "sem-registo" ? "Registo eliminado" : evento.destino === "agenda" ? "Abrir estadia" : evento.destino === "ninhadas" ? "Abrir ninhada" : evento.destino === "reproducao" ? "Abrir reprodução" : "Ver registo"}</Button>
            </CardContent></Card>)}</div>
          )}
          <p className="text-xs text-muted-foreground">A cronologia apresenta referências aos registos de origem. Datas desconhecidas não são inferidas; registos sem data de acontecimento aparecem depois dos acontecimentos datados.</p>
        </TabsContent>

        <TabsContent value="ficha" className="mt-4">
          <Card id={`nascimento-${animal.id}`} className={eventoSelecionado === `nascimento-${animal.id}` ? "ring-2 ring-primary" : undefined}>
            <CardContent className="p-6">
              {aEditar ? (
                <form onSubmit={guardarEdicao} className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2"><Label htmlFor="animal-nome">Nome *</Label><Input id="animal-nome" value={form.nome} onChange={(e) => setCampo('nome', e.target.value)} required maxLength={120} /></div>
                  <div><Label htmlFor="animal-raca">Raça</Label><Input id="animal-raca" value={form.raca} onChange={(e) => setCampo('raca', e.target.value)} maxLength={120} /></div>
                  <div>
                    <Label htmlFor="animal-sexo">Sexo</Label>
                    <Select value={form.sexo || 'nao_definido'} onValueChange={(v) => setCampo('sexo', v === 'nao_definido' ? '' : v)}>
                      <SelectTrigger id="animal-sexo"><SelectValue placeholder="Não indicado" /></SelectTrigger>
                      <SelectContent><SelectItem value="nao_definido">Não indicado</SelectItem><SelectItem value="macho">Macho</SelectItem><SelectItem value="femea">Fêmea</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div><Label htmlFor="animal-nascimento">Data de nascimento</Label><Input id="animal-nascimento" type="date" value={form.data_nascimento} onChange={(e) => setCampo('data_nascimento', e.target.value)} /></div>
                  <div><Label htmlFor="animal-chip">N.º de microchip</Label><Input id="animal-chip" value={form.numero_chip} onChange={(e) => setCampo('numero_chip', e.target.value)} maxLength={32} inputMode="numeric" /></div>
                  <div><Label htmlFor="animal-lop">N.º LOP</Label><Input id="animal-lop" value={form.numero_lop} onChange={(e) => setCampo('numero_lop', e.target.value)} maxLength={64} /></div>
                  <div><Label htmlFor="animal-proprietario">Proprietário</Label><Input id="animal-proprietario" value={form.proprietario_nome} onChange={(e) => setCampo('proprietario_nome', e.target.value)} maxLength={160} /></div>
                  <div><Label htmlFor="animal-contacto">Contacto</Label><Input id="animal-contacto" value={form.proprietario_contacto} onChange={(e) => setCampo('proprietario_contacto', e.target.value)} maxLength={80} /></div>
                  <div className="sm:col-span-2"><Label htmlFor="animal-observacoes">Observações</Label><Textarea id="animal-observacoes" value={form.observacoes} onChange={(e) => setCampo('observacoes', e.target.value)} rows={4} maxLength={4000} /></div>
                  <div className="sm:col-span-2 flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setAEditar(false)} disabled={updateAnimal.isPending}>Cancelar</Button>
                    <Button type="submit" disabled={updateAnimal.isPending || !form.nome.trim()}>{updateAnimal.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Guardar alterações</Button>
                  </div>
                </form>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nome" value={animal.nome} /><Field label="Raça" value={animal.raca} /><Field label="Sexo" value={animal.sexo} />
                  <Field label="Data de nascimento" value={animal.data_nascimento ? format(parseISO(animal.data_nascimento), 'd MMM yyyy', { locale: pt }) : null} />
                  <Field label="N.º de microchip" value={animal.numero_chip} /><Field label="N.º LOP" value={animal.numero_lop} />
                  <Field label="Proprietário" value={animal.proprietario_nome} /><Field label="Contacto" value={animal.proprietario_contacto} />
                  <div className="sm:col-span-2"><Field label="Observações" value={animal.observacoes} /></div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clinico" className="mt-4 space-y-3">
          {canWrite && (
            <div className="flex justify-end">
              <Button onClick={() => setNovoRegisto(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Adicionar registo
              </Button>
            </div>
          )}
          <Card><CardContent className="flex flex-wrap items-end gap-3 p-4">
            <div className="min-w-40 flex-1 space-y-1"><Label htmlFor="clinico-tipo">Tipo de registo</Label>
              <Select value={tipoClinico} onValueChange={setTipoClinico}><SelectTrigger id="clinico-tipo"><SelectValue /></SelectTrigger><SelectContent>
                <SelectItem value="todos">Todos os tipos</SelectItem>
                {Array.from(new Set((registos ?? []).map((registo) => registo.tipo).filter(Boolean))).sort().map((tipo) => <SelectItem key={tipo} value={tipo}>{tipo}</SelectItem>)}
              </SelectContent></Select>
            </div>
            <div className="min-w-40 flex-1 space-y-1"><Label htmlFor="clinico-estado">Estado do acompanhamento</Label>
              <Select value={estadoClinico} onValueChange={setEstadoClinico}><SelectTrigger id="clinico-estado"><SelectValue /></SelectTrigger><SelectContent>
                <SelectItem value="todos">Todos os estados</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
                <SelectItem value="completed">Concluído</SelectItem>
                <SelectItem value="cancelled">Cancelado</SelectItem>
              </SelectContent></Select>
            </div>
            <div className="space-y-1"><Label htmlFor="clinico-desde">Desde</Label><Input id="clinico-desde" type="date" max={dataClinicoAte || undefined} value={dataClinicoDesde} onChange={(e) => setDataClinicoDesde(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="clinico-ate">Até</Label><Input id="clinico-ate" type="date" min={dataClinicoDesde || undefined} value={dataClinicoAte} onChange={(e) => setDataClinicoAte(e.target.value)} /></div>
            {(tipoClinico !== 'todos' || estadoClinico !== 'todos' || dataClinicoDesde || dataClinicoAte) && <Button variant="ghost" size="sm" onClick={() => { setTipoClinico('todos'); setEstadoClinico('todos'); setDataClinicoDesde(''); setDataClinicoAte(''); }}>Limpar filtros</Button>}
          </CardContent></Card>
          {registosError ? (
            <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar o historial clínico.</p><Button variant="outline" size="sm" onClick={() => void refetchRegistos()}>Tentar novamente</Button></div>
          ) : registosLoading ? (
            <p className="text-sm text-muted-foreground">A carregar historial clínico…</p>
          ) : !registos?.length ? (
            <p className="text-sm text-muted-foreground">Sem registos clínicos</p>
          ) : !registosClinicosFiltrados.length ? (
            <p className="text-sm text-muted-foreground">Não existem registos clínicos para os filtros seleccionados.</p>
          ) : (
            <div className="space-y-2">
              {registosClinicosFiltrados.map((r) => (
                <Card key={r.id} id={`clinico-${r.id}`} className={eventoSelecionado === `clinico-${r.id}` ? "ring-2 ring-primary" : undefined}>
                  <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="capitalize">{r.tipo}</Badge>
                        <span className="text-sm text-muted-foreground">
                          {format(parseISO(r.data_registo), 'd MMM yyyy', { locale: pt })}
                        </span>
                        <Badge variant={r.estado_acompanhamento === 'completed' ? 'default' : r.estado_acompanhamento === 'cancelled' ? 'secondary' : 'outline'}>
                          {r.estado_acompanhamento === 'completed' ? 'Acompanhamento concluído' : r.estado_acompanhamento === 'cancelled' ? 'Acompanhamento cancelado' : 'Acompanhamento pendente'}
                        </Badge>
                      </div>
                      {r.descricao && <p className="text-sm">{r.descricao}</p>}
                      <div className="text-xs text-muted-foreground">
                        {r.produto && <span>{r.produto} · </span>}
                        {r.veterinario && <span>{r.veterinario}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right text-xs text-muted-foreground">
                        {r.data_proxima && <div>Próximo: {format(parseISO(r.data_proxima), 'd MMM yyyy', { locale: pt })}</div>}
                        {r.data_conclusao && <div>Concluído: {format(parseISO(r.data_conclusao), 'd MMM yyyy', { locale: pt })}</div>}
                        {r.custo != null && <div className="font-medium">{r.custo}€</div>}
                      </div>
                      {canWrite && <Button variant="ghost" size="icon" aria-label="Editar registo clínico" onClick={() => setRegistoAEditar(r)}><Pencil className="h-4 w-4" /></Button>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          {id && canWrite && (
            <RegistoClinicoForm
              animalId={id}
              open={novoRegisto || !!registoAEditar}
              record={registoAEditar}
              onOpenChange={(open) => {
                if (!open) {
                  setNovoRegisto(false);
                  setRegistoAEditar(null);
                }
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="ninhadas" className="mt-4 space-y-2">
          {ninhadasError ? (
            <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar as ninhadas.</p><Button variant="outline" size="sm" onClick={() => void refetchNinhadas()}>Tentar novamente</Button></div>
          ) : ninhadasLoading ? (
            <p className="text-sm text-muted-foreground">A carregar ninhadas…</p>
          ) : !ninhadas?.length ? (
            <p className="text-sm text-muted-foreground">Não participou em ninhadas</p>
          ) : (
            ninhadas.map((n: NinhadaComProgenitores) => (
              <Card key={n.id} id={`ninhada-${n.id}`} className={eventoSelecionado === `ninhada-${n.id}` ? "ring-2 ring-primary" : undefined}>
                <CardContent className="p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-medium">
                        {n.data_parto
                          ? format(parseISO(n.data_parto), 'd MMM yyyy', { locale: pt })
                          : 'Sem data de parto'}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Papel: {n.mae_id === id ? 'Mãe' : 'Pai'}
                        {n.numero_cachorros != null && ` · ${n.numero_cachorros} cachorros`}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm">{value || '—'}</div>
    </div>
  );
}
