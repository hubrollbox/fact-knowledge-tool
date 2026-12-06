import { PageHeader } from '@/modules/experience/components/PageHeader';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { inspectDb, InspectEstablishment, InspectArea, InspectEquipment, InspectEstablishmentMembership } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, Loader2, Plus, Users, MapPin, Wrench, XCircle } from 'lucide-react';

type CoreMember = { user_id: string; role: string };
type InspectRole = InspectEstablishmentMembership['role'];

const inspectRoleLabel = (role: InspectRole) => role === 'manager' ? 'Gerente' : role === 'haccp_responsible' ? 'Responsável HACCP' : role === 'viewer' ? 'Consulta (só leitura)' : 'Colaborador';

function EstablishmentSetup() {
  const { establishmentId = '' } = useParams();
  const navigate = useNavigate();
  const { workspace, moduloSlug, isLoading: workspaceLoading } = useModuloActivo();
  const { user } = useAuth();
  const { isOwner, isLoading: roleLoading } = useWorkspaceRole();
  const queryClient = useQueryClient();

  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState<InspectRole>('manager');
  const [areaCode, setAreaCode] = useState('');
  const [areaName, setAreaName] = useState('');
  const [areaDescription, setAreaDescription] = useState('');
  const [equipmentType, setEquipmentType] = useState('');
  const [equipmentCode, setEquipmentCode] = useState('');
  const [equipmentName, setEquipmentName] = useState('');
  const [equipmentArea, setEquipmentArea] = useState('none');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [installedAt, setInstalledAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [timeZone, setTimeZone] = useState('');

  const establishmentQuery = useQuery({
    queryKey: ['inspect-establishment', establishmentId],
    enabled: !!establishmentId && moduloSlug === 'inspect',
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_establishments').select('*').eq('id', establishmentId).maybeSingle();
      if (error) throw error;
      return data as InspectEstablishment | null;
    },
  });
  const establishment = establishmentQuery.data;
  const organisationId = establishment?.inspect_organisation_id;

  useEffect(() => {
    setTimeZone(establishment?.time_zone ?? '');
  }, [establishment?.id, establishment?.time_zone]);

  const membershipsQuery = useQuery({
    queryKey: ['inspect-establishment-memberships', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_establishment_memberships').select('*').eq('establishment_id', establishmentId).order('valid_from', { ascending: false });
      if (error) throw error;
      return data as InspectEstablishmentMembership[];
    },
  });
  const areasQuery = useQuery({
    queryKey: ['inspect-areas', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_areas').select('*').eq('establishment_id', establishmentId).order('name');
      if (error) throw error;
      return data as InspectArea[];
    },
  });
  const equipmentQuery = useQuery({
    queryKey: ['inspect-equipment', establishmentId],
    enabled: !!organisationId,
    queryFn: async () => {
      const { data, error } = await inspectDb.from('inspect_equipment').select('*').eq('establishment_id', establishmentId).order('name');
      if (error) throw error;
      return data as InspectEquipment[];
    },
  });
  const coreMembersQuery = useQuery({
    queryKey: ['inspect-core-members', workspace?.id],
    enabled: !!workspace?.id && (isOwner || (membershipsQuery.data ?? []).some(item => item.user_id === user?.id && item.role === 'manager' && !item.valid_until)),
    queryFn: async () => {
      const [{ data: members, error: membersError }, { data: owner, error: ownerError }] = await Promise.all([
        supabase.from('workspace_members').select('user_id, role').eq('workspace_id', workspace!.id).in('role', ['editor', 'viewer']),
        supabase.from('workspaces').select('user_id').eq('id', workspace!.id).maybeSingle(),
      ]);
      if (membersError) throw membersError;
      if (ownerError) throw ownerError;
      const rows: CoreMember[] = (members ?? []).map(item => ({ user_id: item.user_id, role: item.role }));
      if (owner?.user_id && !rows.some(item => item.user_id === owner.user_id)) rows.unshift({ user_id: owner.user_id, role: 'owner' });
      return rows;
    },
  });

  const memberships = membershipsQuery.data ?? [];
  const activeMemberships = memberships.filter(item => !item.valid_until);
  const isManager = activeMemberships.some(item => item.user_id === user?.id && item.role === 'manager');
  const hasManager = activeMemberships.some(item => item.role === 'manager');
  const canGrantManager = isOwner && !hasManager;
  const canManageTeam = isManager || isOwner;
  const canGrantOtherRoles = isManager;
  const members = coreMembersQuery.data ?? [];
  const selectedCoreMember = members.find(item => item.user_id === memberUserId);
  const targetCanWrite = selectedCoreMember?.role === 'owner' || selectedCoreMember?.role === 'editor';
  const availableRoles: InspectRole[] = canGrantManager
    ? (selectedCoreMember?.role === 'editor' ? ['manager'] : [])
    : canGrantOtherRoles
      ? (targetCanWrite ? ['haccp_responsible', 'staff', 'viewer'] : selectedCoreMember?.role === 'viewer' ? ['viewer'] : [])
      : [];
  const roleForForm: InspectRole = availableRoles.includes(memberRole) ? memberRole : (availableRoles[0] ?? 'viewer');
  const canCreateStructure = isManager;

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['inspect-establishment', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-establishment-memberships', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-areas', establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ['inspect-equipment', establishmentId] }),
    ]);
  };
  const run = async (action: () => Promise<void>, success = 'Registo guardado') => {
    setBusy(true);
    try { await action(); await refresh(); toast({ title: success }); }
    catch (error) { toast({ title: 'Não foi possível guardar', description: error instanceof Error ? error.message : 'Erro inesperado', variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const grantMembership = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId || !memberUserId) return;
    void run(async () => {
      const { error } = await inspectDb.from('inspect_establishment_memberships').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId, user_id: memberUserId, role: roleForForm,
      });
      if (error) throw error;
      setMemberUserId('');
    }, 'Atribuição criada');
  };
  const revokeMembership = (membership: InspectEstablishmentMembership) => void run(async () => {
    const { error } = await inspectDb.from('inspect_establishment_memberships').update({ valid_until: new Date().toISOString() }).eq('id', membership.id);
    if (error) throw error;
  }, 'Atribuição terminada');

  const createArea = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId) return;
    void run(async () => {
      const { error } = await inspectDb.from('inspect_areas').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        code: areaCode.trim(), name: areaName.trim(), description: areaDescription.trim() || null,
      });
      if (error) throw error;
      setAreaCode(''); setAreaName(''); setAreaDescription('');
    }, 'Área criada');
  };
  const createEquipment = (event: FormEvent) => {
    event.preventDefault();
    if (!organisationId) return;
    void run(async () => {
      const { error } = await inspectDb.from('inspect_equipment').insert({
        inspect_organisation_id: organisationId, establishment_id: establishmentId,
        area_id: equipmentArea === 'none' ? null : equipmentArea,
        equipment_type: equipmentType.trim(), code: equipmentCode.trim(), name: equipmentName.trim(),
        manufacturer: manufacturer.trim() || null, model: model.trim() || null,
        serial_number: serialNumber.trim() || null, installed_at: installedAt || null,
      });
      if (error) throw error;
      setEquipmentType(''); setEquipmentCode(''); setEquipmentName(''); setEquipmentArea('none');
      setManufacturer(''); setModel(''); setSerialNumber(''); setInstalledAt('');
    }, 'Equipamento registado');
  };

  if (workspaceLoading || roleLoading || establishmentQuery.isLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if (!workspace || moduloSlug !== 'inspect') return <div className="mx-auto max-w-2xl p-8"><h1 className="text-xl font-semibold">FKT Inspect</h1><p className="mt-2 text-sm text-muted-foreground">Esta área só está disponível num workspace com o módulo Inspect activo.</p></div>;
  if (establishmentQuery.isError) return <div className="mx-auto max-w-2xl p-6"><Card><CardHeader><CardTitle>Configuração indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Não foi possível carregar o estabelecimento. Confirma se a migração de estrutura Inspect está aplicada e se tens acesso a este estabelecimento.</p><Button className="mt-4" variant="outline" onClick={() => navigate('/inspect')}>Voltar à carteira</Button></CardContent></Card></div>;
  if (!establishment) return <div className="p-8">Estabelecimento não encontrado.</div>;
  if (membershipsQuery.isError || areasQuery.isError || equipmentQuery.isError) return <div className="mx-auto max-w-2xl p-6"><Card><CardHeader><CardTitle>Estrutura Inspect ainda indisponível</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">A gestão de equipa, áreas e equipamentos depende da migração de estrutura Inspect. Não foram alterados dados.</p><Button className="mt-4" variant="outline" onClick={() => navigate('/inspect')}>Voltar à carteira</Button></CardContent></Card></div>;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild><Link to="/inspect"><ArrowLeft className="mr-2 h-4 w-4" />Voltar à carteira</Link></Button>
        <p className="text-sm font-medium text-muted-foreground">FKT Inspect · Configuração do estabelecimento</p>
        <PageHeader title={<>{establishment.display_name}</>} description={<>{[establishment.activity_description, establishment.locality].filter(Boolean).join(' · ')}</>} />
        <div className="flex flex-wrap gap-2 pt-2">
          <Button asChild><Link to={`/inspect/estabelecimento/${establishmentId}/haccp`}>Abrir plano HACCP</Link></Button>
          <Button variant="outline" asChild><Link to={`/inspect/estabelecimento/${establishmentId}/controlos`}>Controlos diários</Link></Button>
          <Button variant="outline" asChild><Link to={`/inspect/estabelecimento/${establishmentId}/higienizacao`}>Higienização</Link></Button>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Fuso horário do estabelecimento</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Necessário para validar datas de abertura de embalagens segundo a data civil local.
            Indica um identificador IANA, por exemplo <code>Europe/Lisbon</code> ou <code>Atlantic/Azores</code>.
            Não é inferido automaticamente a partir da morada.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="inspect-time-zone">Fuso horário IANA</Label>
              <Input id="inspect-time-zone" value={timeZone} onChange={event => setTimeZone(event.target.value)} placeholder="Europe/Lisbon" maxLength={100} />
            </div>
            <div className="flex items-end">
              <Button disabled={busy || (timeZone.trim() === (establishment.time_zone ?? ''))} onClick={() => void run(async () => {
                const { error } = await inspectDb.from('inspect_establishments')
                  .update({ time_zone: timeZone.trim() || null })
                  .eq('id', establishmentId);
                if (error) throw error;
              }, 'Fuso horário actualizado')}>Guardar fuso horário</Button>
            </div>
          </div>
          {!establishment.time_zone && <p className="text-sm text-amber-700">Ainda não configurado. O registo de abertura de embalagens ficará bloqueado até ser definido.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Users className="h-5 w-5" /> Equipa e responsabilidades</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {canManageTeam && (canGrantManager || canGrantOtherRoles) && (
            <form onSubmit={grantMembership} className="grid gap-3 md:grid-cols-[1.4fr_1fr_auto]">
              <div className="space-y-1"><Label>Utilizador do workspace</Label><Select value={memberUserId} onValueChange={setMemberUserId}><SelectTrigger><SelectValue placeholder="Seleccionar utilizador" /></SelectTrigger><SelectContent>{members.filter(item => item.user_id !== user?.id && !activeMemberships.some(active => active.user_id === item.user_id && active.role === memberRole)).map(item => <SelectItem key={item.user_id} value={item.user_id}>{item.role} · {item.user_id.slice(0, 8)}…</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Função Inspect</Label><Select value={roleForForm} disabled={availableRoles.length === 0} onValueChange={value => setMemberRole(value as typeof memberRole)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{availableRoles.includes('manager') && <SelectItem value="manager">Gerente</SelectItem>}{availableRoles.includes('haccp_responsible') && <SelectItem value="haccp_responsible">Responsável HACCP</SelectItem>}{availableRoles.includes('staff') && <SelectItem value="staff">Colaborador</SelectItem>}{availableRoles.includes('viewer') && <SelectItem value="viewer">Consulta (só leitura)</SelectItem>}</SelectContent></Select></div>
              <div className="flex items-end"><Button type="submit" disabled={busy || !memberUserId || availableRoles.length === 0}><Plus className="mr-1 h-4 w-4" />Atribuir</Button></div>
            </form>
          )}
          {isOwner && !hasManager && <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">Ainda não existe gerente neste estabelecimento. Apenas o Owner do workspace pode atribuir o primeiro gerente.</p>}
          <div className="divide-y">{activeMemberships.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{inspectRoleLabel(item.role)}</p><p className="text-xs text-muted-foreground">{item.user_id}</p></div>{item.user_id !== user?.id && ((item.role === 'manager' && isOwner) || (item.role !== 'manager' && isManager)) && <Button variant="ghost" size="sm" disabled={busy} onClick={() => revokeMembership(item)}><XCircle className="mr-1 h-4 w-4" />Terminar função</Button>}</div>)}{activeMemberships.length === 0 && <p className="py-3 text-sm text-muted-foreground">Não há funções activas visíveis para esta conta.</p>}</div>
          {memberships.some(item => item.valid_until) && <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Ver histórico de funções terminadas</summary><div className="mt-2 divide-y">{memberships.filter(item => item.valid_until).map(item => <div key={item.id} className="py-2"><p>{inspectRoleLabel(item.role)} · {item.user_id}</p><p className="text-xs text-muted-foreground">Terminada em {new Date(item.valid_until!).toLocaleString('pt-PT')}</p></div>)}</div></details>}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><MapPin className="h-5 w-5" /> Áreas</CardTitle></CardHeader><CardContent className="space-y-4">
          {canCreateStructure && <form onSubmit={createArea} className="space-y-2"><div className="grid gap-2 sm:grid-cols-[1fr_2fr]"><div className="space-y-1"><Label>Código</Label><Input value={areaCode} onChange={e => setAreaCode(e.target.value)} maxLength={40} required /></div><div className="space-y-1"><Label>Nome da área</Label><Input value={areaName} onChange={e => setAreaName(e.target.value)} minLength={2} maxLength={120} required /></div></div><div className="space-y-1"><Label>Descrição (opcional)</Label><Textarea value={areaDescription} onChange={e => setAreaDescription(e.target.value)} maxLength={500} rows={2} /></div><Button type="submit" disabled={busy || areaCode.trim().length < 1 || areaName.trim().length < 2}><Plus className="mr-1 h-4 w-4" />Adicionar área</Button></form>}
          <div className="divide-y">{(areasQuery.data ?? []).map(area => <div key={area.id} className="py-3"><p className="font-medium">{area.name}</p><p className="text-xs text-muted-foreground">{area.code} · {area.status === 'active' ? 'Activa' : area.status}</p>{area.description && <p className="mt-1 text-sm text-muted-foreground">{area.description}</p>}</div>)}{(areasQuery.data ?? []).length === 0 && <p className="py-3 text-sm text-muted-foreground">Ainda não foram registadas áreas.</p>}</div>
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Wrench className="h-5 w-5" /> Equipamentos</CardTitle></CardHeader><CardContent className="space-y-4">
          {canCreateStructure && <form onSubmit={createEquipment} className="space-y-2">
            <div className="grid gap-2 sm:grid-cols-2"><div className="space-y-1"><Label>Tipo</Label><Input value={equipmentType} onChange={e => setEquipmentType(e.target.value)} maxLength={80} required placeholder="Ex.: Câmara frigorífica" /></div><div className="space-y-1"><Label>Código</Label><Input value={equipmentCode} onChange={e => setEquipmentCode(e.target.value)} maxLength={40} required /></div></div>
            <div className="space-y-1"><Label>Designação</Label><Input value={equipmentName} onChange={e => setEquipmentName(e.target.value)} minLength={2} maxLength={120} required /></div>
            <div className="space-y-1"><Label>Área (opcional)</Label><Select value={equipmentArea} onValueChange={setEquipmentArea}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem área associada</SelectItem>{(areasQuery.data ?? []).filter(area => area.status === 'active').map(area => <SelectItem key={area.id} value={area.id}>{area.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-2 sm:grid-cols-2"><Input aria-label="Fabricante" placeholder="Fabricante (opcional)" value={manufacturer} onChange={e => setManufacturer(e.target.value)} maxLength={120} /><Input aria-label="Modelo" placeholder="Modelo (opcional)" value={model} onChange={e => setModel(e.target.value)} maxLength={120} /></div>
            <div className="grid gap-2 sm:grid-cols-2"><Input aria-label="Número de série" placeholder="N.º de série (opcional)" value={serialNumber} onChange={e => setSerialNumber(e.target.value)} maxLength={120} /><div className="space-y-1"><Label>Data de instalação</Label><Input type="date" value={installedAt} onChange={e => setInstalledAt(e.target.value)} /></div></div>
            <Button type="submit" disabled={busy || equipmentType.trim().length < 2 || equipmentCode.trim().length < 1 || equipmentName.trim().length < 2}><Plus className="mr-1 h-4 w-4" />Adicionar equipamento</Button>
          </form>}
          <div className="divide-y">{(equipmentQuery.data ?? []).map(item => <div key={item.id} className="py-3"><p className="font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.code} · {item.equipment_type} · {item.status === 'active' ? 'Activo' : item.status}</p><p className="text-xs text-muted-foreground">{[item.manufacturer, item.model, item.serial_number].filter(Boolean).join(' · ') || 'Sem dados de fabricante'}</p></div>)}{(equipmentQuery.data ?? []).length === 0 && <p className="py-3 text-sm text-muted-foreground">Ainda não foram registados equipamentos.</p>}</div>
        </CardContent></Card>
      </div>
    </div>
  );
}

export default function InspectEstablishmentSetup() {
  return <ProtectedRoute><AppLayout><EstablishmentSetup /></AppLayout></ProtectedRoute>;
}
