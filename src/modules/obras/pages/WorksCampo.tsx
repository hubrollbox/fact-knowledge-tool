import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, CheckCircle2, ClipboardList, Loader2, MapPin, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useUploadFotoCampo } from '../hooks/useFotosObra';
import { CampoHeader } from '@/core/campo/CampoHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { agruparAcoesCampo } from './worksCampoUtils';

type CampoAcao = {
  acao_id: string;
  obra_id: string;
  obra_nome: string;
  descricao: string;
  prazo: string | null;
  estado: string;
  prioridade: string;
};

type CampoContexto = CampoAcao & {
  workspace_id: string;
  obra_codigo: string | null;
  obra_morada: string | null;
};

const hoje = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export function WorksCampo() {
  const { acaoId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const pendingKeys = useRef(new Map<string, string>());
  const [dataVisita, setDataVisita] = useState(hoje());
  const [notasVisita, setNotasVisita] = useState('');
  const [tituloOcorrencia, setTituloOcorrencia] = useState('');
  const [descricaoOcorrencia, setDescricaoOcorrencia] = useState('');
  const [gravidade, setGravidade] = useState('media');
  const [visitaId, setVisitaId] = useState<string | null>(null);
  const [ocorrenciaId, setOcorrenciaId] = useState<string | null>(null);
  const [alvoFoto, setAlvoFoto] = useState<'visita' | 'ocorrencia'>('visita');
  const [ficheiro, setFicheiro] = useState<File | null>(null);
  const [legenda, setLegenda] = useState('');
  const uploadFoto = useUploadFotoCampo();

  const acoes = useQuery({
    queryKey: ['obras_campo_minhas_acoes', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('obras_campo_minhas_acoes');
      if (error) throw error;
      return (data ?? []) as CampoAcao[];
    },
  });

  const contexto = useQuery({
    queryKey: ['obras_campo_contexto_acao', user?.id, acaoId],
    enabled: !!user?.id && !!acaoId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('obras_campo_contexto_acao', { p_acao_id: acaoId! });
      if (error) throw error;
      return ((data ?? [])[0] ?? null) as CampoContexto | null;
    },
  });


  const criarVisita = useMutation({
    mutationFn: async ({ key, signature, payload }: { key: string; signature: string; payload: Record<string, string | null> }) => {
      const { data, error } = await supabase.rpc('obras_campo_registar_visita', {
        p_acao_id: acaoId!,
        p_idempotency_key: key,
        p_payload: payload,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (id, variables) => {
      setVisitaId(id);
      pendingKeys.current.delete(variables.signature);
      await queryClient.invalidateQueries({ queryKey: ['obras_campo_minhas_acoes', user?.id] });
      toast({ title: 'Visita registada', description: 'O registo ficou associado à acção.' });
    },
    onError: (error: Error) => {
      const networkFailure = /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(error.message);
      toast({
        title: networkFailure ? 'Ligação perdida — registo não confirmado' : 'Não foi possível registar a visita',
        description: networkFailure
          ? 'O servidor pode ter recebido o pedido sem conseguir devolver a resposta. Recupera a ligação e repete a mesma operação; será reutilizada a chave de segurança do pedido.'
          : error.message,
        variant: 'destructive',
      });
    },
  });

  const criarOcorrencia = useMutation({
    mutationFn: async ({ key, signature, payload }: { key: string; signature: string; payload: Record<string, string | null> }) => {
      const { data, error } = await supabase.rpc('obras_campo_registar_ocorrencia', {
        p_acao_id: acaoId!,
        p_visita_id: visitaId,
        p_idempotency_key: key,
        p_payload: payload,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (id, variables) => {
      setOcorrenciaId(id);
      pendingKeys.current.delete(variables.signature);
      await queryClient.invalidateQueries({ queryKey: ['obras_campo_minhas_acoes', user?.id] });
      toast({ title: 'Ocorrência registada', description: 'O registo ficou associado à acção.' });
    },
    onError: (error: Error) => {
      const networkFailure = /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(error.message);
      toast({
        title: networkFailure ? 'Ligação perdida — registo não confirmado' : 'Não foi possível registar a ocorrência',
        description: networkFailure
          ? 'O servidor pode ter recebido o pedido sem conseguir devolver a resposta. Recupera a ligação e repete a mesma operação; será reutilizada a chave de segurança do pedido.'
          : error.message,
        variant: 'destructive',
      });
    },
  });

  const keyFor = (operation: string, payload: Record<string, string | null>, extra?: string | null) => {
    const signature = JSON.stringify({ operation, payload, extra: extra ?? null });
    const existing = pendingKeys.current.get(signature);
    if (existing) return { key: existing, signature };
    const key = crypto.randomUUID();
    pendingKeys.current.set(signature, key);
    return { key, signature };
  };

  const submeterVisita = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!acaoId) return;
    const payload = { data_visita: dataVisita, notas: notasVisita.trim() || null };
    const { key, signature } = keyFor('visita', payload);
    await criarVisita.mutateAsync({ key, signature, payload });
  };

  const submeterOcorrencia = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!acaoId || !tituloOcorrencia.trim()) return;
    const payload = {
      titulo: tituloOcorrencia.trim(),
      descricao: descricaoOcorrencia.trim() || null,
      gravidade,
    };
    const { key, signature } = keyFor('ocorrencia', payload, visitaId);
    await criarOcorrencia.mutateAsync({ key, signature, payload });
  };

  const submeterFoto = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ficheiro || !contexto.data || !acaoId) return;
    if (alvoFoto === 'visita' && !visitaId) {
      toast({ title: 'Registe primeiro uma visita', variant: 'destructive' });
      return;
    }
    if (alvoFoto === 'ocorrencia' && !ocorrenciaId) {
      toast({ title: 'Registe primeiro uma ocorrência', variant: 'destructive' });
      return;
    }
    await uploadFoto.mutateAsync({
      file: ficheiro,
      workspaceId: contexto.data.workspace_id,
      obraId: contexto.data.obra_id,
      acaoId,
      visitaId: alvoFoto === 'visita' ? visitaId ?? undefined : undefined,
      ocorrenciaId: alvoFoto === 'ocorrencia' ? ocorrenciaId ?? undefined : undefined,
      legenda,
    });
    setFicheiro(null);
    const input = document.getElementById('campo-foto') as HTMLInputElement | null;
    if (input) input.value = '';
    setLegenda('');
  };

  if (!acaoId) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
        <CampoHeader moduleName="FKT Obras" title="Acções atribuídas" description="Trabalho autorizado para executar no terreno." />
        {acoes.isLoading ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar acções…</div> : null}
        {acoes.isError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Não foi possível consultar as acções atribuídas.</span><Button type="button" size="sm" variant="outline" onClick={() => void acoes.refetch()} disabled={acoes.isFetching}>Tentar novamente</Button></div> : null}
        {!acoes.isLoading && !acoes.isError && !acoes.data?.length ? (
          <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Não existem acções atribuídas e activas.</CardContent></Card>
        ) : null}
        <div className="space-y-6">
          {agruparAcoesCampo(acoes.data ?? [], hoje()).map((group) => (
            <section key={group.key} aria-labelledby={`campo-grupo-${group.key}`} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id={`campo-grupo-${group.key}`} className="text-sm font-semibold">{group.titulo}</h2>
                <span className="text-xs text-muted-foreground">{group.acoes.length}</span>
              </div>
              <div className="space-y-3">
                {group.acoes.map((action) => (
                  <Link key={action.acao_id} to={`/obras/campo/${action.acao_id}`} className="block">
                    <Card className="transition-colors hover:border-primary/50">
                      <CardContent className="flex items-start justify-between gap-3 p-4">
                        <div className="min-w-0 space-y-1">
                          <p className="font-medium">{action.descricao}</p>
                          <p className="text-sm text-muted-foreground">{action.obra_nome}</p>
                          <p className="text-xs text-muted-foreground">Prazo: {action.prazo ? new Date(action.prazo + 'T00:00:00').toLocaleDateString('pt-PT') : 'Sem prazo'}</p>
                          <p className="text-xs text-muted-foreground">Prioridade: {action.prioridade} · Estado: {action.estado}</p>
                        </div>
                        <ClipboardList className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
      <Button variant="ghost" asChild className="-ml-3"><Link to="/obras/campo"><ArrowLeft className="mr-2 h-4 w-4" />Voltar às minhas acções</Link></Button>
      {contexto.isLoading ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />A carregar contexto…</div> : null}
      {contexto.isError ? <Card role="alert"><CardContent className="flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-destructive"><span>Não foi possível carregar o contexto da acção.</span><Button type="button" size="sm" variant="outline" onClick={() => void contexto.refetch()} disabled={contexto.isFetching}>Tentar novamente</Button></CardContent></Card> : !contexto.data ? <Card><CardContent className="py-6 text-sm text-muted-foreground">A acção não está atribuída ou o acesso Campo foi revogado.</CardContent></Card> : (
        <>
          <CampoHeader moduleName="FKT Obras" title={contexto.data.obra_nome} description={contexto.data.descricao} />
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4" />Contexto da obra</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              {contexto.data.obra_codigo ? <p>Código: {contexto.data.obra_codigo}</p> : null}
              {contexto.data.obra_morada ? <p>{contexto.data.obra_morada}</p> : null}
              <p>Prazo: {contexto.data.prazo ? new Date(contexto.data.prazo + 'T00:00:00').toLocaleDateString('pt-PT') : 'Sem prazo'}</p>
              <p>Prioridade: {contexto.data.prioridade}</p>
              <p>Estado: {contexto.data.estado}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Registar visita</CardTitle></CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={submeterVisita}>
                <div className="space-y-1"><Label htmlFor="campo-visita-data">Data</Label><Input id="campo-visita-data" type="date" value={dataVisita} onChange={(event) => setDataVisita(event.target.value)} required /></div>
                <div className="space-y-1"><Label htmlFor="campo-visita-notas">Notas</Label><Textarea id="campo-visita-notas" value={notasVisita} onChange={(event) => setNotasVisita(event.target.value)} rows={3} /></div>
                <Button type="submit" disabled={criarVisita.isPending || !contexto.data || !!visitaId} className="w-full min-h-11">
                  {criarVisita.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  {visitaId ? 'Visita registada' : 'Submeter visita'}
                </Button>
                {visitaId ? (
                  <div className="space-y-2">
                    <p className="flex items-center gap-2 text-xs text-green-700"><CheckCircle2 className="h-4 w-4" />Visita registada. Pode associar fotografias e ocorrências a esta visita antes de iniciar outra.</p>
                    <Button type="button" variant="outline" className="w-full min-h-11" onClick={() => {
                      setVisitaId(null);
                      setDataVisita(hoje());
                      setNotasVisita('');
                      setAlvoFoto('visita');
                      setFicheiro(null);
                      setLegenda('');
                      const input = document.getElementById('campo-foto') as HTMLInputElement | null;
                      if (input) input.value = '';
                    }}>Registar nova visita</Button>
                  </div>
                ) : null}
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Registar ocorrência</CardTitle></CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={submeterOcorrencia}>
                <div className="space-y-1"><Label htmlFor="campo-ocorrencia-titulo">Título</Label><Input id="campo-ocorrencia-titulo" value={tituloOcorrencia} onChange={(event) => setTituloOcorrencia(event.target.value)} maxLength={200} required /></div>
                <div className="space-y-1"><Label htmlFor="campo-ocorrencia-descricao">Descrição</Label><Textarea id="campo-ocorrencia-descricao" value={descricaoOcorrencia} onChange={(event) => setDescricaoOcorrencia(event.target.value)} rows={3} /></div>
                <div className="space-y-1"><Label>Gravidade</Label><Select value={gravidade} onValueChange={setGravidade}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="baixa">Baixa</SelectItem><SelectItem value="media">Média</SelectItem><SelectItem value="alta">Alta</SelectItem><SelectItem value="critica">Crítica</SelectItem></SelectContent></Select></div>
                <Button type="submit" disabled={criarOcorrencia.isPending || !contexto.data || !!ocorrenciaId || !tituloOcorrencia.trim()} className="w-full min-h-11">
                  {criarOcorrencia.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  {ocorrenciaId ? 'Ocorrência registada' : 'Submeter ocorrência'}
                </Button>
                {ocorrenciaId ? (
                  <div className="space-y-2">
                    <p className="flex items-center gap-2 text-xs text-green-700"><CheckCircle2 className="h-4 w-4" />Ocorrência registada. Pode associar uma fotografia abaixo ou iniciar outro registo.</p>
                    <Button type="button" variant="outline" className="w-full min-h-11" onClick={() => {
                      setOcorrenciaId(null);
                      setTituloOcorrencia('');
                      setDescricaoOcorrencia('');
                      setGravidade('media');
                    }}>Registar outra ocorrência</Button>
                  </div>
                ) : null}
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Camera className="h-4 w-4" />Fotografia de evidência</CardTitle></CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={submeterFoto}>
                <div className="space-y-1"><Label>Associar a</Label><Select value={alvoFoto} onValueChange={(value) => setAlvoFoto(value as 'visita' | 'ocorrencia')}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="visita" disabled={!visitaId}>Visita registada</SelectItem><SelectItem value="ocorrencia" disabled={!ocorrenciaId}>Ocorrência registada</SelectItem></SelectContent></Select></div>
                <div className="space-y-1"><Label htmlFor="campo-foto">Fotografia (JPEG, PNG ou WebP; máximo 20 MB)</Label><Input id="campo-foto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => setFicheiro(event.target.files?.[0] ?? null)} /></div>
                <div className="space-y-1"><Label htmlFor="campo-foto-legenda">Legenda (opcional)</Label><Input id="campo-foto-legenda" value={legenda} onChange={(event) => setLegenda(event.target.value)} maxLength={1000} /></div>
                <Button type="submit" disabled={!ficheiro || uploadFoto.isPending || !contexto.data || (alvoFoto === 'visita' ? !visitaId : !ocorrenciaId)} className="w-full min-h-11">
                  {uploadFoto.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                  Submeter fotografia
                </Button>
                <p className="text-xs text-muted-foreground">A submissão requer ligação à Internet. A fotografia só é considerada submetida após confirmação do servidor.</p>
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}
