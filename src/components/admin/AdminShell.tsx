import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  FlaskConical,
  History,
  LayoutDashboard,
  MessageSquare,
  LogOut,
  Puzzle,
  ReceiptText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useModuloActivo } from "@/hooks/useModuloActivo";

type AdminShellProps = {
  children: ReactNode;
  onSignOut: () => void | Promise<void>;
};

const sectionGroups = [
  {
    label: "Plataforma",
    sections: [
      { id: "overview", label: "Visão geral", icon: LayoutDashboard },
    ],
  },
  {
    label: "Gestão",
    sections: [
      { id: "users-workspaces", label: "Utilizadores e workspaces", icon: Users },
      { id: "support", label: "Pedidos de suporte", icon: MessageSquare },
      { id: "modules", label: "Módulos e pilotos", icon: Puzzle },
      { id: "demo", label: "Contas Demo", icon: FlaskConical },
    ],
  },
  {
    label: "Governação",
    sections: [
      { id: "account", label: "Conta global", icon: ShieldCheck },
      { id: "vat", label: "IVA", icon: ReceiptText },
      { id: "audit", label: "Auditoria", icon: History },
    ],
  },
];
const sections = sectionGroups.flatMap((group) => group.sections);

export function AdminShell({ children, onSignOut }: AdminShellProps) {
  const navigate = useNavigate();
  const { workspace, workspaceChoices, setWorkspace, isChangingWorkspace } = useModuloActivo();

  const handleWorkspaceSelection = async (workspaceId: string) => {
    try {
      await setWorkspace(workspaceId);
      navigate("/dashboard");
    } catch {
      // The hook already reports the selection error to the user.
    }
  };

  const [activeSection, setActiveSection] = useState(() => {
    const hash = window.location.hash.slice(1);
    return sections.some((section) => section.id === hash) ? hash : sections[0].id;
  });
  const [expandedGroups, setExpandedGroups] = useState<string[]>(() => {
    const hash = window.location.hash.slice(1);
    const activeGroup = sectionGroups.find((group) =>
      group.sections.some((section) => section.id === hash),
    );
    return [activeGroup?.label ?? sectionGroups[0].label];
  });

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleSections = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const firstVisible = visibleSections[0];
        if (firstVisible?.target.id) setActiveSection(firstVisible.target.id);
      },
      { rootMargin: "-112px 0px -65% 0px", threshold: 0 },
    );

    sections.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const activeGroup = sectionGroups.find((group) =>
      group.sections.some((section) => section.id === activeSection),
    );
    if (activeGroup) {
      setExpandedGroups((current) =>
        current.includes(activeGroup.label) ? current : [...current, activeGroup.label],
      );
    }
  }, [activeSection]);

  const activeLabel =
    sections.find((section) => section.id === activeSection)?.label ?? sections[0].label;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-muted">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">FKT · Administração Global</p>
              <p className="truncate text-xs text-muted-foreground">Centro de operações da plataforma</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {workspaceChoices.length > 1 ? (
              <Select
                value={workspace?.id ?? ""}
                onValueChange={(value) => { void handleWorkspaceSelection(value); }}
                disabled={isChangingWorkspace}
              >
                <SelectTrigger className="w-[220px] max-w-[42vw]" aria-label="Seleccionar espaço de trabalho">
                  <SelectValue placeholder="Seleccionar espaço de trabalho" />
                </SelectTrigger>
                <SelectContent align="end">
                  {workspaceChoices.map((choice) => (
                    <SelectItem key={choice.id} value={choice.id}>{choice.name || "Workspace sem nome"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : workspaceChoices.length === 1 ? (
              <Link to="/dashboard" className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Espaço de trabalho</Link>
            ) : (
              <span
                aria-disabled="true"
                title="Não existem espaços de trabalho disponíveis para esta conta."
                className="cursor-not-allowed rounded-md border px-3 py-2 text-sm text-muted-foreground"
              >
                Sem workspaces disponíveis
              </span>
            )}
            <Button variant="outline" size="sm" onClick={onSignOut}>
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Terminar sessão
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-screen-2xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 lg:py-8">
        <aside className="min-w-0">
          <nav
            aria-label="Navegação da Administração Global"
            className="space-y-2 lg:sticky lg:top-24"
          >
            {sectionGroups.map((group) => {
              const isExpanded = expandedGroups.includes(group.label);
              return (
                <details
                  key={group.label}
                  open={isExpanded}
                  onToggle={(event) => {
                    const isOpen = event.currentTarget.open;
                    setExpandedGroups((current) =>
                      isOpen
                        ? current.includes(group.label) ? current : [...current, group.label]
                        : current.filter((label) => label !== group.label),
                    );
                  }}
                  className="rounded-lg border bg-card"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-3 text-sm font-semibold hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="space-y-1 px-2 pb-2">
                    {group.sections.map(({ id, label, icon: Icon }) => {
                      const isActive = activeSection === id;
                      return (
                        <a
                          key={id}
                          href={`#${id}`}
                          aria-current={isActive ? "location" : undefined}
                          onClick={() => setActiveSection(id)}
                          className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            isActive
                              ? "bg-muted font-medium text-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </a>
                      );
                    })}
                  </div>
                </details>
              );
            })}
          </nav>
        </aside>

        <section className="min-w-0 space-y-4">
          <nav aria-label="Caminho de navegação" className="text-sm text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-2">
              <li>FKT</li>
              <li aria-hidden="true">/</li>
              <li>Administração Global</li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="font-medium text-foreground">{activeLabel}</li>
            </ol>
          </nav>
          <div className="space-y-6">{children}</div>
        </section>
      </div>
    </main>
  );
}
