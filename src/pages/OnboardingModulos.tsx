import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { modulos } from '@/data/modulos';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle2, Clock3, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Footer } from '@/components/layout/Footer';

type RequestStatus = {
  request_id: string;
  module_slug: string;
  status: string;
  request_note: string | null;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
};

const technicallyActivatable = ['obras', 'inspect', 'perito', 'juridico', 'canil'] as const;

export default function OnboardingModulos() {
  const { user } = useAuth();
  const { workspace, activeModules, isLoading } = useModuloActivo();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [completionEmailStatus, setCompletionEmailStatus] = useState<'sent' | 'failed' | null>(null);

  const requests = useQuery({
    queryKey: ['workspace-module-activation-requests', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_workspace_module_activation_requests', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return (data ?? []) as RequestStatus[];
    },
    refetchInterval: (query) =>
      query.state.data?.some(request => request.status === 'pending') ? 10_000 : false,
  });

  useEffect(() => {
    if (requests.data?.some(request => request.status === 'approved') && workspace?.id) {
      void qc.invalidateQueries({ queryKey: ['workspace-modules', workspace.id] });
    }
  }, [requests.data, workspace?.id, qc]);

  const submitRequest = useMutation({
    mutationFn: async (moduleSlug: string) => {
      if (!workspace) throw new Error('Workspace não seleccionado.');
      const { data, error } = await supabase.rpc('fkt_request_module_activation', {
        _workspace_id: workspace.id,
        _module_slug: moduleSlug,
        _request_note: null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (_data, moduleSlug) => {
      toast.success(moduleSlug === 'obras' || moduleSlug === 'juridico' ? 'Pedido de acesso ao piloto enviado ao Administrador Global.' : 'Pedido de activação enviado ao Administrador Global.');
      await qc.invalidateQueries({ queryKey: ['workspace-module-activation-requests', workspace?.id] });
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível enviar o pedido.'),
  });

  const sendCompletionEmail = useMutation({
    mutationFn: async () => {
      if (!workspace?.id) throw new Error('Workspace não seleccionado.');
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'send_setup_confirmation', workspace_id: workspace.id },
      });
      if (error) throw error;
      if (!data?.sent) throw new Error(data?.error || 'O serviço não confirmou o envio do email.');
      return data;
    },
    onSuccess: () => setCompletionEmailStatus('sent'),
    onError: () => setCompletionEmailStatus('failed'),
  });

  const availableModules = useMemo(
    () => modulos.filter(module => technicallyActivatable.includes(module.slug as typeof technicallyActivatable[number])),
    [],
  );

  const latestRequest = (slug: string) => requests.data?.find(request => request.module_slug === slug);
  const isOwner = !!workspace && !!user && workspace.user_id === user.id;

  if (completionEmailStatus) {
    const email = user?.email ?? 'o endereço de email utilizado no registo';
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-12 text-center">
          <CheckCircle2 className="mb-5 h-12 w-12 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Configuração concluída</h1>
          {completionEmailStatus === 'sent' ? (
            <p className="mt-4 text-muted-foreground">
              O pedido de envio do email com as indicações de acesso foi aceite para <strong>{email}</strong>.
              Verifique a caixa de entrada e, se necessário, a pasta de spam. Para iniciar sessão, utilize este endereço
              e a palavra-passe que definiu durante o registo.
            </p>
          ) : (
            <p role="alert" className="mt-4 text-muted-foreground">
              A configuração ficou concluída, mas não foi possível confirmar o envio do email para <strong>{email}</strong>.
              Pode iniciar sessão com este endereço e a palavra-passe que definiu durante o registo.
            </p>
          )}
          <Button type="button" size="lg" className="mt-8" onClick={() => navigate('/dashboard')}>
            Entrar no FKT Core <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </main>
        <Footer />
      </div>
    );
  }

  if (isLoading || !workspace) {
    return <main className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></main>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold tracking-widest text-muted-foreground">FKT · CONFIGURAÇÃO INICIAL</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">Escolha os módulos que pretende utilizar</h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Pode pedir a activação de um ou mais módulos agora ou continuar apenas com o FKT Core. A activação é analisada e executada manualmente pelo Administrador Global.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Passo 3 · Opcional</p>
        </header>

        {requests.isError && <p role="alert" className="mb-4 text-sm text-destructive">Não foi possível consultar os pedidos anteriores.</p>}

        <div className="grid gap-4 md:grid-cols-2">
          {availableModules.map(module => {
            const active = activeModules.includes(module.slug);
            const request = latestRequest(module.slug);
            const pending = request?.status === 'pending';
            const approved = request?.status === 'approved';
            const rejected = request?.status === 'rejected';
            return (
              <Card key={module.slug}>
                <CardHeader>
                  <CardTitle>{module.nome}</CardTitle>
                  <CardDescription>{module.tagline}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">{module.descricao}</p>
                  <ul className="space-y-1 text-sm">
                    {module.funcionalidades.slice(0, 4).map(feature => (
                      <li key={feature.titulo}>• {feature.titulo}: {feature.descricao}</li>
                    ))}
                  </ul>
                  {module.slug === 'juridico' && module.publicStatus === 'controlled-pilot' ? (
                    pending ? (
                      <p className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4" />Pedido de avaliação enviado · aguarda análise do Administrador Global</p>
                    ) : approved ? (
                      <p className="text-sm text-muted-foreground">Avaliação de elegibilidade aprovada. Esta decisão não activa o Lex nem concede acesso. O módulo permanece bloqueado até convite e autorização específicos, após validação dos percursos.</p>
                    ) : (
                      <>
                        {active && <p className="rounded-md border p-3 text-sm text-muted-foreground">Existe um registo de activação anterior, mas o acesso ao Lex permanece bloqueado. Ainda pode pedir uma avaliação de elegibilidade.</p>}
                        <Button
                          type="button"
                          className="w-full"
                          disabled={!isOwner || submitRequest.isPending || requests.isLoading}
                          onClick={() => submitRequest.mutate(module.slug)}
                        >
                          {submitRequest.isPending ? 'A enviar…' : rejected ? 'Voltar a pedir avaliação' : 'Pedir avaliação para piloto'}
                        </Button>
                      </>
                    )
                  ) : active ? (
                    <p className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4" />Módulo activo neste workspace</p>
                  ) : pending ? (
                    <p className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4" />{module.slug === 'obras' ? 'Candidatura ao piloto enviada · aguarda análise do Administrador Global' : 'Pedido enviado · aguarda análise do Administrador Global'}</p>
                  ) : approved ? (
                    <p className="text-sm text-muted-foreground">Pedido aprovado. A actualização do acesso pode demorar alguns instantes.</p>
                  ) : (
                    <Button
                      type="button"
                      className="w-full"
                      disabled={!isOwner || submitRequest.isPending || requests.isLoading}
                      onClick={() => submitRequest.mutate(module.slug)}
                    >
                      {submitRequest.isPending ? 'A enviar…' : rejected ? (module.slug === 'obras' || module.slug === 'juridico' ? 'Voltar a pedir acesso ao piloto' : 'Voltar a pedir activação') : (module.slug === 'obras' || module.slug === 'juridico' ? 'Pedir acesso ao piloto' : 'Pedir activação')}
                    </Button>
                  )}
                  {rejected && request.review_note && <p className="text-xs text-muted-foreground">Nota da decisão: {request.review_note}</p>}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <p className="text-center text-sm text-muted-foreground">
            A activação técnica não significa que o módulo esteja declarado pronto para piloto. O acesso só é concedido depois da decisão do Administrador Global.
          </p>
          <Button
            type="button"
            size="lg"
            disabled={sendCompletionEmail.isPending}
            onClick={() => {
              if (isOwner) sendCompletionEmail.mutate();
              else navigate('/dashboard');
            }}
          >
            {sendCompletionEmail.isPending ? 'A enviar confirmação…' : 'Concluir configuração'}
            {!sendCompletionEmail.isPending && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
