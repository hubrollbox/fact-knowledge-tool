import { Suspense } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import LandingPage from "@/pages/LandingPage";
import ModulosHub from "@/pages/modulos/ModulosHub";
import ModuloDetalhe from "@/pages/modulos/ModuloDetalhe";
import PrecosUtilizacao from "@/pages/PrecosUtilizacao";
import Seguranca from "@/pages/Seguranca";
import Termos from "@/pages/Termos";
import Privacidade from "@/pages/Privacidade";
import Licenca from "@/pages/Licenca";
import AjudaSuporte from "@/pages/AjudaSuporte";
import { getModuloPublico } from "@/data/catalogoPublico";
import { getPublicPageStructuredData } from "@/lib/publicStructuredData";

export const publicPrerenderRoutes = [
  "/",
  "/modulos",
  "/modulos/obras",
  "/modulos/inspect",
  "/modulos/perito",
  "/modulos/juridico",
  "/modulos/vet",
  "/modulos/compliance",
  "/precos",
  "/ajuda-suporte",
  "/seguranca",
  "/termos",
  "/privacidade",
  "/licenca",
] as const;

export function createPublicPageElement(path: string) {
  let page;

  switch (path) {
    case "/":
      page = <Route path="/" element={<LandingPage />} />;
      break;
    case "/modulos":
      page = <Route path="/modulos" element={<ModulosHub />} />;
      break;
    case "/modulos/obras":
    case "/modulos/inspect":
    case "/modulos/perito":
    case "/modulos/juridico":
    case "/modulos/vet":
    case "/modulos/compliance":
      page = <Route path="/modulos/:slug" element={<ModuloDetalhe />} />;
      break;
    case "/precos":
      page = <Route path="/precos" element={<PrecosUtilizacao />} />;
      break;
    case "/ajuda-suporte":
      page = <Route path="/ajuda-suporte" element={<AjudaSuporte />} />;
      break;
    case "/seguranca":
      page = <Route path="/seguranca" element={<Seguranca />} />;
      break;
    case "/termos":
      page = <Route path="/termos" element={<Termos />} />;
      break;
    case "/privacidade":
      page = <Route path="/privacidade" element={<Privacidade />} />;
      break;
    case "/licenca":
      page = <Route path="/licenca" element={<Licenca />} />;
      break;
    default:
      throw new Error("Public prerender route is not allow-listed: " + path);
  }

  return (
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[path]}>
          <AuthProvider>
            <Sonner />
            <Suspense fallback={<div role="status" aria-live="polite">A carregar…</div>}>
              <Routes>{page}</Routes>
            </Suspense>
          </AuthProvider>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export function getPublicPageMetadata(path: string) {
  if (path.startsWith("/modulos/")) {
    const modulo = getModuloPublico(path.slice("/modulos/".length));
    if (!modulo) throw new Error("Public metadata is not defined for: " + path);
    return { title: modulo.nome + " — FKT", description: modulo.tagline ?? modulo.descricao };
  }

  const metadata: Record<string, { title: string; description: string }> = {
    "/": {
      title: "FKT — Gestão técnica com evidência",
      description: "O FKT é software de gestão técnica com evidência para pequenas empresas e escritórios técnicos. Organize o trabalho, relacione informação e acompanhe decisões num só espaço.",
    },
    "/modulos": {
      title: "Aplicações FKT — Módulos, complementos e integrações",
      description: "Explore os módulos especializados, complementos e integrações do ecossistema FKT e consulte o respectivo estado de disponibilidade.",
    },
    "/precos": {
      title: "Planos e utilização FKT — Core gratuito e módulos",
      description: "Conheça o FKT Core, com 12 meses gratuitos, os níveis comerciais previstos e os módulos especializados. Preços e condições são apresentados antes de qualquer contratação.",
    },
    "/ajuda-suporte": {
      title: "Ajuda e Suporte — FKT",
      description: "Consulte o manual, pesquise respostas frequentes e encontre apoio para utilizar o FKT e os seus módulos.",
    },
    "/seguranca": {
      title: "Segurança no FKT — Controlos e transparência",
      description: "Conheça os princípios de segurança do FKT, a separação de workspaces, os controlos de acesso e os limites actualmente documentados.",
    },
    "/termos": {
      title: "Termos e Condições de Utilização — FKT",
      description: "Consulte os Termos e Condições que regulam o acesso e a utilização da plataforma FKT.",
    },
    "/privacidade": {
      title: "Política de Privacidade — FKT",
      description: "Consulte a Política de Privacidade do FKT e a informação sobre o tratamento de dados pessoais.",
    },
    "/licenca": {
      title: "Licença de Utilização — FKT",
      description: "Consulte as condições de licença aplicáveis à utilização do software FKT e dos módulos disponibilizados.",
    },
  };

  const pageMetadata = metadata[path];
  if (!pageMetadata) throw new Error("Public metadata is not defined for: " + path);
  return pageMetadata;
}

export function getPublicPageStructuredDataForRoute(path: string) {
  return getPublicPageStructuredData(path);
}
