import type { ReactNode } from "react";

/** A consola global utiliza a navegação única do AppLayout. */
export function AdminShell({ children }: { children: ReactNode; onSignOut: () => void | Promise<void> }) {
  return <>{children}</>;
}
