import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { modulos } from '@/data/modulos';
import { getCampoModuleRoute } from '@/core/campo/campoRouting';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowRight, BookOpen, BriefcaseBusiness, CheckCircle2, Clock3, Compass, LayoutDashboard, ListChecks, Loader2, MailCheck, MapPin, Users } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';

type RegistrationProfile = {
  profile_type: 'company' | 'professional' | 'individual';
  professional_category: string | null;
};

const profileLabels: Record<RegistrationProfile['profile_type'], string> = {
  company: 'Empresa',
  professional: 'Profissional',
  individual: 'Particular',
};

const coreGuidance = [
  { title: 'Dashboard Core', description: 'Consulte a visão geral do workspace e identifique o que exige atenção.', href: '/dashboard', icon: LayoutDashboard },
  { title: 'Tarefas', description: 'Registe e acompanhe as tarefas e respectivas prioridades.', href: '/tarefas', icon: ListChecks },
  { title: 'Agenda', description: 'Organize datas e actividades relevantes.', href: '/agenda', icon: Clock3 },
  { title: 'Entidades e projectos', description: 'Estruture as entidades e os projectos comuns do workspace.', href: '/entidades', icon: BriefcaseBusiness },
  { title: 'Assuntos', description: 'Agrupe temas e informação que exigem acompanhamento.', href: '/assuntos', icon: BookOpen },
];

