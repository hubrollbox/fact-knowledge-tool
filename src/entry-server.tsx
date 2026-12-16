import { Suspense } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import LandingPage from "@/pages/LandingPage";
import ModuloDetalhe from "@/pages/modulos/ModuloDetalhe";
import { getModuloPublico } from "@/data/catalogoPublico";

export function createPublicPageElement(path: string) {
  const page = path === "/"
    ? <Route path="/" element={<LandingPage />} />
    : path === "/modulos/obras"
      ? <Route path="/modulos/:slug" element={<ModuloDetalhe />} />
      : null;

  if (!page) throw new Error(`Public prerender route is not allow-listed: ${path}`);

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
  if (path === "/") {
    return {
      title: "FKT — Gestão técnica com evidência",
      description: "O FKT é software de gestão técnica com evidência para pequenas empresas e escritórios técnicos. Organize o trabalho, relacione informação e acompanhe decisões num só espaço.",
    };
  }

  const modulo = getModuloPublico("obras");
  if (!modulo) throw new Error("FKT Works is missing from the public module catalogue.");

  return {
    title: `${modulo.nome} — FKT`,
    description: modulo.tagline ?? modulo.descricao,
  };
}
