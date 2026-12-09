import { Navigate, useLocation } from 'react-router-dom';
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
import { isCampoRoute, isInspectFieldTaskRoute, resolveCampoEntryRoute } from '@/core/campo/campoRouting';

export function ProtectedRoute({ children, module, allowNoWorkspace = false, requireWorkspaceOwner = false }: { children: React.ReactNode; module?: ModuloSlug; allowNoWorkspace?: boolean; requireWorkspaceOwner?: boolean }) {
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { workspace, moduloSlug, activeModules, workMode, isLoading: workspaceLoading } = useModuloActivo();
  const { isOwner: isWorkspaceOwner, isLoading: roleLoading } = useWorkspaceRole();
  const { isGlobalAdmin, isLoading: adminLoading } = useFktGlobalAdmin();
  const isTermsAcceptancePage = location.pathname === '/aceitar-termos';
  const termsAcceptance = useQuery({
    queryKey: ['terms-acceptance', user?.id, CURRENT_TERMS_VERSION],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_has_accepted_current_terms', {
        _terms_version: CURRENT_TERMS_VERSION,
      });
      if (error) throw error;
      return data === true;
    },
    enabled: !!user && !isGlobalAdmin && !adminLoading && !isTermsAcceptancePage,
    retry: 1,
  });

  if (authLoading || (user && adminLoading) || (user && workspaceLoading) || (user && requireWorkspaceOwner && roleLoading) || (user && !isGlobalAdmin && !isTermsAcceptancePage && termsAcceptance.isLoading)) {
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

  if (requireWorkspaceOwner && !isWorkspaceOwner && !isGlobalAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  if (module && !activeModules.includes(module)) {
    const activeModule = modulos.find((item) => item.slug === moduloSlug);
    return <Navigate to={activeModule?.rotaPrincipal ?? '/dashboard'} replace />;
  }

  // The workspace preference selects the shared Campo entry. Module-specific
  // adapters remain reachable after the user enters the common Campo area.
  if (!isGlobalAdmin && workspace && !isCampoRoute(location.pathname)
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
