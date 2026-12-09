import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { setSelectedWorkspaceId } from '@/hooks/workspaceSelection';

export default function AceitarConviteWorkspace() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { user, session, loading } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAccept = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const { data, error: functionError } = await supabase.functions.invoke('core-workspace-invitations', {
        body: { action: 'accept', token },
      });
      if (functionError) throw functionError;
      if (data?.error) throw new Error(data.error);
      if (!user?.id || typeof data?.workspace_id !== 'string' || !data.workspace_id) {
        throw new Error('O convite foi aceite, mas não foi possível identificar o workspace associado.');
      }
      setSelectedWorkspaceId(user.id, data.workspace_id);
      setAccepted(true);
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : 'Não foi possível aceitar o convite.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">A validar sessão…</div>;
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return <Navigate to="/login" replace />;
  }

  const next = `/convite/aceitar?token=${encodeURIComponent(token)}`;
  if (!user || !session) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <PublicHeader />
        <main className="flex-1 flex items-center justify-center px-4 py-8">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Convite para um workspace FKT</CardTitle>
              <CardDescription>Inicie sessão ou crie uma conta com o endereço de email que recebeu o convite.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button asChild className="w-full"><Link to={`/login?next=${encodeURIComponent(next)}`}>Entrar ou criar conta</Link></Button>
              <p className="text-xs text-muted-foreground">O convite só pode ser aceite pela conta cujo email corresponde exactamente ao endereço convidado.</p>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-2"><MailCheck className="h-5 w-5" /><CardTitle>{accepted ? 'Convite aceite' : 'Aceitar convite'}</CardTitle></div>
            <CardDescription>{accepted ? 'A sua conta foi associada ao workspace.' : 'Confirme que pretende integrar o workspace associado a este convite.'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {accepted ? (
              <>
                <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-primary" />Acesso concedido com sucesso.</p>
                <Button asChild className="w-full"><Link to="/dashboard">Ir para o dashboard</Link></Button>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Sessão iniciada como <strong className="break-all">{user.email}</strong>. A aceitação exige um endereço de email verificado que corresponda ao convite.</p>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button className="w-full" onClick={handleAccept} disabled={submitting}>{submitting ? 'A validar convite…' : 'Aceitar convite'}</Button>
              </>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
