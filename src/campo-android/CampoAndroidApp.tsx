import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { CampoAppLayout } from '@/core/campo/CampoShell';
import CampoAndroidHome from './CampoAndroidHome';
import CampoAccessChoice from './CampoAccessChoice';
import { PortalAuthRoute } from '@/components/portal/PortalAuthRoute';
import { getCampoRedirectSearch } from './campoAndroidNavigation';

const Login = lazy(() => import('@/pages/Login'));
const AceitarTermos = lazy(() => import('@/pages/AceitarTermos'));
const RedefinirPalavraPasse = lazy(() => import('@/pages/RedefinirPalavraPasse'));
const AjudaSuporte = lazy(() => import('@/pages/AjudaSuporte'));
const WorksCampo = lazy(() => import('@/modules/obras/pages/WorksCampo').then((module) => ({ default: module.WorksCampo })));
const InspectCampo = lazy(() => import('@/modules/inspect/pages/InspectCampo'));
const InspectMonitoring = lazy(() => import('@/modules/inspect/pages/InspectMonitoring'));
const InspectCleaning = lazy(() => import('@/modules/inspect/pages/InspectCleaning'));
const InspectReceiving = lazy(() => import('@/modules/inspect/pages/InspectReceiving'));
const InspectNonconformities = lazy(() => import('@/modules/inspect/pages/InspectNonconformities'));
const PeritoCampo = lazy(() => import('@/modules/perito/pages/PeritoCampo').then((module) => ({ default: module.PeritoCampo })));
const PeritoCampoVistoria = lazy(() => import('@/modules/perito/pages/PeritoCampo').then((module) => ({ default: module.PeritoCampoVistoria })));
const PortalHome = lazy(() => import('@/pages/portal/PortalHome'));
const PortalAcceptInvitation = lazy(() => import('@/pages/portal/PortalAcceptInvitation'));

function EnsureCampoQuery({ children }: { children: ReactNode }) {
  const location = useLocation();
  const search = getCampoRedirectSearch(location.search);
  if (search) {
    return <Navigate to={{ pathname: location.pathname, search }} replace />;
  }
  return <>{children}</>;
}

const queryClient = new QueryClient();

function CampoSessionResume() {
  useEffect(() => {
    let checking = false;
    let mounted = true;

    const revalidateSession = async () => {
      if (document.visibilityState === 'hidden' || checking) return;
      checking = true;

      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!mounted || !data.session) return;

        const expiresAt = data.session.expires_at ?? 0;
        if (expiresAt * 1000 <= Date.now() + 60_000) {
          const { error: refreshError } = await supabase.auth.refreshSession();
          if (refreshError) throw refreshError;
        }
      } catch {
        if (mounted) {
          toast({
            title: 'Não foi possível renovar a sessão',
            description: 'Verifique a ligação à Internet. O FKT voltará a tentar validar a sessão quando recuperar a ligação.',
            variant: 'destructive',
          });
        }
      } finally {
        checking = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void revalidateSession();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', revalidateSession);
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', revalidateSession);
    };
  }, []);

  return null;
}

function CampoRoutes() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">A carregar FKT Campo…</main>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/aceitar-termos" element={<AceitarTermos />} />
        <Route path="/redefinir-palavra-passe" element={<RedefinirPalavraPasse />} />
        <Route path="/ajuda-suporte" element={<AjudaSuporte />} />
        <Route path="/" element={<CampoAccessChoice />} />
        <Route path="/portal" element={<PortalAuthRoute><PortalHome /></PortalAuthRoute>} />
        <Route path="/portal/convite/aceitar" element={<PortalAuthRoute><PortalAcceptInvitation /></PortalAuthRoute>} />
        <Route path="/campo" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Campo"><CampoAndroidHome /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/campo/hoje" element={<Navigate to="/campo" replace />} />
        <Route path="/obras/campo" element={<ProtectedRoute module="obras"><CampoAppLayout moduleName="FKT Obras"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/obras/campo/:acaoId" element={<ProtectedRoute module="obras"><CampoAppLayout moduleName="FKT Obras"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/campo" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><InspectCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/estabelecimento/:establishmentId/controlos" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><EnsureCampoQuery><InspectMonitoring /></EnsureCampoQuery></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/estabelecimento/:establishmentId/higienizacao" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><EnsureCampoQuery><InspectCleaning /></EnsureCampoQuery></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/recepcao" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><EnsureCampoQuery><InspectReceiving /></EnsureCampoQuery></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/nao-conformidades" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><InspectNonconformities /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/campo/perito" element={<ProtectedRoute module="perito"><CampoAppLayout moduleName="FKT Vistoria"><PeritoCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/campo/perito/:inspectionId" element={<ProtectedRoute module="perito"><CampoAppLayout moduleName="FKT Vistoria"><PeritoCampoVistoria /></CampoAppLayout></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/campo" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function CampoAndroidApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <AuthProvider>
            <CampoSessionResume />
            <Sonner />
            <CampoRoutes />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
