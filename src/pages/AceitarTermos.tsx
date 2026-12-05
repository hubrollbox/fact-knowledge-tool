import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { supabase } from '@/integrations/supabase/client';
import { CURRENT_TERMS_VERSION } from '@/constants/terms';
import { useAuth } from '@/contexts/AuthContext';

export default function AceitarTermos() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestedNext = searchParams.get('next');
  const nextPath = requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//') && !requestedNext.includes('\\')
    ? requestedNext
    : '/configuracao-inicial';

  const handleAccept = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!accepted || saving) return;
    if (!user) {
      setError('A sessão expirou. Inicie sessão novamente para registar a aceitação.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error: acceptanceError } = await supabase.rpc('accept_current_terms', {
      _terms_version: CURRENT_TERMS_VERSION,
    });
    if (acceptanceError) {
      setError('Não foi possível registar a aceitação. Tente novamente mais tarde.');
      setSaving(false);
      return;
    }

    // The guard can still hold the pre-acceptance false result in React Query.
    // Update its exact cache key only after the server confirms the record.
    queryClient.setQueryData(
      ['terms-acceptance', user.id, CURRENT_TERMS_VERSION],
      true,
    );
    navigate(nextPath, { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <CardTitle>Actualização dos Termos e Condições</CardTitle>
            <CardDescription>Para continuar a utilizar o FKT, é necessário confirmar a aceitação da versão actual dos Termos.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAccept} className="space-y-5">
              <p className="text-sm text-muted-foreground">Versão {CURRENT_TERMS_VERSION}. A aceitação ficará registada com a data e hora do servidor.</p>
              <label htmlFor="accept-current-terms" className="flex items-start gap-3 text-sm">
                <input
                  id="accept-current-terms"
                  type="checkbox"
                  checked={accepted}
                  onChange={event => setAccepted(event.target.checked)}
                  required
                  className="mt-1 h-4 w-4 rounded border-border"
                />
                <span>Li e aceito os <a href="/termos" target="_blank" rel="noreferrer" className="underline">Termos e Condições</a>.</span>
              </label>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={!accepted || saving}>
                {saving ? 'A registar…' : 'Aceitar e continuar'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
