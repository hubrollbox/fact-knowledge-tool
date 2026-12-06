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

export function ProtectedRoute({ children, module, allowNoWorkspace = false, requireWorkspaceAdmin = false }: { children: React.ReactNode; module?: ModuloSlug; allowNoWorkspace?: boolean; requireWorkspaceAdmin?: boolean }) {
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { workspace, moduloSlug, isLoading: workspaceLoading } = useModuloActivo();
  const { isAdmin: isWorkspaceAdmin, isLoading: roleLoading } = useWorkspaceRole();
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
    enabled: !!user && !isTermsAcceptancePage,
    retry: 1,
  });

  if (authLoading || (user && workspaceLoading) || (user && requireWorkspaceAdmin && roleLoading) || (user && !isTermsAcceptancePage && termsAcceptance.isLoading)) {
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
  if (!isTermsAcceptancePage && (termsAcceptance.isError || termsAcceptance.data !== true)) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/aceitar-termos?next=${encodeURIComponent(next)}`} replace />;
  }
  if ((!workspace || !moduloSlug) && !allowNoWorkspace) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/configuracao-inicial?next=${encodeURIComponent(next)}`} replace />;
  }

  if (requireWorkspaceAdmin && !isWorkspaceAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  if (module && moduloSlug !== module) {
    const activeModule = modulos.find((item) => item.slug === moduloSlug);
    return <Navigate to={activeModule?.rotaPrincipal ?? '/dashboard'} replace />;
  }

  return <>{children}</>;
}
