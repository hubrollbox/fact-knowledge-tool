import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, CreditCard, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useModuloActivo } from "@/hooks/useModuloActivo";
import { useWorkspaceRole } from "@/hooks/useWorkspaceRole";

type Plan = "solo" | "pro";
type Interval = "monthly" | "annual";
type SubscriptionState = "none" | "checkout_pending" | "pending" | "active" | "overdue" | "paused" | "cancelled" | "finished";

const plans: Array<{
  id: Plan;
  name: string;
  monthly: string;
  annual: string;
  limits: string[];
}> = [
  { id: "solo", name: "Solo", monthly: "19 €/mês", annual: "190 €/ano", limits: ["1 utilizador", "1 workspace", "5 GB de armazenamento base"] },
  { id: "pro", name: "Pro", monthly: "59 €/mês", annual: "590 €/ano", limits: ["Até 5 utilizadores", "Até 3 workspaces", "50 GB de armazenamento base"] },
];

const stateLabels: Record<SubscriptionState, string> = {
  none: "Sem subscrição base paga",
  checkout_pending: "Checkout por iniciar",
  pending: "Pagamento inicial pendente",
  active: "Subscrição activa",
  overdue: "Pagamento em atraso",
  paused: "Subscrição pausada",
  cancelled: "Subscrição cancelada",
  finished: "Subscrição concluída",
};

export default function Subscricoes() {
  const { workspace } = useModuloActivo();
  const { isOwner } = useWorkspaceRole();
  const location = useLocation();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<Plan>("solo");
  const [interval, setInterval] = useState<Interval>("monthly");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionState>("none");
  const [confirmedPlan, setConfirmedPlan] = useState<string | null>(null);
  const [confirmedInterval, setConfirmedInterval] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const confirmationKey = useRef<string | null>(null);

  const confirmSubscription = useCallback(async () => {
    if (!workspace?.id) return;
    setConfirming(true);
    const { data, error } = await supabase.functions.invoke("confirm-core-subscription", {
      body: { workspace_id: workspace.id },
    });
    if (error) {
      toast.error("Não foi possível confirmar a subscrição na Revolut.");
      setConfirming(false);
      return;
    }
    const nextState = data?.status as SubscriptionState | undefined;
    if (nextState && nextState in stateLabels) setSubscription(nextState);
    setConfirmedPlan(typeof data?.plan === "string" ? data.plan : null);
    setConfirmedInterval(typeof data?.interval === "string" ? data.interval : null);
    setConfirmed(data?.confirmed === true);
    setConfirming(false);
    if (data?.status === "active" && data?.confirmed === true) {
      toast.success("Subscrição confirmada pela Revolut.");
    } else if (data?.status === "pending") {
      toast.info("O pagamento ainda está pendente na Revolut.");
    }
  }, [workspace?.id]);

  useEffect(() => {
    if (!workspace?.id || confirmationKey.current === workspace.id) return;
    confirmationKey.current = workspace.id;
    void confirmSubscription();
    if (location.search.includes("billing=return")) {
      navigate(location.pathname, { replace: true });
    }
  }, [confirmSubscription, location.pathname, location.search, navigate, workspace?.id]);

  const startCheckout = async () => {
    if (!workspace?.id || !isOwner) return;
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("create-core-subscription-checkout", {
      body: { workspace_id: workspace.id, plan, interval },
    });
    setLoading(false);
    if (error || typeof data?.checkout_url !== "string" || !data.checkout_url.startsWith("https://")) {
      toast.error(data?.error ?? "Não foi possível iniciar o pagamento.");
      return;
    }
    window.location.assign(data.checkout_url);
  };

  if (!isOwner) {
    return <Alert><AlertTitle>Acesso reservado ao proprietário</AlertTitle><AlertDescription>A gestão da subscrição e da facturação pertence ao proprietário do workspace.</AlertDescription></Alert>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Subscrições e pagamentos</h1>
        <p className="text-sm text-muted-foreground">Gerir o nível comercial transversal do workspace. Os módulos especializados são contratados separadamente.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" />Estado da subscrição</CardTitle>
          <CardDescription>O estado é confirmado no servidor através da Revolut; o regresso do checkout, por si só, não activa uma subscrição.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{stateLabels[subscription]}</p>
              {confirmedPlan && <p className="text-sm text-muted-foreground">Plano: {confirmedPlan === "solo" ? "Solo" : confirmedPlan === "pro" ? "Pro" : "Enterprise"} · {confirmedInterval === "annual" ? "Anual" : "Mensal"}</p>}
            </div>
            <Button type="button" variant="outline" onClick={() => void confirmSubscription()} disabled={confirming || !workspace?.id}>
              {confirming ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Actualizar estado
            </Button>
          </div>
          {confirmed && <Alert><CheckCircle2 className="h-4 w-4" /><AlertTitle>Pagamento confirmado</AlertTitle><AlertDescription>A Revolut confirma a subscrição como activa.</AlertDescription></Alert>}
          {subscription === "overdue" && <Alert variant="destructive"><AlertTitle>Pagamento em atraso</AlertTitle><AlertDescription>A subscrição está em atraso. Regularize a situação junto da Revolut.</AlertDescription></Alert>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Escolher subscrição base</CardTitle>
          <CardDescription>Valores sem IVA. A modalidade anual corresponde ao pagamento de 10 mensalidades.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <RadioGroup value={plan} onValueChange={(value) => setPlan(value as Plan)} className="grid gap-3 md:grid-cols-2">
            {plans.map((item) => (
              <Label key={item.id} htmlFor={`plan-${item.id}`} className="flex cursor-pointer items-start gap-3 rounded-lg border p-4">
                <RadioGroupItem id={`plan-${item.id}`} value={item.id} className="mt-1" />
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block font-semibold">{item.name}</span>
                  <span className="block text-sm">{item.monthly} · {item.annual}</span>
                  <span className="block text-xs text-muted-foreground">{item.limits.join(" · ")}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
          <div className="space-y-2">
            <Label>Periodicidade</Label>
            <RadioGroup value={interval} onValueChange={(value) => setInterval(value as Interval)} className="flex flex-wrap gap-4">
              <Label className="flex items-center gap-2"><RadioGroupItem value="monthly" />Mensal</Label>
              <Label className="flex items-center gap-2"><RadioGroupItem value="annual" />Anual (10 mensalidades)</Label>
            </RadioGroup>
          </div>
          <Button type="button" onClick={() => void startCheckout()} disabled={loading || !workspace?.id || subscription === "active" || subscription === "overdue" || subscription === "paused"}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Continuar para pagamento <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
          <p className="text-xs text-muted-foreground">O pagamento será processado pela Revolut em ambiente de teste. A subscrição só fica activa depois de confirmação do estado pela API.</p>
        </CardContent>
      </Card>
    </div>
  );
}
