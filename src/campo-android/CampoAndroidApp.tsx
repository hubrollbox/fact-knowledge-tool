import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { CampoAppLayout } from '@/core/campo/CampoShell';

const Login = lazy(() => import('@/pages/Login'));
const CampoEntry = lazy(() => import('@/pages/CampoEntry'));
const CampoHoje = lazy(() => import('@/pages/CampoHoje'));
const InspectCampo = lazy(() => import('@/modules/inspect/pages/InspectCampo'));
const InspectMonitoring = lazy(() => import('@/modules/inspect/pages/InspectMonitoring'));
const InspectCleaning = lazy(() => import('@/modules/inspect/pages/InspectCleaning'));
const WorksCampo = lazy(() => import('@/modules/obras/pages/WorksCampo').then((module) => ({ default: module.WorksCampo })));
const PeritoCampo = lazy(() => import('@/modules/perito/pages/PeritoCampo').then((module) => ({ default: module.PeritoCampo })));
const PeritoCampoVistoria = lazy(() => import('@/modules/perito/pages/PeritoCampo').then((module) => ({ default: module.PeritoCampoVistoria })));

const queryClient = new QueryClient();

function CampoRoutes() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">A carregar FKT Campo…</main>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Navigate to="/campo" replace />} />
        <Route path="/campo" element={<ProtectedRoute allowNoWorkspace><CampoEntry /></ProtectedRoute>} />
        <Route path="/campo/hoje" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Campo"><CampoHoje /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/campo" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspect"><InspectCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/estabelecimento/:establishmentId/controlos" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspect"><InspectMonitoring /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/inspect/estabelecimento/:establishmentId/higienizacao" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspect"><InspectCleaning /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/obras/campo" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Works"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/obras/campo/:acaoId" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Works"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/campo/perito" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Perito"><PeritoCampo /></CampoAppLayout></ProtectedRoute>} />
        <Route path="/campo/perito/:inspectionId" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Perito"><PeritoCampoVistoria /></CampoAppLayout></ProtectedRoute>} />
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
