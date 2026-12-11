import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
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
  const { workspace, workspaceChoices, activeModules, preferredModuloSlug, setWorkspace, isChangingWorkspace, workMode, isLoading, createWorkspace, isCreatingWorkspace, setModulo, isChanging } = useModuloActivo();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [nome, setNome] = useState('');
  const [modulo, setModuloEscolhido] = useState<ModuloSlug | ''>('core');
  const [modoTrabalho, setModoTrabalho] = useState<'field' | 'office'>('office');
  const [isSubmittingSetup, setIsSubmittingSetup] = useState(false);
  const [selectionNotice, setSelectionNotice] = useState('');
  const moduleChoices = [
    { slug: 'core' as ModuloSlug, nome: 'FKT Core', descricao: 'O espaço de trabalho base, gratuito e sem pagamento.', activo: activeModules.includes('core') },
    ...modulos
      .filter(item => item.activationStatus === 'enabled' || activeModules.includes(item.slug))
      .map(item => ({ slug: item.slug, nome: item.nome, descricao: item.descricao, activo: activeModules.includes(item.slug) })),
  ];

  useEffect(() => {
    if (preferredModuloSlug && (
      preferredModuloSlug === 'core'
      || modulos.some(item => item.slug === preferredModuloSlug && (item.activationStatus === 'enabled' || activeModules.includes(item.slug)))
    )) {
      setModuloEscolhido(preferredModuloSlug);
    }
  }, [preferredModuloSlug, activeModules]);

  if (!authLoading && !user) return <Navigate to="/login?next=%2Fconfiguracao-inicial" replace />;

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
        await setModulo(modulo);
      } else {
        const workspaceId = await createWorkspace({ slug: 'core', name: nome.trim() || 'O meu espaço FKT' });
        if (modulo !== 'core') {
          const { error: selectionError } = await supabase.rpc('select_workspace_module', {
            _workspace_id: workspaceId,
            _module_slug: modulo,
          });
          if (selectionError) throw selectionError;
        }
        const { error: preferenceError } = await supabase.from('user_workspace_preferences').upsert({
          workspace_id: workspaceId,
          user_id: user.id,
          work_mode: modoTrabalho,
        }, { onConflict: 'workspace_id,user_id' });
        if (preferenceError) throw preferenceError;
        await queryClient.invalidateQueries({
          queryKey: ['workspace-work-mode', workspaceId, user.id],
        });
      }

      const selectedModuleIsActive = workspace
        ? activeModules.includes(modulo)
        : modulo === 'core';
      if (!selectedModuleIsActive) {
        toast({
          title: 'Preferência guardada',
          description: 'O módulo escolhido ficou associado ao workspace. O acesso só será disponibilizado após activação pelo Administrador Global.',
        });
        if (workspace) {
          setSelectionNotice('A preferência ficou guardada. Este módulo ainda não está activo neste workspace; a escolha não concede acesso.');
          setIsSubmittingSetup(false);
          return;
        }
      }

      const destination = resolveWorkspaceEntryDestination({
        nextPath: selectedModuleIsActive ? nextPath : null,
        workMode: workspace ? workMode : modoTrabalho,
        moduleRoute: selectedModuleIsActive
          ? (modulo === 'core' ? '/dashboard' : modulos.find(m => m.slug === modulo)?.rotaPrincipal ?? '/dashboard')
          : '/dashboard',
      });
      navigate(destination, { replace: true });
    } catch {
      // A mensagem de erro é apresentada pelo hook.
      setIsSubmittingSetup(false);
    }
  };

  if (authLoading || isLoading) {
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
          <h1 className="mt-3 text-3xl font-bold tracking-tight">{workspace ? 'Escolha o módulo de trabalho' : 'Crie o seu espaço FKT Core'}</h1>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
            {workspace ? 'Escolha o módulo que pretende utilizar neste workspace.' : 'O FKT Core é gratuito. Pode indicar desde já o módulo de trabalho pretendido, sem activar o respectivo acesso.'}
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

          <section className="space-y-3">
            <div className="space-y-1">
              <Label>Módulo de trabalho</Label>
              <p className="text-sm text-muted-foreground">A selecção guarda uma preferência. Não activa módulos nem concede permissões.</p>
            </div>
            <div className="grid gap-3">
              {moduleChoices.map(choice => (
                <button
                  key={choice.slug}
                  type="button"
                  onClick={() => { setModuloEscolhido(choice.slug); setSelectionNotice(''); }}
                  aria-pressed={modulo === choice.slug}
                  className={`rounded-lg border p-4 text-left transition-colors ${modulo === choice.slug ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/50'}`}
                >
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    {choice.nome}
                    {choice.slug === 'core' && <span className="rounded-full border px-2 py-0.5 text-xs font-normal">Gratuito</span>}
                    {choice.activo && <span className="rounded-full border px-2 py-0.5 text-xs font-normal">Activo neste workspace</span>}
                    {!choice.activo && choice.slug !== 'core' && <span className="rounded-full border px-2 py-0.5 text-xs font-normal">Sujeito a activação</span>}
                  </span>
                  <span className="mt-2 block text-sm text-muted-foreground">{choice.descricao}</span>
                </button>
              ))}
            </div>
            {selectionNotice && <p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">{selectionNotice}</p>}
            {workspace && modulo === 'obras' && !activeModules.includes('obras') && (
              <Button type="button" variant="outline" className="w-full" onClick={() => navigate('/modulos/obras#pedido-piloto')}>
                Pedir acesso ao FKT Works
              </Button>
            )}
          </section>

          <Button type="submit" className="w-full" size="lg" disabled={!modulo || isSubmittingSetup || isCreatingWorkspace || isChanging}>
            {(isSubmittingSetup || isCreatingWorkspace || isChanging) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {workspace ? 'Guardar preferência' : 'Criar espaço gratuito'} <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </form>
      </main>
      <Footer />
    </div>
  );
}
