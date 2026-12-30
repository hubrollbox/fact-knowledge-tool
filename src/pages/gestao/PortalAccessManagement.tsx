import { useState } from 'react';
import { Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function PortalAccessManagement() {
  const { workspace, isLoading: workspaceLoading } = useModuloActivo();
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : 'Não foi possível criar o convite.');
    } finally {
      setSubmitting(false);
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
        <p className="text-sm text-muted-foreground">Convide pessoas externas para, mais tarde, lhes atribuir contextos e permissões específicos dos módulos.</p>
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
