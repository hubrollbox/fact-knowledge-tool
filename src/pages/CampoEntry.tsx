import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// Perito schema is not yet included in generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const peritoDb = supabase as any;
import { Download, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { resolveCampoEntryRoute } from '@/core/campo/campoRouting';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

function isStandaloneApp() {
  return (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches)
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIosDevice() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export default function CampoEntry() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeModules, moduloSlug, workMode, workspace, isLoading, isError, error } = useModuloActivo();
  const assignedPeritoQuery = useQuery({
    queryKey: ['campo-entry-perito-assignment', user?.id],
    enabled: !!user?.id && !isLoading && !moduloSlug,
    queryFn: async () => {
      const { data, error } = await peritoDb.from('perito_inspections')
        .select('id').eq('lead_technician_id', user!.id).limit(1);
      if (error) throw error;
      return data ?? [];
    },
  });
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandaloneApp);
  const [installResult, setInstallResult] = useState<string | null>(null);

  useEffect(() => {
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setInstallResult('A aplicação foi instalada. Abra-a através do ícone FKT.');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const campoDestination = resolveCampoEntryRoute({
    workMode,
    moduleSlug: moduloSlug,
    activeModules,
    hasWorkspace: !!workspace,
    hasAssignedPerito: !!assignedPeritoQuery.data?.length,
  });

  useEffect(() => {
    if (isLoading || assignedPeritoQuery.isLoading || assignedPeritoQuery.isError || !campoDestination) return;
    navigate(campoDestination, { replace: true });
  }, [assignedPeritoQuery.isError, assignedPeritoQuery.isLoading, campoDestination, isLoading, navigate]);

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (choice.outcome === 'accepted') {
      setInstallResult('Instalação iniciada. Quando terminar, abra a aplicação pelo ícone FKT.');
    }
  };

  if (isLoading || assignedPeritoQuery.isLoading || !!campoDestination) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">A preparar a experiência Campo…</main>;
  }

  if (assignedPeritoQuery.isError) {
    return (
      <main role="alert" className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-3 px-5 text-center">
        <h1 className="text-lg font-semibold">Não foi possível confirmar as atribuições de Campo</h1>
        <p className="text-sm text-muted-foreground">Não é possível determinar as áreas disponíveis sem confirmar as atribuições da sua conta.</p>
        <Button type="button" variant="outline" onClick={() => void assignedPeritoQuery.refetch()} disabled={assignedPeritoQuery.isFetching}>
          {assignedPeritoQuery.isFetching ? 'A tentar novamente…' : 'Tentar novamente'}
        </Button>
      </main>
    );
  }

  if (isError) {
    return <main role="alert" className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-3 px-5 text-center"><h1 className="text-lg font-semibold">Não foi possível carregar o FKT Campo</h1><p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'Verifique a ligação e tente novamente.'}</p><Button type="button" variant="outline" onClick={() => window.location.reload()}>Tentar novamente</Button></main>;
  }

  const hasActiveModule = activeModules.length > 0;
  const ios = isIosDevice();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-6 px-5 py-10">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-3"><Smartphone className="h-7 w-7 text-primary" /></div>
        <div>
          <p className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · EXPERIÊNCIA MÓVEL</p>
          <h1 className="text-2xl font-bold tracking-tight">FKT Campo</h1>
        </div>
      </div>

      {installed ? (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Está na aplicação FKT</h2>
          <p className="text-sm text-muted-foreground">A aplicação está aberta em modo instalado. A experiência disponível depende dos módulos activos e das atribuições da sua conta.</p>
        </section>
      ) : (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Instale o FKT no telemóvel</h2>
          <p className="text-sm text-muted-foreground">A aplicação pode ser instalada no ecrã principal. A instalação não concede permissões nem acesso a obras, processos ou tarefas.</p>
          {installPrompt ? (
            <Button onClick={install} className="w-full"><Download className="mr-2 h-4 w-4" />Instalar aplicação</Button>
          ) : ios ? (
            <div className="rounded-lg border p-4 text-sm">
              <p className="font-medium">No iPhone ou iPad</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>Abra esta página no Safari.</li>
                <li>Toque em Partilhar.</li>
                <li>Escolha «Adicionar ao ecrã principal».</li>
                <li>Abra o FKT através do novo ícone.</li>
              </ol>
            </div>
          ) : (
            <p className="rounded-lg border p-4 text-sm text-muted-foreground">No menu do navegador, escolha «Instalar aplicação» ou «Adicionar ao ecrã principal». Depois, abra o FKT pelo ícone instalado.</p>
          )}
        </section>
      )}

      {installResult ? <p role="status" className="text-sm text-muted-foreground">{installResult}</p> : null}

      <section className="space-y-2 rounded-lg border p-4">
        <h2 className="font-semibold">{hasActiveModule ? 'Acesso ao módulo activo' : 'Ainda sem módulo operacional activo'}</h2>
        <p className="text-sm text-muted-foreground">
          {hasActiveModule
            ? 'A experiência Campo deste módulo ainda não está ligada a este ponto de entrada. O acesso continua sujeito às permissões e atribuições definidas no módulo.'
            : 'O FKT Core está disponível. Para executar trabalho no terreno, é necessário que um módulo esteja activo e que existam recursos atribuídos à sua conta.'}
        </p>
      </section>
    </main>
  );
}
