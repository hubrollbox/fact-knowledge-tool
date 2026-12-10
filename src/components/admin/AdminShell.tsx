import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Puzzle,
  Settings2,
  Users,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export type AdminArea = "overview" | "users" | "modules" | "governance";

type AdminShellProps = {
  children: ReactNode;
  activeArea: AdminArea;
  onAreaChange: (area: AdminArea) => void;
  onSignOut: () => void | Promise<void>;
};

const areas = [
  { id: "overview", label: "Painel", icon: LayoutDashboard },
  { id: "users", label: "Utilizadores e workspaces", icon: Users },
  { id: "modules", label: "Módulos e activações", icon: Puzzle },
  { id: "governance", label: "Governação e sistema", icon: Settings2 },
] as const;

export function AdminShell({ children, activeArea, onAreaChange, onSignOut }: AdminShellProps) {
  const activeLabel = areas.find((area) => area.id === activeArea)?.label ?? "Painel";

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
              <p className="truncate text-xs text-muted-foreground">Gestão central da plataforma</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/gestao/utilizadores-demo" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              Demonstrações
            </Link>
            <Button variant="outline" size="sm" onClick={onSignOut}>
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Terminar sessão
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-screen-2xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        <nav aria-label="Áreas da Administração Global" className="flex gap-2 overflow-x-auto border-b pb-3">
          {areas.map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={activeArea === id ? "default" : "ghost"}
              aria-current={activeArea === id ? "page" : undefined}
              onClick={() => onAreaChange(id)}
              className="shrink-0"
            >
              <Icon className="mr-2 h-4 w-4" aria-hidden="true" />
              {label}
            </Button>
          ))}
        </nav>

        <section className="min-w-0 space-y-4">
          <div className="text-sm text-muted-foreground">
            FKT <span aria-hidden="true">/</span> Administração Global <span aria-hidden="true">/</span>{" "}
            <span className="font-medium text-foreground">{activeLabel}</span>
          </div>
          <div>{children}</div>
        </section>
      </div>
    </main>
  );
}
