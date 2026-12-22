import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { supabase } from '@/integrations/supabase/client';
import { modulos } from '@/data/modulos';
import { useToast } from '@/hooks/use-toast';
import { Building2, Users, ShieldCheck, Save, Mail, RefreshCw, XCircle, Send, UserMinus, Settings2 } from 'lucide-react';

export default function Gestao() {
  const { workspace, activeModules } = useModuloActivo();
  const { role, hasOwnerAccess, isLegacyAdmin, isLoading: roleLoading, isError: roleError } = useWorkspaceRole();
  const { isGlobalAdmin, isLoading: adminLoading } = useFktGlobalAdmin();
  const canManageInvites = hasOwnerAccess;
  const canManageWorkspace = hasOwnerAccess;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState(workspace?.name ?? '');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');

  const invitations = useQuery({
    queryKey: ['workspace-invitations', workspace?.id],
    enabled: !!workspace?.id && canManageInvites && !roleLoading && !adminLoading,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'list', workspace_id: workspace!.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return (data?.invites ?? []) as Array<{ id: string; invited_email: string; role: 'editor' | 'viewer'; status: string; expires_at: string; created_at: string }>;
    },
  });

  const members = useQuery({
    queryKey: ['workspace-members', workspace?.id],
    enabled: !!workspace?.id && canManageInvites && !roleLoading && !adminLoading,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'list_members', workspace_id: workspace!.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as {
        owner: { user_id: string; email: string | null };
        members: Array<{ user_id: string; email: string | null; role: string; editable: boolean }>;
      };
    },
  });

  const setMemberRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: 'editor' | 'viewer' }) => {
      if (!workspace) throw new Error('Workspace não encontrado.');
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'set_member_role', workspace_id: workspace.id, member_user_id: userId, role },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workspace-members', workspace?.id] });
      toast({ title: 'Permissão actualizada.' });
    },
    onError: (error) => toast({ title: 'Não foi possível alterar a permissão', description: error.message, variant: 'destructive' }),
  });

  const removeMember = useMutation({
    mutationFn: async (userId: string) => {
      if (!workspace) throw new Error('Workspace não encontrado.');
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'remove_member', workspace_id: workspace.id, member_user_id: userId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workspace-members', workspace?.id] });
      toast({ title: 'Acesso removido da equipa.' });
    },
    onError: (error) => toast({ title: 'Não foi possível remover o membro', description: error.message, variant: 'destructive' }),
  });

  const createInvite = useMutation({
    mutationFn: async () => {
      if (!workspace) throw new Error('Workspace não encontrado.');
      const email = inviteEmail.trim().toLowerCase();
      if (!email) throw new Error('Indique o endereço de email.');
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'create', workspace_id: workspace.id, email, role: inviteRole },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: async (data) => {
      setInviteEmail('');
      await queryClient.invalidateQueries({ queryKey: ['workspace-invitations', workspace?.id] });
      toast({
        title: data?.status === 'pending' ? 'Convite enviado.' : 'Convite registado, mas ainda não enviado.',
        description: data?.status === 'pending_delivery' ? 'Configure o serviço de email para permitir a entrega.' : undefined,
      });
    },
    onError: (error) => toast({ title: 'Não foi possível criar o convite', description: error.message, variant: 'destructive' }),
  });

  const resendInvite = useMutation({
    mutationFn: async (inviteId: string) => {
      if (!workspace) throw new Error('Workspace não encontrado.');
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'resend', workspace_id: workspace.id, invite_id: inviteId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workspace-invitations', workspace?.id] });
      toast({ title: 'Convite enviado.' });
    },
    onError: (error) => toast({ title: 'Não foi possível reenviar o convite', description: error.message, variant: 'destructive' }),
  });

  const revokeInvite = useMutation({
    mutationFn: async (inviteId: string) => {
      if (!workspace) throw new Error('Workspace não encontrado.');
      const { data, error } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'revoke', workspace_id: workspace.id, invite_id: inviteId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workspace-invitations', workspace?.id] }),
    onError: (error) => toast({ title: 'Não foi possível revogar o convite', description: error.message, variant: 'destructive' }),
  });

  useEffect(() => {
    setName(workspace?.name ?? '');
  }, [workspace?.id, workspace?.name]);

  const saveWorkspace = useMutation({
    mutationFn: async () => {
      if (!workspace) throw new Error('Workspace não encontrado.');
      const cleanName = name.trim();
      if (!cleanName || cleanName.length > 120) throw new Error('Indique um nome entre 1 e 120 caracteres.');
      const { error } = await supabase.from('workspaces').update({ name: cleanName }).eq('id', workspace.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workspace-context'] });
      toast({ title: 'Organização actualizada.' });
    },
    onError: (error) => toast({ title: 'Não foi possível guardar', description: error.message, variant: 'destructive' }),
  });

  if (!workspace) return null;

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Gestão do workspace" description="Um único espaço partilhado por todos os módulos activos. Gere a organização, os módulos e a equipa neste local." />
        {roleError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">Não foi possível confirmar as permissões deste workspace. A gestão permanece bloqueada; tente actualizar a página.</p>}
        <div className="grid gap-3 sm:grid-cols-3" aria-label="Secções de gestão do workspace">
          <a href="#workspace-organization" className="flex items-center gap-3 rounded-lg border p-3 text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Building2 className="h-5 w-5 text-muted-foreground" /> Organização
          </a>
          <a href="#workspace-modules" className="flex items-center gap-3 rounded-lg border p-3 text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Settings2 className="h-5 w-5 text-muted-foreground" /> Módulos activos
          </a>
          <a href="#workspace-team" className="flex items-center gap-3 rounded-lg border p-3 text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Users className="h-5 w-5 text-muted-foreground" /> Equipa e acessos
          </a>
        </div>
        <Card id="workspace-organization">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Organização</CardTitle>
            <CardDescription>Identificação do espaço de trabalho partilhado pelos módulos FKT.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="workspace-name">Nome da organização</Label>
              <Input id="workspace-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} disabled={!canManageWorkspace || roleLoading || adminLoading} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Permissão actual: {isGlobalAdmin ? 'Administrador global' : role === 'owner' ? 'Subscritor do módulo' : isLegacyAdmin ? 'Papel legado — acesso em reconciliação' : role === 'editor' ? 'Utilizador com edição' : role === 'viewer' ? 'Utilizador de consulta' : 'Sem acesso atribuído'}</p>
              <Button onClick={() => saveWorkspace.mutate()} disabled={!canManageWorkspace || roleLoading || adminLoading || saveWorkspace.isPending || !name.trim() || name.trim() === workspace.name}>
                <Save className="mr-2 h-4 w-4" />Guardar alterações
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card id="workspace-modules">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> Módulos activos</CardTitle>
            <CardDescription>Os módulos partilham a organização e as permissões do workspace.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {activeModules.map((slug) => {
              const module = modulos.find((item) => item.slug === slug);
              return <Badge key={slug} variant="secondary">{module?.nome ?? slug}</Badge>;
            })}
            {activeModules.length === 0 && <p className="text-sm text-muted-foreground">Não existem módulos activos neste workspace.</p>}
          </CardContent>
        </Card>

        <Card id="workspace-team">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Equipa e acessos</CardTitle>
            <CardDescription>O titular do workspace gere os membros e convites. Editor e Viewer são permissões de trabalho; não conferem administração da plataforma.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {canManageInvites ? (
              <>
                <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]" onSubmit={(event) => { event.preventDefault(); createInvite.mutate(); }}>
                  <div className="space-y-2">
                    <Label htmlFor="invite-email">Email a convidar</Label>
                    <Input id="invite-email" type="email" autoComplete="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="nome@empresa.pt" required maxLength={254} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="invite-role">Permissão</Label>
                    <select id="invite-role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value as 'editor' | 'viewer')} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" disabled={createInvite.isPending || !inviteEmail.trim()}>
                      <Mail className="mr-2 h-4 w-4" />{createInvite.isPending ? 'A enviar…' : 'Convidar'}
                    </Button>
                  </div>
                </form>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">Membros do workspace</h3>
                    <Button type="button" variant="ghost" size="sm" onClick={() => members.refetch()} disabled={members.isFetching}>
                      <RefreshCw className="mr-2 h-4 w-4" />Actualizar
                    </Button>
                  </div>
                  {members.isLoading ? <p className="text-sm text-muted-foreground">A carregar membros…</p> :
                    members.isError ? <p role="alert" className="text-sm text-destructive">{members.error.message}</p> :
                    <div className="space-y-2">
                      <div className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="break-all text-sm font-medium">{members.data?.owner.email ?? 'Titular do workspace'}</p>
                          <p className="text-xs text-muted-foreground">Owner · Titular do workspace</p>
                        </div>
                      </div>
                      {members.data?.members.map((member) => (
                        <div key={member.user_id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="break-all text-sm font-medium">{member.email ?? member.user_id}</p>
                            <p className="text-xs text-muted-foreground">{member.editable ? 'Membro da equipa' : 'Papel legado — alteração bloqueada'}</p>
                          </div>
                          {member.editable ? (
                            <select
                              aria-label={`Permissão de ${member.email ?? member.user_id}`}
                              value={member.role}
                              onChange={(event) => setMemberRole.mutate({ userId: member.user_id, role: event.target.value as 'editor' | 'viewer' })}
                              disabled={setMemberRole.isPending}
                              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                            >
                              <option value="editor">Editor</option>
                              <option value="viewer">Viewer</option>
                            </select>
                          ) : <Badge variant="secondary">{member.role}</Badge>}
                          {member.editable && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                if (window.confirm(`Remover o acesso de ${member.email ?? 'este membro'} a este workspace?`)) {
                                  removeMember.mutate(member.user_id);
                                }
                              }}
                              disabled={removeMember.isPending}
                              aria-label={`Remover ${member.email ?? member.user_id} da equipa`}
                            >
                              <UserMinus className="mr-2 h-4 w-4" />Remover
                            </Button>
                          )}
                        </div>
                      ))}
                      {members.data?.members.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem membros adicionais.</p>}
                    </div>}
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">Convites</h3>
                    <Button type="button" variant="ghost" size="sm" onClick={() => invitations.refetch()} disabled={invitations.isFetching}>
                      <RefreshCw className="mr-2 h-4 w-4" />Actualizar
                    </Button>
                  </div>
                  {invitations.isLoading ? <p className="text-sm text-muted-foreground">A carregar convites…</p> :
                    invitations.isError ? <p role="alert" className="text-sm text-destructive">{invitations.error.message}</p> :
                    invitations.data?.length ? invitations.data.map((invite) => (
                      <div key={invite.id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="break-all text-sm font-medium">{invite.invited_email}</p>
                          <p className="text-xs text-muted-foreground">{invite.role === 'editor' ? 'Editor' : 'Viewer'} · {invite.status === 'pending' ? 'Enviado' : invite.status === 'pending_delivery' ? 'Pendente de envio' : invite.status === 'accepted' ? 'Aceite' : invite.status === 'revoked' ? 'Revogado' : 'Expirado'} · Expira: {new Date(invite.expires_at).toLocaleDateString('pt-PT')}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {invite.status === 'pending_delivery' && (
                            <Button type="button" variant="outline" size="sm" onClick={() => resendInvite.mutate(invite.id)} disabled={resendInvite.isPending}>
                              <Send className="mr-2 h-4 w-4" />Reenviar
                            </Button>
                          )}
                          {['pending', 'pending_delivery'].includes(invite.status) && (
                            <Button type="button" variant="outline" size="sm" onClick={() => revokeInvite.mutate(invite.id)} disabled={revokeInvite.isPending}>
                              <XCircle className="mr-2 h-4 w-4" />Revogar
                            </Button>
                          )}
                        </div>
                      </div>
                    )) : <p className="text-sm text-muted-foreground">Ainda não existem convites neste workspace.</p>}
                </div>
                <p className="text-xs text-muted-foreground">Os convites são válidos durante 7 dias. A pessoa convidada tem de iniciar sessão ou criar uma conta com o mesmo endereço de email. Os convites só são enviados quando o serviço de email estiver configurado.</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">A gestão de membros e convites está reservada ao titular do workspace e ao Administrador Global.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
