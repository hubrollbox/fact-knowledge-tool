import { lazy, Suspense } from "react";

const PedidosPiloto = lazy(() => import("@/pages/gestao/PedidosPiloto"));
const DemoUsers = lazy(() => import("@/pages/gestao/DemoUsers"));
const GlobalAdminConsole = lazy(() => import("@/pages/admin/GlobalAdminConsole"));
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams, useNavigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { PortalAuthRoute } from "@/components/portal/PortalAuthRoute";
import { AdminRoute } from "@/components/layout/AdminRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { CampoAppLayout } from "@/core/campo/CampoShell";
import { registerOfflineDomainLifecycleAdapter } from "@/core/offline/offlineLifecycleRegistry";
import { worksOfflineLifecycleAdapter } from "@/modules/obras/offline/offlineLifecycle";

registerOfflineDomainLifecycleAdapter(worksOfflineLifecycleAdapter);

const LandingPage = lazy(() => import("./pages/LandingPage"));
const PrecosUtilizacao = lazy(() => import("./pages/PrecosUtilizacao"));
const ComoFunciona = lazy(() => import("./pages/ComoFunciona"));
const ProgramaFundador = lazy(() => import("./pages/ProgramaFundador"));
const Novidades = lazy(() => import("./pages/Novidades"));
const Login = lazy(() => import("./pages/Login"));
const PortalHome = lazy(() => import("./pages/portal/PortalHome"));
const PortalAcceptInvitation = lazy(() => import("./pages/portal/PortalAcceptInvitation"));
const AceitarTermos = lazy(() => import("./pages/AceitarTermos"));
const RedefinirPalavraPasse = lazy(() => import("./pages/RedefinirPalavraPasse"));
const CoreDashboard = lazy(() => import("./pages/CoreDashboard"));
const CoreTasksPage = lazy(() => import("./pages/core/CoreTasksPage"));
const CoreAgendaPage = lazy(() => import("./pages/core/CoreAgendaPage"));
const CoreEntitiesPage = lazy(() => import("./pages/core/CoreEntitiesPage"));
const CoreProductServiceCatalogPage = lazy(() => import("./pages/core/CoreProductServiceCatalogPage"));
const CoreProjectsPage = lazy(() => import("./pages/core/CoreProjectsPage"));
const CoreSubjectsPage = lazy(() => import("./pages/core/CoreSubjectsPage"));
const CoreVaultPage = lazy(() => import("./pages/core/CoreVaultPage"));
const CoreOrientationPage = lazy(() => import("./pages/core/CoreOrientationPage"));
const ModuleOrientationPage = lazy(() => import("./pages/modules/ModuleOrientationPage"));
const Relatorios = lazy(() => import("./pages/core/Relatorios"));
const ConfiguracaoInicial = lazy(() => import("./pages/ConfiguracaoInicial"));
const OnboardingModulos = lazy(() => import("./pages/OnboardingModulos"));
const OnboardingOrientacao = lazy(() => import("./pages/OnboardingOrientacao"));
const CampoEntry = lazy(() => import("./pages/CampoEntry"));
const CampoHoje = lazy(() => import("./pages/CampoHoje"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AjudaSuporte = lazy(() => import("./pages/AjudaSuporte"));
const Contacto = lazy(() => import("./pages/Contacto"));
const Downloads = lazy(() => import("./pages/Downloads"));
const PortalPublico = lazy(() => import("./pages/PortalPublico"));

const DossiersList = lazy(() => import("./pages/dossiers/DossiersList"));
const DossierNovo = lazy(() => import("./pages/dossiers/DossierNovo"));
const DossierDetalhe = lazy(() => import("./pages/dossiers/DossierDetalhe"));
const Cronologia = lazy(() => import("./pages/dossiers/Cronologia"));

const Conhecimento = lazy(() => import("./pages/conhecimento/Conhecimento"));
const DisciplinaDetalhe = lazy(() => import("./pages/conhecimento/DisciplinaDetalhe"));

const Gestao = lazy(() => import("./pages/gestao/Gestao"));
const AceitarConviteWorkspace = lazy(() => import("./pages/AceitarConviteWorkspace"));
const Clientes = lazy(() => import("./pages/gestao/Clientes"));
const Arquivo = lazy(() => import("./pages/gestao/Arquivo"));
const Perfil = lazy(() => import("./pages/gestao/Perfil"));
const Integracoes = lazy(() => import("./pages/gestao/Integracoes"));
const SegurancaConta = lazy(() => import("./pages/gestao/SegurancaConta"));
const Definicoes = lazy(() => import("./pages/gestao/Definicoes"));
const PortalAccessManagement = lazy(() => import("./pages/gestao/PortalAccessManagement"));
const Subscricoes = lazy(() => import("./pages/gestao/Subscricoes"));
const Tesouraria = lazy(() => import("./pages/gestao/Tesouraria"));

const Termos = lazy(() => import("./pages/Termos"));
const Privacidade = lazy(() => import("./pages/Privacidade"));
const Licenca = lazy(() => import("./pages/Licenca"));
const Seguranca = lazy(() => import("./pages/Seguranca"));
const Analytics = lazy(() => import("./pages/Analytics"));
const ModulosHub = lazy(() => import("./pages/modulos/ModulosHub"));
const AddonsCatalog = lazy(() => import("./pages/aplicacoes/AddonsCatalog"));
const Sobre = lazy(() => import("./pages/Sobre"));

const ModuloDetalhe = lazy(() => import("./pages/modulos/ModuloDetalhe"));

const JuridicoDashboard = lazy(() => import("./modules/juridico/pages/JuridicoDashboard").then((module) => ({ default: module.JuridicoDashboard })));
const ProcessoDetail = lazy(() => import("./modules/juridico/pages/ProcessoDetail").then((module) => ({ default: module.ProcessoDetail })));
const RelatorioFIRAC = lazy(() => import("./modules/juridico/pages/RelatorioFIRAC").then((module) => ({ default: module.RelatorioFIRAC })));

const CanilDashboard = lazy(() => import("./modules/canil/pages/CanilDashboard").then((module) => ({ default: module.CanilDashboard })));
const AnimalDetail = lazy(() => import("./modules/canil/pages/AnimalDetail").then((module) => ({ default: module.AnimalDetail })));
const AgendaDiaria = lazy(() => import("./modules/canil/pages/AgendaDiaria").then((module) => ({ default: module.AgendaDiaria })));
const NovoAnimal = lazy(() => import("./modules/canil/pages/NovoAnimal").then((module) => ({ default: module.NovoAnimal })));
const Ninhadas = lazy(() => import("./modules/canil/pages/Ninhadas").then((module) => ({ default: module.Ninhadas })));
const NinhadaDetail = lazy(() => import("./modules/canil/pages/NinhadaDetail").then((module) => ({ default: module.NinhadaDetail })));
const NovaReserva = lazy(() => import("./modules/canil/pages/NovaReserva").then((module) => ({ default: module.NovaReserva })));
const Ocupacao = lazy(() => import("./modules/canil/pages/Ocupacao").then((module) => ({ default: module.Ocupacao })));
const Reproducao = lazy(() => import("./modules/canil/pages/Reproducao").then((module) => ({ default: module.Reproducao })));

const ObrasDashboard = lazy(() => import("./modules/obras/pages/ObrasDashboard").then((module) => ({ default: module.ObrasDashboard })));
const NovaObra = lazy(() => import("./modules/obras/pages/NovaObra").then((module) => ({ default: module.NovaObra })));
const ObraDetail = lazy(() => import("./modules/obras/pages/ObraDetail").then((module) => ({ default: module.ObraDetail })));
const VisitaDetail = lazy(() => import("./modules/obras/pages/VisitaDetail").then((module) => ({ default: module.VisitaDetail })));
const RelatorioVisita = lazy(() => import("./modules/obras/pages/RelatorioVisita").then((module) => ({ default: module.RelatorioVisita })));
const RelatorioDiario = lazy(() => import("./modules/obras/pages/RelatorioDiario").then((module) => ({ default: module.RelatorioDiario })));
const RelatorioOrcamento = lazy(() => import("./modules/obras/pages/RelatorioOrcamento").then((module) => ({ default: module.RelatorioOrcamento })));
const MeasurementReport = lazy(() => import("./modules/obras/measurements/MeasurementReport").then((module) => ({ default: module.MeasurementReport })));
const ExecutionReport = lazy(() => import("./modules/obras/measurements/ExecutionReport").then((module) => ({ default: module.ExecutionReport })));
const OcorrenciaDetail = lazy(() => import("./modules/obras/pages/OcorrenciaDetail").then((module) => ({ default: module.OcorrenciaDetail })));
const FilaAcoes = lazy(() => import("./modules/obras/pages/FilaAcoes").then((module) => ({ default: module.FilaAcoes })));
const WorksCampo = lazy(() => import("./modules/obras/pages/WorksCampo").then((module) => ({ default: module.WorksCampo })));
const InspectDashboard = lazy(() => import("./modules/inspect/pages/InspectDashboard"));
const InspectAudits = lazy(() => import("./modules/inspect/pages/InspectAudits"));
const InspectNonconformities = lazy(() => import("./modules/inspect/pages/InspectNonconformities"));
const InspectEstablishmentSetup = lazy(() => import("./modules/inspect/pages/InspectEstablishmentSetup"));
const InspectHaccpPlanEditor = lazy(() => import("./modules/inspect/pages/InspectHaccpPlanEditor"));
const InspectMonitoring = lazy(() => import("./modules/inspect/pages/InspectMonitoring"));
const InspectCampo = lazy(() => import("./modules/inspect/pages/InspectCampo"));
const InspectCleaning = lazy(() => import("./modules/inspect/pages/InspectCleaning"));
const InspectTraceability = lazy(() => import("./modules/inspect/pages/InspectTraceability"));
const InspectReceiving = lazy(() => import("./modules/inspect/pages/InspectReceiving"));
const InspectLotTransformation = lazy(() => import("./modules/inspect/pages/InspectLotTransformation"));
const FormTemplatesPage = lazy(() => import("./modules/obras/pages/FormTemplates").then((module) => ({ default: module.FormTemplatesPage })));
const FormTemplatesListPage = lazy(() => import("./modules/obras/pages/FormTemplates").then((module) => ({ default: module.FormTemplatesListPage })));
const PeritoDashboard = lazy(() => import("./modules/perito/pages/PeritoDashboard").then((module) => ({ default: module.PeritoDashboard })));
const PeritoCaseDetail = lazy(() => import("./modules/perito/pages/PeritoCaseDetail").then((module) => ({ default: module.PeritoCaseDetail })));
const PeritoPropertyHistory = lazy(() => import("./modules/perito/pages/PeritoPropertyHistory").then((module) => ({ default: module.PeritoPropertyHistory })));
const PeritoPropertiesDirectory = lazy(() => import("./modules/perito/pages/PeritoPropertyHistory").then((module) => ({ default: module.PeritoPropertiesDirectory })));
const PeritoInspectionDetail = lazy(() => import("./modules/perito/pages/PeritoInspectionDetail").then((module) => ({ default: module.PeritoInspectionDetail })));
const PeritoCampo = lazy(() => import("./modules/perito/pages/PeritoCampo").then((module) => ({ default: module.PeritoCampo })));
const PeritoCampoVistoria = lazy(() => import("./modules/perito/pages/PeritoCampo").then((module) => ({ default: module.PeritoCampoVistoria })));
const ComplianceDashboard = lazy(() => import("./modules/compliance/pages/ComplianceDashboard"));
const FleetDashboard = lazy(() => import("./modules/fleet/pages/FleetDashboard"));
const FleetPortalDrivers = lazy(() => import("./modules/fleet/pages/FleetPortalDrivers"));

const queryClient = new QueryClient();
const isDesktopApp = import.meta.env.MODE === "desktop";

function ModuleOrientationRoute() {
  const { slug, area } = useParams();
  if (!slug) return null;
  return <ModuleOrientationPage slug={slug} area={area} />;
}

function ProcessoDetailRoute() {
  const { id } = useParams();
  const navigate = useNavigate();
  if (!id) return null;
  return <ProcessoDetail processoId={id} onBack={() => navigate('/juridico')} />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrowserRouter>
        <AuthProvider>
          <Sonner />
          <Suspense fallback={<div role="status" aria-live="polite" className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">A carregar…</div>}>
          <Routes>
            <Route path="/" element={isDesktopApp ? <Navigate to="/login" replace /> : <LandingPage />} />
            <Route path="/sobre" element={isDesktopApp ? <Navigate to="/login" replace /> : <Sobre />} />
            <Route path="/contacto" element={isDesktopApp ? <Navigate to="/login" replace /> : <Contacto />} />
            <Route path="/downloads" element={isDesktopApp ? <Navigate to="/login" replace /> : <Downloads />} />
            <Route path="/portal-info" element={isDesktopApp ? <Navigate to="/login" replace /> : <PortalPublico />} />

            <Route path="/login" element={<Login />} />
            <Route path="/portal" element={<PortalAuthRoute><PortalHome /></PortalAuthRoute>} />
            <Route path="/portal/convite/aceitar" element={<PortalAuthRoute><PortalAcceptInvitation /></PortalAuthRoute>} />
            <Route path="/convite/aceitar" element={<ProtectedRoute allowNoWorkspace><AceitarConviteWorkspace /></ProtectedRoute>} />
            <Route path="/aceitar-termos" element={<ProtectedRoute allowNoWorkspace><AceitarTermos /></ProtectedRoute>} />
            <Route path="/redefinir-palavra-passe" element={<RedefinirPalavraPasse />} />
            <Route path="/precos" element={isDesktopApp ? <Navigate to="/login" replace /> : <PrecosUtilizacao />} />
            <Route path="/precos/programa-fundador" element={isDesktopApp ? <Navigate to="/login" replace /> : <ProgramaFundador />} />
            <Route path="/como-funciona" element={isDesktopApp ? <Navigate to="/login" replace /> : <ComoFunciona />} />
            <Route path="/novidades" element={isDesktopApp ? <Navigate to="/login" replace /> : <Novidades />} />
            <Route path="/admin" element={<Navigate to="/admin/operacao" replace />} />
            <Route path="/admin/:area" element={<ProtectedRoute allowNoWorkspace><AdminRoute><AppLayout><GlobalAdminConsole /></AppLayout></AdminRoute></ProtectedRoute>} />
            <Route path="/campo" element={<ProtectedRoute allowNoWorkspace><CampoEntry /></ProtectedRoute>} />
            <Route path="/campo/hoje" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Campo"><CampoHoje /></CampoAppLayout></ProtectedRoute>} />
            <Route path="/campo/perito" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Vistoria"><PeritoCampo /></CampoAppLayout></ProtectedRoute>} />
            <Route path="/campo/perito/:inspectionId" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Vistoria"><PeritoCampoVistoria /></CampoAppLayout></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><CoreDashboard /></ProtectedRoute>} />
            <Route path="/tarefas" element={<Navigate to="/agenda" replace />} />
            <Route path="/agenda" element={<ProtectedRoute><AppLayout><CoreAgendaPage /></AppLayout></ProtectedRoute>} />
            <Route path="/orientacao-modulo/:slug/:area?" element={<ProtectedRoute><AppLayout><ModuleOrientationRoute /></AppLayout></ProtectedRoute>} />
            <Route path="/registos" element={<ProtectedRoute><AppLayout><CoreOrientationPage section="registos" /></AppLayout></ProtectedRoute>} />
            <Route path="/trabalho" element={<ProtectedRoute><AppLayout><CoreOrientationPage section="trabalho" /></AppLayout></ProtectedRoute>} />
            <Route path="/entidades" element={<ProtectedRoute><AppLayout><CoreEntitiesPage /></AppLayout></ProtectedRoute>} />
            <Route path="/produtos-servicos" element={<ProtectedRoute><AppLayout><CoreProductServiceCatalogPage /></AppLayout></ProtectedRoute>} />
            <Route path="/projetos" element={<ProtectedRoute><AppLayout><CoreProjectsPage /></AppLayout></ProtectedRoute>} />
            <Route path="/assuntos" element={<ProtectedRoute><AppLayout><CoreSubjectsPage /></AppLayout></ProtectedRoute>} />
            <Route path="/cofre" element={<ProtectedRoute><AppLayout><CoreVaultPage /></AppLayout></ProtectedRoute>} />
            <Route path="/configuracao-inicial" element={<ProtectedRoute allowNoWorkspace><ConfiguracaoInicial /></ProtectedRoute>} />
            <Route path="/onboarding/modulos" element={<ProtectedRoute><OnboardingModulos /></ProtectedRoute>} />
            <Route path="/onboarding/orientacao" element={<ProtectedRoute><OnboardingOrientacao /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
            <Route path="/dossiers" element={<ProtectedRoute><DossiersList /></ProtectedRoute>} />
            <Route path="/dossiers/novo" element={<ProtectedRoute><DossierNovo /></ProtectedRoute>} />
            <Route path="/dossiers/cronologia" element={<ProtectedRoute><Cronologia /></ProtectedRoute>} />
            <Route path="/dossiers/:id" element={<ProtectedRoute><DossierDetalhe /></ProtectedRoute>} />
            <Route path="/conhecimento" element={<ProtectedRoute><Conhecimento /></ProtectedRoute>} />
            <Route path="/conhecimento/disciplinas/:id" element={<ProtectedRoute><DisciplinaDetalhe /></ProtectedRoute>} />
            <Route path="/gestao" element={<ProtectedRoute requireWorkspaceOwner><Gestao /></ProtectedRoute>} />
            <Route path="/gestao/clientes" element={<ProtectedRoute><Clientes /></ProtectedRoute>} />
            <Route path="/gestao/arquivo" element={<ProtectedRoute><Arquivo /></ProtectedRoute>} />
            <Route path="/relatorios" element={<ProtectedRoute><AppLayout><Relatorios /></AppLayout></ProtectedRoute>} />
            <Route path="/gestao/relatorios" element={<Navigate to="/relatorios" replace />} />
            <Route path="/finance" element={<ProtectedRoute><Tesouraria view="overview" /></ProtectedRoute>} />
            <Route path="/finance/operacao" element={<ProtectedRoute><Tesouraria view="operacao" /></ProtectedRoute>} />
            <Route path="/finance/contas" element={<ProtectedRoute><Tesouraria view="contas" /></ProtectedRoute>} />
            <Route path="/finance/banco" element={<ProtectedRoute><Tesouraria view="banco" /></ProtectedRoute>} />
            <Route path="/gestao/tesouraria" element={<Navigate to="/finance" replace />} />
            <Route path="/gestao/pedidos-piloto" element={<ProtectedRoute allowNoWorkspace><AdminRoute><PedidosPiloto /></AdminRoute></ProtectedRoute>} />
            <Route path="/gestao/utilizadores-demo" element={<ProtectedRoute allowNoWorkspace><AdminRoute><DemoUsers /></AdminRoute></ProtectedRoute>} />
            <Route path="/gestao/perfil" element={<ProtectedRoute><Perfil /></ProtectedRoute>} />
            <Route path="/definicoes/integracoes" element={<ProtectedRoute><Integracoes /></ProtectedRoute>} />
            <Route path="/definicoes/seguranca" element={<ProtectedRoute><SegurancaConta /></ProtectedRoute>} />
            <Route path="/definicoes" element={<ProtectedRoute><AppLayout><Definicoes /></AppLayout></ProtectedRoute>} />
            <Route path="/definicoes/portal" element={<ProtectedRoute requireWorkspaceOwner><AppLayout><PortalAccessManagement /></AppLayout></ProtectedRoute>} />
            <Route path="/definicoes/subscricoes" element={<ProtectedRoute><AppLayout><Subscricoes /></AppLayout></ProtectedRoute>} />
            <Route path="/ajuda-suporte" element={<AjudaSuporte />} />
            <Route path="/ajuda" element={<Navigate to="/ajuda-suporte" replace />} />
            <Route path="/suporte" element={<Navigate to="/ajuda-suporte?tab=tickets" replace />} />
            <Route path="/juridico" element={<ProtectedRoute module="juridico"><AppLayout><JuridicoDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/juridico/:id/relatorio" element={<ProtectedRoute module="juridico"><AppLayout><RelatorioFIRAC /></AppLayout></ProtectedRoute>} />
            <Route path="/juridico/:id" element={<ProtectedRoute module="juridico"><AppLayout><ProcessoDetailRoute /></AppLayout></ProtectedRoute>} />
            <Route path="/canil" element={<ProtectedRoute module="canil"><AppLayout><CanilDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/agenda" element={<ProtectedRoute module="canil"><AppLayout><AgendaDiaria /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/ocupacao" element={<ProtectedRoute module="canil"><AppLayout><Ocupacao /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/ninhadas" element={<ProtectedRoute module="canil"><AppLayout><Ninhadas /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/reproducao" element={<ProtectedRoute module="canil"><AppLayout><Reproducao /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/ninhada/:id" element={<ProtectedRoute module="canil"><AppLayout><NinhadaDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/animal/novo" element={<ProtectedRoute module="canil"><AppLayout><NovoAnimal /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/animal/:id" element={<ProtectedRoute module="canil"><AppLayout><AnimalDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/reserva/nova" element={<ProtectedRoute module="canil"><AppLayout><NovaReserva /></AppLayout></ProtectedRoute>} />
            <Route path="/perito" element={<ProtectedRoute module="perito"><AppLayout><PeritoDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/perito/imoveis" element={<ProtectedRoute module="perito"><AppLayout><PeritoPropertiesDirectory /></AppLayout></ProtectedRoute>} />
            <Route path="/perito/imoveis/:propertyId" element={<ProtectedRoute module="perito"><AppLayout><PeritoPropertyHistory /></AppLayout></ProtectedRoute>} />
            <Route path="/compliance" element={<ProtectedRoute module="compliance"><AppLayout><ComplianceDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/fleet" element={<ProtectedRoute module="fleet"><AppLayout><FleetDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/fleet/portal" element={<ProtectedRoute module="fleet" requireWorkspaceOwner><AppLayout><FleetPortalDrivers /></AppLayout></ProtectedRoute>} />
            <Route path="/fleet/:area" element={<ProtectedRoute module="fleet"><AppLayout><FleetDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/perito/processo/:id" element={<ProtectedRoute module="perito"><AppLayout><PeritoCaseDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/perito/processo/:id/vistoria/:inspectionId" element={<ProtectedRoute module="perito"><AppLayout><PeritoInspectionDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/dev/*" element={<Navigate to="/dashboard" replace />} />
            <Route path="/obras" element={<ProtectedRoute module="obras"><AppLayout><ObrasDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/campo" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Obras"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
            <Route path="/obras/campo/:acaoId" element={<ProtectedRoute allowNoWorkspace><CampoAppLayout moduleName="FKT Obras"><WorksCampo /></CampoAppLayout></ProtectedRoute>} />
            <Route path="/inspect" element={<ProtectedRoute module="inspect"><InspectDashboard /></ProtectedRoute>} />
            <Route path="/inspect/campo" element={<ProtectedRoute module="inspect"><CampoAppLayout moduleName="FKT Inspecção"><InspectCampo /></CampoAppLayout></ProtectedRoute>} />
            <Route path="/inspect/auditorias" element={<ProtectedRoute module="inspect"><InspectAudits /></ProtectedRoute>} />
            <Route path="/inspect/nao-conformidades" element={<ProtectedRoute module="inspect"><InspectNonconformities /></ProtectedRoute>} />
            <Route path="/inspect/auditorias/:auditId" element={<ProtectedRoute module="inspect"><InspectAudits /></ProtectedRoute>} />
            <Route path="/inspect/rastreabilidade" element={<ProtectedRoute module="inspect"><InspectTraceability /></ProtectedRoute>} />
            <Route path="/inspect/recepcao" element={<ProtectedRoute module="inspect"><InspectReceiving /></ProtectedRoute>} />
            <Route path="/inspect/transformacao" element={<ProtectedRoute module="inspect"><InspectLotTransformation /></ProtectedRoute>} />
            <Route path="/inspect/estabelecimento/:establishmentId" element={<ProtectedRoute module="inspect"><InspectEstablishmentSetup /></ProtectedRoute>} />
            <Route path="/inspect/estabelecimento/:establishmentId/haccp" element={<ProtectedRoute module="inspect"><InspectHaccpPlanEditor /></ProtectedRoute>} />
            <Route path="/inspect/estabelecimento/:establishmentId/controlos" element={<ProtectedRoute module="inspect"><InspectMonitoring /></ProtectedRoute>} />
            <Route path="/inspect/estabelecimento/:establishmentId/higienizacao" element={<ProtectedRoute module="inspect"><InspectCleaning /></ProtectedRoute>} />
            <Route path="/obras/nova" element={<ProtectedRoute module="obras"><AppLayout><NovaObra /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/acoes" element={<ProtectedRoute module="obras"><AppLayout><FilaAcoes /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/formularios" element={<ProtectedRoute module="obras"><AppLayout><FormTemplatesListPage /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/formularios/novo" element={<ProtectedRoute module="obras"><AppLayout><FormTemplatesPage /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/formularios/:id" element={<ProtectedRoute module="obras"><AppLayout><FormTemplatesPage /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/:id" element={<ProtectedRoute module="obras"><AppLayout><ObraDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/:id/diario/relatorio" element={<ProtectedRoute module="obras"><RelatorioDiario /></ProtectedRoute>} />
            <Route path="/obras/:id/orcamentos/:budgetId/versao/:versionId/relatorio" element={<ProtectedRoute module="obras"><RelatorioOrcamento /></ProtectedRoute>} />
            <Route path="/obras/:id/medicoes/:measurementId/relatorio" element={<ProtectedRoute module="obras"><MeasurementReport /></ProtectedRoute>} />
            <Route path="/obras/:id/execucoes/:executionId/relatorio" element={<ProtectedRoute module="obras"><ExecutionReport /></ProtectedRoute>} />
            <Route path="/obras/:id/visita/:visitaId/relatorio" element={<ProtectedRoute module="obras"><RelatorioVisita /></ProtectedRoute>} />
            <Route path="/obras/:id/ocorrencia/:ocorrenciaId" element={<ProtectedRoute module="obras"><AppLayout><OcorrenciaDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/obras/:id/visita/:visitaId" element={<ProtectedRoute module="obras"><AppLayout><VisitaDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/aplicacoes" element={isDesktopApp ? <Navigate to="/login" replace /> : <ModulosHub />} />
            <Route path="/aplicacoes/addons" element={isDesktopApp ? <Navigate to="/login" replace /> : <AddonsCatalog />} />
            <Route path="/modulos" element={isDesktopApp ? <Navigate to="/login" replace /> : <Navigate to="/aplicacoes" replace />} />
            <Route path="/modulos/canil" element={isDesktopApp ? <Navigate to="/login" replace /> : <Navigate to="/modulos/vet" replace />} />
            <Route path="/modulos/:slug" element={isDesktopApp ? <Navigate to="/login" replace /> : <ModuloDetalhe />} />
            <Route path="/termos" element={isDesktopApp ? <Navigate to="/login" replace /> : <Termos />} />
            <Route path="/privacidade" element={isDesktopApp ? <Navigate to="/login" replace /> : <Privacidade />} />
            <Route path="/licenca" element={isDesktopApp ? <Navigate to="/login" replace /> : <Licenca />} />
            <Route path="/seguranca" element={isDesktopApp ? <Navigate to="/login" replace /> : <Seguranca />} />
            <Route path="*" element={isDesktopApp ? <Navigate to="/login" replace /> : <NotFound />} />
          </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
