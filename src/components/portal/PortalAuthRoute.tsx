import { Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useFktAccountAccess } from '@/hooks/useFktAccountAccess';
import { supabase } from '@/integrations/supabase/client';
import { CURRENT_TERMS_VERSION } from '@/constants/terms';

export function PortalAuthRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const accountAccess = useFktAccountAccess();
  const terms = useQuery({
    queryKey: ['terms-acceptance', user?.id, CURRENT_TERMS_VERSION],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_has_accepted_current_terms', {
        _terms_version: CURRENT_TERMS_VERSION,
      });
      if (error) throw error;
      return data === true;
    },
    enabled: Boolean(user) && accountAccess.hasAccess && !accountAccess.isLoading && !accountAccess.isError,
    retry: 1,
  });

  if (loading || (user && accountAccess.isLoading) || (user && accountAccess.hasAccess && terms.isLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-foreground" />
      </div>
    );
  }

  if (!user) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (accountAccess.isError || !accountAccess.hasAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-lg space-y-3 text-center">
          <h1 className="text-xl font-semibold">Acesso à conta não confirmado</h1>
          <p className="text-sm text-muted-foreground">Não é possível validar o estado de acesso desta conta. Contacte o suporte ou tente novamente.</p>
          <button type="button" className="text-sm underline" onClick={() => void accountAccess.refetch()}>Tentar novamente</button>
        </div>
      </div>
    );
  }

  if (terms.isError || terms.data !== true) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/aceitar-termos?next=${encodeURIComponent(next)}`} replace />;
  }

  return <>{children}</>;
}
