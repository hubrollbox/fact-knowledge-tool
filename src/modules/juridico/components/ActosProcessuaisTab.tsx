import { useMemo, useState } from 'react';
import { CalendarDays, FileText, Loader2, Plus, Trash2, Pencil, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useActosProcessuais, useCreateActoProcessual, useUpdateActoProcessual, useDeleteActoProcessual, useActosProcessuaisEventos } from '../hooks/useActosProcessuais';
import { usePartes } from '../hooks/useFIRAC';
import { useDocumentos } from '../hooks/useDocumentos';
import { usePrazos } from '../hooks/usePrazos';

export function ActosProcessuaisTab({ processoId, onNavigate }: { processoId: string; onNavigate: (tab: string, anchor: string) => void }) {
  const actosQuery = useActosProcessuais(processoId);
  const partesQuery = usePartes(processoId);
  const documentosQuery = useDocumentos(processoId);
  const prazosQuery = usePrazos(processoId);
  const create = useCreateActoProcessual(processoId);
  const update = useUpdateActoProcessual(processoId);
  const remove = useDeleteActoProcessual(processoId);
  const auditQuery = useActosProcessuaisEventos(processoId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tipo, setTipo] = useState('Despacho');
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [dataActo, setDataActo] = useState('');
  const [dataNotificacao, setDataNotificacao] = useState('');
  const [referencia, setReferencia] = useState('');
  const [parteId, setParteId] = useState('none');
  const [documentoId, setDocumentoId] = useState('none');
  const [prazoId, setPrazoId] = useState('none');

  const loading = [actosQuery, partesQuery, documentosQuery, prazosQuery, auditQuery].some(query => query.isLoading);
  const failed = [actosQuery, partesQuery, documentosQuery, prazosQuery, auditQuery].some(query => query.isError);
  const actos = useMemo(() => [...(actosQuery.data ?? [])].sort((a, b) => {
    const da = a.data_acto ?? a.created_at.slice(0, 10);
    const db = b.data_acto ?? b.created_at.slice(0, 10);
    return db.localeCompare(da);
  }), [actosQuery.data]);

  const reset = () => {
    setTipo('Despacho'); setTitulo(''); setDescricao(''); setDataActo('');
    setDataNotificacao(''); setReferencia(''); setParteId('none');
    setDocumentoId('none'); setPrazoId('none'); setEditingId(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!titulo.trim() || !tipo.trim()) return;
    try {
      const values = {
        tipo: tipo.trim(), titulo: titulo.trim(), descricao: descricao.trim() || null,
        data_acto: dataActo || null, data_notificacao: dataNotificacao || null,
        referencia: referencia.trim() || null,
        parte_id: parteId === 'none' ? null : parteId,
        documento_id: documentoId === 'none' ? null : documentoId,
        prazo_id: prazoId === 'none' ? null : prazoId,
      };
      if (editingId) {
        await update.mutateAsync({ id: editingId, ...values });
        toast.success('Acto processual actualizado');
      } else {
        await create.mutateAsync(values);
        toast.success('Acto processual registado');
      }
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registar o acto');
    }
  };

  const startEdit = (acto: NonNullable<typeof actosQuery.data>[number]) => {
    setEditingId(acto.id); setTipo(acto.tipo); setTitulo(acto.titulo);
    setDescricao(acto.descricao ?? ''); setDataActo(acto.data_acto ?? '');
    setDataNotificacao(acto.data_notificacao ?? ''); setReferencia(acto.referencia ?? '');
    setParteId(acto.parte_id ?? 'none'); setDocumentoId(acto.documento_id ?? 'none');
    setPrazoId(acto.prazo_id ?? 'none');
  };

  const deleteAct = async (id: string) => {
    if (!window.confirm('Eliminar este acto processual?')) return;
    try {
      await remove.mutateAsync(id);
      toast.success('Acto eliminado');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível eliminar o acto');
    }
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (failed) return <Card><CardContent className="py-6 text-sm text-destructive">Não foi possível carregar todos os dados dos actos processuais. Actualize a página e tente novamente.</CardContent></Card>;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-base">{editingId ? 'Editar acto processual' : 'Registar acto processual'}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>Tipo</Label><Input value={tipo} onChange={e => setTipo(e.target.value)} required placeholder="Despacho, requerimento, audiência..." /></div>
              <div className="space-y-1"><Label>Título</Label><Input value={titulo} onChange={e => setTitulo(e.target.value)} required /></div>
              <div className="space-y-1"><Label>Data do acto</Label><Input type="date" value={dataActo} onChange={e => setDataActo(e.target.value)} /></div>
              <div className="space-y-1"><Label>Data da notificação</Label><Input type="date" value={dataNotificacao} onChange={e => setDataNotificacao(e.target.value)} /></div>
              <div className="space-y-1"><Label>Referência externa</Label><Input value={referencia} onChange={e => setReferencia(e.target.value)} placeholder="Referência Citius / tribunal / ofício" /></div>
              <div className="space-y-1"><Label>Parte relacionada</Label>
                <Select value={parteId} onValueChange={setParteId}><SelectTrigger><SelectValue placeholder="Sem parte associada" /></SelectTrigger><SelectContent><SelectItem value="none">Sem parte associada</SelectItem>{(partesQuery.data ?? []).map(item => <SelectItem key={item.id} value={item.id}>{item.nome} ({item.tipo})</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-1"><Label>Documento relacionado</Label>
                <Select value={documentoId} onValueChange={setDocumentoId}><SelectTrigger><SelectValue placeholder="Sem documento associado" /></SelectTrigger><SelectContent><SelectItem value="none">Sem documento associado</SelectItem>{(documentosQuery.data ?? []).map(item => <SelectItem key={item.id} value={item.id}>{item.nome}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-1"><Label>Prazo relacionado</Label>
                <Select value={prazoId} onValueChange={setPrazoId}><SelectTrigger><SelectValue placeholder="Sem prazo associado" /></SelectTrigger><SelectContent><SelectItem value="none">Sem prazo associado</SelectItem>{(prazosQuery.data ?? []).map(item => <SelectItem key={item.id} value={item.id}>{item.descricao} — {item.data_limite}</SelectItem>)}</SelectContent></Select>
              </div>
            </div>
            <div className="space-y-1"><Label>Descrição / notas</Label><Textarea value={descricao} onChange={e => setDescricao(e.target.value)} rows={3} /></div>
            <div className="flex gap-2"><Button type="submit" disabled={create.isPending || update.isPending}><Plus className="mr-1.5 h-4 w-4" />{editingId ? 'Guardar alterações' : 'Registar acto'}</Button>{editingId && <Button type="button" variant="outline" onClick={reset}>Cancelar</Button>}</div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Actos registados</CardTitle></CardHeader>
        <CardContent>
          {actos.length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem actos processuais registados. Não foram importados nem inferidos actos anteriores.</p> :
            <ol className="space-y-3">{actos.map(acto => <li key={acto.id} className="flex items-start gap-3 rounded-md border p-3">
              <CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{acto.tipo}</Badge><span className="text-xs text-muted-foreground">{acto.data_acto ? new Intl.DateTimeFormat('pt-PT').format(new Date(`${acto.data_acto}T12:00:00`)) : 'Data do acto não indicada'}</span></div>
                <p className="text-sm font-medium">{acto.titulo}</p>
                {acto.descricao && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{acto.descricao}</p>}
                {acto.referencia && <p className="text-xs text-muted-foreground">Referência: {acto.referencia}</p>}
                {acto.data_notificacao && <p className="text-xs text-muted-foreground">Notificação: {acto.data_notificacao}</p>}
                {acto.parte_id && <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigate('partes', `parte-${acto.parte_id}`)}>Parte: {(partesQuery.data ?? []).find(item => item.id === acto.parte_id)?.nome ?? 'Associada'} <ArrowUpRight className="ml-1 h-3 w-3" /></Button>}
                {acto.documento_id && <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigate('documentos', `documento-${acto.documento_id}`)}>Documento: {(documentosQuery.data ?? []).find(item => item.id === acto.documento_id)?.nome ?? 'Associado'} <ArrowUpRight className="ml-1 h-3 w-3" /></Button>}
                {acto.prazo_id && <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigate('prazos', `prazo-${acto.prazo_id}`)}>Prazo: {(prazosQuery.data ?? []).find(item => item.id === acto.prazo_id)?.descricao ?? 'Associado'} <ArrowUpRight className="ml-1 h-3 w-3" /></Button>}
              </div>
              <Button variant="ghost" size="icon" aria-label="Editar acto" onClick={() => startEdit(acto)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label="Eliminar acto" onClick={() => deleteAct(acto.id)} disabled={remove.isPending}><Trash2 className="h-4 w-4" /></Button>
            </li>)}</ol>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Histórico de alterações</CardTitle></CardHeader>
        <CardContent>
          {(auditQuery.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem alterações ou eliminações registadas.</p> : (
            <ol className="space-y-2">{(auditQuery.data ?? []).map(evento => {
              const oldData = evento.dados_anteriores as unknown as Record<string, unknown>;
              const newData = evento.dados_novos as unknown as Record<string, unknown> | null;
              const title = String(newData?.titulo ?? oldData.titulo ?? 'Acto processual');
              return <li key={evento.id} className="rounded-md border p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2"><Badge variant="outline">{evento.operacao === 'actualizado' ? 'Alteração' : 'Eliminação'}</Badge><span className="text-xs text-muted-foreground">{new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(evento.created_at))}</span></div>
                <p className="mt-1 font-medium">{title}</p>
                <p className="text-xs text-muted-foreground">Utilizador: {evento.actor_id ?? 'Não identificado'}</p>
                {evento.operacao === 'actualizado' && <details className="mt-2"><summary className="cursor-pointer text-xs">Consultar valores anteriores e novos</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify({ antes: oldData, depois: newData }, null, 2)}</pre></details>}
                {evento.operacao === 'eliminado' && <details className="mt-2"><summary className="cursor-pointer text-xs">Consultar registo eliminado</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(oldData, null, 2)}</pre></details>}
              </li>;
            })}</ol>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">O registo é manual. A associação a parte, documento ou prazo é opcional e limitada ao mesmo processo e workspace pela base de dados. A data de registo não substitui a data do acto.</p>
    </div>
  );
}
