import type { ReactNode } from "react";

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Administração FKT</h1>
        <p className="mt-1 text-sm text-muted-foreground">Consola global da plataforma.</p>
      </header>
      {children}
    </main>
  );
}
