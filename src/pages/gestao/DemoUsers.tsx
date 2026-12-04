import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Copy, KeyRound, ShieldCheck, Users } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/modules/experience/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type DemoCredential = { email: string; role: string; password: string | null; passwordStatus: "created" | "reset" };
type ProvisionResult = { workspace: { id: string; name: string; module: string }; credentials: DemoCredential[]; warning: string };
type SeedResult = { module: string; phase: number; counts: Record<string, { total: number; added: number; already_present: number }>; idempotent: boolean; note?: string; audit?: string; omitted?: string[] };

export default function DemoUsers() {
  const [result, setResult] = useState<ProvisionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [running, setRunning] = useState(false);
  const [seedResult, setSeedResult] = useState<SeedResult | null>(null);
  const [seedErrorMessage, setSeedErrorMessage] = useState("");
  const [seeding, setSeeding] = useState(false);
  const [inspectSeedResult, setInspectSeedResult] = useState<SeedResult | null>(null);
  const [inspectSeedErrorMessage, setInspectSeedErrorMessage] = useState("");
  const [seedingInspect, setSeedingInspect] = useState(false);
  const [peritoSeedResult, setPeritoSeedResult] = useState<SeedResult | null>(null);
  const [peritoSeedErrorMessage, setPeritoSeedErrorMessage] = useState("");
  const [seedingPerito, setSeedingPerito] = useState(false);

  const admin = useQuery({
    queryKey: ["is-fkt-global-admin"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("is_fkt_global_admin");
      if (error) throw error;
      return data === true;
    },
  });

  const provision = async () => {
    setRunning(true);
    setErrorMessage("");
    setResult(null);
    setSeedResult(null);
    setSeedErrorMessage("");
    setInspectSeedResult(null);
    setInspectSeedErrorMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("provision-fkt-demo-users", { body: {} });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setResult(data as ProvisionResult);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível criar as contas demo.");
    } finally {
      setRunning(false);
    }
  };

  const copyCredentials = async () => {
    if (!result) return;
    const text = result.credentials.map((item) => `${item.role}\t${item.email}\t${item.password ?? "Palavra-passe não devolvida"}`).join("\n");
    await navigator.clipboard.writeText(text);
  };

  const seedWorks = async () => {
    if (!result) return;
    setSeeding(true);
    setSeedErrorMessage("");
    setSeedResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("seed-fkt-demo-works", {
        body: { workspaceId: result.workspace.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setSeedResult(data as SeedResult);
    } catch (error) {
      setSeedErrorMessage(error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Works.");
    } finally {
      setSeeding(false);
    }
  };

  const seedInspect = async () => {
    if (!result) return;
    setSeedingInspect(true);
    setInspectSeedErrorMessage("");
    setInspectSeedResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("seed-fkt-demo-inspect", {
        body: { workspaceId: result.workspace.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setInspectSeedResult(data as SeedResult);
    } catch (error) {
      setInspectSeedErrorMessage(error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Inspect.");
    } finally {
      setSeedingInspect(false);
    }
  };

  const seedPerito = async () => {
    setSeedingPerito(true);
    setPeritoSeedErrorMessage("");
    setPeritoSeedResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("seed-fkt-demo-perito", { body: {} });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setPeritoSeedResult(data as SeedResult);
    } catch (error) {
      setPeritoSeedErrorMessage(error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Perito.");
    } finally {
      setSeedingPerito(false);
    }
  };

  if (admin.isLoading) return <AppLayout><div className="p-6 text-sm text-muted-foreground">A verificar permissões…</div></AppLayout>;
  if (admin.error || !admin.data) return <Navigate to="/gestao" replace />;

  return (
    <AppLayout>
      <div className="space-y-6 max-w-3xl">
        <PageHeader
          title="Utilizadores de demonstração"
          description="Provisionamento controlado de contas de teste para validar os papéis e permissões do FKT."
          breadcrumbs={[{ label: "Gestão", href: "/gestao" }, { label: "Utilizadores demo" }]}
          backTo="/gestao"
        />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> Ambiente isolado</CardTitle>
            <CardDescription>Cria quatro contas fixas no domínio reservado .test e reutiliza o workspace exclusivo FKT Demo Workspace para Works e Inspect.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              {[
                ["demo.owner@fkt.test", "Owner"],
                ["demo.admin@fkt.test", "Admin"],
                ["demo.editor@fkt.test", "Editor"],
                ["demo.viewer@fkt.test", "Viewer"],
              ].map(([email, role]) => (
                <div key={email} className="rounded-md border p-3 flex items-center justify-between gap-3">
                  <span className="font-mono text-xs">{email}</span>
                  <span className="text-muted-foreground">{role}</span>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">A operação é idempotente. Define a palavra-passe comum demo nas quatro contas identificadas como demonstração. Os endereços .test permitem iniciar sessão, mas não recebem emails. Works e Inspect estão activos no workspace Demo; esta operação não activa módulos em workspaces de clientes.</p>
            <Button onClick={provision} disabled={running} className="w-full sm:w-auto">
              <Users className="h-4 w-4 mr-2" />{running ? "A verificar contas…" : "Aplicar credenciais demo"}
            </Button>
            {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
          </CardContent>
        </Card>
        {result && (
          <Card>
            <CardHeader>
              <CardTitle>Dados fictícios — Works (fase 1)</CardTitle>
              <CardDescription>Cria um cenário de demonstração idempotente para obras, visitas, ocorrências e acções. Não altera registos já existentes.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button variant="outline" onClick={seedWorks} disabled={seeding} className="w-full sm:w-auto">
                {seeding ? "A gerar dados fictícios…" : "Gerar / completar dados fictícios"}
              </Button>
              {seedErrorMessage && <p role="alert" className="text-sm text-destructive">{seedErrorMessage}</p>}
              {seedResult && (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {Object.entries(seedResult.counts).map(([label, count]) => (
                      <div key={label} className="rounded-md border p-3 text-sm">
                        <div className="font-medium capitalize">{label}</div>
                        <div className="text-muted-foreground">{count.total} disponíveis · {count.added} novos · {count.already_present} já existentes</div>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">{seedResult.note}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
        {result && (
          <Card>
            <CardHeader>
              <CardTitle>Dados fictícios — Inspect (fases 1 e 2)</CardTitle>
              <CardDescription>Cria a estrutura multi-cliente e multi-estabelecimento e acrescenta fluxos operacionais fictícios: HACCP, monitorização, higienização, recepção, lotes, aberturas e transformações, através das RPCs autenticadas.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button variant="outline" onClick={seedInspect} disabled={seedingInspect} className="w-full sm:w-auto">
                {seedingInspect ? "A gerar dados fictícios…" : "Gerar / completar dados fictícios Inspect"}
              </Button>
              {inspectSeedErrorMessage && <p role="alert" className="text-sm text-destructive">{inspectSeedErrorMessage}</p>}
              {inspectSeedResult && (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {Object.entries(inspectSeedResult.counts).map(([label, count]) => (
                      <div key={label} className="rounded-md border p-3 text-sm">
                        <div className="font-medium capitalize">{label}</div>
                        <div className="text-muted-foreground">{count.total} disponíveis · {count.added} novos · {count.already_present} já existentes</div>
                      </div>
                    ))}
                  </div>
                  {inspectSeedResult.audit && <p className="text-sm text-muted-foreground">{inspectSeedResult.audit}</p>}
                  {inspectSeedResult.note && <p className="text-sm text-muted-foreground">{inspectSeedResult.note}</p>}
                  {inspectSeedResult.omitted && (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {inspectSeedResult.omitted.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Dados fictícios — Perito (fase 1)</CardTitle>
            <CardDescription>Prepara um processo, imóvel, vistoria, zona, observação, medição e hipótese técnica no workspace reservado de demonstração.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Esta operação exige Administrador Global e pode activar o módulo Perito apenas no workspace Demo. Não redefine palavras-passe nem volta a executar os seeds Works ou Inspect.</p>
            <Button variant="outline" onClick={seedPerito} disabled={seedingPerito} className="w-full sm:w-auto">
              {seedingPerito ? "A gerar dados fictícios…" : "Gerar / completar dados fictícios Perito"}
            </Button>
            {peritoSeedErrorMessage && <p role="alert" className="text-sm text-destructive">{peritoSeedErrorMessage}</p>}
            {peritoSeedResult && (
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  {Object.entries(peritoSeedResult.counts).map(([label, count]) => (
                    <div key={label} className="rounded-md border p-3 text-sm">
                      <div className="font-medium capitalize">{label}</div>
                      <div className="text-muted-foreground">{count.total} disponíveis · {count.added} novos · {count.already_present} já existentes</div>
                    </div>
                  ))}
                </div>
                {peritoSeedResult.note && <p className="text-sm text-muted-foreground">{peritoSeedResult.note}</p>}
              </div>
            )}
          </CardContent>
        </Card>
        {result && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" /> Credenciais de demonstração</CardTitle>
              <CardDescription>{result.workspace.name} · workspace isolado de demonstração · ID {result.workspace.id}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {result.credentials.map((item) => (
                  <div key={item.email} className="rounded-md border p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{item.role}</span>
                      <span className="text-xs text-muted-foreground">{item.email}</span>
                    </div>
                    {item.password ? <code className="block break-all select-all text-sm">{item.password}</code> : <p className="text-sm text-muted-foreground">Palavra-passe não devolvida.</p>}
                  </div>
                ))}
              </div>
              <Button variant="outline" onClick={copyCredentials}><Copy className="h-4 w-4 mr-2" />Copiar credenciais</Button>
              <p className="text-sm text-muted-foreground">{result.warning}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
