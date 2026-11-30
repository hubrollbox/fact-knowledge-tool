import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Copy, KeyRound, ShieldCheck, Users } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/modules/experience/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type DemoCredential = { email: string; role: string; password: string };
type ProvisionResult = { workspace: { id: string; name: string; module: string }; credentials: DemoCredential[]; warning: string };

export default function DemoUsers() {
  const [result, setResult] = useState<ProvisionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [running, setRunning] = useState(false);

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
    const text = result.credentials.map((item) => `${item.role}\t${item.email}\t${item.password}`).join("\n");
    await navigator.clipboard.writeText(text);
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
            <CardDescription>Cria quatro contas fixas no domínio reservado .test e um workspace exclusivo FKT Demo Workspace, no módulo Works.</CardDescription>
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
            <p className="text-sm text-muted-foreground">A operação é idempotente. Se as contas demo já existirem, as palavras-passe são renovadas. Não são enviados emails. As credenciais só são devolvidas nesta sessão.</p>
            <Button onClick={provision} disabled={running} className="w-full sm:w-auto">
              <Users className="h-4 w-4 mr-2" />{running ? "A criar contas…" : "Criar / renovar contas demo"}
            </Button>
            {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
          </CardContent>
        </Card>
        {result && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" /> Credenciais geradas</CardTitle>
              <CardDescription>{result.workspace.name} · módulo {result.workspace.module} · ID {result.workspace.id}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {result.credentials.map((item) => (
                  <div key={item.email} className="rounded-md border p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{item.role}</span>
                      <span className="text-xs text-muted-foreground">{item.email}</span>
                    </div>
                    <code className="block break-all select-all text-sm">{item.password}</code>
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
