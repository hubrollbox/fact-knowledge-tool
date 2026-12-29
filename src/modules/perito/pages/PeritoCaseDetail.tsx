/* eslint-disable @typescript-eslint/no-explicit-any -- Perito schema/RPC types are not yet included in the generated Supabase client. */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, ClipboardList, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { QueryState } from '@/components/common/QueryState';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { PeritoReportsSection } from '@/modules/perito/components/PeritoReportsSection';
import { PeritoInspectionAssignment } from '@/modules/perito/components/PeritoInspectionAssignment';

type CaseRecord = { id: string; reference: string; title: string; status: string; scope: string | null; received_at: string | null; due_at: string | null; created_at: string };
type Inspection = { id: string; property_id: string | null; inspection_type: string | null; lead_technician_id: string | null; status: string; scheduled_at: string | null; performed_at: string | null; methodology: string | null; limitations: string | null; created_at: string };
type PropertyRecord = { id: string; address: string; locality: string | null; postal_code: string | null; property_type: string };
type CaseProperty = { id: string; property_id: string; is_primary: boolean };
type Participant = { id: string; display_name: string; participant_role: string; organisation: string | null; email: string | null; phone: string | null; notes: string | null; created_at: string };
type WorkspaceTechnician = { user_id: string; role: string };

const inspectionLabels: Record<string, string> = { planned: 'Planeada', in_progress: 'Em curso', completed: 'Concluída', cancelled: 'Cancelada' };


function PeritoInspectionPropertyAssignment({ workspaceId, caseId, inspectionId, caseProperties, properties }: {
  workspaceId: string;
  caseId: string;
  inspectionId: string;
  caseProperties: CaseProperty[];
  properties: PropertyRecord[];
}) {
  const [propertyId, setPropertyId] = useState('');
  const queryClient = useQueryClient();
  const assignProperty = useMutation({
    mutationFn: async () => {
      if (!propertyId) throw new Error('Seleccione o imóvel.');
      const { error } = await (supabase as any).rpc('perito_assign_inspection_property', {
        _workspace_id: workspaceId, _inspection_id: inspectionId, _property_id: propertyId,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['perito-inspections', workspaceId, caseId] }),
        queryClient.invalidateQueries({ queryKey: ['perito-property-history-inspections', workspaceId] }),
      ]);
      toast.success('Imóvel associado à vistoria.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível associar o imóvel à vistoria.'),
  });

  return <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed p-2">
    <span className="text-xs text-muted-foreground">Vistoria antiga sem imóvel associado:</span>
    <Select value={propertyId} onValueChange={setPropertyId}>
      <SelectTrigger className="h-8 min-w-[180px] flex-1"><SelectValue placeholder="Seleccionar imóvel" /></SelectTrigger>
      <SelectContent>{caseProperties.map((link) => {
        const property = properties.find((item) => item.id === link.property_id);
        return <SelectItem key={link.property_id} value={link.property_id}>{property?.address ?? 'Imóvel sem morada'}{link.is_primary ? ' · Principal' : ''}</SelectItem>;
      })}</SelectContent>
    </Select>
    <Button size="sm" variant="outline" onClick={() => assignProperty.mutate()} disabled={!propertyId || assignProperty.isPending}>
      {assignProperty.isPending ? 'A associar…' : 'Associar'}
    </Button>
  </div>;
}

