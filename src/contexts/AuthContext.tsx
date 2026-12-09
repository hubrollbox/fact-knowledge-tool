import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { clearPersistedAuthSession, supabase } from '@/integrations/supabase/client';
import { getEmailConfirmationRedirect } from '@/contexts/authRedirect';
import { contarOperacoesPendentesDoUtilizador, limparCacheOfflineDoUtilizador } from '@/modules/obras/offline/offlineLifecycle';
import { toast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, nextPath: string | null | undefined, termsVersion: string) => Promise<{ error: Error | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  const offlineCleanupPromises = useRef(new Map<string, Promise<void>>());

  const limparCacheDoUtilizador = useCallback((userId: string): Promise<void> => {
    const existing = offlineCleanupPromises.current.get(userId);
    if (existing) return existing;

    const cleanup = limparCacheOfflineDoUtilizador(userId)
      .catch((cleanupError) => {
        console.error('offline_user_cache_cleanup_failed');
        toast({
          title: 'Limpeza da cache incompleta',
          description: 'A cache local não pôde ser totalmente limpa. As operações ainda não sincronizadas foram preservadas.',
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
        // Server query results belong to the previous identity; never reuse them
        // after an account switch. Works offline data lives in its separate store.
        queryClient.clear();
        // An Auth event can arrive after another tab has already changed the
        // session. Preserve pending work; only discard read caches here.
        const previousId = previousUserId;
        void (async () => {
          try {
            const pending = await contarOperacoesPendentesDoUtilizador(previousId);
            await limparCacheDoUtilizador(previousId);
            if (pending > 0) {
              toast({
                title: 'Alterações offline preservadas',
                description: `A conta anterior tem ${pending} operação(ões) por sincronizar. Volte a entrar nessa conta no mesmo navegador para as recuperar ou resolva-as antes de apagar os dados locais.`,
                variant: 'destructive',
              });
            }
          } catch (cleanupError) {
            console.error('offline_queue_check_after_account_change_failed');
            toast({
              title: 'Dados offline preservados',
              description: 'Não foi possível confirmar a limpeza da cache. A fila de trabalho da conta anterior não foi eliminada.',
              variant: 'destructive',
            });
          }
        })();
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
  }, [limparCacheDoUtilizador, queryClient]);

  const signIn = async (email: string, password: string) => {
    if (user?.id) {
      try {
        const pending = await contarOperacoesPendentesDoUtilizador(user.id);
        if (pending > 0) {
          return { error: new Error('Existem alterações Works por sincronizar. Sincronize-as ou descarte-as explicitamente antes de mudar de conta.') };
        }
      } catch {
        return { error: new Error('Não foi possível confirmar se existem alterações Works por sincronizar. A mudança de conta foi bloqueada por segurança.') };
      }
    }

    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error };
  };

  const signUp = async (email: string, password: string, nextPath: string | null | undefined, termsVersion: string) => {
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { terms_version: termsVersion, terms_accepted: true, fkt_signup_flow: true },
        emailRedirectTo: getEmailConfirmationRedirect(window.location.origin, nextPath),
      },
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

  const signOut = async (): Promise<boolean> => {
    const userIdAtLogout = user?.id;

    if (userIdAtLogout) {
      try {
        const pending = await contarOperacoesPendentesDoUtilizador(userIdAtLogout);
        if (pending > 0) {
          toast({
            title: 'Existem alterações por sincronizar',
            description: `A fila Works contém ${pending} operação(ões) pendentes. Sincronize-as ou descarte-as explicitamente na área Works antes de terminar sessão.`,
            variant: 'destructive',
          });
          return false;
        }
      } catch (error) {
        console.error('offline_queue_check_before_logout_failed');
        toast({
          title: 'Logout bloqueado por segurança',
          description: 'Não foi possível confirmar se existem alterações offline pendentes. Tente novamente depois de verificar a sincronização.',
          variant: 'destructive',
        });
        return false;
      }
    }

    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });

      if (error) {
        console.warn('remote_logout_failed_local_session_will_be_cleared');
        await clearPersistedAuthSession();
      }
    } catch (error) {
      console.warn('remote_logout_threw_local_session_will_be_cleared');
      await clearPersistedAuthSession();
    } finally {
      if (userIdAtLogout) {
        try {
          await limparCacheDoUtilizador(userIdAtLogout);
        } catch {
          // The cache cleanup helper has already notified the user.
        }
      }

      queryClient.clear();
      setSession(null);
      setUser(null);
    }

    return true;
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
