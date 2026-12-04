import PedidosPiloto from "@/pages/gestao/PedidosPiloto";
import DemoUsers from "@/pages/gestao/DemoUsers";
import GlobalAdminConsole from "@/pages/admin/GlobalAdminConsole";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useParams, useNavigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";

import LandingPage from "./pages/LandingPage";
import PrecosUtilizacao from "./pages/PrecosUtilizacao";
import Login from "./pages/Login";
import RedefinirPalavraPasse from "./pages/RedefinirPalavraPasse";
import CoreDashboard from "./pages/CoreDashboard";
import ConfiguracaoInicial from "./pages/ConfiguracaoInicial";
import NotFound from "./pages/NotFound";
import AjudaSuporte from "./pages/AjudaSuporte";
import BaseConhecimento from "./pages/BaseConhecimento";

import DossiersList from "./pages/dossiers/DossiersList";
import DossierNovo from "./pages/dossiers/DossierNovo";
import DossierDetalhe from "./pages/dossiers/DossierDetalhe";
import Cronologia from "./pages/dossiers/Cronologia";

import Conhecimento from "./pages/conhecimento/Conhecimento";
import DisciplinaDetalhe from "./pages/conhecimento/DisciplinaDetalhe";

import Gestao from "./pages/gestao/Gestao";
import Clientes from "./pages/gestao/Clientes";
import Arquivo from "./pages/gestao/Arquivo";
import Relatorios from "./pages/gestao/Relatorios";
import Perfil from "./pages/gestao/Perfil";
import Tesouraria from "./pages/gestao/Tesouraria";

import Termos from "./pages/Termos";
import Privacidade from "./pages/Privacidade";
import Licenca from "./pages/Licenca";
import Seguranca from "./pages/Seguranca";
import Certificacoes from "./pages/Certificacoes";
import Conformidade from "./pages/Conformidade";
import Analytics from "./pages/Analytics";
import ModulosHub from "./pages/modulos/ModulosHub";
import ModuloDetalhe from "./pages/modulos/ModuloDetalhe";

import { JuridicoDashboard } from "./modules/juridico/pages/JuridicoDashboard";
import { ProcessoDetail } from "./modules/juridico/pages/ProcessoDetail";
import { RelatorioFIRAC } from "./modules/juridico/pages/RelatorioFIRAC";

import { CanilDashboard } from "./modules/canil/pages/CanilDashboard";
import { AnimalDetail } from "./modules/canil/pages/AnimalDetail";
import { AgendaDiaria } from "./modules/canil/pages/AgendaDiaria";
import { NovoAnimal } from "./modules/canil/pages/NovoAnimal";
import { NovaReserva } from "./modules/canil/pages/NovaReserva";

import { DevDashboard } from "./modules/dev/pages/DevDashboard";
import { ProjectoDetail } from "./modules/dev/pages/ProjectoDetail";
import { NovoProjecto } from "./modules/dev/pages/NovoProjecto";
import { NovoADR } from "./modules/dev/pages/NovoADR";

import { ObrasDashboard } from "./modules/obras/pages/ObrasDashboard";
import { NovaObra } from "./modules/obras/pages/NovaObra";
import { ObraDetail } from "./modules/obras/pages/ObraDetail";
import { VisitaDetail } from "./modules/obras/pages/VisitaDetail";
import { RelatorioVisita } from "./modules/obras/pages/RelatorioVisita";
import { RelatorioDiario } from "./modules/obras/pages/RelatorioDiario";
import { RelatorioOrcamento } from "./modules/obras/pages/RelatorioOrcamento";
import { MeasurementReport } from "./modules/obras/measurements/MeasurementReport";
import { ExecutionReport } from "./modules/obras/measurements/ExecutionReport";
import { OcorrenciaDetail } from "./modules/obras/pages/OcorrenciaDetail";
import { FilaAcoes } from "./modules/obras/pages/FilaAcoes";
import InspectDashboard from "./modules/inspect/pages/InspectDashboard";
import InspectAudits from "./modules/inspect/pages/InspectAudits";
import InspectNonconformities from "./modules/inspect/pages/InspectNonconformities";
import InspectEstablishmentSetup from "./modules/inspect/pages/InspectEstablishmentSetup";
import InspectHaccpPlanEditor from "./modules/inspect/pages/InspectHaccpPlanEditor";
import InspectMonitoring from "./modules/inspect/pages/InspectMonitoring";
import InspectCleaning from "./modules/inspect/pages/InspectCleaning";
import InspectTraceability from "./modules/inspect/pages/InspectTraceability";
import InspectReceiving from "./modules/inspect/pages/InspectReceiving";
import InspectLotTransformation from "./modules/inspect/pages/InspectLotTransformation";
import { FormTemplatesPage, FormTemplatesListPage } from "./modules/obras/pages/FormTemplates";
import { PeritoDashboard } from "./modules/perito/pages/PeritoDashboard";
import { PeritoCaseDetail } from "./modules/perito/pages/PeritoCaseDetail";
import { PeritoInspectionDetail } from "./modules/perito/pages/PeritoInspectionDetail";