export function PeritoCaseDetail() {
  const { id } = useParams<{ id: string }>();
  const { workspace } = useModuloActivo();
  const { canWrite } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [showNewInspection, setShowNewInspection] = useState(false);
  const [methodology, setMethodology] = useState('');
  const [limitations, setLimitations] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [inspectionType, setInspectionType] = useState('');
  const [selectedInspectionPropertyId, setSelectedInspectionPropertyId] = useState('');
  const [selectedInspectionTechnicianId, setSelectedInspectionTechnicianId] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [propertyPostalCode, setPropertyPostalCode] = useState('');
  const [propertyLocality, setPropertyLocality] = useState('');
  const [propertyType, setPropertyType] = useState('unknown');
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [participantName, setParticipantName] = useState('');
  const [participantRole, setParticipantRole] = useState('');
  const [participantOrganisation, setParticipantOrganisation] = useState('');
  const [participantEmail, setParticipantEmail] = useState('');
  const [participantPhone, setParticipantPhone] = useState('');
  const [participantNotes, setParticipantNotes] = useState('');

  const caseQuery = useQuery({
    queryKey: ['perito-case', workspace?.id, id],
    enabled: !!workspace?.id && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_cases')
        .select('id, reference, title, status, scope, received_at, due_at, created_at')
        .eq('workspace_id', workspace!.id).eq('id', id!).maybeSingle();
      if (error) throw error;
      return data as CaseRecord | null;
    },
  });

  const propertiesQuery = useQuery({
    queryKey: ['perito-properties', workspace?.id],
    enabled: !!workspace?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_properties').select('id, address, locality, postal_code, property_type').eq('workspace_id', workspace!.id).order('address');
      if (error) throw error;
      return (data ?? []) as PropertyRecord[];
    },
  });
  const casePropertiesQuery = useQuery({
    queryKey: ['perito-case-properties', workspace?.id, id],
    enabled: !!workspace?.id && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_case_properties').select('id, property_id, is_primary').eq('workspace_id', workspace!.id).eq('case_id', id!);
      if (error) throw error;
      return (data ?? []) as CaseProperty[];
    },
  });
  const inspectionTechniciansQuery = useQuery({
    queryKey: ['perito-inspection-technicians', workspace?.id],
    enabled: !!workspace?.id && canWrite,
    queryFn: async () => {
      const [{ data: members, error: membersError }, { data: owner, error: ownerError }] = await Promise.all([
        supabase.from('workspace_members').select('user_id, role').eq('workspace_id', workspace!.id),
        supabase.from('workspaces').select('user_id').eq('id', workspace!.id).maybeSingle(),
      ]);
      if (membersError) throw membersError;
      if (ownerError) throw ownerError;
      const rows: WorkspaceTechnician[] = (members ?? []).map((member) => ({ user_id: member.user_id, role: member.role }));
      if (owner?.user_id && !rows.some((member) => member.user_id === owner.user_id)) rows.unshift({ user_id: owner.user_id, role: 'owner' });
      return rows.filter((member) => ['owner', 'editor', 'viewer'].includes(member.role));
    },
  });

  const participantsQuery = useQuery({
    queryKey: ['perito-case-participants', workspace?.id, id],
    enabled: !!workspace?.id && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_case_participants').select('id, display_name, participant_role, organisation, email, phone, notes, created_at').eq('workspace_id', workspace!.id).eq('case_id', id!).order('created_at');
      if (error) throw error;
      return (data ?? []) as Participant[];
    },
  });
  const linkProperty = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !id || !selectedPropertyId) throw new Error('Seleccione um imóvel.');
      const { error } = await (supabase as any).rpc('perito_link_case_property', { _workspace_id: workspace.id, _case_id: id, _property_id: selectedPropertyId, _is_primary: (casePropertiesQuery.data?.length ?? 0) === 0 });
      if (error) throw error;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['perito-case-properties', workspace?.id, id] }); setSelectedPropertyId(''); toast.success('Imóvel associado ao processo.'); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível associar o imóvel.'),
  });
  const createAndLinkProperty = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !id) throw new Error('Processo ou workspace não seleccionado.');
      const { error } = await (supabase as any).rpc('perito_create_case_property', {
        _workspace_id: workspace.id, _case_id: id, _address: propertyAddress.trim(),
        _postal_code: propertyPostalCode.trim() || null, _locality: propertyLocality.trim() || null,
        _property_type: propertyType, _description: null,
      });
      if (error) throw error;
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['perito-properties', workspace?.id] }), queryClient.invalidateQueries({ queryKey: ['perito-case-properties', workspace?.id, id] })]); setPropertyAddress(''); setPropertyPostalCode(''); setPropertyLocality(''); setPropertyType('unknown'); toast.success('Imóvel criado e associado ao processo.'); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível criar e associar o imóvel.'),
  });

  const addParticipant = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !id) throw new Error('Processo ou workspace não seleccionado.');
      const { error } = await (supabase as any).rpc('perito_add_case_participant', { _workspace_id: workspace.id, _case_id: id, _display_name: participantName.trim(), _participant_role: participantRole.trim(), _organisation: participantOrganisation.trim() || null, _email: participantEmail.trim() || null, _phone: participantPhone.trim() || null, _notes: participantNotes.trim() || null });
      if (error) throw error;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['perito-case-participants', workspace?.id, id] }); setParticipantName(''); setParticipantRole(''); setParticipantOrganisation(''); setParticipantEmail(''); setParticipantPhone(''); setParticipantNotes(''); toast.success('Interveniente registado.'); },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível registar o interveniente.'),
  });

  const inspectionsQuery = useQuery({
    queryKey: ['perito-inspections', workspace?.id, id],
    enabled: !!workspace?.id && !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('perito_inspections')
        .select('id, property_id, inspection_type, lead_technician_id, status, scheduled_at, performed_at, methodology, limitations, created_at')
        .eq('workspace_id', workspace!.id).eq('case_id', id!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Inspection[];
    },
  });

  const createInspection = useMutation({
    mutationFn: async () => {
      if (!workspace?.id || !id) throw new Error('Processo ou workspace não seleccionado.');
      if (!selectedInspectionPropertyId) throw new Error('Seleccione o imóvel abrangido pela vistoria. Associe primeiro um imóvel ao processo, se necessário.');
      const { data, error } = await (supabase as any).rpc('perito_create_inspection_with_type_and_technician', {
        _workspace_id: workspace.id,
        _case_id: id,
        _scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        _methodology: methodology.trim() || null,
        _limitations: limitations.trim() || null,
        _property_id: selectedInspectionPropertyId,
        _inspection_type: inspectionType.trim(),
        _technician_id: selectedInspectionTechnicianId || null,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['perito-inspections', workspace?.id, id] });
      toast.success('Vistoria criada.');
      setShowNewInspection(false);
      setMethodology('');
      setLimitations('');
      setScheduledAt('');
      setInspectionType('');
      setSelectedInspectionPropertyId('');
      setSelectedInspectionTechnicianId('');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível criar a vistoria.'),
  });

  if (caseQuery.isLoading) return <QueryState loading skeletonRows={3}>{null}</QueryState>;
  if (caseQuery.isError) return <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar o processo.</p><Button size="sm" variant="outline" onClick={() => caseQuery.refetch()} disabled={caseQuery.isFetching}>Tentar novamente</Button></div>;
  if (!caseQuery.data) return <div className="space-y-4"><p className="text-sm text-muted-foreground">Processo não encontrado neste workspace.</p><Button asChild variant="outline"><Link to="/perito"><ArrowLeft className="mr-2 h-4 w-4" />Voltar aos processos</Link></Button></div>;

  const record = caseQuery.data;
  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/perito"><ArrowLeft className="mr-2 h-4 w-4" />Processos</Link></Button>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title={record.title} description={`Processo ${record.reference}`} />
        <Badge variant="outline">{record.status}</Badge>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Identificação e âmbito</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div><p className="text-xs text-muted-foreground">Referência</p><p className="font-medium">{record.reference}</p></div>
          <div><p className="text-xs text-muted-foreground">Data de entrada</p><p className="font-medium">{record.received_at ? new Date(record.received_at).toLocaleDateString('pt-PT') : 'Não indicada'}</p></div>
          <div><p className="text-xs text-muted-foreground">Prazo</p><p className="font-medium">{record.due_at ? new Date(record.due_at).toLocaleDateString('pt-PT') : 'Não definido'}</p></div>
          <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Âmbito</p><p className="whitespace-pre-wrap text-sm">{record.scope || 'Não especificado.'}</p></div>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Imóveis associados</h2><p className="text-sm text-muted-foreground">Identifique os imóveis abrangidos por este processo.</p></div>
        {casePropertiesQuery.isLoading || propertiesQuery.isLoading ? <QueryState loading skeletonRows={1}>{null}</QueryState> : casePropertiesQuery.isError || propertiesQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar os imóveis associados e os respectivos dados.</p><Button size="sm" variant="outline" onClick={() => { void casePropertiesQuery.refetch(); void propertiesQuery.refetch(); }} disabled={casePropertiesQuery.isFetching || propertiesQuery.isFetching}>Tentar novamente</Button></div> : <div className="space-y-2">{(casePropertiesQuery.data ?? []).map((link) => { const property = (propertiesQuery.data ?? []).find((item) => item.id === link.property_id); return <Card key={link.id}><CardContent className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-medium">{property?.address ?? 'Imóvel sem dados disponíveis'}</p><p className="text-xs text-muted-foreground">{[property?.postal_code, property?.locality, property?.property_type].filter(Boolean).join(' · ')}</p></div><div className="flex items-center gap-2">{link.is_primary && <Badge variant="secondary">Principal</Badge>}<Button asChild size="sm" variant="outline"><Link to={'/perito/imoveis/' + link.property_id}>Histórico</Link></Button></div></CardContent></Card>; })}{!casePropertiesQuery.data?.length && <p className="text-sm text-muted-foreground">Ainda não há imóveis associados.</p>}</div>}
        {canWrite && <Card><CardHeader><CardTitle className="text-base">Associar imóvel existente</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2"><Select value={selectedPropertyId} onValueChange={setSelectedPropertyId}><SelectTrigger className="min-w-[220px] flex-1"><SelectValue placeholder="Seleccionar imóvel" /></SelectTrigger><SelectContent>{(propertiesQuery.data ?? []).filter((property) => !(casePropertiesQuery.data ?? []).some((link) => link.property_id === property.id)).map((property) => <SelectItem key={property.id} value={property.id}>{property.address}{property.locality ? ` — ${property.locality}` : ''}</SelectItem>)}</SelectContent></Select><Button onClick={() => linkProperty.mutate()} disabled={linkProperty.isPending || !selectedPropertyId}>{linkProperty.isPending ? 'A associar…' : 'Associar'}</Button></CardContent></Card>}
        {canWrite && <Card><CardHeader><CardTitle className="text-base">Registar novo imóvel neste processo</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><Input aria-label="Morada do imóvel" placeholder="Morada completa" value={propertyAddress} onChange={(e) => setPropertyAddress(e.target.value)} maxLength={300} /><Input aria-label="Localidade do imóvel" placeholder="Localidade" value={propertyLocality} onChange={(e) => setPropertyLocality(e.target.value)} maxLength={160} /><Input aria-label="Código postal do imóvel" placeholder="Código postal" value={propertyPostalCode} onChange={(e) => setPropertyPostalCode(e.target.value)} maxLength={20} /><Select value={propertyType} onValueChange={setPropertyType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unknown">Por classificar</SelectItem><SelectItem value="residential">Residencial</SelectItem><SelectItem value="commercial">Comercial</SelectItem><SelectItem value="industrial">Industrial</SelectItem><SelectItem value="mixed">Misto</SelectItem><SelectItem value="land">Terreno</SelectItem><SelectItem value="other">Outro</SelectItem></SelectContent></Select><div className="sm:col-span-2"><Button onClick={() => createAndLinkProperty.mutate()} disabled={createAndLinkProperty.isPending || propertyAddress.trim().length < 3}>{createAndLinkProperty.isPending ? 'A criar…' : 'Criar e associar imóvel'}</Button></div></CardContent></Card>}
      </section>

      <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Intervenientes</h2><p className="text-sm text-muted-foreground">Pessoas e entidades relacionadas com o processo. Estes registos não concedem acesso à plataforma.</p></div>
        {participantsQuery.isLoading ? <QueryState loading skeletonRows={2}>{null}</QueryState> : participantsQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar os intervenientes.</p><Button size="sm" variant="outline" onClick={() => participantsQuery.refetch()} disabled={participantsQuery.isFetching}>Tentar novamente</Button></div> : !participantsQuery.data?.length ? <p className="text-sm text-muted-foreground">Ainda não existem intervenientes registados.</p> : <div className="grid gap-2 sm:grid-cols-2">{participantsQuery.data.map((person) => <Card key={person.id}><CardContent className="space-y-1 py-3"><p className="font-medium">{person.display_name}</p><Badge variant="outline">{person.participant_role}</Badge>{person.organisation && <p className="text-sm">{person.organisation}</p>}{person.email && <p className="text-sm text-muted-foreground">{person.email}</p>}{person.phone && <p className="text-sm text-muted-foreground">{person.phone}</p>}{person.notes && <p className="whitespace-pre-wrap pt-1 text-xs text-muted-foreground">{person.notes}</p>}</CardContent></Card>)}</div>}
        {canWrite && <Card><CardHeader><CardTitle className="text-base">Adicionar interveniente</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><Input aria-label="Nome do interveniente" placeholder="Nome / denominação" value={participantName} onChange={(e) => setParticipantName(e.target.value)} maxLength={200} /><Input aria-label="Qualidade no processo" placeholder="Qualidade (ex.: perito, cliente, proprietário)" value={participantRole} onChange={(e) => setParticipantRole(e.target.value)} maxLength={100} /><Input aria-label="Organização" placeholder="Organização (opcional)" value={participantOrganisation} onChange={(e) => setParticipantOrganisation(e.target.value)} maxLength={200} /><Input aria-label="Email" placeholder="Email (opcional)" type="email" value={participantEmail} onChange={(e) => setParticipantEmail(e.target.value)} maxLength={254} /><Input aria-label="Telefone" placeholder="Telefone (opcional)" value={participantPhone} onChange={(e) => setParticipantPhone(e.target.value)} maxLength={40} /><Input aria-label="Notas" placeholder="Notas (opcional)" value={participantNotes} onChange={(e) => setParticipantNotes(e.target.value)} maxLength={3000} /><div className="sm:col-span-2"><Button onClick={() => addParticipant.mutate()} disabled={addParticipant.isPending || participantName.trim().length < 2 || participantRole.trim().length < 2}>{addParticipant.isPending ? 'A guardar…' : 'Registar interveniente'}</Button></div></CardContent></Card>}
      </section>


      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Vistorias</h2><p className="text-sm text-muted-foreground">Registos de observação no local e respectivas limitações.</p></div>
          {canWrite && <Button onClick={() => setShowNewInspection((value) => !value)}><Plus className="mr-2 h-4 w-4" />Nova vistoria</Button>}
        </div>

        {inspectionsQuery.isLoading ? <QueryState loading skeletonRows={2}>{null}</QueryState> : inspectionsQuery.isError ? <div className="space-y-2"><p className="text-sm text-destructive">Não foi possível carregar as vistorias.</p><Button size="sm" variant="outline" onClick={() => inspectionsQuery.refetch()} disabled={inspectionsQuery.isFetching}>Tentar novamente</Button></div> : !inspectionsQuery.data?.length ? (
          <Card><CardContent className="py-8 text-center"><ClipboardList className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" /><p className="text-sm text-muted-foreground">Ainda não existem vistorias neste processo.</p></CardContent></Card>
        ) : <div className="grid gap-3 md:grid-cols-2">{inspectionsQuery.data.map((inspection) => <div key={inspection.id} className="space-y-2"><Link to={`/perito/processo/${id}/vistoria/${inspection.id}`} className="block"><Card className="h-full transition-colors hover:border-primary/50"><CardHeader className="pb-2"><div className="flex items-center justify-between gap-2"><CardTitle className="text-base">Vistoria</CardTitle><Badge variant="outline">{inspectionLabels[inspection.status] ?? inspection.status}</Badge></div></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground">{inspection.inspection_type && <p><strong className="text-foreground">Tipo:</strong> {inspection.inspection_type}</p>}{inspection.property_id && <p><strong className="text-foreground">Imóvel:</strong> {(propertiesQuery.data ?? []).find((property) => property.id === inspection.property_id)?.address ?? 'Imóvel associado'}</p>}{!inspection.property_id && <p className="text-amber-700 dark:text-amber-400">Imóvel ainda não identificado nesta vistoria.</p>}{inspection.scheduled_at && <p className="flex items-center gap-2"><CalendarClock className="h-4 w-4" />Agendada para {new Date(inspection.scheduled_at).toLocaleString('pt-PT')}</p>}{inspection.methodology && <p><strong className="text-foreground">Metodologia:</strong> {inspection.methodology}</p>}{inspection.limitations && <p><strong className="text-foreground">Limitações:</strong> {inspection.limitations}</p>}</CardContent></Card></Link><PeritoInspectionAssignment workspaceId={workspace!.id} inspectionId={inspection.id} assignedTechnicianId={inspection.lead_technician_id} canWrite={canWrite} />{canWrite && !inspection.property_id && <PeritoInspectionPropertyAssignment workspaceId={workspace!.id} caseId={id!} inspectionId={inspection.id} caseProperties={casePropertiesQuery.data ?? []} properties={propertiesQuery.data ?? []} />}</div>)}</div>}
        {showNewInspection && <Card><CardHeader><CardTitle className="text-base">Preparar vistoria</CardTitle></CardHeader><CardContent className="space-y-3">
          <div className="space-y-1"><label className="text-sm font-medium">Imóvel abrangido</label><Select value={selectedInspectionPropertyId} onValueChange={setSelectedInspectionPropertyId}><SelectTrigger><SelectValue placeholder="Seleccionar imóvel do processo" /></SelectTrigger><SelectContent>{(casePropertiesQuery.data ?? []).map((link) => { const property = (propertiesQuery.data ?? []).find((item) => item.id === link.property_id); return <SelectItem key={link.property_id} value={link.property_id}>{property?.address ?? 'Imóvel sem morada disponível'}{link.is_primary ? ' · Principal' : ''}</SelectItem>; })}</SelectContent></Select>{!casePropertiesQuery.isLoading && !casePropertiesQuery.isError && !casePropertiesQuery.data?.length && <p className="text-xs text-destructive">Associe primeiro um imóvel a este processo para poder criar a vistoria.</p>}{casePropertiesQuery.isError && <p className="text-xs text-destructive">Não foi possível carregar os imóveis do processo.</p>}</div>
          <div className="space-y-1"><label htmlFor="perito-inspection-type" className="text-sm font-medium">Tipo de vistoria</label><Input id="perito-inspection-type" value={inspectionType} onChange={(event) => setInspectionType(event.target.value)} maxLength={120} placeholder="Ex.: Vistoria de entrada, pré-compra, periódica…" /></div>
          <div className="space-y-1"><label className="text-sm font-medium">Técnico responsável (opcional)</label><Select value={selectedInspectionTechnicianId} onValueChange={setSelectedInspectionTechnicianId}><SelectTrigger><SelectValue placeholder={inspectionTechniciansQuery.isLoading ? 'A carregar membros…' : 'Seleccionar técnico responsável'} /></SelectTrigger><SelectContent>{(inspectionTechniciansQuery.data ?? []).map((member) => <SelectItem key={member.user_id} value={member.user_id}>{member.role === 'owner' ? 'Proprietário' : member.role === 'editor' ? 'Editor' : 'Viewer'} · {member.user_id.slice(0, 8)}</SelectItem>)}</SelectContent></Select>{inspectionTechniciansQuery.isError && <div className="flex items-center gap-2"><p className="text-xs text-destructive">Não foi possível carregar os membros.</p><Button size="sm" variant="outline" onClick={() => inspectionTechniciansQuery.refetch()} disabled={inspectionTechniciansQuery.isFetching}>Tentar novamente</Button></div>}<p className="text-xs text-muted-foreground">Pode atribuir um técnico agora ou fazê-lo depois. A atribuição não altera as permissões do workspace.</p></div>
          <div className="space-y-1"><label htmlFor="perito-scheduled-at" className="text-sm font-medium">Data e hora previstas (opcional)</label><Input id="perito-scheduled-at" type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} /></div>
          <div className="space-y-1"><label htmlFor="perito-methodology" className="text-sm font-medium">Metodologia (opcional)</label><Textarea id="perito-methodology" value={methodology} onChange={(event) => setMethodology(event.target.value)} placeholder="Ex.: inspecção visual e medições não destrutivas." /></div>
          <div className="space-y-1"><label htmlFor="perito-limitations" className="text-sm font-medium">Limitações previstas (opcional)</label><Textarea id="perito-limitations" value={limitations} onChange={(event) => setLimitations(event.target.value)} placeholder="Ex.: zonas inacessíveis ou elementos ocultos." /></div>
          <div className="flex gap-2"><Button onClick={() => createInspection.mutate()} disabled={createInspection.isPending || casePropertiesQuery.isLoading || casePropertiesQuery.isError || !casePropertiesQuery.data?.length || !selectedInspectionPropertyId || inspectionType.trim().length < 2}>{createInspection.isPending ? 'A criar…' : 'Criar vistoria'}</Button><Button variant="outline" onClick={() => setShowNewInspection(false)}>Cancelar</Button></div>
        </CardContent></Card>}
      </section>

      {id && <PeritoReportsSection caseId={id} />}
    </div>
  );
}
