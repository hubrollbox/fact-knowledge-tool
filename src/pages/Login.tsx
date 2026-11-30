import { PublicHeader } from '@/components/layout/PublicHeader';
import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getSafeAuthNextPath } from '@/contexts/authRedirect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Footer } from '@/components/layout/Footer';
function formatAuthError(message: string) {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Email ou palavra-passe inválidos.';
  }

  if (normalized.includes('password') && (normalized.includes('leaked') || normalized.includes('pwned') || normalized.includes('compromised'))) {
    return 'Esta palavra-passe foi identificada como comprometida. Escolha outra palavra-passe.';
  }

  if (normalized.includes('email not confirmed')) {
    return 'A conta ainda não foi confirmada. Verifique o seu email.';
  }

  return message;
}

export default function Login() {
  const [searchParams] = useSearchParams();
  const requestedNext = searchParams.get('next');
  const nextPath = requestedNext ? getSafeAuthNextPath(requestedNext) : null;
  const { user, signIn, signUp, requestPasswordReset, loading } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>(searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to={nextPath ?? '/dashboard'} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    if (mode === 'login') {
      const { error } = await signIn(email, password);
      if (error) setError(formatAuthError(error.message));
    } else if (mode === 'register') {
      const { error } = await signUp(email, password, nextPath);
      if (error) setError(formatAuthError(error.message));
      else setSuccess('Conta criada! Verifique o seu email para confirmar o registo.');
    } else {
      const { error } = await requestPasswordReset(email);
      if (error) setError(formatAuthError(error.message));
      else setSuccess('Se existir uma conta associada a este email, receberá instruções para redefinir a palavra-passe.');
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary mb-4">
              <Layers className="h-7 w-7 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">FKT</h1>
            <p className="text-sm text-muted-foreground mt-1">Factual Knowledge Tool</p>
          </div>

          <Card className="border-border shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">{mode === 'login' ? 'Entrar' : mode === 'register' ? 'Criar conta' : 'Recuperar palavra-passe'}</CardTitle>
              <CardDescription>
                {mode === 'login'
                  ? 'Entre para aceder ao seu workspace FKT.'
                  : mode === 'register'
                    ? 'Crie uma conta para configurar o seu workspace e escolher um módulo disponível.'
                    : 'Indique o email da sua conta para receber uma ligação de redefinição.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="email@exemplo.pt"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
                {mode !== 'recover' && <div className="space-y-2">
                  <Label htmlFor="password">Palavra-passe</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  />
                </div>}

                {error && (
                  <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
                    {error}
                  </p>
                )}
                {success && (
                  <p className="text-sm text-foreground bg-muted px-3 py-2 rounded-md">
                    {success}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'A processar...' : mode === 'login' ? 'Entrar' : mode === 'register' ? 'Criar conta' : 'Enviar ligação'}
                </Button>
              </form>

              <div className="mt-4 flex flex-col items-center gap-1">
                {mode === 'login' && <Button variant="link" type="button" onClick={() => { setMode('recover'); setError(null); setSuccess(null); }} className="text-sm text-muted-foreground">Esqueceu-se da palavra-passe?</Button>}
                <Button variant="link"
                  type="button"
                  onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null); setSuccess(null); }}
                  className="text-sm text-muted-foreground hover:text-foreground underline-offset-2 hover:underline transition-colors"
                >
                  {mode === 'login' ? 'Não tem conta? Registe-se' : 'Voltar ao início de sessão'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <Footer />
    </div>
  );
}
