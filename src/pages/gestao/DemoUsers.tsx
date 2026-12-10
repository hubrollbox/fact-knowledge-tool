import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useFktGlobalAdmin } from "@/hooks/useFktGlobalAdmin";
import { Copy, KeyRound, ShieldCheck, Users } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/modules/experience/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Textarea } from "@/components/ui/textarea";

type DemoCredential = { email: string; role: string; displayRole: string; password: string | null; passwordStatus: "created" | "initialized" | "reset" };
type ProvisionResult = { status?: "succeeded" | "partial_failure" | "completed_audit_failed"; message?: string; workspace: { id: string; name: string; module: string } | null; credentials: DemoCredential[]; warning: string };
type SeedResult = { module: string; phase: number; counts: Record<string, { total: number; added: number; already_present: number }>; idempotent: boolean; note?: string; audit?: string; omitted?: string[] };

export default function DemoUsers({ embedded = false }: { embedded?: boolean } = {}) {
  const [result, setResult] = useState<ProvisionResult | null>(null);
  const [pendingCredentials, setPendingCredentials] = useState<DemoCredential[] | null>(null);
  const [pendingAction, setPendingAction] = useState<"prepare" | "reset_credentials">("prepare");
  const [savedCredentialsText, setSavedCredentialsText] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [running, setRunning] = useState(false);
  const [seedResult, setSeedResult] = useState<SeedResult | null>(null);
  const [seedErrorMessage, setSeedErrorMessage] = useState("");
  const [seeding, setSeeding] = useState(false);
  const [inspectSeedResult, setInspectSeedResult] = useState<SeedResult | null>(null);
  const [inspectSeedErrorMessage, setInspectSeedErrorMessage] = useState("");
  const [seedingInspect, setSeedingInspect] = useState(false);

  const { isGlobalAdmin, isLoading: adminLoading, isError: adminError } = useFktGlobalAdmin();

  const generatePendingCredentials = (): DemoCredential[] => {
    const accounts = [
      { email: "demo.owner@fkt.test", role: "owner", displayRole: "Owner" },
      { email: "demo.editor@fkt.test", role: "editor", displayRole: "Editor Core · Gestor Inspect" },
      { email: "demo.viewer@fkt.test", role: "viewer", displayRole: "Viewer" },
    ];
    return accounts.map((account) => {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const encoded = btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "");
      return { ...account, password: `FKT-${encoded}-Demo!`, passwordStatus: "created" as const };
    });
  };

  const copyPendingCredentials = async () => {
    if (!pendingCredentials) return;
    await navigator.clipboard.writeText(
      pendingCredentials.map((item) => `${item.displayRole}\t${item.email}\t${item.password}`).join("\n"),
    );
  };

  const restorePendingCredentials = () => {
    const accountDetails = {
      "demo.owner@fkt.test": { role: "owner", displayRole: "Owner" },
      "demo.editor@fkt.test": { role: "editor", displayRole: "Editor Core · Gestor Inspect" },
      "demo.viewer@fkt.test": { role: "viewer", displayRole: "Viewer" },
    } as const;
    const rows = savedCredentialsText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (rows.length !== 3) {
      setErrorMessage("Cole exactamente as três linhas copiadas anteriormente.");
      return;
    }
    const restored: DemoCredential[] = [];
    for (const row of rows) {
      const [displayRole, rawEmail, password, ...extra] = row.split("\t");
      const email = rawEmail?.trim().toLowerCase();
      const account = email ? accountDetails[email as keyof typeof accountDetails] : undefined;
      if (extra.length || !account || displayRole.trim() !== account.displayRole ||
          !password || password.length < 40 || password.length > 100 ||
          !/^FKT-[A-Za-z0-9_-]+-Demo!$/.test(password)) {
        setErrorMessage("Formato inválido. Use as linhas copiadas pela própria página, sem alterar os campos.");
        return;
      }
      restored.push({ email: email!, role: account.role, displayRole: account.displayRole, password, passwordStatus: "created" });
    }
    if (new Set(restored.map((item) => item.email)).size !== 3) {
      setErrorMessage("As credenciais têm de incluir uma única linha para cada conta Demo.");
      return;
    }
    setPendingAction("prepare");
    setPendingCredentials(restored);
    setSavedCredentialsText("");
    setErrorMessage("Credenciais recuperadas. Confirme que correspondem às que guardou antes de repetir a operação.");
  };

  const provision = async () => {
    if (!pendingCredentials) {
      setPendingCredentials(generatePendingCredentials());
      setErrorMessage("Credenciais geradas localmente. Copie-as e guarde-as num local seguro antes de avançar. Nenhuma conta foi criada ainda.");
      return;
    }
    const confirmation = pendingAction === "reset_credentials"
      ? "Confirma que guardou as três novas palavras-passe? As palavras-passe actuais das contas Demo serão substituídas e as sessões existentes poderão deixar de funcionar."
      : "Confirma que guardou as credenciais? A operação só cria contas em falta e nunca altera palavras-passe existentes.";
    if (!window.confirm(confirmation)) return;
    setRunning(true);
    setErrorMessage("");
    setResult(null);
    setSeedResult(null);
    setSeedErrorMessage("");
    setInspectSeedResult(null);
    setInspectSeedErrorMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("provision-fkt-demo-users", {
        body: {
          action: pendingAction,
          credentials: pendingCredentials.map(({ email, role, password }) => ({ email, role, password })),
        },
      });
      if (error) throw error;
      if (data?.status === "partial_failure" || data?.status === "completed_audit_failed") {
        setResult(data as ProvisionResult);
        setErrorMessage(data.message ?? "O provisionamento ficou incompleto. As credenciais pré-geradas continuam disponíveis.");
        return;
      }
      if (data?.error) throw new Error(data.error);
      setResult(data as ProvisionResult);
      setPendingCredentials(null);
      setPendingAction("prepare");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível criar as contas demo. As credenciais pré-geradas foram mantidas para nova tentativa.");
    } finally {
      setRunning(false);
    }
  };

  const startPasswordReset = () => {
    setResult(null);
    setPendingAction("reset_credentials");
    setPendingCredentials(generatePendingCredentials());
    setErrorMessage("Foram geradas novas credenciais localmente. Copie-as e guarde-as antes de confirmar a reposição das palavras-passe das três contas Demo.");
  };

  const copyCredentials = async () => {
    if (!result) return;
    const text = result.credentials.filter((item) => item.password).map((item) => `${item.displayRole}\t${item.email}\t${item.password}`).join("\n");
    await navigator.clipboard.writeText(text);
  };

  const seedWorks = async () => {
    if (!result?.workspace || (result.status === "partial_failure" || result.status === "completed_audit_failed")) return;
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
    if (!result?.workspace || result.status === "partial_failure" || result.status === "completed_audit_failed") return;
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

  if (adminLoading) return embedded ? <div className="p-6 text-sm text-muted-foreground">A verificar permissões…</div> : <AppLayout><div className="p-6 text-sm text-muted-foreground">A verificar permissões…</div></AppLayout>;
  if (adminError || !isGlobalAdmin) return <Navigate to="/" replace />;

  const content = (
      <div className="space-y-6 max-w-3xl">
        {!embedded && <PageHeader
          title="Utilizadores de demonstração"
          description="Provisionamento controlado de contas de teste para validar os papéis e permissões do FKT."
          breadcrumbs={[{ label: "Administração Global", href: "/admin" }, { label: "Utilizadores demo" }]}
          backTo="/admin"
        />}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> Ambiente isolado</CardTitle>
            <CardDescription>Cria três contas fixas — Owner, Editor e Viewer — no domínio reservado .test e reutiliza o workspace exclusivo FKT Demo Workspace para Works e Inspect.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              {[
                ["demo.owner@fkt.test", "Owner"],
                ["demo.editor@fkt.test", "Editor / Manager Inspect"],
                ["demo.viewer@fkt.test", "Viewer"],
              ].map(([email, role]) => (
                <div key={email} className="rounded-md border p-3 flex items-center justify-between gap-3">
                  <span className="font-mono text-xs">{email}</span>
                  <span className="text-muted-foreground">{role}</span>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">A preparação cria apenas contas em falta. A reposição de acesso é uma operação separada, explícita e auditada, que substitui as palavras-passe das três contas Demo. Os endereços .test não recebem emails. Works, Inspect e Perito estão activos apenas no workspace Demo.</p>
            {!pendingCredentials && (
              <div className="space-y-3 rounded-md border p-3">
                <p className="text-sm font-medium">Recuperar credenciais guardadas</p>
                <p className="text-xs text-muted-foreground">Se a página foi recarregada, cole aqui as três linhas previamente copiadas (papel, email e palavra-passe separados por tabulação).</p>
                <Textarea
                  rows={3}
                  value={savedCredentialsText}
                  onChange={(event) => setSavedCredentialsText(event.target.value)}
                  placeholder={"Owner\\tdemo.owner@fkt.test\\t...\\nEditor Core · Gestor Inspect\\tdemo.editor@fkt.test\\t...\\nViewer\\tdemo.viewer@fkt.test\\t..."}
                />
                <Button type="button" variant="outline" onClick={restorePendingCredentials} disabled={!savedCredentialsText.trim()}>
                  Recuperar credenciais guardadas
                </Button>
              </div>
            )}
            {pendingCredentials && (
              <div className="space-y-3 rounded-md border p-3">
                <p className="text-sm font-medium">{pendingAction === "reset_credentials" ? "Novas palavras-passe geradas neste dispositivo — ainda não foram aplicadas. Só serão aplicadas às três contas Demo depois da confirmação." : "Credenciais geradas neste dispositivo — ainda não foram enviadas nem criadas contas. Só serão usadas para contas em falta; as contas existentes mantêm as palavras-passe actuais."}</p>
                {pendingCredentials.map((item) => (
                  <div key={item.email} className="space-y-1">
                    <div className="text-xs text-muted-foreground">{item.displayRole} · {item.email}</div>
                    <code className="block break-all select-all text-sm">{item.password}</code>
                  </div>
                ))}
                <Button type="button" variant="outline" onClick={copyPendingCredentials}> <Copy className="h-4 w-4 mr-2" />Copiar as três credenciais</Button>
                <p className="text-xs text-destructive">Guarde-as antes de avançar. Se a ligação cair durante a operação, estas credenciais continuam disponíveis nesta página e poderão ser usadas numa nova tentativa.</p>
              </div>
            )}
            <Button onClick={provision} disabled={running} className="w-full sm:w-auto">
              <Users className="h-4 w-4 mr-2" />{running ? "A preparar contas demo…" : pendingCredentials ? pendingAction === "reset_credentials" ? "Confirmar reposição das três palavras-passe" : "Criar / verificar contas com estas credenciais" : "Gerar credenciais para preparação"}
            </Button>
            {!pendingCredentials && <Button type="button" variant="destructive" onClick={startPasswordReset} disabled={running} className="w-full sm:w-auto">Repor acesso às três contas Demo</Button>}
            {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
          </CardContent>
        </Card>
        {result && result.status !== "partial_failure" && result.status !== "completed_audit_failed" && result.workspace && (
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
        {result && result.status !== "partial_failure" && result.status !== "completed_audit_failed" && result.workspace && (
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
        {result && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" /> Credenciais de demonstração</CardTitle>
              <CardDescription>{result.workspace ? `${result.workspace.name} · workspace isolado de demonstração · ID ${result.workspace.id}` : "Workspace ainda não confirmado."}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {result.credentials.map((item) => (
                  <div key={item.email} className="rounded-md border p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{item.displayRole}</span>
                      <span className="text-xs text-muted-foreground">{item.email}</span>
                    </div>
                    {item.password ? <><span className="text-xs text-muted-foreground">{item.passwordStatus === "reset" ? "Palavra-passe reposta agora — apresentada uma única vez" : "Conta criada agora — palavra-passe apresentada uma única vez"}</span><code className="block break-all select-all text-sm">{item.password}</code></> : <span className="text-xs text-muted-foreground">Conta já existente; palavra-passe não revelada nesta operação.</span>}
                  </div>
                ))}
              </div>
              {result.credentials.some((item) => item.password) && <Button variant="outline" onClick={copyCredentials}><Copy className="h-4 w-4 mr-2" />Copiar credenciais apresentadas</Button>}
              {result.credentials.some((item) => item.password) && <p className="text-sm font-medium text-destructive">Guarde as novas palavras-passe agora. Não será possível voltar a consultá-las nesta página.</p>}
              <p className="text-sm text-muted-foreground">{result.warning}</p>
            </CardContent>
          </Card>
        )}
      </div>
    );
    return embedded ? content : <AppLayout>{content}</AppLayout>;
}
