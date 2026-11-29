import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Loader2, ShieldCheck, Users, History, LogOut } from 'lucide-react';

type GlobalAdmin = { user_id: string; email: string; created_at: string; created_by: string | null; note: string | null };
type AuditEntry = { id: string; actor_email: string; action: string; target_email: string; note: string | null; created_at: string };

export default function GlobalAdminConsole() {
  const { user, loading: authLoading, signOut } = useAuth();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');

  const access = useQuery({
    queryKey: ['global-admin-access', user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_fkt_global_admin');
      if (error) throw error;
      return data === true;
    },
  });

  const admins = useQuery({
    queryKey: ['global-admin-list'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_list');
      if (error) throw error;
      return (data ?? []) as GlobalAdmin[];
    },
  });

  const audit = useQuery({
    queryKey: ['global-admin-audit'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_audit_list');
      if (error) throw error;
      return (data ?? []) as AuditEntry[];
    },
  });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['global-admin-list'] }),
      qc.invalidateQueries({ queryKey: ['global-admin-audit'] }),
    ]);
  };

  const addAdmin = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('fkt_global_admin_add', { _email: email.trim(), _note: note.trim() || null });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success('Administrador Global adicionado.'); setEmail(''); setNote(''); await refresh(); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível adicionar o administrador.'),
  });

  const removeAdmin = useMutation({
    mutationFn: async (targetEmail: string) => {
      const { error } = await supabase.rpc('fkt_global_admin_remove', { _email: targetEmail, _note: 'Remoção pela consola global' });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success('Administrador Global removido.'); await refresh(); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível remover o administrador.'),
  });

  const isCurrentAdmin = useMemo(() => admins.data?.some(a => a.user_id === user?.id) ?? false, [admins.data, user?.id]);

  if (authLoading || (user && access.isLoading)) {
    return <main className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (access.isError || access.data !== true) return <Navigate to="/" replace />;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3"><ShieldCheck className="h-7 w-7" /><div><h1 className="text-xl font-semibold">Administração Global FKT</h1><p className="text-sm text-muted-foreground">Consola da plataforma — acesso restrito</p></div></div>
          <Button variant="outline" onClick={async () => { await signOut(); }}><LogOut className="mr-2 h-4 w-4" />Terminar sessão</Button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Administradores Globais</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <form className="grid gap-3 md:grid-cols-[1fr_1fr_auto]" onSubmit={e => { e.preventDefault(); addAdmin.mutate(); }}>
              <Input type="email" required maxLength={254} placeholder="Email de uma conta FKT existente" value={email} onChange={e => setEmail(e.target.value)} />
              <Input maxLength={500} placeholder="Nota (opcional)" value={note} onChange={e => setNote(e.target.value)} />
              <Button type="submit" disabled={addAdmin.isPending || !email.trim()}>{addAdmin.isPending ? 'A adicionar…' : 'Adicionar administrador'}</Button>
            </form>
            <p className="text-xs text-muted-foreground">Só é possível promover contas que já existam no FKT. A remoção do último administrador é impedida no servidor.</p>
            {admins.isLoading ? <p className="text-sm text-muted-foreground">A carregar administradores…</p> : admins.error ? <p className="text-sm text-destructive">Não foi possível carregar a lista.</p> : (
              <div className="divide-y rounded-md border">
                {(admins.data ?? []).map(admin => <div key={admin.user_id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-medium">{admin.email}{admin.user_id === user.id ? ' (conta actual)' : ''}</p><p className="text-xs text-muted-foreground">Desde {new Date(admin.created_at).toLocaleString('pt-PT')}{admin.note ? ' · ' + admin.note : ''}</p></div>
                  <Button size="sm" variant="destructive" disabled={removeAdmin.isPending || (admins.data?.length ?? 0) <= 1 || admin.user_id === user.id} onClick={() => { if (window.confirm('Remover ' + admin.email + ' da administração global?')) removeAdmin.mutate(admin.email); }}>Remover</Button>
                </div>)}
                {admins.data?.length === 0 && <p className="p-3 text-sm text-muted-foreground">Não existem administradores registados.</p>}
              </div>
            )}
            {isCurrentAdmin && <p className="text-xs text-muted-foreground">Sessão autenticada como Administrador Global.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Histórico administrativo</CardTitle></CardHeader>
          <CardContent>
            {audit.isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico…</p> : audit.error ? <p className="text-sm text-destructive">Não foi possível carregar o histórico.</p> : (audit.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem operações registadas.</p> : (
              <div className="space-y-3">{audit.data?.map(entry => <div key={entry.id} className="border-b pb-3 text-sm last:border-0"><p className="font-medium">{entry.action === 'admin_added' ? 'Administrador adicionado' : 'Administrador removido'}: {entry.target_email}</p><p className="text-muted-foreground">Por {entry.actor_email} · {new Date(entry.created_at).toLocaleString('pt-PT')}</p>{entry.note && <p className="text-muted-foreground">{entry.note}</p>}</div>)}</div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">São apresentadas as 100 operações mais recentes de gestão de administradores. O histórico é append-only para os papéis da aplicação.</p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
