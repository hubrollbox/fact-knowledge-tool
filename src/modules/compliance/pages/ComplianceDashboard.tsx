import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Plus, History, Building2, FileText, Loader2, Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { DashboardMetricCard } from '@/modules/experience/components/DashboardMetricCard';
import { DashboardMetricGrid } from '@/modules/experience/components/DashboardMetricGrid';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';
import { QueryState } from '@/components/common/QueryState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

type Profile = {
  legal_name: string; trading_name: string | null; country_code: string;
  tax_id: string | null; registered_address: string | null;
  contact_email: string | null; contact_phone: string | null;
};
type Treatment = {
  id: string; reference: string; name: string; description: string | null;
  organisation_role: 'controller' | 'processor'; purposes: string[];
  data_subject_categories: string[]; personal_data_categories: string[];
  recipient_categories: string[]; third_country_transfers: boolean;
  transfer_destinations: string[]; transfer_safeguards: string | null;
  retention_period: string | null; security_measures: string | null;
  article_30_exception_claimed: boolean; article_30_exception_reason: string | null;
  status: 'draft' | 'active' | 'archived'; updated_at: string;
};
type Revision = { id: string; revision_number: number; change_reason: string; created_at: string; snapshot: Record<string, unknown> };

const emptyProfile: Profile = {
  legal_name: '', trading_name: null, country_code: 'PT', tax_id: null,
  registered_address: null, contact_email: null, contact_phone: null,
};
type TreatmentForm = {
  reference: string; name: string; description: string; organisation_role: 'controller' | 'processor';
  purposes: string; data_subject_categories: string; personal_data_categories: string; recipient_categories: string;
  third_country_transfers: boolean; transfer_destinations: string; transfer_safeguards: string;
  retention_period: string; security_measures: string; article_30_exception_claimed: boolean;
  article_30_exception_reason: string; status: 'draft' | 'active' | 'archived';
};
const emptyTreatment: TreatmentForm = {
  reference: '', name: '', description: '', organisation_role: 'controller' as const,
  purposes: '', data_subject_categories: '', personal_data_categories: '',
  recipient_categories: '', third_country_transfers: false, transfer_destinations: '',
  transfer_safeguards: '', retention_period: '', security_measures: '',
  article_30_exception_claimed: false, article_30_exception_reason: '', status: 'draft' as const,
};
const splitList = (value: string) => value.split(/[;,\n]/).map((part) => part.trim()).filter(Boolean);
const joinList = (value: string[] | null | undefined) => (value ?? []).join('; ');

