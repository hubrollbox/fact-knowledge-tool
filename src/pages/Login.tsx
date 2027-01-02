import { PublicHeader } from '@/components/layout/PublicHeader';
import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CarFront, Layers, LayoutDashboard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { getSafeAuthNextPath } from '@/contexts/authRedirect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Footer } from '@/components/layout/Footer';
import { CURRENT_TERMS_VERSION } from '@/constants/terms';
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

  if (/failed to fetch|networkerror|load failed|fetch failed|network request failed|timeout/i.test(normalized)) {
    return 'Não foi possível contactar o serviço de autenticação. Verifique a ligação à Internet e tente novamente.';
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
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to={nextPath ?? '/dashboard'} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (mode === 'register' && !termsAccepted) {
      setError('Tem de ler e aceitar os Termos e Condições para criar uma conta.');
      return;
    }
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password);
        if (error) setError(formatAuthError(error.message));
      } else if (mode === 'register') {
        const { error } = await signUp(email, password, nextPath, CURRENT_TERMS_VERSION);
        if (error) setError(formatAuthError(error.message));
        else setSuccess('Conta criada. Verifique o seu email para confirmar o registo. Depois da confirmação, pode iniciar sessão e configurar o FKT Core.');
      } else {
        const { error } = await requestPasswordReset(email);
        if (error) setError(formatAuthError(error.message));
        else setSuccess('Se existir uma conta associada a este email, receberá instruções para redefinir a palavra-passe.');
      }
    } catch (authError) {
      const message = authError instanceof Error
        ? authError.message
        : 'Não foi possível concluir a operação. Verifique a ligação e tente novamente.';
      setError(formatAuthError(message));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PublicHeader />
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className={`w-full ${requestedNext ? "max-w-sm" : "max-w-3xl"}`}>
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary mb-4">
              <Layers className="h-7 w-7 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">FKT</h1>
            <p className="text-sm text-muted-foreground mt-1">Gestão técnica com evidência</p>
          </div>

          {!requestedNext ? (
            <div className="grid gap-5 md:grid-cols-2">
              <Card className="border-border shadow-sm">
                <CardHeader className="space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><CarFront className="h-6 w-6" /></div>
                  <CardTitle className="text-xl">FKT Portal</CardTitle>
                  <CardDescription className="leading-relaxed">
                    Acesso destinado a utilizadores externos convidados por uma organização. Consulte apenas as informações, tarefas e operações que lhe foram autorizadas.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button asChild className="w-full">
                    <Link to="/login?next=%2Fportal">Aceder ao FKT Portal <ArrowRight className="ml-2 h-4 w-4" /></Link>
                  </Button>
                  <p className="mt-3 text-xs text-muted-foreground">Necessita de convite ou de acesso concedido pela organização.</p>
                </CardContent>
              </Card>
              <Card className="border-border shadow-sm">
                <CardHeader className="space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><LayoutDashboard className="h-6 w-6" /></div>
                  <CardTitle className="text-xl">Plataforma FKT</CardTitle>
                  <CardDescription className="leading-relaxed">
                    Acesso para os utilizadores que gerem a actividade da organização: Core, módulos, operações, documentos, processos e evidências.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button asChild className="w-full" variant="outline">
                    <Link to="/login?next=%2Fdashboard">Entrar na Plataforma FKT <ArrowRight className="ml-2 h-4 w-4" /></Link>
                  </Button>
                  <p className="mt-3 text-xs text-muted-foreground">Aceda com a conta FKT associada à sua organização.</p>
                </CardContent>
              </Card>
            </div>
          ) : (
          <Card className="border-border shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">{mode === 'login' ? (nextPath === '/portal' || nextPath?.startsWith('/portal/') ? 'Entrar no FKT Portal' : 'Entrar na Plataforma FKT') : mode === 'register' ? 'Criar conta' : 'Recuperar palavra-passe'}</CardTitle>
              <CardDescription>
                {mode === 'login'
                  ? nextPath === '/portal' || nextPath?.startsWith('/portal/') ? 'Autentique-se para continuar para o FKT Portal. O acesso depende do convite e das permissões concedidas pela organização.' : 'Autentique-se para aceder à Plataforma FKT e às áreas autorizadas da sua organização.'
                  : mode === 'register'
                    ? 'Crie uma conta para configurar o FKT Core. Os módulos especializados dependem da respectiva disponibilidade e autorização.'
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

                {mode === 'register' && (
                  <label htmlFor="terms-accepted" className="flex items-start gap-2 text-sm text-muted-foreground">
                    <input
                      id="terms-accepted"
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={event => setTermsAccepted(event.target.checked)}
                      required
                      className="mt-1 h-4 w-4 rounded border-border"
                    />
                    <span>Li e aceito os <a href="/termos" target="_blank" rel="noreferrer" className="underline text-foreground">Termos e Condições</a>, versão {CURRENT_TERMS_VERSION}.</span>
                  </label>
                )}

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

                <Button type="submit" className="w-full" disabled={submitting || (mode === 'register' && !termsAccepted)}>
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
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
