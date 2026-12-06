import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Loader2, ShieldCheck, Users, History, LogOut, Copy } from 'lucide-react';

type GlobalAdmin = { user_id: string; email: string; created_at: string; created_by: string | null; note: string | null };
type AuditEntry = { id: string; actor_email: string; action: string; target_email: string; note: string | null; created_at: string };
type VatRate = { id: string; pais: string; regiao: string; codigo: string; designacao: string; taxa: number; vigente_desde: string; vigente_ate: string | null; activa: boolean; created_at: string };
type VatRateAudit = { id: string; taxa_id: string; actor_user_id: string | null; actor_email: string; action: 'created' | 'activated' | 'deactivated'; previous_data: unknown; new_data: unknown; created_at: string };
type AdminModuleSlug = 'juridico' | 'canil' | 'obras' | 'inspect' | 'perito';
type AdminModuleWorkspace = { workspace_id: string; workspace_name: string | null; owner_email: string | null; module_active: boolean; activated_at: string | null; activated_by_email: string | null };
type DemoCredential = { email: string; role: string; password: string };

export default function GlobalAdminConsole() {
  const { user, loading: authLoading, signOut } = useAuth();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [adminModule, setAdminModule] = useState<AdminModuleSlug>('obras');
  const [activationNote, setActivationNote] = useState('');
  const [vatPais, setVatPais] = useState('PT');
  const [vatRegiao, setVatRegiao] = useState('');
  const [vatCodigo, setVatCodigo] = useState('');
  const [vatDesignacao, setVatDesignacao] = useState('');
  const [vatTaxa, setVatTaxa] = useState('');
  const [vatInicio, setVatInicio] = useState('');
  const [vatFim, setVatFim] = useState('');
  const [demoCredentials, setDemoCredentials] = useState<DemoCredential[] | null>(null);
  const [demoProvisionError, setDemoProvisionError] = useState('');
  const [demoProvisioning, setDemoProvisioning] = useState(false);
  const demoProvisionStarted = useRef(false);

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

  // Prepare the isolated demo accounts automatically for an authenticated Global Admin.
  // No navigation item or manual provisioning action is exposed.
  useEffect(() => {
    if (access.data !== true || demoProvisionStarted.current) return;
    demoProvisionStarted.current = true;
    setDemoProvisioning(true);
    void (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('provision-fkt-demo-users', { body: {} });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        if (!Array.isArray(data?.credentials) || data.credentials.length !== 4) {
          throw new Error('A preparação não devolveu as quatro contas Demo.');
        }
        setDemoCredentials(data.credentials as DemoCredential[]);
      } catch (error) {
        setDemoProvisionError(error instanceof Error ? error.message : 'Não foi possível preparar as contas Demo.');
      } finally {
        setDemoProvisioning(false);
      }
    })();
  }, [access.data]);

  const copyDemoCredentials = async () => {
    if (!demoCredentials) return;
    const value = demoCredentials.map((item) => `${item.role}\t${item.email}\t${item.password}`).join('\n');
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Credenciais Demo copiadas.');
    } catch {
      toast.error('Não foi possível copiar as credenciais neste dispositivo.');
    }
  };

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

  const vatRates = useQuery({
    queryKey: ['global-admin-vat-rates'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('obras_taxas_iva')
        .select('id, pais, regiao, codigo, designacao, taxa, vigente_desde, vigente_ate, activa, created_at')
        .order('pais', { ascending: true })
        .order('regiao', { ascending: true })
        .order('vigente_desde', { ascending: false });
      if (error) throw error;
      return (data ?? []) as VatRate[];
    },
  });

  const vatAudit = useQuery({
    queryKey: ['global-admin-vat-audit'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('obras_taxas_iva_audit')
        .select('id, taxa_id, actor_user_id, actor_email, action, previous_data, new_data, created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as VatRateAudit[];
    },
  });

  const overview = useQuery({
    queryKey: ['global-admin-overview'],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_overview');
      if (error) throw error;
      return data as unknown as {
        users: { user_id: string; email: string | null; created_at: string; last_sign_in_at: string | null; is_global_admin: boolean; workspace_count: number }[];
        workspaces: { workspace_id: string; name: string | null; module: string; owner_user_id: string; owner_email: string | null; created_at: string; member_count: number }[];
      };
    },
  });

  const moduleWorkspaces = useQuery({
    queryKey: ['global-admin-module-workspaces', adminModule],
    enabled: access.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_module_workspaces', {
        _module_slug: adminModule,
      });
      if (error) throw error;
      return (data ?? []) as AdminModuleWorkspace[];
    },
  });

  const activateModule = useMutation({
    mutationFn: async ({ workspaceId, note }: { workspaceId: string; note: string | null }) => {
      const { error } = await supabase.rpc('fkt_global_admin_activate_module', {
        _workspace_id: workspaceId,
        _module_slug: adminModule,
        _note: note,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Módulo activado no workspace.');
      setActivationNote('');
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['global-admin-module-workspaces'] }),
        qc.invalidateQueries({ queryKey: ['global-admin-overview'] }),
        qc.invalidateQueries({ queryKey: ['workspace-modules'] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível activar o módulo.'),
  });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['global-admin-list'] }),
      qc.invalidateQueries({ queryKey: ['global-admin-audit'] }),
      qc.invalidateQueries({ queryKey: ['global-admin-overview'] }),
      qc.invalidateQueries({ queryKey: ['global-admin-vat-rates'] }),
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

  const addVatRate = useMutation({
    mutationFn: async () => {
      const rate = Number(vatTaxa);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('A taxa tem de estar entre 0 e 100.');
      if (vatFim && vatFim < vatInicio) throw new Error('A data final não pode anteceder a data inicial.');
      const { error } = await supabase.from('obras_taxas_iva').insert({
        pais: vatPais.trim().toUpperCase(),
        regiao: vatRegiao.trim(),
        codigo: vatCodigo.trim(),
        designacao: vatDesignacao.trim(),
        taxa: rate,
        vigente_desde: vatInicio,
        vigente_ate: vatFim || null,
        activa: true,
        created_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Taxa de IVA registada.');
      setVatCodigo(''); setVatDesignacao(''); setVatTaxa(''); setVatRegiao(''); setVatInicio(''); setVatFim('');
      await qc.invalidateQueries({ queryKey: ['global-admin-vat-rates'] });
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar a taxa.'),
  });

  const toggleVatRate = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from('obras_taxas_iva').update({ activa: active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Estado da taxa actualizado.');
      await qc.invalidateQueries({ queryKey: ['global-admin-vat-rates'] });
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível alterar o estado da taxa.'),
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
        {(demoProvisioning || demoProvisionError || demoCredentials) && (
          <Card>
            <CardHeader><CardTitle>Contas de demonstração FKT</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {demoProvisioning && <p className="text-sm text-muted-foreground">A preparar automaticamente as quatro contas Demo…</p>}
              {demoProvisionError && <p role="alert" className="text-sm text-destructive">{demoProvisionError}</p>}
              {demoCredentials && (
                <>
                  <p className="text-sm text-muted-foreground">Contas permanentes do workspace de demonstração. As credenciais são estáveis e visíveis apenas nesta sessão de Administrador Global.</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {demoCredentials.map((item) => (
                      <div key={item.email} className="rounded-md border p-3 space-y-1">
                        <p className="text-sm font-medium capitalize">{item.role}</p>
                        <p className="break-all font-mono text-xs">{item.email}</p>
                        <p className="break-all font-mono text-sm select-all">{item.password}</p>
                      </div>
                    ))}
                  </div>
                  <Button type="button" variant="outline" onClick={copyDemoCredentials}><Copy className="mr-2 h-4 w-4" />Copiar as quatro credenciais</Button>
                </>
              )}
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Visão global — utilizadores e workspaces</CardTitle></CardHeader>
          <CardContent className="space-y-6">
            {overview.isLoading ? <p className="text-sm text-muted-foreground">A carregar visão global…</p> : overview.error ? <p className="text-sm text-destructive">Não foi possível carregar a visão global.</p> : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border p-4"><p className="text-sm text-muted-foreground">Contas registadas</p><p className="text-2xl font-semibold">{overview.data?.users.length ?? 0}</p></div>
                  <div className="rounded-md border p-4"><p className="text-sm text-muted-foreground">Workspaces</p><p className="text-2xl font-semibold">{overview.data?.workspaces.length ?? 0}</p></div>
                </div>
                <section className="space-y-2">
                  <h3 className="font-medium">Utilizadores</h3>
                  <div className="overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-left"><tr><th className="p-3">Conta</th><th className="p-3">Registo</th><th className="p-3">Último acesso</th><th className="p-3">Workspaces</th><th className="p-3">Papel global</th></tr></thead>
                      <tbody className="divide-y">{overview.data?.users.map(u => <tr key={u.user_id}><td className="p-3">{u.email ?? 'Email indisponível'}</td><td className="p-3 whitespace-nowrap">{new Date(u.created_at).toLocaleDateString('pt-PT')}</td><td className="p-3 whitespace-nowrap">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('pt-PT') : 'Nunca'}</td><td className="p-3">{u.workspace_count}</td><td className="p-3">{u.is_global_admin ? 'Administrador Global' : 'Utilizador'}</td></tr>)}</tbody>
                    </table>
                  </div>
                </section>
                <section className="space-y-2">
                  <h3 className="font-medium">Workspaces</h3>
                  <div className="overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-left"><tr><th className="p-3">Workspace</th><th className="p-3">Módulo</th><th className="p-3">Responsável</th><th className="p-3">Membros associados</th><th className="p-3">Criado</th></tr></thead>
                      <tbody className="divide-y">{overview.data?.workspaces.map(w => <tr key={w.workspace_id}><td className="p-3">{w.name || 'Sem nome'}</td><td className="p-3">{w.module}</td><td className="p-3">{w.owner_email ?? 'Conta indisponível'}</td><td className="p-3">{w.member_count}</td><td className="p-3 whitespace-nowrap">{new Date(w.created_at).toLocaleDateString('pt-PT')}</td></tr>)}</tbody>
                    </table>
                  </div>
                </section>
                <p className="text-xs text-muted-foreground">Consulta apenas metadados de contas e workspaces. Não apresenta documentos, processos, ocorrências ou outros dados operacionais dos módulos.</p>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Activação manual de módulos</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">A activação é individual, manual e fica registada no histórico administrativo. Só o Administrador Global pode disponibilizar módulos para demonstração, piloto ou teste.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="admin-module" className="text-sm font-medium">Módulo</label>
                <select id="admin-module" value={adminModule} onChange={e => setAdminModule(e.target.value as AdminModuleSlug)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="obras">FKT Works</option>
                  <option value="inspect">FKT Inspect</option>
                  <option value="perito">FKT Perito</option>
                  <option value="juridico">FKT Lex</option>
                  <option value="canil">FKT Vet</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-module-note" className="text-sm font-medium">{adminModule === 'obras' ? 'Motivo obrigatório para Works' : 'Motivo (opcional)'}</label>
                <Input id="admin-module-note" maxLength={500} value={activationNote} onChange={e => setActivationNote(e.target.value)} placeholder="Demonstração, piloto ou teste" required={adminModule === 'obras'} />
              </div>
            </div>
            {moduleWorkspaces.isLoading ? <p className="text-sm text-muted-foreground">A carregar workspaces…</p> : moduleWorkspaces.error ? <p className="text-sm text-destructive">Não foi possível carregar os workspaces.</p> : (moduleWorkspaces.data ?? []).length === 0 ? (
              <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Não existem workspaces disponíveis para este módulo. Confirme que já foi criado um workspace e que a consulta administrativa devolve resultados. Não foi feita qualquer activação.</p>
            ) : (
              <div className="divide-y rounded-md border">
                {moduleWorkspaces.data?.map(workspace => (
                  <div key={workspace.workspace_id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{workspace.workspace_name || 'Workspace sem nome'}</p>
                      <p className="text-xs text-muted-foreground">Responsável: {workspace.owner_email || 'Conta indisponível'}</p>
                      <p className="text-xs text-muted-foreground">{workspace.module_active ? `Activo desde ${workspace.activated_at ? new Date(workspace.activated_at).toLocaleString('pt-PT') : 'data indisponível'} · por ${workspace.activated_by_email || 'Administração Global'}` : 'Não activo'}</p>
                    </div>
                    <Button size="sm" disabled={workspace.module_active || activateModule.isPending || (adminModule === 'obras' && !activationNote.trim())} onClick={() => {
                      if (window.confirm(`Activar FKT ${adminModule} no workspace "${workspace.workspace_name || workspace.workspace_id}"? A operação ficará registada.`)) {
                        activateModule.mutate({ workspaceId: workspace.workspace_id, note: activationNote.trim() || null });
                      }
                    }}>{workspace.module_active ? 'Já activo' : activateModule.isPending ? 'A activar…' : 'Activar módulo'}</Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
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
          <CardHeader><CardTitle className="flex items-center gap-2">Taxas de IVA — FKT Works</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm text-muted-foreground">Configuração por país, região e período de vigência. Introduza apenas taxas confirmadas em fonte oficial. Os registos não são apagados; podem ser desactivados.</p>
            <form className="grid gap-3 md:grid-cols-2 lg:grid-cols-4" onSubmit={e => { e.preventDefault(); if (vatFim && vatFim < vatInicio) { toast.error('A data final não pode anteceder a data inicial.'); return; } addVatRate.mutate(); }}>
              <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-country">País (ISO 2)</label><Input id="vat-country" required minLength={2} maxLength={2} value={vatPais} onChange={e => setVatPais(e.target.value.toUpperCase())} /></div>
              <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-region">Região</label><Input id="vat-region" maxLength={80} placeholder="Ex.: Continente" value={vatRegiao} onChange={e => setVatRegiao(e.target.value)} /></div>
              <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-code">Código</label><Input id="vat-code" required maxLength={40} value={vatCodigo} onChange={e => setVatCodigo(e.target.value)} /></div>
              <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-name">Designação</label><Input id="vat-name" required maxLength={120} value={vatDesignacao} onChange={e => setVatDesignacao(e.target.value)} /></div>
              <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-rate">Taxa (%)</label><Input id="vat-rate" type="number" required min="0" max="100" step="0.0001" value={vatTaxa} onChange={e => setVatTaxa(e.target.value)} /></div>
              <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-from">Vigente desde</label><Input id="vat-from" type="date" required value={vatInicio} onChange={e => setVatInicio(e.target.value)} /></div>
              <div className="space-y-1"><label className="text-sm font-medium" htmlFor="vat-until">Vigente até (opcional)</label><Input id="vat-until" type="date" value={vatFim} onChange={e => setVatFim(e.target.value)} /></div>
              <div className="flex items-end"><Button type="submit" disabled={addVatRate.isPending || !vatPais.trim() || !vatCodigo.trim() || !vatDesignacao.trim() || !vatTaxa || !vatInicio} className="w-full">{addVatRate.isPending ? 'A registar…' : 'Registar taxa'}</Button></div>
            </form>
            {vatRates.isLoading ? <p className="text-sm text-muted-foreground">A carregar taxas…</p> : vatRates.error ? <p className="text-sm text-destructive">Não foi possível carregar as taxas de IVA.</p> : (vatRates.data ?? []).length === 0 ? <p className="rounded-md border p-4 text-sm text-muted-foreground">Ainda não existem taxas configuradas. A criação de orçamentos que exija IVA continuará bloqueada até existir uma taxa activa e vigente.</p> : (
              <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm">
                <thead className="bg-muted/50 text-left"><tr><th className="p-3">Jurisdição</th><th className="p-3">Código / designação</th><th className="p-3">Taxa</th><th className="p-3">Vigência</th><th className="p-3">Estado</th><th className="p-3">Acção</th></tr></thead>
                <tbody className="divide-y">{vatRates.data?.map(rate => <tr key={rate.id}>
                  <td className="p-3">{rate.pais}{rate.regiao ? ` · ${rate.regiao}` : ''}</td>
                  <td className="p-3"><span className="font-medium">{rate.codigo}</span><br /><span className="text-muted-foreground">{rate.designacao}</span></td>
                  <td className="p-3 whitespace-nowrap">{Number(rate.taxa).toLocaleString('pt-PT', { maximumFractionDigits: 4 })}%</td>
                  <td className="p-3 whitespace-nowrap">{new Date(`${rate.vigente_desde}T00:00:00`).toLocaleDateString('pt-PT')} – {rate.vigente_ate ? new Date(`${rate.vigente_ate}T00:00:00`).toLocaleDateString('pt-PT') : 'Sem data final'}</td>
                  <td className="p-3">{rate.activa ? 'Activa' : 'Inactiva'}</td>
                  <td className="p-3"><Button size="sm" variant="outline" disabled={toggleVatRate.isPending} onClick={() => toggleVatRate.mutate({ id: rate.id, active: !rate.activa })}>{rate.activa ? 'Desactivar' : 'Activar'}</Button></td>
                </tr>)}</tbody>
              </table></div>
            )}
            <p className="text-xs text-muted-foreground">A desactivação preserva o registo e a respectiva referência histórica. Não se alteram automaticamente taxas já associadas a orçamentos.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2">Histórico imutável — taxas de IVA</CardTitle></CardHeader>
          <CardContent>
            {vatAudit.isLoading ? <p className="text-sm text-muted-foreground">A carregar histórico fiscal…</p> : vatAudit.error ? <p className="text-sm text-destructive">Não foi possível carregar o histórico fiscal.</p> : (vatAudit.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem alterações registadas às taxas.</p> : (
              <div className="space-y-3">{vatAudit.data?.map(entry => <div key={entry.id} className="border-b pb-3 text-sm last:border-0">
                <p className="font-medium">{entry.action === 'created' ? 'Taxa criada' : entry.action === 'activated' ? 'Taxa activada' : 'Taxa desactivada'}</p>
                <p className="text-muted-foreground">Taxa {entry.taxa_id} · Por {entry.actor_email} · {new Date(entry.created_at).toLocaleString('pt-PT')}</p>
                {entry.new_data && <pre className="mt-1 overflow-x-auto rounded bg-muted p-2 text-xs">{JSON.stringify(entry.new_data, null, 2)}</pre>}
              </div>)}</div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Histórico append-only; os registos fiscais não podem ser eliminados nem ter os seus dados alterados. São apresentadas as 100 operações mais recentes.</p>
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
