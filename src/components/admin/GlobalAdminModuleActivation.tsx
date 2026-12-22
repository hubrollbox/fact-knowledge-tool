import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export type AdminModuleSlug = 'juridico' | 'canil' | 'obras' | 'inspect' | 'perito' | 'compliance' | 'fleet';

export type AdminModuleWorkspace = {
  workspace_id: string;
  workspace_name: string | null;
  owner_email: string | null;
  module_active: boolean;
  activated_at: string | null;
  activated_by_email: string | null;
};

type Props = {
  moduleSlug: AdminModuleSlug;
  onModuleChange: (value: AdminModuleSlug) => void;
  activationNote: string;
  onActivationNoteChange: (value: string) => void;
  workspaces: AdminModuleWorkspace[] | undefined;
  isLoading: boolean;
  isError: boolean;
  isActivating: boolean;
  onActivate: (workspace: AdminModuleWorkspace) => void;
};

export function GlobalAdminModuleActivation({
  moduleSlug,
  onModuleChange,
  activationNote,
  onActivationNoteChange,
  workspaces,
  isLoading,
  isError,
  isActivating,
  onActivate,
}: Props) {
  return (
    <Card id="modules" className="scroll-mt-24">
      <CardHeader><CardTitle>Activação manual de módulos</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">A activação é individual, manual e fica registada no histórico administrativo. Só o Administrador Global pode disponibilizar módulos para demonstração, piloto ou teste. O FKT Jurídico está excluído deste fluxo: permanece em avaliação por convite e não pode ser activado nesta fase.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="admin-module" className="text-sm font-medium">Módulo</label>
            <select id="admin-module" value={moduleSlug} onChange={e => onModuleChange(e.target.value as AdminModuleSlug)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="obras">FKT Obras</option>
              <option value="inspect">FKT Inspecção</option>
              <option value="perito">FKT Vistoria</option>
              <option value="juridico">FKT Jurídico</option>
              <option value="canil">FKT Veterinária</option>
              <option value="compliance">FKT Conformidade</option>
              <option value="fleet">FKT Frotas</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="admin-module-note" className="text-sm font-medium">Nota de activação (opcional)</label>
            <Input id="admin-module-note" maxLength={500} value={activationNote} onChange={e => onActivationNoteChange(e.target.value)} placeholder="Demonstração, piloto ou teste" />
          </div>
        </div>
        {moduleSlug === 'juridico' ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">O FKT Jurídico está em avaliação por convite. A aprovação de uma avaliação não concede acesso e a activação manual está bloqueada até à validação funcional e de segurança.</p>
        ) : moduleSlug === 'compliance' ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">O FKT Conformidade pode ser activado manualmente para demonstrações, pilotos ou testes controlados. A activação fica registada no histórico administrativo.</p>
        ) : moduleSlug === 'fleet' ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">O FKT Frotas está em desenvolvimento. A activação deve limitar-se a workspaces autorizados para piloto e não representa disponibilidade comercial ou conclusão funcional do módulo.</p>
        ) : null}
        {isLoading ? <p className="text-sm text-muted-foreground">A carregar workspaces…</p> : isError ? <p className="text-sm text-destructive">Não foi possível carregar os workspaces.</p> : (workspaces ?? []).length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Não existem workspaces disponíveis para este módulo. Confirme que já foi criado um workspace e que a consulta administrativa devolve resultados. Não foi feita qualquer activação.</p>
        ) : (
          <div className="divide-y rounded-md border">
            {workspaces?.map(workspace => (
              <div key={workspace.workspace_id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{workspace.workspace_name || 'Workspace sem nome'}</p>
                  <p className="text-xs text-muted-foreground">Responsável: {workspace.owner_email || 'Conta indisponível'}</p>
                  <p className="text-xs text-muted-foreground">{moduleSlug === 'juridico' && workspace.module_active ? 'Existe registo de activação anterior · acesso ao FKT Jurídico bloqueado' : workspace.module_active ? `Activo desde ${workspace.activated_at ? new Date(workspace.activated_at).toLocaleString('pt-PT') : 'data indisponível'} · por ${workspace.activated_by_email || 'Administração Global'}` : 'Não activo'}</p>
                </div>
                <Button size="sm" disabled={moduleSlug === 'juridico' || workspace.module_active || isActivating} onClick={() => onActivate(workspace)}>{moduleSlug === 'juridico' ? 'Bloqueado' : workspace.module_active ? 'Já activo' : isActivating ? 'A activar…' : 'Activar módulo'}</Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
