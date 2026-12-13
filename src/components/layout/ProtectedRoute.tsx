import { Link, Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { CURRENT_TERMS_VERSION } from '@/constants/terms';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { ModuloSlug } from '@/types/modulos';
import { modulos } from '@/data/modulos';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { useFktAccountAccess } from '@/hooks/useFktAccountAccess';
import { isCampoRoute, isInspectFieldTaskRoute, resolveCampoEntryRoute } from '@/core/campo/campoRouting';

export function ProtectedRoute({ children, module, allowNoWorkspace = false, requireWorkspaceOwner = false }: { children: React.ReactNode; module?: ModuloSlug; allowNoWorkspace?: boolean; requireWorkspaceOwner?: boolean }) {
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { workspace, moduloSlug, activeModules, workMode, isLoading: workspaceLoading } = useModuloActivo();
  const { isOwner: isWorkspaceOwner, isLoading: roleLoading } = useWorkspaceRole();
  const { isGlobalAdmin, isLoading: adminLoading } = useFktGlobalAdmin();
  const accountAccess = useFktAccountAccess();
  const isTermsAcceptancePage = location.pathname === '/aceitar-termos';
  const coreAccess = useQuery({
    queryKey: ['fkt-core-access', workspace?.id],
    queryFn: async () => {
      if (!workspace?.id) throw new Error('Workspace não disponível');
      const { data, error } = await supabase.rpc('fkt_core_access_status', {
        _workspace_id: workspace.id,
      });
      if (error) throw error;
      return data?.[0] ?? null;
    },
    enabled: !!user && accountAccess.hasAccess && !!workspace?.id && !isGlobalAdmin && !adminLoading,
    retry: 1,
  });
  const isModuleActivationRequest = location.pathname === '/onboarding/modulos';
  const termsAcceptance = useQuery({
    queryKey: ['terms-acceptance', user?.id, CURRENT_TERMS_VERSION],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_has_accepted_current_terms', {
        _terms_version: CURRENT_TERMS_VERSION,
      });
      if (error) throw error;
      return data === true;
    },
    enabled: !!user && accountAccess.hasAccess && !isGlobalAdmin && !adminLoading && !isTermsAcceptancePage,
    retry: 1,
  });

  if (authLoading || (user && adminLoading) || (user && !isGlobalAdmin && accountAccess.isLoading) || (user && workspaceLoading) || (user && requireWorkspaceOwner && roleLoading) || (user && !isGlobalAdmin && !isTermsAcceptancePage && termsAcceptance.isLoading) || (user && workspace && !isGlobalAdmin && coreAccess.isLoading)) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-foreground" />
      </div>
    );
  }

  if (!user) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (!isGlobalAdmin && accountAccess.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-lg space-y-3 text-center">
          <h1 className="text-xl font-semibold">Não foi possível confirmar o estado de acesso da conta</h1>
          <p className="text-sm text-muted-foreground">O acesso permanece bloqueado enquanto não for possível validar o estado da conta.</p>
          <button type="button" className="text-sm underline" onClick={() => void accountAccess.refetch()}>Tentar novamente</button>
        </div>
      </div>
    );
  }
  if (!isGlobalAdmin && !accountAccess.hasAccess) {
    return <div className="flex min-h-screen items-center justify-center bg-background px-6"><div className="max-w-lg space-y-3 text-center"><h1 className="text-xl font-semibold">Acesso não autorizado</h1><p className="text-sm text-muted-foreground">Esta conta não está autorizada a utilizar a plataforma. Contacte o suporte se considerar que se trata de um erro.</p></div></div>;
  }
  if (isGlobalAdmin && (isTermsAcceptancePage || location.pathname === '/configuracao-inicial')) {
    return <Navigate to="/admin" replace />;
  }
  if (!isGlobalAdmin && !isTermsAcceptancePage && (termsAcceptance.isError || termsAcceptance.data !== true)) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/aceitar-termos?next=${encodeURIComponent(next)}`} replace />;
  }
  if ((!workspace || !moduloSlug) && !allowNoWorkspace) {
    if (isGlobalAdmin) return <Navigate to="/admin" replace />;
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/configuracao-inicial?next=${encodeURIComponent(next)}`} replace />;
  }

  if (!isGlobalAdmin && workspace && (coreAccess.isError || !coreAccess.data)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-lg space-y-3 text-center">
          <h1 className="text-xl font-semibold">Não foi possível confirmar o acesso ao FKT Core</h1>
          <p className="text-sm text-muted-foreground">Tente novamente. O acesso não será alterado enquanto a validação não estiver disponível.</p>
          <button type="button" className="text-sm underline" onClick={() => void coreAccess.refetch()}>Tentar novamente</button>
        </div>
      </div>
    );
  }

  if (!isGlobalAdmin && workspace && coreAccess.data?.allowed === false && !isModuleActivationRequest) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-lg space-y-4 text-center">
          <h1 className="text-2xl font-semibold">O período gratuito do FKT Core terminou</h1>
          <p className="text-muted-foreground">O acesso ao Core terminou após 12 meses. Para continuar a utilizar a plataforma, solicite a activação de um módulo ou contacte o Administrador Global.</p>
          <Link className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" to="/onboarding/modulos">Consultar módulos e solicitar activação</Link>
        </div>
      </div>
    );
  }

  if (requireWorkspaceOwner && !isWorkspaceOwner && !isGlobalAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  if (module && !activeModules.includes(module)) {
    const activeModule = modulos.find((item) => item.slug === moduloSlug);
    return <Navigate to={activeModule?.rotaPrincipal ?? '/dashboard'} replace />;
  }

  // The workspace preference selects the shared Campo entry. Module-specific
  // adapters remain reachable after the user enters the common Campo area.
  if (!isGlobalAdmin && workspace && !isModuleActivationRequest && !isCampoRoute(location.pathname)
    && !isInspectFieldTaskRoute(location.pathname, location.search)) {
    const destination = resolveCampoEntryRoute({
      workMode,
      moduleSlug: moduloSlug,
      activeModules,
      hasWorkspace: true,
      hasAssignedPerito: false,
    });
    if (destination && destination !== '/dashboard') {
      return <Navigate to={destination} replace />;
    }
  }

  return <>{children}</>;
}
