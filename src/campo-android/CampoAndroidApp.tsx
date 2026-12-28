import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { CampoAppLayout } from '@/core/campo/CampoShell';
import CampoAndroidHome from './CampoAndroidHome';

const Login = lazy(() => import('@/pages/Login'));
const AceitarTermos = lazy(() => import('@/pages/AceitarTermos'));
const RedefinirPalavraPasse = lazy(() => import('@/pages/RedefinirPalavraPasse'));
const AjudaSuporte = lazy(() => import('@/pages/AjudaSuporte'));
const WorksCampo = lazy(() => import('@/modules/obras/pages/WorksCampo').then((module) => ({ default: module.WorksCampo })));
const InspectCampo = lazy(() => import('@/modules/inspect/pages/InspectCampo'));
const InspectMonitoring = lazy(() => import('@/modules/inspect/pages/InspectMonitoring'));
const InspectCleaning = lazy(() => import('@/modules/inspect/pages/InspectCleaning'));

const queryClient = new QueryClient();

function CampoRoutes() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">A carregar FKT Campo…</main>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/aceitar-termos" element={<AceitarTermos />} />
        <Route path="/redefinir-palavra-passe" element={<RedefinirPalavraPasse />} />
        <Route path="/ajuda-suporte" element={<AjudaSuporte />} />
        <Route path="/" element={<Navigate to="/campo" replace />} />
        <Route path="/campo" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Campo"><CampoAndroidHome /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/campo/hoje" element={<Navigate to="/campo" replace />} />
        <Route path="/obras/campo" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Obras"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/obras/campo/:acaoId" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Obras"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/campo" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><InspectCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/estabelecimento/:establishmentId/controlos" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><InspectMonitoring /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/estabelecimento/:establishmentId/higienizacao" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><InspectCleaning /></CampoAppLayout></ProtectedRoute>} />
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
            <Sonner />
            <CampoRoutes />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
