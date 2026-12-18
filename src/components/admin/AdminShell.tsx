import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

type AdminNavigationItem =
  | { label: string; id: string; to?: never }
  | { label: string; to: string; id?: never };

type AdminNavigationGroup = {
  label: string;
  items: AdminNavigationItem[];
};

const navigationGroups: AdminNavigationGroup[] = [
  {
    label: "Visão geral",
    items: [{ label: "Visão geral", id: "overview" }],
  },
  {
    label: "Operação",
    items: [
      { label: "Utilizadores e workspaces", id: "users-workspaces" },
      { label: "Pedidos de suporte", to: "/ajuda-suporte?tab=manage" },
      { label: "Pedidos de ativação", id: "module-activation-requests" },
      { label: "Módulos e pilotos", id: "modules" },
      { label: "Contas Demo", to: "/gestao/utilizadores-demo" },
    ],
  },
  {
    label: "Core",
    items: [{ label: "Período gratuito / validade", id: "admin-core-trial-heading" }],
  },
  {
    label: "Governação",
    items: [
      { label: "Conta global", id: "account" },
      { label: "Configuração fiscal", id: "admin-vat-heading" },
      { label: "Auditoria", id: "audit" },
    ],
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { hash, pathname } = useLocation();

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
      <aside className="min-w-0 lg:sticky lg:top-4">
        <div className="mb-3">
          <h1 className="text-base font-semibold">Administração FKT</h1>
          <p className="text-xs text-muted-foreground">Consola global da plataforma</p>
        </div>
        <nav aria-label="Navegação da Administração FKT" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {navigationGroups.map((group) => (
            <section key={group.label} className="min-w-0 rounded-lg border border-border/70 p-3">
              <h2 className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </h2>
              <div className="space-y-1">
                {group.items.map((item) => {
                  if ("to" in item) {
                    const active = pathname === item.to.split("?")[0];
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex min-h-10 items-center rounded-md px-2.5 py-2 text-sm transition-colors",
                          active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  }

                  const active = hash === `#${item.id}` || (!hash && item.id === "overview");
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      aria-current={active ? "location" : undefined}
                      className={cn(
                        "flex min-h-10 items-center rounded-md px-2.5 py-2 text-sm transition-colors",
                        active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                      )}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
