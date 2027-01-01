import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PortalAcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const token = searchParams.get('token') ?? '';
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAccept = async () => {
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
      setError('A ligação de convite é inválida.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { data, error: acceptError } = await supabase.rpc('accept_fkt_portal_invitation', {
        _token: token,
      });
      if (acceptError) throw acceptError;
      const result = data as { accepted?: boolean; expired?: boolean } | null;
      if (result?.accepted !== true) {
        throw new Error(result?.expired ? 'Este convite expirou.' : 'Não foi possível aceitar este convite.');
      }
      window.history.replaceState({}, document.title, '/portal/convite/aceitar');
      setAccepted(true);
      window.setTimeout(() => navigate('/portal', { replace: true }), 900);
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : 'Não foi possível aceitar o convite.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return (
      <PortalInviteFrame>
        <CardTitle>Ligação inválida</CardTitle>
        <CardDescription>O convite não contém um token válido.</CardDescription>
        <Button asChild className="w-full"><Link to="/portal">Ir para o portal</Link></Button>
      </PortalInviteFrame>
    );
  }

  return (
    <PortalInviteFrame>
      <div className="flex items-center gap-2">
        {accepted ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <ShieldCheck className="h-5 w-5" />}
        <CardTitle>{accepted ? 'Convite aceite' : 'Aceitar convite do FKT Portal'}</CardTitle>
      </div>
      <CardDescription>
        {accepted
          ? 'A relação externa foi activada. A abrir o portal…'
          : 'O acesso será associado à conta autenticada e ao endereço de email confirmado.'}
      </CardDescription>
      <CardContent className="space-y-3 px-0 pb-0">
        <p className="text-sm text-muted-foreground">Sessão iniciada como <strong className="break-all">{user?.email}</strong>.</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!accepted && (
          <Button className="w-full" onClick={handleAccept} disabled={submitting}>
            {submitting ? 'A validar convite…' : 'Aceitar convite'}
          </Button>
        )}
      </CardContent>
    </PortalInviteFrame>
  );
}

function PortalInviteFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3">
          <p className="text-sm font-semibold">FKT Portal</p>
          {children}
        </CardHeader>
      </Card>
    </main>
  );
}
