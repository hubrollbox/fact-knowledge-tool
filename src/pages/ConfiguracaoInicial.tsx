import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { modulos } from '@/data/modulos';
import { ModuloSlug } from '@/types/modulos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Footer } from '@/components/layout/Footer';
import { resolveWorkspaceEntryDestination } from '@/core/campo/campoRouting';
import { toast } from '@/hooks/use-toast';

export default function ConfiguracaoInicial() {
  const [searchParams] = useSearchParams();
  const requestedNext = searchParams.get('next');
  const nextPath = requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//') && !requestedNext.startsWith('/login') && !requestedNext.includes('\\')
    ? requestedNext
    : null;
  const { user, loading: authLoading } = useAuth();
  const { workspace, workspaceChoices, activeModules, setWorkspace, isChangingWorkspace, moduloSlug, workMode, isLoading, createWorkspace, isCreatingWorkspace, setModulo, isChanging } = useModuloActivo();
  const { canWrite, isLoading: roleLoading } = useWorkspaceRole();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [nome, setNome] = useState('');
  const [modulo, setModuloEscolhido] = useState<ModuloSlug | ''>('core');
  const [modoTrabalho, setModoTrabalho] = useState<'field' | 'office'>('office');
  const [isSubmittingSetup, setIsSubmittingSetup] = useState(false);

  if (!authLoading && !user) return <Navigate to="/login?next=%2Fconfiguracao-inicial" replace />;
  if (!authLoading && !isLoading && !isSubmittingSetup && workspace && moduloSlug) return <Navigate to={resolveWorkspaceEntryDestination({ nextPath, workMode, moduleRoute: modulos.find(m => m.slug === moduloSlug)?.rotaPrincipal ?? null })} replace />;

  const chooseWorkspace = async (workspaceId: string) => {
    try {
      const { data: savedPreference, error: preferenceError } = await supabase
        .from('user_workspace_preferences')
        .select('work_mode')
        .eq('workspace_id', workspaceId)
        .eq('user_id', user?.id ?? '')
        .maybeSingle();
      if (preferenceError) throw preferenceError;
      const savedMode = (savedPreference as unknown as { work_mode?: string } | null)?.work_mode === 'field'
        ? 'field'
        : 'office';
      await setWorkspace(workspaceId);
      navigate(resolveWorkspaceEntryDestination({
        nextPath,
        workMode: savedMode,
        moduleRoute: '/dashboard',
      }), { replace: true });
    } catch {
      toast({ title: 'Não foi possível seleccionar o workspace', variant: 'destructive' });
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!modulo) return;
    setIsSubmittingSetup(true);
    try {
      if (!user) throw new Error('Sessão não autenticada.');
      if (workspace) {
        if (!canWrite) {
          toast({ title: 'Sem permissões', description: 'Apenas o subscritor do módulo pode alterar os módulos activos.', variant: 'destructive' });
          setIsSubmittingSetup(false);
          return;
        }
        await setModulo(modulo);
      } else {
        const workspaceId = await createWorkspace({ slug: modulo, name: nome.trim() || 'O meu espaço FKT' });
        const { error: preferenceError } = await supabase.from('user_workspace_preferences').upsert({
          workspace_id: workspaceId,
          user_id: user.id,
          work_mode: modoTrabalho,
        }, { onConflict: 'workspace_id,user_id' });
        if (preferenceError) throw preferenceError;
        // The workspace creation mutation may have loaded the default "office"
        // preference before this upsert completed. Refresh the persisted mode
        // before navigating so ProtectedRoute sees the onboarding choice.
        await queryClient.invalidateQueries({
          queryKey: ['workspace-work-mode', workspaceId, user.id],
        });
      }
      const destination = resolveWorkspaceEntryDestination({
        nextPath,
        workMode: workspace ? workMode : modoTrabalho,
        moduleRoute: modulos.find(m => m.slug === modulo)?.rotaPrincipal ?? null,
      });
      navigate(destination, { replace: true });
    } catch {
      // A mensagem de erro é apresentada pelo hook.
      setIsSubmittingSetup(false);
    }
  };

  if (authLoading || isLoading || roleLoading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  if (!workspace && workspaceChoices.length > 1) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-12">
          <div className="mb-8 text-center">
            <p className="text-sm font-semibold tracking-widest text-muted-foreground">FKT · ESPAÇOS DE TRABALHO</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">Escolha o workspace</h1>
            <p className="mt-3 text-muted-foreground">A sua conta tem acesso a vários espaços. Seleccione aquele em que pretende trabalhar.</p>
          </div>
          <div className="grid gap-3">
            {workspaceChoices.map((choice) => (
              <button key={choice.id} type="button" onClick={() => chooseWorkspace(choice.id)} disabled={isChangingWorkspace} className="rounded-lg border border-border p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/40 disabled:opacity-60">
                <span className="block font-semibold">{choice.name || 'Workspace sem nome'}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{choice.user_id === user?.id ? 'Proprietário' : 'Membro'} · {choice.modulo}</span>
              </button>
            ))}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-12">
        <div className="mb-8 text-center">
          <p className="text-sm font-semibold tracking-widest text-muted-foreground">FKT · CONFIGURAÇÃO INICIAL</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">{workspace ? 'Escolha um módulo activo' : 'Crie o seu espaço FKT Core'}</h1>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
            {workspace ? 'Seleccione um dos módulos já activos neste workspace.' : 'O FKT Core é gratuito. Os módulos de trabalho são disponibilizados separadamente, mediante activação manual pelo Administrador Global.'}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-6">
          {!workspace && (
            <div className="space-y-2">
              <Label htmlFor="workspace-name">Nome do espaço de trabalho</Label>
              <Input id="workspace-name" value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Escritório, Empresa ou Nome próprio" maxLength={100} />
              <p className="text-xs text-muted-foreground">Pode alterar este nome mais tarde.</p>
            </div>
          )}

          {!workspace && (
            <section className="space-y-3">
              <div className="space-y-1">
                <Label>Como pretende trabalhar?</Label>
                <p className="text-sm text-muted-foreground">Esta escolha define apenas a entrada inicial. Não altera funções nem permissões.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => setModoTrabalho('field')} aria-pressed={modoTrabalho === 'field'} className={`rounded-lg border p-4 text-left transition-colors ${modoTrabalho === 'field' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/50'}`}>
                  <span className="block font-semibold">Campo</span>
                  <span className="mt-1 block text-sm text-muted-foreground">Acesso móvel para consultar e executar apenas o trabalho atribuído.</span>
                </button>
                <button type="button" onClick={() => setModoTrabalho('office')} aria-pressed={modoTrabalho === 'office'} className={`rounded-lg border p-4 text-left transition-colors ${modoTrabalho === 'office' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/50'}`}>
                  <span className="block font-semibold">Escritório</span>
                  <span className="mt-1 block text-sm text-muted-foreground">Continuar na aplicação web e nas ferramentas de gestão.</span>
                </button>
              </div>
              {modoTrabalho === 'field' && (
                <p className="rounded-lg border p-3 text-sm text-muted-foreground">
                  O FKT é instalável no telemóvel através do menu do navegador («Instalar aplicação» ou «Adicionar ao ecrã principal»). Depois da instalação, abra-o pelo ícone FKT. A preferência Campo não concede acesso adicional: só serão apresentados recursos atribuídos e autorizados.
                </p>
              )}
            </section>
          )}

          {!workspace && (
            <div className="grid gap-3">
              <button type="button" onClick={() => setModuloEscolhido('core')} className={`rounded-lg border p-5 text-left transition-colors ${modulo === 'core' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/50'}`} aria-pressed={modulo === 'core'}>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">FKT Core</span>
                  <span className="rounded-full border px-2 py-0.5 text-xs">Gratuito</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">O espaço de trabalho base, com acesso às ferramentas comuns da plataforma. Sem subscrição nem pagamento.</p>
              </button>
            </div>
          )}
          {workspace && activeModules.length === 0 && (
            <div className="rounded-lg border p-4 text-sm text-muted-foreground space-y-3">
              <p>Este workspace ainda não tem módulos operacionais activos. A activação de piloto é feita pelo Administrador Global.</p>
              <Button type="button" variant="outline" className="w-full" onClick={() => navigate('/modulos/obras#pedido-piloto')}>
                Pedir acesso ao FKT Works
              </Button>
              <p className="text-xs">O pedido não activa automaticamente o módulo.</p>
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" disabled={!modulo || isSubmittingSetup || isCreatingWorkspace || isChanging || (workspace && (!canWrite || !moduloSlug))}>
            {(isSubmittingSetup || isCreatingWorkspace || isChanging) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {workspace ? 'Continuar' : 'Criar espaço gratuito'} <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </form>
      </main>
      <Footer />
    </div>
  );
}