export default function OnboardingOrientacao() {
  const { user } = useAuth();
  const { workspace, activeModules, workMode, isLoading, isError } = useModuloActivo();
  const navigate = useNavigate();
  const [completionEmailStatus, setCompletionEmailStatus] = useState<'sent' | 'failed' | null>(null);
  const isOwner = !!workspace && !!user && workspace.user_id === user.id;

  const profile = useQuery({
    queryKey: ['workspace-registration-profile-guidance', workspace?.id],
    enabled: !!workspace?.id && isOwner,
    queryFn: async () => {
      if (!workspace?.id) return null;
      // The generated client types predate this production table. Cast the
      // client (not its deeply generic overloaded method) to this narrow read shape.
      const profileReader = supabase as unknown as {
        from: (relation: string) => {
          select: (columns: string) => {
            eq: (column: string, value: string) => {
              maybeSingle: () => PromiseLike<{ data: RegistrationProfile | null; error: { message: string } | null }>;
            };
          };
        };
      };
      const { data, error } = await profileReader.from('workspace_registration_profiles')
        .select('profile_type, professional_category')
        .eq('workspace_id', workspace.id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

  const activeOperationalModules = useMemo(
    () => activeModules
      .filter(slug => slug !== 'core')
      .map(slug => modulos.find(module => module.slug === slug))
      .filter((module): module is (typeof modulos)[number] => !!module),
    [activeModules],
  );

  const firstActiveCampoModule = activeOperationalModules.find(module => getCampoModuleRoute(module.slug));
  const entryHref = workMode === 'field' && firstActiveCampoModule
    ? getCampoModuleRoute(firstActiveCampoModule.slug) ?? '/dashboard'
    : '/dashboard';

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

  if (isLoading) {
    return <main className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></main>;
  }

  if (isError || !workspace) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4">
        <Alert variant={isError ? 'destructive' : 'default'} className="w-full max-w-xl">
          <AlertDescription>
            {isError
              ? 'Não foi possível carregar o workspace. Actualize a página e tente novamente.'
              : 'Não foi encontrado um workspace associado à conta. Retome a configuração inicial para criar ou seleccionar o seu espaço de trabalho.'}
          </AlertDescription>
        </Alert>
      </main>
    );
  }

  if (completionEmailStatus === 'sent') {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-12 text-center">
          <CheckCircle2 className="mb-5 h-12 w-12 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Configuração concluída</h1>
          <p className="mt-4 text-muted-foreground">
            O pedido de envio das indicações de acesso foi aceite para <strong>{user?.email ?? 'o endereço de email utilizado no registo'}</strong>.
            Verifique a caixa de entrada e, se necessário, a pasta de spam.
          </p>
          <Button type="button" size="lg" className="mt-8" onClick={() => navigate(entryHref)}>
            {workMode === 'field' && firstActiveCampoModule ? 'Entrar em Campo' : 'Entrar no FKT Core'}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold tracking-widest text-muted-foreground">FKT · CONFIGURAÇÃO INICIAL</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">Prepare o seu primeiro dia de trabalho</h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Esta orientação adapta-se ao workspace, à experiência escolhida e aos módulos efectivamente activos. Pode voltar a estas áreas através da navegação do FKT.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Passo 4 · Orientação inicial</p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />O seu espaço de trabalho</CardTitle>
              <CardDescription>Contexto definido na configuração inicial.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p><span className="text-muted-foreground">Workspace:</span> <strong>{workspace.name || 'Sem nome'}</strong></p>
              <p><span className="text-muted-foreground">Experiência:</span> <strong>{workMode === 'field' ? 'Campo' : 'Escritório'}</strong></p>
              {isOwner && profile.data && (
                <>
                  <p><span className="text-muted-foreground">Perfil:</span> <strong>{profileLabels[profile.data.profile_type]}</strong></p>
                  {profile.data.profile_type === 'professional' && profile.data.professional_category && (
                    <p><span className="text-muted-foreground">Actividade:</span> <strong>{profile.data.professional_category}</strong></p>
                  )}
                </>
              )}
              {isOwner && profile.isError && (
                <p className="text-xs text-muted-foreground">Não foi possível carregar os dados complementares do perfil. A orientação mantém-se disponível.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Compass className="h-5 w-5" />Por onde começar</CardTitle>
              <CardDescription>
                {workMode === 'field'
                  ? 'A experiência Campo privilegia o registo no local, através dos módulos com entrada de Campo activa.'
                  : 'A experiência Escritório começa no Dashboard Core e permite organizar o trabalho do workspace.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {workMode === 'field' && firstActiveCampoModule ? (
                <>
                  <p className="text-sm">Tem o {firstActiveCampoModule.nome} activo. Pode começar pela experiência Campo deste módulo.</p>
                  <Button className="w-full" onClick={() => navigate(getCampoModuleRoute(firstActiveCampoModule.slug) ?? '/dashboard')}>
                    <MapPin className="mr-2 h-4 w-4" />Entrar em Campo
                  </Button>
                </>
              ) : workMode === 'field' ? (
                <p className="text-sm text-muted-foreground">Ainda não existe um módulo activo com entrada Campo. Pode utilizar o FKT Core enquanto aguarda a decisão dos pedidos de activação.</p>
              ) : (
                <>
                  <p className="text-sm">Comece pelo Dashboard Core para consultar a visão geral e as tarefas do workspace.</p>
                  <Button className="w-full" onClick={() => navigate('/dashboard')}>
                    <LayoutDashboard className="mr-2 h-4 w-4" />Abrir Dashboard Core
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <section className="mt-8 space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Funcionalidades comuns do Core</h2>
            <p className="mt-1 text-sm text-muted-foreground">Estas áreas ajudam a organizar o trabalho, independentemente do módulo especializado.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {coreGuidance.map(item => {
              const Icon = item.icon;
              return (
                <Card key={item.href}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-base"><Icon className="h-4 w-4" />{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => navigate(item.href)}>Abrir área</Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="mt-8 space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Módulos activos neste workspace</h2>
            <p className="mt-1 text-sm text-muted-foreground">Só são apresentados módulos cuja activação está efectivamente registada neste workspace.</p>
          </div>
          {activeOperationalModules.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {activeOperationalModules.map(module => (
                <Card key={module.slug}>
                  <CardHeader>
                    <CardTitle>{module.nome}</CardTitle>
                    <CardDescription>{module.tagline}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">{module.fluxo[0]?.titulo}: {module.fluxo[0]?.descricao}</p>
                    <Button type="button" variant="outline" onClick={() => navigate(module.rotaPrincipal)}>
                      Abrir {module.nome}<ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Alert>
              <Clock3 className="h-4 w-4" />
              <AlertDescription>Não existem módulos operacionais activos neste workspace. Pode começar pelo Core; os pedidos de activação submetidos no passo anterior continuam sujeitos à decisão do Administrador Global.</AlertDescription>
            </Alert>
          )}
        </section>

        {completionEmailStatus === 'failed' && (
          <Alert variant="destructive" className="mt-8">
            <MailCheck className="h-4 w-4" />
            <AlertDescription>Não foi possível confirmar o envio do email. Pode tentar novamente ou continuar para o FKT.</AlertDescription>
          </Alert>
        )}

        <div className="mt-10 flex flex-col items-center gap-3">
          {isOwner ? (
            <Button type="button" size="lg" disabled={sendCompletionEmail.isPending} onClick={() => sendCompletionEmail.mutate()}>
              {sendCompletionEmail.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MailCheck className="mr-2 h-4 w-4" />}
              {sendCompletionEmail.isPending ? 'A enviar confirmação…' : completionEmailStatus === 'failed' ? 'Tentar novamente' : 'Concluir configuração'}
              {!sendCompletionEmail.isPending && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          ) : (
            <Button type="button" size="lg" onClick={() => navigate(entryHref)}>
              Entrar no FKT<ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
          {completionEmailStatus === 'failed' && (
            <Button type="button" variant="ghost" onClick={() => navigate(entryHref)}>Continuar sem email</Button>
          )}
          <p className="text-center text-xs text-muted-foreground">A orientação não concede permissões nem activa módulos. O acesso continua sujeito às autorizações do workspace e do módulo.</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
