import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { DashboardMetricCard } from '@/modules/experience/components/DashboardMetricCard';
import { DashboardMetricGrid } from '@/modules/experience/components/DashboardMetricGrid';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';
import { QueryState } from '@/components/common/QueryState';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { inspectDb, InspectClientEstablishment, InspectClient, InspectEstablishment, InspectOrganisation } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { Loader2, Plus, Building2, Users, Link2, XCircle } from 'lucide-react';

function InspectPortfolio() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { workspace, activeModules, isLoading: workspaceLoading } = useModuloActivo();
  const { canWrite, hasOwnerAccess, isLoading: roleLoading } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [organisationType, setOrganisationType] = useState<'consultant' | 'operator' | 'hybrid'>('consultant');
  const [organisationName, setOrganisationName] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientReference, setClientReference] = useState('');
  const [establishmentName, setEstablishmentName] = useState('');
  const [establishmentActivity, setEstablishmentActivity] = useState('');
  const [establishmentAddress, setEstablishmentAddress] = useState('');
  const [establishmentLocality, setEstablishmentLocality] = useState('');
  const [selectedClient, setSelectedClient] = useState('');
  const [selectedEstablishment, setSelectedEstablishment] = useState('');
  const [editingClient, setEditingClient] = useState<string | null>(null);
  const [editingClientName, setEditingClientName] = useState('');
  const [editingEstablishment, setEditingEstablishment] = useState<string | null>(null);
  const [editingEstablishmentName, setEditingEstablishmentName] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeForm, setActiveForm] = useState<'client' | 'establishment' | 'relation' | null>(null);
  useEffect(() => {
    const action = searchParams.get('criar');
    if (action === 'cliente' || action === 'estabelecimento' || action === 'relacao') {
      setActiveForm(action === 'cliente' ? 'client' : action === 'estabelecimento' ? 'establishment' : 'relation');
      setSearchParams(current => { const next = new URLSearchParams(current); next.delete('criar'); return next; }, { replace: true });
    }
  }, [searchParams, setSearchParams]);


  const organisationQuery = useQuery({
    queryKey: ['inspect-organisation', workspace?.id],
    enabled: !!workspace && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_organisations').select('*').eq('workspace_id', workspace!.id).maybeSingle();
      if (error) throw error;
      return data as InspectOrganisation | null;
    },
  });
  const organisation = organisationQuery.data;

  const clientsQuery = useQuery({
    queryKey: ['inspect-clients', organisation?.id],
    enabled: !!organisation,
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_clients').select('*').eq('inspect_organisation_id', organisation!.id).order('display_name');
      if (error) throw error;
      return data as InspectClient[];
    },
  });
  const establishmentsQuery = useQuery({
    queryKey: ['inspect-establishments', organisation?.id],
    enabled: !!organisation,
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_establishments').select('*').eq('inspect_organisation_id', organisation!.id).order('display_name');
      if (error) throw error;
      return data as InspectEstablishment[];
    },
  });
  const relationsQuery = useQuery({
    queryKey: ['inspect-client-establishments', organisation?.id],
    enabled: !!organisation,
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_client_establishments').select('*').eq('inspect_organisation_id', organisation!.id).order('valid_from', { ascending: false });
      if (error) throw error;
      return data as InspectClientEstablishment[];
    },
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['inspect-organisation', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-clients', organisation?.id] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-establishments', organisation?.id] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-client-establishments', organisation?.id] }),
    ]);
  };
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); await refresh(); toast({ title: 'Registo guardado' }); }
    catch (error) { toast({ title: 'Não foi possível guardar', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const createOrganisation = (event: FormEvent) => {
    event.preventDefault();
    if (!workspace) return;
    void run(async () => {
      const { error } = await inspectDb.from('inspect_organisations').insert({
        workspace_id: workspace.id, organisation_type: organisationType, display_name: organisationName.trim(),
      });
      if (error) throw error;
      setOrganisationName('');
    });
  };
  const createClient = (event: FormEvent) => {
    event.preventDefault();
    if (!organisation) return;
    void run(async () => {
      const { error } = await inspectDb.from('inspect_clients').insert({
        inspect_organisation_id: organisation.id, display_name: clientName.trim(),
        external_reference: clientReference.trim() || null,
      });
      if (error) throw error;
      setClientName(''); setClientReference('');
      setActiveForm(null);
    });
  };
  const createEstablishment = (event: FormEvent) => {
    event.preventDefault();
    if (!organisation) return;
    void run(async () => {
      const { error } = await inspectDb.from('inspect_establishments').insert({
        inspect_organisation_id: organisation.id, display_name: establishmentName.trim(),
        activity_description: establishmentActivity.trim() || null,
        address_line: establishmentAddress.trim() || null, locality: establishmentLocality.trim() || null,
      });
      if (error) throw error;
      setEstablishmentName(''); setEstablishmentActivity(''); setEstablishmentAddress(''); setEstablishmentLocality('');
      setActiveForm(null);
    });
  };
  const createRelation = (event: FormEvent) => {
    event.preventDefault();
    if (!organisation || !selectedClient || !selectedEstablishment) return;
    void run(async () => {
      const { error } = await inspectDb.from('inspect_client_establishments').insert({
        inspect_organisation_id: organisation.id, client_id: selectedClient, establishment_id: selectedEstablishment,
      });
      if (error) throw error;
      setSelectedClient(''); setSelectedEstablishment('');
      setActiveForm(null);
    });
  };
  const saveClient = (id: string) => void run(async () => {
    const { error } = await inspectDb.from('inspect_clients').update({ display_name: editingClientName.trim() }).eq('id', id);
    if (error) throw error;
    setEditingClient(null); setEditingClientName('');
  });
  const saveEstablishment = (id: string) => void run(async () => {
    const { error } = await inspectDb.from('inspect_establishments').update({ display_name: editingEstablishmentName.trim() }).eq('id', id);
    if (error) throw error;
    setEditingEstablishment(null); setEditingEstablishmentName('');
  });
  const endRelation = (id: string) => void run(async () => {
    const { error } = await inspectDb.from('inspect_client_establishments').update({ valid_until: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
  });

  if (workspaceLoading || roleLoading || organisationQuery.isLoading) return (
    <DashboardPageContainer>
      <PageHeader title="FKT Inspecção" description="Carteira de clientes e estabelecimentos" />
      <QueryState loading skeletonRows={2}>{null}</QueryState>
    </DashboardPageContainer>
  );
  if (!workspace) return (
    <DashboardPageContainer>
      <PageHeader title="FKT Inspecção" description="Carteira de clientes e estabelecimentos" />
      <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Não existe um workspace associado a esta conta.</p></CardContent></Card>
    </DashboardPageContainer>
  );
  if (!activeModules.includes('inspect')) return (
    <DashboardPageContainer>
      <PageHeader title="FKT Inspecção" description="Carteira de clientes e estabelecimentos" />
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">A gestão de carteira só está disponível quando o workspace tiver o módulo Inspect activo. Não alterámos o módulo activo desta conta.</p>
        </CardContent>
      </Card>
    </DashboardPageContainer>
  );
  if (organisationQuery.isError) return (
    <DashboardPageContainer>
      <PageHeader title="FKT Inspecção" description="Carteira de clientes e estabelecimentos" />
      <QueryState error="Não foi possível carregar a organização Inspect. Verifica as permissões e a migração da base de dados." onRetry={() => void organisationQuery.refetch()}>{null}</QueryState>
    </DashboardPageContainer>
  );

  if (clientsQuery.isError || establishmentsQuery.isError || relationsQuery.isError) {
    return (
      <DashboardPageContainer>
        <PageHeader title="FKT Inspecção" description="Carteira de clientes e estabelecimentos" />
        <QueryState error="Não foi possível carregar a carteira Inspect. Verifica as permissões e a migração da base de dados." onRetry={() => void Promise.all([
          clientsQuery.refetch(),
          establishmentsQuery.refetch(),
          relationsQuery.refetch(),
        ])}>{null}</QueryState>
      </DashboardPageContainer>
    );
  }

  if (!organisation && !hasOwnerAccess) return (
    <div className="mx-auto max-w-xl p-6"><Card><CardHeader><CardTitle>Organização Inspect por configurar</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">O titular do workspace ou o Administrador Global pode criar a organização Inspect. Solicita a um deles que conclua esta configuração.</p></CardContent></Card>
    </div>
  );

  if (!organisation) return (
    <div className="mx-auto max-w-xl p-6">
      <Card><CardHeader><CardTitle>Configurar organização Inspect</CardTitle></CardHeader><CardContent>
        <p className="mb-4 text-sm text-muted-foreground">Define o tipo de utilização desta organização. Esta configuração é única por workspace.</p>
        <form onSubmit={createOrganisation} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="inspect-org-name">Nome da organização</Label><Input id="inspect-org-name" value={organisationName} onChange={e => setOrganisationName(e.target.value)} minLength={2} maxLength={160} required /></div>
          <div className="space-y-2"><Label>Perfil</Label><Select value={organisationType} onValueChange={v => setOrganisationType(v as typeof organisationType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="consultant">Consultor / auditor</SelectItem><SelectItem value="operator">Empresa / operador</SelectItem><SelectItem value="hybrid">Ambos</SelectItem></SelectContent></Select></div>
          <Button type="submit" disabled={busy || organisationName.trim().length < 2}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Criar organização</Button>
        </form>
      </CardContent></Card>
    </div>
  );

  const clients = clientsQuery.data ?? [];
  const establishments = establishmentsQuery.data ?? [];
  const relations = relationsQuery.data ?? [];
  const loading = clientsQuery.isLoading || establishmentsQuery.isLoading || relationsQuery.isLoading;

  return (
    <DashboardPageContainer>
      <PageHeader title="FKT Inspecção" description={`Carteira de clientes e estabelecimentos · ${organisation.display_name}`} />
      <DashboardMetricGrid ariaLabel="Indicadores Inspect" columns={3}>

        <DashboardMetricCard title="Clientes" value={clients.length} description="Clientes registados" icon={<Users className="h-5 w-5" />} loading={loading} />
        <DashboardMetricCard title="Estabelecimentos" value={establishments.length} description="Estabelecimentos registados" icon={<Building2 className="h-5 w-5" />} loading={loading} />
        <DashboardMetricCard title="Relações activas" value={relations.filter(relation => !relation.valid_until).length} description="Associações cliente / estabelecimento em vigor" icon={<Link2 className="h-5 w-5" />} loading={loading} />
      </DashboardMetricGrid>
      {!canWrite && <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">Acesso de consulta: não tens permissões para criar, editar ou terminar associações nesta carteira.</div>}
      {loading ? <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div> : (
        <>
          <Tabs defaultValue="clients" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="clients">Clientes</TabsTrigger>
              <TabsTrigger value="establishments">Estabelecimentos</TabsTrigger>
              <TabsTrigger value="relations">Relações</TabsTrigger>
            </TabsList>
            <TabsContent value="clients" className="mt-4">
              <Card><CardHeader className="flex flex-row items-center justify-between gap-3"><DashboardSectionTitle level={3} className="flex items-center gap-2"><Users className="h-5 w-5" /> Clientes</DashboardSectionTitle>{canWrite && <Button type="button" size="sm" onClick={() => setActiveForm(activeForm === 'client' ? null : 'client')}><Plus className="mr-1 h-4 w-4" />Novo cliente</Button>}</CardHeader><CardContent className="space-y-4">
              {canWrite && activeForm === 'client' && <form onSubmit={createClient} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
                <Input aria-label="Nome do cliente" placeholder="Nome do cliente" value={clientName} onChange={e => setClientName(e.target.value)} minLength={2} maxLength={180} required />
                <Input aria-label="Referência externa" placeholder="Referência (opcional)" value={clientReference} onChange={e => setClientReference(e.target.value)} maxLength={120} />
                <Button type="submit" disabled={busy || clientName.trim().length < 2}><Plus className="mr-1 h-4 w-4" />Guardar</Button>
                <Button type="button" variant="outline" onClick={() => setActiveForm(null)} disabled={busy}>Cancelar</Button>
              </form>}
              <QueryState loading={clientsQuery.isLoading} empty={!clientsQuery.isLoading && clients.length === 0} emptyMessage="Ainda não existem clientes." skeletonRows={2}><div className="divide-y">{clients.map(client => <div key={client.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0 flex-1">{editingClient === client.id && canWrite ? <div className="flex gap-2"><Input value={editingClientName} onChange={e => setEditingClientName(e.target.value)} aria-label="Novo nome do cliente" maxLength={180} /><Button size="sm" onClick={() => saveClient(client.id)} disabled={busy || editingClientName.trim().length < 2}>Guardar</Button><Button size="sm" variant="ghost" onClick={() => setEditingClient(null)}>Cancelar</Button></div> : <><p className="truncate font-medium">{client.display_name}</p><p className="text-xs text-muted-foreground">{client.external_reference || 'Sem referência externa'}</p></>}</div>{editingClient !== client.id && canWrite && <Button size="sm" variant="outline" onClick={() => { setEditingClient(client.id); setEditingClientName(client.display_name); }}>Editar</Button>}</div>)}</div></QueryState>
            </CardContent></Card>
            </TabsContent>
            <TabsContent value="establishments" className="mt-4">
              <Card><CardHeader className="flex flex-row items-center justify-between gap-3"><DashboardSectionTitle level={3} className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Estabelecimentos</DashboardSectionTitle>{canWrite && <Button type="button" size="sm" onClick={() => setActiveForm(activeForm === 'establishment' ? null : 'establishment')}><Plus className="mr-1 h-4 w-4" />Novo estabelecimento</Button>}</CardHeader><CardContent className="space-y-4">
              {canWrite && activeForm === 'establishment' && <form onSubmit={createEstablishment} className="space-y-2 rounded-md border p-3">
                <Input aria-label="Nome do estabelecimento" placeholder="Nome do estabelecimento" value={establishmentName} onChange={e => setEstablishmentName(e.target.value)} minLength={2} maxLength={180} required />
                <div className="grid gap-2 sm:grid-cols-2"><Input aria-label="Actividade" placeholder="Actividade (opcional)" value={establishmentActivity} onChange={e => setEstablishmentActivity(e.target.value)} /><Input aria-label="Localidade" placeholder="Localidade" value={establishmentLocality} onChange={e => setEstablishmentLocality(e.target.value)} /></div>
                <Input aria-label="Morada" placeholder="Morada (opcional)" value={establishmentAddress} onChange={e => setEstablishmentAddress(e.target.value)} />
                <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy || establishmentName.trim().length < 2}>Guardar</Button><Button type="button" variant="outline" onClick={() => setActiveForm(null)} disabled={busy}>Cancelar</Button></div>
              </form>}
              <QueryState loading={establishmentsQuery.isLoading} empty={!establishmentsQuery.isLoading && establishments.length === 0} emptyMessage="Ainda não existem estabelecimentos." skeletonRows={2}><div className="divide-y">{establishments.map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0 flex-1">{editingEstablishment === item.id && canWrite ? <div className="flex gap-2"><Input value={editingEstablishmentName} onChange={e => setEditingEstablishmentName(e.target.value)} aria-label="Novo nome do estabelecimento" maxLength={180} /><Button size="sm" onClick={() => saveEstablishment(item.id)} disabled={busy || editingEstablishmentName.trim().length < 2}>Guardar</Button><Button size="sm" variant="ghost" onClick={() => setEditingEstablishment(null)}>Cancelar</Button></div> : <><p className="font-medium">{item.display_name}</p><p className="text-xs text-muted-foreground">{[item.activity_description,item.locality].filter(Boolean).join(' · ') || 'Sem detalhes adicionais'}</p></>}</div><div className="flex items-center gap-2"><Button size="sm" variant="outline" asChild><Link to={`/inspect/estabelecimento/${item.id}`}>{canWrite ? 'Configurar' : 'Consultar'}</Link></Button>{editingEstablishment !== item.id && canWrite && <Button size="sm" variant="outline" onClick={() => { setEditingEstablishment(item.id); setEditingEstablishmentName(item.display_name); }}>Editar</Button>}</div></div>)}</div></QueryState>
            </CardContent></Card>
            </TabsContent>
            <TabsContent value="relations" className="mt-4">
              <Card><CardHeader className="flex flex-row items-center justify-between gap-3"><DashboardSectionTitle level={3} className="flex items-center gap-2"><Link2 className="h-5 w-5" /> Relações cliente / estabelecimento</DashboardSectionTitle>{canWrite && <Button type="button" size="sm" onClick={() => setActiveForm(activeForm === 'relation' ? null : 'relation')}><Plus className="mr-1 h-4 w-4" />Nova relação</Button>}</CardHeader><CardContent className="space-y-4">
                {canWrite && activeForm === 'relation' && <form onSubmit={createRelation} className="grid gap-2 rounded-md border p-3 md:grid-cols-[1fr_1fr_auto_auto]">
                  <Select value={selectedClient} onValueChange={setSelectedClient}><SelectTrigger aria-label="Cliente"><SelectValue placeholder="Seleccionar cliente" /></SelectTrigger><SelectContent>{clients.filter(x => x.status === 'active').map(x => <SelectItem key={x.id} value={x.id}>{x.display_name}</SelectItem>)}</SelectContent></Select>
                  <Select value={selectedEstablishment} onValueChange={setSelectedEstablishment}><SelectTrigger aria-label="Estabelecimento"><SelectValue placeholder="Seleccionar estabelecimento" /></SelectTrigger><SelectContent>{establishments.filter(x => x.status === 'active').map(x => <SelectItem key={x.id} value={x.id}>{x.display_name}</SelectItem>)}</SelectContent></Select>
                  <Button type="submit" disabled={busy || !selectedClient || !selectedEstablishment}>Guardar</Button>
                  <Button type="button" variant="outline" onClick={() => setActiveForm(null)} disabled={busy}>Cancelar</Button>
                </form>}
                <QueryState loading={relationsQuery.isLoading} empty={!relationsQuery.isLoading && relations.length === 0} emptyMessage="Ainda não existem associações activas." skeletonRows={2}><div className="divide-y">{relations.map(relation => {
                  const client = clients.find(x => x.id === relation.client_id);
                  const establishment = establishments.find(x => x.id === relation.establishment_id);
                  return <div key={relation.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{client?.display_name ?? 'Cliente indisponível'} → {establishment?.display_name ?? 'Estabelecimento indisponível'}</p><p className="text-xs text-muted-foreground">Desde {new Date(relation.valid_from).toLocaleDateString('pt-PT')}{relation.valid_until ? ` · Terminada em ${new Date(relation.valid_until).toLocaleDateString('pt-PT')}` : ' · Activa'}</p></div>{!relation.valid_until && canWrite && <Button type="button" variant="ghost" size="sm" onClick={() => endRelation(relation.id)} disabled={busy} aria-label="Terminar associação"><XCircle className="mr-1 h-4 w-4" />Terminar</Button>}</div>;
                })}</div></QueryState>
              </CardContent></Card>
            </TabsContent>
          </Tabs>
          
        </>
      )}
    </DashboardPageContainer>
  );
}

export default function InspectDashboard() {
  return <ProtectedRoute><AppLayout><InspectPortfolio /></AppLayout></ProtectedRoute>;
}
