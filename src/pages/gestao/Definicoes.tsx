import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, UserRound, SlidersHorizontal, Building2, Users, Blocks, CreditCard, ShieldCheck, LogOut } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useWorkspaceRole } from "@/hooks/useWorkspaceRole";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

type SettingsItem = {
  title: string;
  description: string;
  href?: string;
  icon: React.ElementType;
  available: boolean;
};

export default function Definicoes() {
  const { isOwner } = useWorkspaceRole();
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    const signedOut = await signOut();
    if (signedOut) navigate("/");
  };

  const personal: SettingsItem[] = [
    { title: "O meu perfil", description: "Dados pessoais, nome de apresentação e serviços ligados.", href: "/gestao/perfil", icon: UserRound, available: true },
    { title: "Preferências pessoais", description: "Preferências de utilização e apresentação da plataforma.", icon: SlidersHorizontal, available: false },
    { title: "Segurança e sessões", description: "Opções de segurança e gestão de sessões da conta.", icon: ShieldCheck, available: false },
  ];

  const workspace: SettingsItem[] = [
    { title: "Organização e workspace", description: "Dados e configuração do espaço de trabalho.", href: "/gestao#workspace-organization", icon: Building2, available: true },
    { title: "Equipa e permissões", description: "Gestão de membros e respectivos níveis de acesso.", href: "/gestao#workspace-team", icon: Users, available: true },
    { title: "FKT Portal", description: "Convidar utilizadores externos e gerir futuros contextos de acesso.", href: "/definicoes/portal", icon: ShieldCheck, available: true },
    { title: "Aplicações e módulos", description: "Consultar e gerir as aplicações disponíveis no workspace.", href: "/gestao#workspace-modules", icon: Blocks, available: true },
    { title: "Subscrições e pagamentos", description: "Consultar o estado e gerir o plano comercial do workspace.", href: "/definicoes/subscricoes", icon: CreditCard, available: true },
  ];

  const renderItems = (items: SettingsItem[]) => (
    <div className="grid gap-3 md:grid-cols-2">
      {items.map(({ title, description, href, icon: Icon, available }) => {
        const content = (
          <Card className={available ? "h-full transition-colors hover:border-primary/40" : "h-full opacity-75"}>
            <CardContent className="flex items-start gap-3 p-4">
              <div className="rounded-lg bg-muted p-2"><Icon className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{title}</p>
                  {available ? <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : <span className="text-xs text-muted-foreground">Indisponível</span>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
              </div>
            </CardContent>
          </Card>
        );
        return href && available ? <Link key={title} to={href} className="block">{content}</Link> : <div key={title}>{content}</div>;
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Definições</h1>
          <p className="text-sm text-muted-foreground">Configurações da conta e do espaço de trabalho, de acordo com as tuas permissões.</p>
        </div>
        <Button type="button" variant="outline" onClick={handleSignOut} className="shrink-0 text-destructive hover:text-destructive">
          <LogOut className="mr-2 h-4 w-4" />Terminar sessão
        </Button>
      </div>
      <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Conta pessoal</h2><p className="text-sm text-muted-foreground">Opções associadas à tua conta.</p></div>
        {renderItems(personal)}
      </section>
      {isOwner && (
        <section className="space-y-3">
          <div><h2 className="text-lg font-semibold">Workspace</h2><p className="text-sm text-muted-foreground">Configurações reservadas ao proprietário do workspace.</p></div>
          {renderItems(workspace)}
        </section>
      )}
      <p className="text-xs text-muted-foreground">A Administração Global é gerida numa consola própria e não faz parte destas definições.</p>
    </div>
  );
}