const queryClient = new QueryClient();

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
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/redefinir-palavra-passe" element={<RedefinirPalavraPasse />} />
            <Route path="/precos" element={<PrecosUtilizacao />} />
            <Route path="/admin" element={<GlobalAdminConsole />} />
            <Route path="/dashboard" element={<ProtectedRoute><CoreDashboard /></ProtectedRoute>} />
            <Route path="/configuracao-inicial" element={<ProtectedRoute allowNoWorkspace><ConfiguracaoInicial /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
            <Route path="/dossiers" element={<ProtectedRoute><DossiersList /></ProtectedRoute>} />
            <Route path="/dossiers/novo" element={<ProtectedRoute><DossierNovo /></ProtectedRoute>} />
            <Route path="/dossiers/cronologia" element={<ProtectedRoute><Cronologia /></ProtectedRoute>} />
            <Route path="/dossiers/:id" element={<ProtectedRoute><DossierDetalhe /></ProtectedRoute>} />
            <Route path="/conhecimento" element={<ProtectedRoute><Conhecimento /></ProtectedRoute>} />
            <Route path="/conhecimento/disciplinas/:id" element={<ProtectedRoute><DisciplinaDetalhe /></ProtectedRoute>} />
            <Route path="/gestao" element={<ProtectedRoute><Gestao /></ProtectedRoute>} />
            <Route path="/gestao/clientes" element={<ProtectedRoute><Clientes /></ProtectedRoute>} />
            <Route path="/gestao/arquivo" element={<ProtectedRoute><Arquivo /></ProtectedRoute>} />
            <Route path="/gestao/relatorios" element={<ProtectedRoute><Relatorios /></ProtectedRoute>} />
            <Route path="/gestao/tesouraria" element={<ProtectedRoute><Tesouraria /></ProtectedRoute>} />
            <Route path="/gestao/pedidos-piloto" element={<ProtectedRoute><PedidosPiloto /></ProtectedRoute>} />
            <Route path="/gestao/utilizadores-demo" element={<ProtectedRoute><DemoUsers /></ProtectedRoute>} />
            <Route path="/gestao/perfil" element={<ProtectedRoute><Perfil /></ProtectedRoute>} />
            <Route path="/ajuda-suporte" element={<BaseConhecimento />} />
            <Route path="/suporte" element={<AjudaSuporte />} />
            <Route path="/juridico" element={<ProtectedRoute module="juridico"><AppLayout><JuridicoDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/juridico/:id/relatorio" element={<ProtectedRoute module="juridico"><RelatorioFIRAC /></ProtectedRoute>} />
            <Route path="/juridico/:id" element={<ProtectedRoute module="juridico"><AppLayout><ProcessoDetailRoute /></AppLayout></ProtectedRoute>} />
            <Route path="/canil" element={<ProtectedRoute module="canil"><AppLayout><CanilDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/agenda" element={<ProtectedRoute module="canil"><AppLayout><AgendaDiaria /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/animal/novo" element={<ProtectedRoute module="canil"><AppLayout><NovoAnimal /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/animal/:id" element={<ProtectedRoute module="canil"><AppLayout><AnimalDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/canil/reserva/nova" element={<ProtectedRoute module="canil"><AppLayout><NovaReserva /></AppLayout></ProtectedRoute>} />
            <Route path="/perito" element={<ProtectedRoute module="perito"><AppLayout><PeritoDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/perito/processo/:id" element={<ProtectedRoute module="perito"><AppLayout><PeritoCaseDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/perito/processo/:id/vistoria/:inspectionId" element={<ProtectedRoute module="perito"><AppLayout><PeritoInspectionDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/dev" element={<ProtectedRoute module="dev"><AppLayout><DevDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/dev/projecto/novo" element={<ProtectedRoute module="dev"><AppLayout><NovoProjecto /></AppLayout></ProtectedRoute>} />
            <Route path="/dev/projecto/:id" element={<ProtectedRoute module="dev"><AppLayout><ProjectoDetail /></AppLayout></ProtectedRoute>} />
            <Route path="/dev/adr/novo" element={<ProtectedRoute module="dev"><AppLayout><NovoADR /></AppLayout></ProtectedRoute>} />
            <Route path="/obras" element={<ProtectedRoute module="obras"><AppLayout><ObrasDashboard /></AppLayout></ProtectedRoute>} />
            <Route path="/inspect" element={<ProtectedRoute module="inspect"><InspectDashboard /></ProtectedRoute>} />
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
            <Route path="/modulos" element={<ModulosHub />} />
            <Route path="/modulos/:slug" element={<ModuloDetalhe />} />
            <Route path="/termos" element={<Termos />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/licenca" element={<Licenca />} />
            <Route path="/seguranca" element={<Seguranca />} />
            <Route path="/certificacoes" element={<Certificacoes />} />
            <Route path="/conformidade" element={<Conformidade />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
