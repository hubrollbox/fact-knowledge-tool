import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { clearPersistedAuthSession, supabase } from '@/integrations/supabase/client';
import { getEmailConfirmationRedirect } from '@/contexts/authRedirect';
import { limparDadosOfflineDoUtilizador } from '@/modules/obras/offline/offlineLifecycle';
import { toast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, nextPath?: string | null) => Promise<{ error: Error | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const offlineCleanupPromises = useRef(new Map<string, Promise<void>>());

  const limparOfflineDoUtilizador = useCallback((userId: string): Promise<void> => {
    const existing = offlineCleanupPromises.current.get(userId);
    if (existing) return existing;

    const cleanup = limparDadosOfflineDoUtilizador(userId)
      .catch((cleanupError) => {
        console.error('Não foi possível limpar todos os dados offline deste utilizador.', cleanupError);
        toast({
          title: 'Limpeza local incompleta',
          description: 'Alguns dados offline podem continuar guardados neste dispositivo. Não utilize outra conta neste navegador até a limpeza ser verificada.',
          variant: 'destructive',
        });
        throw cleanupError;
      })
      .finally(() => {
        offlineCleanupPromises.current.delete(userId);
      });

    offlineCleanupPromises.current.set(userId, cleanup);
    return cleanup;
  }, []);

  useEffect(() => {
    let isMounted = true;
    let authEventVersion = 0;
    let previousUserId: string | null = null;

    // Subscribe first so auth changes cannot be missed while the initial
    // session is being loaded.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventVersion += 1;

      if (!isMounted) return;
      const nextUserId = nextSession?.user?.id ?? null;
      if (previousUserId && previousUserId !== nextUserId) {
        // Also covers account changes and sign-outs initiated in another tab.
        // The explicit signOut path awaits the same in-flight cleanup promise.
        void limparOfflineDoUtilizador(previousUserId).catch(() => undefined);
      }
      previousUserId = nextUserId;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    // A newer auth event takes precedence over this initial snapshot.
    const versionAtRequest = authEventVersion;

    supabase.auth.getSession()
      .then(({ data: { session: initialSession }, error }) => {
        if (!isMounted || authEventVersion !== versionAtRequest) return;

        if (error) {
          setSession(null);
          setUser(null);
        } else {
          previousUserId = initialSession?.user?.id ?? null;
          setSession(initialSession);
          setUser(initialSession?.user ?? null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!isMounted || authEventVersion !== versionAtRequest) return;
        setSession(null);
        setUser(null);
        setLoading(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [limparOfflineDoUtilizador]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error };
  };

  const signUp = async (email: string, password: string, nextPath?: string | null) => {
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: getEmailConfirmationRedirect(window.location.origin, nextPath) },
    });
    return { error };
  };

  const requestPasswordReset = async (email: string) => {
    const redirectTo = new URL('/redefinir-palavra-passe', window.location.origin).toString();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    return { error };
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error };
  };

  const signOut = async () => {
    const userIdAtLogout = user?.id;
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });

      // A failed Auth API request must not leave the current account cached in
      // the browser. The user needs to be able to switch accounts immediately.
      if (error) {
        console.warn('Logout remoto falhou; a sessão local será removida.', error);
        await clearPersistedAuthSession();
      }
    } catch (error) {
      console.warn('Logout remoto lançou um erro; a sessão local será removida.', error);
      await clearPersistedAuthSession();
    } finally {
      if (userIdAtLogout) {
        try {
          await limparOfflineDoUtilizador(userIdAtLogout);
        } catch {
          // The shared cleanup helper has already notified the user.
        }
      }

      // Keep the UI correct even if the storage event is delayed by a Preview
      // auth broker or is not delivered after a failed request.
      setSession(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, requestPasswordReset, updatePassword, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