const csvCell = (value: unknown) => {
  const raw = value == null ? '' : Array.isArray(value) ? value.join(', ') : String(value);
  // eslint-disable-next-line no-control-regex
  const safe = /^[\s\u0000-\u001F]*[=+@-]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
};
const exportTreatments = (items: Treatment[]) => {
  const headers = ['Referência', 'Actividade', 'Papel', 'Descrição', 'Finalidades', 'Titulares', 'Dados pessoais', 'Destinatários', 'Transferências para países terceiros', 'Destinos', 'Garantias', 'Conservação', 'Medidas de segurança', 'Excepção artigo 30.º', 'Fundamento da excepção', 'Estado', 'Actualizado em'];
  const rows = items.map((item) => [
    item.reference, item.name, item.organisation_role === 'controller' ? 'Responsável pelo tratamento' : 'Subcontratante',
    item.description, item.purposes, item.data_subject_categories, item.personal_data_categories,
    item.recipient_categories, item.third_country_transfers ? 'Sim' : 'Não', item.transfer_destinations,
    item.transfer_safeguards, item.retention_period, item.security_measures,
    item.article_30_exception_claimed ? 'Sim' : 'Não', item.article_30_exception_reason,
    item.status, item.updated_at,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n');
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `fkt-compliance-registo-tratamentos-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
};

type ComplianceQueryError = { code?: string; status?: number } | null | undefined;

const getComplianceLoadError = (errors: unknown[]) => {
  const details = errors.filter(Boolean) as ComplianceQueryError[];
  const codes = details.map((error) => error?.code).filter(Boolean);
  if (codes.some((code) => code === '42P01' || code === 'PGRST205')) {
    return {
      title: 'Fundação de dados F1 em falta',
      message: 'A estrutura de dados do FKT Conformidade não está instalada neste ambiente. O módulo não pode ser utilizado neste momento. Esta falha não indica, por si só, um problema de permissões do workspace.',
    };
  }
  if (details.some((error) => error?.code === '42501' || error?.status === 401 || error?.status === 403)) {
    return {
      title: 'Acesso à informação recusado',
      message: 'A base de dados recusou o acesso aos registos do FKT Conformidade. Confirme a sessão e as permissões atribuídas ao seu utilizador neste workspace.',
    };
  }
  return {
    title: 'Falha ao carregar o FKT Conformidade',
    message: 'Ocorreu uma falha inesperada ao consultar os registos. A causa não foi identificada como ausência da migração F1 nem como falta de permissões. Tente novamente mais tarde.',
  };
};

export default function ComplianceDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { workspace } = useModuloActivo();
  const { canWrite, isLoading: roleLoading } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [form, setForm] = useState<TreatmentForm>(emptyTreatment);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [changeReason, setChangeReason] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'treatments' | 'organisation'>('treatments');

  const profileQuery = useQuery({
    queryKey: ['compliance-profile', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Compliance tables are not yet in the generated Supabase schema.
      const { data, error } = await (supabase as any).from('compliance_profiles')
        .select('legal_name,trading_name,country_code,tax_id,registered_address,contact_email,contact_phone')
        .eq('workspace_id', workspace!.id).maybeSingle();
      if (error) throw error;
      return (data as Profile | null) ?? null;
    },
  });
  useEffect(() => {
    setProfile(emptyProfile);
    setForm(emptyTreatment);
    setEditingId(null);
    setFormOpen(false);
    setChangeReason('');
    setSelectedId(null);
  }, [workspace?.id]);
  useEffect(() => {
    if (location.hash === '#nova-actividade') {
      setEditingId(null);
      setForm(emptyTreatment);
      setChangeReason('');
      setFormOpen(true);
      navigate(location.pathname, { replace: true });
    }
  }, [location.hash, location.pathname, navigate]);


  useEffect(() => {
    if (profileQuery.data !== undefined) {
      setProfile(profileQuery.data ?? emptyProfile);
    }
  }, [workspace?.id, profileQuery.data]);

  const treatmentsQuery = useQuery({
    queryKey: ['compliance-treatments', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Compliance tables are not yet in the generated Supabase schema.
      const { data, error } = await (supabase as any).from('compliance_treatments')
        .select('id,reference,name,description,organisation_role,purposes,data_subject_categories,personal_data_categories,recipient_categories,third_country_transfers,transfer_destinations,transfer_safeguards,retention_period,security_measures,article_30_exception_claimed,article_30_exception_reason,status,updated_at')
        .eq('workspace_id', workspace!.id).order('updated_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Treatment[];
    },
  });

  const revisionsQuery = useQuery({
    queryKey: ['compliance-treatment-revisions', workspace?.id, selectedId],
    enabled: !!workspace?.id && !!selectedId,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Compliance tables are not yet in the generated Supabase schema.
      const { data, error } = await (supabase as any).from('compliance_treatment_revisions')
        .select('id,revision_number,change_reason,created_at,snapshot')
        .eq('workspace_id', workspace!.id).eq('treatment_id', selectedId!)
        .order('revision_number', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Revision[];
    },
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['compliance-profile', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['compliance-treatments', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['compliance-treatment-revisions', workspace?.id] }),
    ]);
  };

  const saveProfile = useMutation({
    mutationFn: async () => {
      if (!workspace?.id) throw new Error('Workspace não seleccionado.');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Compliance RPC is not yet in the generated Supabase schema.
      const { error } = await (supabase as any).rpc('compliance_save_profile', {
        _workspace_id: workspace.id, _legal_name: profile.legal_name.trim(),
        _trading_name: profile.trading_name?.trim() || null, _country_code: profile.country_code.trim().toUpperCase(),
        _tax_id: profile.tax_id?.trim() || null, _registered_address: profile.registered_address?.trim() || null,
        _contact_email: profile.contact_email?.trim() || null, _contact_phone: profile.contact_phone?.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); toast.success('Perfil organizacional guardado.'); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível guardar o perfil.'),
  });

  const saveTreatment = useMutation({
    mutationFn: async () => {
      if (!workspace?.id) throw new Error('Workspace não seleccionado.');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Compliance RPC is not yet in the generated Supabase schema.
      const { data, error } = await (supabase as any).rpc('compliance_save_treatment', {
        _workspace_id: workspace.id, _treatment_id: editingId,
        _reference: form.reference.trim(), _name: form.name.trim(), _description: form.description.trim() || null,
        _organisation_role: form.organisation_role, _purposes: splitList(form.purposes),
        _data_subject_categories: splitList(form.data_subject_categories),
        _personal_data_categories: splitList(form.personal_data_categories),
        _recipient_categories: splitList(form.recipient_categories),
        _third_country_transfers: form.third_country_transfers,
        _transfer_destinations: splitList(form.transfer_destinations),
        _transfer_safeguards: form.transfer_safeguards.trim() || null,
        _retention_period: form.retention_period.trim() || null,
        _security_measures: form.security_measures.trim() || null,
        _article_30_exception_claimed: form.article_30_exception_claimed,
        _article_30_exception_reason: form.article_30_exception_reason.trim() || null,
        _status: form.status, _change_reason: changeReason.trim(),
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async (id) => {
      setSelectedId(id); setEditingId(null); setFormOpen(false); setForm(emptyTreatment); setChangeReason('');
      await refresh(); toast.success('Actividade de tratamento guardada.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível guardar a actividade.'),
  });

  const startEdit = (item: Treatment) => {
    setEditingId(item.id);
    setFormOpen(true);
    setSelectedId(item.id);
    setForm({
      reference: item.reference, name: item.name, description: item.description ?? '',
      organisation_role: item.organisation_role, purposes: joinList(item.purposes),
      data_subject_categories: joinList(item.data_subject_categories),
      personal_data_categories: joinList(item.personal_data_categories),
      recipient_categories: joinList(item.recipient_categories),
      third_country_transfers: item.third_country_transfers,
      transfer_destinations: joinList(item.transfer_destinations),
      transfer_safeguards: item.transfer_safeguards ?? '', retention_period: item.retention_period ?? '',
      security_measures: item.security_measures ?? '',
      article_30_exception_claimed: item.article_30_exception_claimed,
      article_30_exception_reason: item.article_30_exception_reason ?? '', status: item.status,
    });
    setChangeReason('');
  };

  const submitTreatment = (event: FormEvent) => { event.preventDefault(); saveTreatment.mutate(); };
  const treatments = treatmentsQuery.data ?? [];
  const selected = treatments.find((item) => item.id === selectedId);

  if (profileQuery.isLoading || treatmentsQuery.isLoading || roleLoading) {
    return (
      <DashboardPageContainer>
        <PageHeader title="FKT Conformidade" description="Perfil organizacional e registo de actividades de tratamento." />
        <QueryState loading skeletonRows={3}>{null}</QueryState>
      </DashboardPageContainer>
    );
  }
  if (profileQuery.isError || treatmentsQuery.isError) {
    const loadError = getComplianceLoadError([profileQuery.error, treatmentsQuery.error]);
    return (
      <DashboardPageContainer>
        <PageHeader title="FKT Conformidade" description="Perfil organizacional e registo de actividades de tratamento." />
        <QueryState error={`${loadError.title} ${loadError.message}`} onRetry={() => void Promise.all([profileQuery.refetch(), treatmentsQuery.refetch()])}>{null}</QueryState>
      </DashboardPageContainer>
    );
  }

  return (
    <DashboardPageContainer>
      <PageHeader
        title="FKT Conformidade"
        description="Perfil organizacional e registo de actividades de tratamento."
      />
      <DashboardMetricGrid ariaLabel="Indicadores Compliance" columns={3}>

        <DashboardMetricCard title="Total de actividades" value={treatments.length} description="Registos existentes" icon={<FileText className="h-5 w-5" />} />
        <DashboardMetricCard title="Activas" value={treatments.filter((item) => item.status === 'active').length} description="Tratamentos em vigor" icon={<ShieldCheck className="h-5 w-5" />} />
        <DashboardMetricCard title="Rascunhos" value={treatments.filter((item) => item.status === 'draft').length} description="Por concluir ou activar" icon={<History className="h-5 w-5" />} />
      </DashboardMetricGrid>
      {!canWrite && <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">Acesso de consulta. Não tem permissões para alterar estes registos.</div>}
      <div role="tablist" aria-label="Áreas do Compliance" className="flex flex-wrap gap-2 border-b pb-3">
        <Button type="button" role="tab" aria-selected={activeSection === 'treatments'} variant={activeSection === 'treatments' ? 'default' : 'outline'} onClick={() => setActiveSection('treatments')}>Tratamentos</Button>
        <Button type="button" role="tab" aria-selected={activeSection === 'organisation'} variant={activeSection === 'organisation' ? 'default' : 'outline'} onClick={() => setActiveSection('organisation')}>Organização</Button>
      </div>
      {activeSection === 'organisation' && <Card>
        <CardHeader><DashboardSectionTitle level={3} className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Perfil da organização</DashboardSectionTitle></CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => { event.preventDefault(); saveProfile.mutate(); }}>
            <div className="space-y-2"><Label htmlFor="compliance-legal-name">Denominação social</Label><Input id="compliance-legal-name" value={profile.legal_name} onChange={(e) => setProfile({ ...profile, legal_name: e.target.value })} maxLength={200} required disabled={!canWrite} /></div>
            <div className="space-y-2"><Label htmlFor="compliance-trading-name">Nome comercial</Label><Input id="compliance-trading-name" value={profile.trading_name ?? ''} onChange={(e) => setProfile({ ...profile, trading_name: e.target.value })} maxLength={200} disabled={!canWrite} /></div>
            <div className="space-y-2"><Label htmlFor="compliance-tax-id">NIF</Label><Input id="compliance-tax-id" value={profile.tax_id ?? ''} onChange={(e) => setProfile({ ...profile, tax_id: e.target.value })} maxLength={40} disabled={!canWrite} /></div>
            <div className="space-y-2"><Label htmlFor="compliance-country">País (código ISO)</Label><Input id="compliance-country" value={profile.country_code} onChange={(e) => setProfile({ ...profile, country_code: e.target.value.toUpperCase() })} maxLength={2} minLength={2} disabled={!canWrite} required /></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="compliance-address">Morada registada</Label><Input id="compliance-address" value={profile.registered_address ?? ''} onChange={(e) => setProfile({ ...profile, registered_address: e.target.value })} maxLength={500} disabled={!canWrite} /></div>
            <div className="space-y-2"><Label htmlFor="compliance-email">Email de contacto</Label><Input id="compliance-email" type="email" value={profile.contact_email ?? ''} onChange={(e) => setProfile({ ...profile, contact_email: e.target.value })} maxLength={254} disabled={!canWrite} /></div>
            <div className="space-y-2"><Label htmlFor="compliance-phone">Telefone</Label><Input id="compliance-phone" value={profile.contact_phone ?? ''} onChange={(e) => setProfile({ ...profile, contact_phone: e.target.value })} maxLength={40} disabled={!canWrite} /></div>
            {canWrite && <div className="md:col-span-2"><Button type="submit" disabled={saveProfile.isPending || profile.legal_name.trim().length < 1}>{saveProfile.isPending ? 'A guardar…' : 'Guardar perfil'}</Button></div>}
          </form>
        </CardContent>
      </Card>}

      {activeSection === 'treatments' && !formOpen && <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3"><DashboardSectionTitle level={3} className="flex items-center gap-2"><FileText className="h-5 w-5" /> Actividades de tratamento</DashboardSectionTitle><Button type="button" size="sm" variant="outline" onClick={() => exportTreatments(treatments)} disabled={treatments.length === 0}><Download className="mr-2 h-4 w-4" />Exportar CSV</Button></CardHeader>
          <CardContent className="space-y-4">
            {treatments.length === 0 ? <QueryState empty emptyMessage="Ainda não existem actividades registadas.">{null}</QueryState> : (
              <div className="divide-y">
                {treatments.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelectedId(item.id)}>
                    <p className="text-xs text-muted-foreground">{item.reference} · {item.organisation_role === 'controller' ? 'Responsável pelo tratamento' : 'Subcontratante'}</p>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">Actualizado em {new Date(item.updated_at).toLocaleDateString('pt-PT')}</p>
                  </button>
                  <Badge variant={item.status === 'active' ? 'default' : 'secondary'}>{item.status === 'active' ? 'Activa' : item.status === 'archived' ? 'Arquivada' : 'Rascunho'}</Badge>
                  {canWrite && <Button size="sm" variant="outline" onClick={() => startEdit(item)}>Editar</Button>}
                </div>)}
              </div>
            )}
          </CardContent>
        </Card>

        {selected && <>
          <Card>
            <CardHeader><DashboardSectionTitle level={3} className="text-lg font-semibold normal-case tracking-normal text-foreground">Detalhe da actividade</DashboardSectionTitle></CardHeader>
            <CardContent className="space-y-2">
              <p className="font-medium">{selected.reference} · {selected.name}</p>
              <p className="text-sm"><span className="text-muted-foreground">Papel: </span>{selected.organisation_role === 'controller' ? 'Responsável pelo tratamento' : 'Subcontratante'}</p>
              <p className="text-sm"><span className="text-muted-foreground">Finalidades: </span>{joinList(selected.purposes) || 'Não indicado'}</p>
              <p className="text-sm"><span className="text-muted-foreground">Titulares: </span>{joinList(selected.data_subject_categories) || 'Não indicado'}</p>
              <p className="text-sm"><span className="text-muted-foreground">Dados pessoais: </span>{joinList(selected.personal_data_categories) || 'Não indicado'}</p>
              <p className="text-sm"><span className="text-muted-foreground">Destinatários: </span>{joinList(selected.recipient_categories) || 'Não indicado'}</p>
              <p className="text-sm"><span className="text-muted-foreground">Conservação: </span>{selected.retention_period || 'Não indicado'}</p>
              <p className="text-sm"><span className="text-muted-foreground">Transferências para países terceiros: </span>{selected.third_country_transfers ? 'Sim' : 'Não'}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><DashboardSectionTitle level={3} className="flex items-center gap-2"><History className="h-5 w-5" /> Histórico de revisões</DashboardSectionTitle></CardHeader>
            <CardContent className="space-y-3">
              <QueryState loading={revisionsQuery.isLoading} error={revisionsQuery.isError ? 'Não foi possível carregar o histórico.' : null} empty={!revisionsQuery.isLoading && !revisionsQuery.isError && (revisionsQuery.data ?? []).length === 0} emptyMessage="Sem revisões registadas." onRetry={() => void revisionsQuery.refetch()} skeletonRows={2}>
                <ol className="space-y-3">{revisionsQuery.data?.map((revision) => <li key={revision.id} className="border-l-2 pl-3">
                  <p className="text-sm font-medium">Revisão {revision.revision_number}</p>
                  <p className="text-xs text-muted-foreground">{new Date(revision.created_at).toLocaleString('pt-PT')}</p>
                  <p className="mt-1 text-sm">{revision.change_reason}</p>
                </li>)}</ol>
              </QueryState>
            </CardContent>
          </Card>
        </>}
      </div>}

      {activeSection === 'treatments' && formOpen && (
        <Card>
          <CardHeader><CardTitle>{editingId ? 'Editar actividade de tratamento' : 'Nova actividade de tratamento'}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submitTreatment} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="treatment-reference">Referência</Label><Input id="treatment-reference" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} maxLength={40} required disabled={!canWrite} /></div>
                <div className="space-y-2"><Label htmlFor="treatment-name">Nome da actividade</Label><Input id="treatment-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={200} required disabled={!canWrite} /></div>
                <div className="space-y-2"><Label>Papel da organização</Label><Select value={form.organisation_role} onValueChange={(v: 'controller' | 'processor') => setForm({ ...form, organisation_role: v })} disabled={!canWrite}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="controller">Responsável pelo tratamento</SelectItem><SelectItem value="processor">Subcontratante</SelectItem></SelectContent></Select></div>
                <div className="space-y-2"><Label>Estado</Label><Select value={form.status} onValueChange={(v: 'draft' | 'active' | 'archived') => setForm({ ...form, status: v })} disabled={!canWrite}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Rascunho</SelectItem><SelectItem value="active">Activa</SelectItem><SelectItem value="archived">Arquivada</SelectItem></SelectContent></Select></div>
              </div>
              <div className="space-y-2"><Label htmlFor="treatment-description">Descrição</Label><Textarea id="treatment-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={5000} disabled={!canWrite} /></div>
              {([
                ['purposes', 'Finalidades'],
                ['data_subject_categories', 'Categorias de titulares'],
                ['personal_data_categories', 'Categorias de dados pessoais'],
                ['recipient_categories', 'Categorias de destinatários'],
              ] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`treatment-${key}`}>{label}</Label><Textarea id={`treatment-${key}`} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} placeholder="Separe os elementos por ponto e vírgula ou por linha." disabled={!canWrite} /></div>)}
              <div className="flex items-center gap-2"><input id="third-country-transfers" type="checkbox" checked={form.third_country_transfers} onChange={(e) => setForm({ ...form, third_country_transfers: e.target.checked })} disabled={!canWrite} /><Label htmlFor="third-country-transfers">Existem transferências para países terceiros</Label></div>
              {form.third_country_transfers && <>
                <div className="space-y-2"><Label htmlFor="transfer-destinations">Países de destino</Label><Textarea id="transfer-destinations" value={form.transfer_destinations} onChange={(e) => setForm({ ...form, transfer_destinations: e.target.value })} disabled={!canWrite} /></div>
                <div className="space-y-2"><Label htmlFor="transfer-safeguards">Garantias aplicáveis</Label><Textarea id="transfer-safeguards" value={form.transfer_safeguards} onChange={(e) => setForm({ ...form, transfer_safeguards: e.target.value })} disabled={!canWrite} /></div>
              </>}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="retention-period">Prazo de conservação</Label><Input id="retention-period" value={form.retention_period} onChange={(e) => setForm({ ...form, retention_period: e.target.value })} disabled={!canWrite} /></div>
                <div className="space-y-2"><Label htmlFor="security-measures">Medidas de segurança</Label><Input id="security-measures" value={form.security_measures} onChange={(e) => setForm({ ...form, security_measures: e.target.value })} disabled={!canWrite} /></div>
              </div>
              <div className="flex items-center gap-2"><input id="article-30-exception" type="checkbox" checked={form.article_30_exception_claimed} onChange={(e) => setForm({ ...form, article_30_exception_claimed: e.target.checked })} disabled={!canWrite} /><Label htmlFor="article-30-exception">A organização invoca uma excepção ao registo do artigo 30.º</Label></div>
              {form.article_30_exception_claimed && <div className="space-y-2"><Label htmlFor="article-30-reason">Fundamento invocado</Label><Textarea id="article-30-reason" value={form.article_30_exception_reason} onChange={(e) => setForm({ ...form, article_30_exception_reason: e.target.value })} disabled={!canWrite} required /></div>}
              <div className="space-y-2"><Label htmlFor="change-reason">Motivo desta revisão</Label><Input id="change-reason" value={changeReason} onChange={(e) => setChangeReason(e.target.value)} maxLength={1000} required disabled={!canWrite} /></div>
              {canWrite && <div className="flex flex-wrap gap-2"><Button type="submit" disabled={saveTreatment.isPending || !form.reference.trim() || !form.name.trim() || !changeReason.trim()}>{saveTreatment.isPending ? 'A guardar…' : 'Guardar actividade'}</Button><Button type="button" variant="outline" onClick={() => { setEditingId(null); setFormOpen(false); setForm(emptyTreatment); setChangeReason(''); }}>Cancelar</Button></div>}
            </form>
          </CardContent>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">Este registo é uma ferramenta de organização. O seu preenchimento não constitui certificação nem garante conformidade legal. Os dados devem ser validados pela organização e pelos seus assessores competentes.</p>
    </DashboardPageContainer>
  );
}
