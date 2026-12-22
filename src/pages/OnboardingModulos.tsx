import { useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { modulos } from '@/data/modulos';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle2, Clock3, ArrowRight, AlertCircle } from 'lucide-react';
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

export default function OnboardingModulos() {
  const { user } = useAuth();
  const { workspace, activeModules, isLoading, isError } = useModuloActivo();
  const navigate = useNavigate();
  const qc = useQueryClient();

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
    onSuccess: async () => {
      toast.success('Pedido de acesso ao piloto enviado ao Administrador Global.');
      await qc.invalidateQueries({ queryKey: ['workspace-module-activation-requests', workspace?.id] });
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível enviar o pedido.'),
  });

  const availableModules = useMemo(
    () => modulos.filter(module => module.publicStatus === 'controlled-pilot' && module.slug !== 'juridico' && module.availability === 'request' && module.activationStatus === 'enabled'),
    [],
  );

  const latestRequest = (slug: string) => requests.data?.find(request => request.module_slug === slug);
  const isOwner = !!workspace && !!user && workspace.user_id === user.id;

  if (isLoading) {
    return <main className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></main>;
  }

  if (isError) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 text-center">
        <AlertCircle className="h-6 w-6 text-destructive" />
        <p role="alert" className="max-w-md text-sm text-destructive">
          Não foi possível confirmar o workspace e as permissões. Por segurança, não é possível apresentar pedidos de activação neste momento.
        </p>
        <Button type="button" variant="outline" onClick={() => window.location.reload()}>
          Tentar novamente
        </Button>
      </main>
    );
  }

  if (!workspace) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="max-w-md text-sm text-muted-foreground">
          Não existe um workspace associado a esta conta. Conclua primeiro a configuração do FKT Core.
        </p>
        <Button type="button" onClick={() => navigate('/configuracao-inicial')}>
          Configurar FKT Core
        </Button>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold tracking-widest text-muted-foreground">FKT · CONFIGURAÇÃO INICIAL</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">Escolha os módulos que pretende utilizar</h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Pode concluir a configuração com o FKT Core. Os pedidos de acesso a módulos só são apresentados quando o respectivo estado e os critérios de entrada em piloto o permitem.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Passo 3 · Opcional</p>
        </header>

        {requests.isError && <p role="alert" className="mb-4 text-sm text-destructive">Não foi possível consultar os pedidos anteriores.</p>}

        <div className="grid gap-4 md:grid-cols-2">
          {availableModules.length === 0 ? (
            <p className="md:col-span-2 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              Neste momento, não existem módulos abertos a pedido nesta etapa. Pode continuar com o FKT Core, que é gratuito. Os módulos em preparação não podem ser solicitados nem activados antes de cumprirem os respectivos critérios. O FKT Jurídico permanece em avaliação exclusivamente por convite.
            </p>
          ) : availableModules.map(module => {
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
                    {(module.funcionalidades ?? []).slice(0, 4).map(feature => (
                      <li key={feature.titulo}>• {feature.titulo}: {feature.descricao}</li>
                    ))}
                  </ul>
                  {active ? (
                    <p className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4" />Módulo activo neste workspace</p>
                  ) : pending ? (
                    <p className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4" />Pedido de acesso ao piloto enviado · aguarda análise do Administrador Global</p>
                  ) : approved ? (
                    <p className="text-sm text-muted-foreground">Pedido aprovado. A actualização do acesso pode demorar alguns instantes.</p>
                  ) : (
                    <Button
                      type="button"
                      className="w-full"
                      disabled={!isOwner || submitRequest.isPending || requests.isLoading}
                      onClick={() => submitRequest.mutate(module.slug)}
                    >
                      {submitRequest.isPending ? 'A enviar…' : rejected ? 'Voltar a pedir acesso ao piloto' : 'Pedir acesso ao piloto'}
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
            Os pedidos só são apresentados quando o módulo cumpre os critérios de entrada em piloto. A aprovação do Administrador Global não substitui esses critérios nem concede acesso fora do âmbito autorizado.
          </p>
          <Button
            type="button"
            size="lg"
            onClick={() => navigate('/onboarding/orientacao')}
          >
            Continuar para orientação
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
