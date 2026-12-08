import type { ReactNode } from "react";
import {
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Puzzle,
  ReceiptText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type AdminShellProps = {
  children: ReactNode;
  onSignOut: () => void | Promise<void>;
};

const sections = [
  { id: "overview", label: "Visão geral", icon: LayoutDashboard },
  { id: "users-workspaces", label: "Utilizadores e workspaces", icon: Users },
  { id: "modules", label: "Módulos e pilotos", icon: Puzzle },
  { id: "account", label: "Conta global", icon: ShieldCheck },
  { id: "demo", label: "Contas Demo", icon: FlaskConical },
  { id: "vat", label: "IVA", icon: ReceiptText },
  { id: "audit", label: "Auditoria", icon: History },
];

export function AdminShell({ children, onSignOut }: AdminShellProps) {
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
          <Button variant="outline" size="sm" onClick={onSignOut}>
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            Terminar sessão
          </Button>
        </div>
      </header>

      <div className="mx-auto grid max-w-screen-2xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 lg:py-8">
        <aside className="min-w-0">
          <nav
            aria-label="Navegação da Administração Global"
            className="flex gap-1 overflow-x-auto pb-2 lg:sticky lg:top-24 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {sections.map(({ id, label, icon: Icon }) => (
              <a
                key={id}
                href={`#${id}`}
                className="inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </a>
            ))}
          </nav>
        </aside>

        <section className="min-w-0 space-y-6">{children}</section>
      </div>
    </main>
  );
}
