import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Copy, ExternalLink, ShieldCheck, XCircle } from 'lucide-react';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function PortalAccessManagement() {
  const { workspace, isLoading: workspaceLoading } = useModuloActivo();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokeReason, setRevokeReason] = useState('Convite cancelado pelo responsável');
  const [revokingTarget, setRevokingTarget] = useState<string | null>(null);
  const memberships = useQuery({
    queryKey: ['fkt-portal-active-memberships', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_portal_list_memberships', { _workspace_id: workspace!.id });
      if (error) throw error;
      return data ?? [];
    },
  });
  const invitations = useQuery({
    queryKey: ['fkt-portal-invitations', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_portal_list_invitations', { _workspace_id: workspace!.id });
      if (error) throw error;
      return data ?? [];
    },
  });
  const accessEvents = useQuery({
    queryKey: ['fkt-portal-access-events', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_portal_list_access_events', {
        _workspace_id: workspace!.id,
        _limit: 100,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const createInvitation = async () => {
    if (!workspace?.id || !email.trim()) return;
    setSubmitting(true);
    setError(null);
    setInviteUrl(null);
    setCopied(false);
    try {
      const { data, error: inviteError } = await supabase.rpc('create_fkt_portal_invitation', {
        _workspace_id: workspace.id,
        _email: email.trim(),
      });
      if (inviteError) throw inviteError;
      const result = data as { token?: string; expires_at?: string } | null;
      if (!result?.token) throw new Error('O convite foi criado, mas não foi possível obter a ligação de utilização única.');
      const url = new URL('/portal/convite/aceitar', window.location.origin);
      url.searchParams.set('token', result.token);
      setInviteUrl(url.toString());
      setExpiresAt(result.expires_at ?? null);
      setEmail('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fkt-portal-invitations', workspace.id] }),
        queryClient.invalidateQueries({ queryKey: ['fkt-portal-active-memberships', workspace.id] }),
      ]);
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : 'Não foi possível criar o convite.');
    } finally {
      setSubmitting(false);
    }
  };

  const revokeInvitation = async (invitationId: string) => {
    if (revokingTarget || revokeReason.trim().length < 3) {
      if (revokeReason.trim().length < 3) setError('Indique um motivo com pelo menos 3 caracteres.');
      return;
    }
    setRevokingTarget(`invitation:${invitationId}`);
    setError(null);
    try {
      const { error: revokeError } = await supabase.rpc('fkt_portal_revoke_invitation', {
        _invitation_id: invitationId,
        _reason: revokeReason.trim(),
      });
      if (revokeError) throw revokeError;
      await queryClient.invalidateQueries({ queryKey: ['fkt-portal-invitations', workspace?.id] });
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : 'Não foi possível revogar o convite.');
    } finally {
      setRevokingTarget(null);
    }
  };

  const revokeMembership = async (userId: string) => {
    if (revokingTarget || !workspace?.id || revokeReason.trim().length < 3) {
      if (revokeReason.trim().length < 3) setError('Indique um motivo com pelo menos 3 caracteres.');
      return;
    }
    setRevokingTarget(`membership:${userId}`);
    setError(null);
    try {
      const { error: revokeError } = await supabase.rpc('revoke_fkt_portal_membership', {
        _workspace_id: workspace.id,
        _user_id: userId,
        _reason: revokeReason.trim(),
      });
      if (revokeError) throw revokeError;
      await queryClient.invalidateQueries({ queryKey: ['fkt-portal-active-memberships', workspace.id] });
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : 'Não foi possível revogar o acesso externo.');
    } finally {
      setRevokingTarget(null);
    }
  };

  const copyInvitation = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setError('Não foi possível copiar automaticamente. Seleccione e copie a ligação apresentada.');
    }
  };

  if (workspaceLoading) return <p role="status" className="text-sm text-muted-foreground">A carregar o workspace…</p>;
  if (!workspace?.id) return <p role="alert" className="text-sm text-destructive">Não foi possível identificar o workspace activo.</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">FKT Portal</h1>
        <p className="text-sm text-muted-foreground">Convide pessoas externas e, depois, atribua-lhes contextos e permissões específicos dos módulos.</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">Convidar utilizador externo</CardTitle>
          </div>
          <CardDescription>
            O convite cria uma identidade de portal separada da equipa interna. Não concede acesso a viaturas, documentos ou operações de módulo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="portal-invite-email">Endereço de email</Label>
            <Input
              id="portal-invite-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="motorista@exemplo.pt"
            />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button onClick={createInvitation} disabled={submitting || !email.trim()}>
            {submitting ? 'A criar convite…' : 'Criar ligação de convite'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Utilizadores externos activos</CardTitle>
          <CardDescription>Revogar a relação bloqueia os contextos externos da organização, sem eliminar o histórico.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {memberships.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar utilizadores externos…</p>
          ) : memberships.error ? (
            <div className="space-y-2"><p role="alert" className="text-sm text-destructive">Não foi possível carregar os utilizadores externos.</p><Button size="sm" variant="outline" onClick={() => void memberships.refetch()}>Tentar novamente</Button></div>
          ) : memberships.data?.length ? memberships.data.map((member) => (
            <div key={member.user_id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="break-all font-medium">{member.email}</p>
                <p className="text-xs text-muted-foreground">Acesso aceite em {new Date(member.accepted_at).toLocaleString('pt-PT')}</p>
              </div>
              <Button variant="outline" size="sm" className="shrink-0 text-destructive hover:text-destructive" onClick={() => void revokeMembership(member.user_id)} disabled={Boolean(revokingTarget) || revokeReason.trim().length < 3}>
                <XCircle className="mr-2 h-4 w-4" />{revokingTarget === `membership:${member.user_id}` ? "A revogar…" : "Revogar acesso"}
              </Button>
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">Ainda não existem utilizadores externos activos.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Convites e acessos externos</CardTitle>
          <CardDescription>Consulte o estado dos convites. As ligações só são apresentadas no momento da criação; um convite pendente pode ser revogado.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="max-w-md space-y-2">
            <Label htmlFor="portal-invite-reason">Motivo de revogação</Label>
            <Input id="portal-invite-reason" value={revokeReason} onChange={(event) => setRevokeReason(event.target.value)} maxLength={1000} />
          </div>
          {invitations.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar convites…</p>
          ) : invitations.error ? (
            <div className="space-y-2"><p role="alert" className="text-sm text-destructive">Não foi possível carregar os convites.</p><Button size="sm" variant="outline" onClick={() => void invitations.refetch()}>Tentar novamente</Button></div>
          ) : invitations.data?.length ? invitations.data.map((invitation) => (
            <div key={invitation.invitation_id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="font-medium break-all">{invitation.email}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={invitation.status === 'pending' ? 'default' : 'secondary'}>
                    {invitation.status === 'pending' ? 'Pendente' : invitation.status === 'accepted' ? 'Aceite' : invitation.status === 'revoked' ? 'Revogado' : 'Expirado'}
                  </Badge>
                  <span className="text-xs text-muted-foreground">Expira: {new Date(invitation.expires_at).toLocaleString('pt-PT')}</span>
                </div>
              </div>
              {invitation.status === 'pending' && new Date(invitation.expires_at).getTime() > Date.now() && (
                <Button variant="outline" size="sm" className="shrink-0 text-destructive hover:text-destructive" onClick={() => void revokeInvitation(invitation.invitation_id)} disabled={Boolean(revokingTarget) || revokeReason.trim().length < 3}>
                  <XCircle className="mr-2 h-4 w-4" />{revokingTarget === `invitation:${invitation.invitation_id}` ? "A revogar…" : "Revogar convite"}
                </Button>
              )}
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">Ainda não existem convites para esta organização.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico de acessos do Portal</CardTitle>
          <CardDescription>Registo cronológico de convites, relações externas e concessões de acesso às viaturas. O histórico é apenas de consulta.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {accessEvents.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar histórico…</p>
          ) : accessEvents.error ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-destructive">Não foi possível carregar o histórico de acessos.</p>
              <Button size="sm" variant="outline" onClick={() => void accessEvents.refetch()}>Tentar novamente</Button>
            </div>
          ) : accessEvents.data?.length ? accessEvents.data.map((event) => (
            <div key={event.event_id} className="flex flex-col gap-1 border-b pb-3 last:border-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{({
                  invitation_created: 'Convite criado',
                  invitation_accepted: 'Convite aceite',
                  invitation_revoked: 'Convite revogado',
                  invitation_expired: 'Convite expirado',
                  membership_reactivated: 'Acesso reactivado',
                  membership_revoked: 'Acesso revogado',
                  access_granted: 'Acesso à viatura concedido',
                  access_reactivated: 'Acesso à viatura reactivado',
                  access_revoked: 'Acesso à viatura revogado',
                } as Record<string, string>)[event.event_type] ?? 'Alteração de acesso'}</p>
                <span className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString('pt-PT')}</span>
              </div>
              {event.email && <p className="text-sm text-muted-foreground">{event.email}</p>}
              {event.actor_email && <p className="text-xs text-muted-foreground">Por {event.actor_email}</p>}
              {event.reason && <p className="text-xs text-muted-foreground">Motivo: {event.reason}</p>}
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">Ainda não existem alterações de acesso registadas.</p>
          )}
        </CardContent>
      </Card>

      {inviteUrl && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ligação criada</CardTitle>
            <CardDescription>
              Partilhe esta ligação apenas com o destinatário. É de utilização única e expira
              {expiresAt ? ` em ${new Date(expiresAt).toLocaleString('pt-PT')}` : ' dentro do prazo definido'}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="break-all rounded-md border bg-muted/40 p-3 text-sm">{inviteUrl}</div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={copyInvitation} variant="outline">
                <Copy className="mr-2 h-4 w-4" />{copied ? 'Ligação copiada' : 'Copiar ligação'}
              </Button>
              <Button asChild variant="ghost">
                <a href={inviteUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />Abrir convite
                </a>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">O FKT não envia email nesta etapa. A ligação não volta a ser apresentada depois de sair desta página.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
