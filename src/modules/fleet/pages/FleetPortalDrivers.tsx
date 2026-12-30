import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CarFront, Link2, ShieldCheck, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

function IncidentManagerCard({ incident, onSaved }: {
  incident: {
    incident_id: string;
    driver_name: string;
    driver_email: string;
    vehicle_name: string;
    registration_number: string | null;
    category: string;
    description: string;
    occurred_at: string;
    status: string;
    created_at: string;
    manager_response: string | null;
    responded_at: string | null;
  };
  onSaved: () => Promise<void>;
}) {
  const [status, setStatus] = useState(incident.status);
  const [response, setResponse] = useState(incident.manager_response ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving || (response.trim().length > 0 && response.trim().length < 3)) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_update_incident', {
        _incident_id: incident.incident_id,
        _status: status,
        _response: response.trim() || null,
      });
      if (error) throw error;
      toast.success('Ocorrência actualizada.');
      await onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível actualizar a ocorrência.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{incident.driver_name} · {incident.vehicle_name}</p>
        <Badge variant={incident.status === 'resolved' || incident.status === 'closed' ? 'secondary' : 'default'}>
          {incident.status === 'received' ? 'Recebida' : incident.status === 'in_review' ? 'Em análise' : incident.status === 'resolved' ? 'Resolvida' : 'Fechada'}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">{incident.driver_email}{incident.registration_number ? ` · ${incident.registration_number}` : ''}</p>
      <p className="text-sm font-medium">{incident.category}</p>
      <p className="whitespace-pre-wrap text-sm">{incident.description}</p>
      <p className="text-xs text-muted-foreground">Ocorrido em {new Date(incident.occurred_at).toLocaleString('pt-PT')} · Recebido em {new Date(incident.created_at).toLocaleString('pt-PT')}</p>
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
        <div className="space-y-1">
          <Label>Estado</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="received">Recebida</SelectItem>
              <SelectItem value="in_review">Em análise</SelectItem>
              <SelectItem value="resolved">Resolvida</SelectItem>
              <SelectItem value="closed">Fechada</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Resposta ao motorista</Label>
          <Textarea value={response} onChange={(event) => setResponse(event.target.value)} maxLength={5000} placeholder="Escreva uma resposta que ficará visível no Portal do Motorista." />
        </div>
      </div>
      {incident.responded_at && <p className="text-xs text-muted-foreground">Última resposta: {new Date(incident.responded_at).toLocaleString('pt-PT')}</p>}
      <Button size="sm" onClick={() => void save()} disabled={saving || (response.trim().length > 0 && response.trim().length < 3)}>
        {saving ? 'A guardar…' : 'Guardar actualização'}
      </Button>
    </div>
  );
}

export default function FleetPortalDrivers() {
  const { workspace } = useModuloActivo();
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState('');
  const [assignmentId, setAssignmentId] = useState('');
  const [revokeReason, setRevokeReason] = useState('Afectação terminada');
  const [saving, setSaving] = useState(false);
  const [taskDriverGrantId, setTaskDriverGrantId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [taskRevokeReason, setTaskRevokeReason] = useState('Tarefa retirada do Portal');
  const [checklistDriverGrantId, setChecklistDriverGrantId] = useState('');
  const [checklistTitle, setChecklistTitle] = useState('');
  const [checklistDescription, setChecklistDescription] = useState('');
  const [checklistItems, setChecklistItems] = useState('');
  const [checklistRevokeReason, setChecklistRevokeReason] = useState('Checklist retirado do Portal');
  const [instructionDriverGrantId, setInstructionDriverGrantId] = useState('');
  const [instructionTitle, setInstructionTitle] = useState('');
  const [instructionBody, setInstructionBody] = useState('');
  const [instructionRevokeReason, setInstructionRevokeReason] = useState('Instrução retirada ou substituída');
  const [instructionSaving, setInstructionSaving] = useState(false);
  const [checklistSaving, setChecklistSaving] = useState(false);

  const memberships = useQuery({
    queryKey: ['fkt-portal-memberships', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_portal_list_memberships', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
  const assignments = useQuery({
    queryKey: ['fleet-portal-driver-options', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_driver_assignment_options', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
  const grants = useQuery({
    queryKey: ['fleet-portal-driver-access', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_list_driver_access', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const selectedTaskDriverGrant = useMemo(
    () => grants.data?.find((grant) => grant.grant_id === taskDriverGrantId && grant.status === 'active'),
    [grants.data, taskDriverGrantId],
  );
  const taskOptions = useQuery({
    queryKey: ['fleet-portal-task-options', workspace?.id, selectedTaskDriverGrant?.assignment_id],
    enabled: Boolean(workspace?.id && selectedTaskDriverGrant?.assignment_id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_driver_task_options', {
        _workspace_id: workspace!.id,
        _assignment_id: selectedTaskDriverGrant!.assignment_id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
  const publishedTasks = useQuery({
    queryKey: ['fleet-portal-published-tasks', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_list_published_tasks', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const checklists = useQuery({
    queryKey: ['fleet-portal-checklists', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_list_checklists', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const instructions = useQuery({
    queryKey: ['fleet-portal-instructions', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_list_instructions', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
  const incidents = useQuery({
    queryKey: ['fleet-portal-incidents', workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_list_incident_details', {
        _workspace_id: workspace!.id,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const selectedAssignment = useMemo(
    () => assignments.data?.find((item) => item.assignment_id === assignmentId),
    [assignments.data, assignmentId],
  );

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fkt-portal-memberships', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-portal-driver-options', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-portal-driver-access', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-portal-incidents', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-portal-published-tasks', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-portal-task-options', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-portal-checklists', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-portal-instructions', workspace?.id] }),
    ]);
  };

  const grantAccess = async () => {
    if (!workspace?.id || !userId || !selectedAssignment || saving) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_grant_driver_access', {
        _workspace_id: workspace.id,
        _user_id: userId,
        _person_entity_id: selectedAssignment.person_entity_id,
        _assignment_id: selectedAssignment.assignment_id,
      });
      if (error) throw error;
      toast.success('Acesso ao Portal do Motorista concedido.');
      setAssignmentId('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível conceder o acesso.');
    } finally {
      setSaving(false);
    }
  };

  const publishTask = async () => {
    if (!selectedTaskDriverGrant || !taskId) return;
    try {
      const { error } = await supabase.rpc('fleet_portal_publish_task', {
        _driver_grant_id: selectedTaskDriverGrant.grant_id,
        _task_id: taskId,
      });
      if (error) throw error;
      toast.success('Tarefa publicada no Portal do Motorista.');
      setTaskId('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível publicar a tarefa.');
    }
  };

  const assignChecklist = async () => {
    const items = checklistItems.split('\n').map((item) => item.trim()).filter(Boolean);
    if (checklistSaving) return;
    if (!checklistDriverGrantId || checklistTitle.trim().length < 1 || items.length < 1 || items.length > 50) {
      toast.error('Seleccione um motorista, indique o título e escreva entre 1 e 50 itens (um por linha).');
      return;
    }
    setChecklistSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_assign_checklist', {
        _driver_grant_id: checklistDriverGrantId,
        _title: checklistTitle.trim(),
        _description: checklistDescription.trim(),
        _items: items,
      });
      if (error) throw error;
      toast.success('Checklist atribuído ao motorista.');
      setChecklistTitle('');
      setChecklistDescription('');
      setChecklistItems('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível atribuir o checklist.');
    } finally {
      setChecklistSaving(false);
    }
  };


  const publishInstruction = async () => {
    if (instructionSaving) return;
    if (!instructionDriverGrantId || instructionTitle.trim().length < 1 || instructionBody.trim().length < 1) {
      toast.error('Seleccione um motorista e preencha o título e o conteúdo da instrução.');
      return;
    }
    setInstructionSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_publish_instruction', {
        _driver_grant_id: instructionDriverGrantId,
        _title: instructionTitle.trim(),
        _body: instructionBody.trim(),
      });
      if (error) throw error;
      toast.success('Instrução publicada no Portal do Motorista.');
      setInstructionTitle('');
      setInstructionBody('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível publicar a instrução.');
    } finally {
      setInstructionSaving(false);
    }
  };

  const revokeInstruction = async (instructionId: string) => {
    if (instructionSaving) return;
    if (instructionRevokeReason.trim().length < 3) {
      toast.error('Indique um motivo com pelo menos 3 caracteres.');
      return;
    }
    setInstructionSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_revoke_instruction', {
        _instruction_id: instructionId,
        _reason: instructionRevokeReason.trim(),
      });
      if (error) throw error;
      toast.success('Instrução retirada do Portal.');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível retirar a instrução.');
    } finally {
      setInstructionSaving(false);
    }
  };

  const revokeChecklist = async (checklistId: string) => {
    if (checklistSaving) return;
    if (checklistRevokeReason.trim().length < 3) {
      toast.error('Indique um motivo com pelo menos 3 caracteres.');
      return;
    }
    setChecklistSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_revoke_checklist', {
        _checklist_id: checklistId,
        _reason: checklistRevokeReason.trim(),
      });
      if (error) throw error;
      toast.success('Checklist retirado do Portal.');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível retirar o checklist.');
    } finally {
      setChecklistSaving(false);
    }
  };

  const revokeTask = async (grantId: string) => {
    if (taskRevokeReason.trim().length < 3) {
      toast.error('Indique um motivo com pelo menos 3 caracteres.');
      return;
    }
    try {
      const { error } = await supabase.rpc('fleet_portal_revoke_task', {
        _grant_id: grantId,
        _reason: taskRevokeReason.trim(),
      });
      if (error) throw error;
      toast.success('Tarefa retirada do Portal do Motorista.');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível retirar a tarefa.');
    }
  };

  const revokeAccess = async (grantId: string) => {
    if (!revokeReason.trim() || revokeReason.trim().length < 3) {
      toast.error('Indique um motivo de revogação com pelo menos 3 caracteres.');
      return;
    }
    try {
      const { error } = await supabase.rpc('fleet_portal_revoke_driver_access', {
        _grant_id: grantId,
        _reason: revokeReason.trim(),
      });
      if (error) throw error;
      toast.success('Acesso do motorista revogado.');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível revogar o acesso.');
    }
  };

  if (!workspace?.id) {
    return <p role="alert" className="text-sm text-destructive">Não foi possível identificar o workspace activo.</p>;
  }

  const loading = memberships.isLoading || assignments.isLoading || grants.isLoading;
  const queryError = memberships.error || assignments.error || grants.error;
  const operationalQueryError = taskOptions.error || publishedTasks.error || checklists.error || instructions.error || incidents.error;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Portal do Motorista</h1>
        <p className="text-sm text-muted-foreground">Associe uma identidade externa a uma pessoa e a uma afectação Fleet activa. O motorista só verá a viatura explicitamente autorizada.</p>
      </div>

      {operationalQueryError && (
        <Card>
          <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar todos os dados operacionais do Portal.</p>
            <Button size="sm" variant="outline" onClick={() => void refresh()}>Tentar novamente</Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">Conceder acesso a uma afectação</CardTitle>
          </div>
          <CardDescription>
            Primeiro, convide o utilizador em Definições → FKT Portal e aguarde que aceite. Depois, associe a conta à entidade pessoal e à afectação correcta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {memberships.data?.length === 0 && !memberships.isLoading ? (
            <div className="rounded-md border border-dashed p-4">
              <p className="text-sm text-muted-foreground">Ainda não existem utilizadores externos com convite aceite.</p>
              <Button asChild variant="outline" className="mt-3">
                <Link to="/definicoes/portal">Gerir convites do FKT Portal</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Utilizador externo</Label>
                <Select value={userId} onValueChange={setUserId}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar utilizador" /></SelectTrigger>
                  <SelectContent>
                    {(memberships.data ?? []).map((member) => (
                      <SelectItem key={member.user_id} value={member.user_id}>{member.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Afectação activa</Label>
                <Select value={assignmentId} onValueChange={setAssignmentId}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar motorista e viatura" /></SelectTrigger>
                  <SelectContent>
                    {(assignments.data ?? []).map((assignment) => (
                      <SelectItem key={assignment.assignment_id} value={assignment.assignment_id}>
                        {assignment.person_name} — {assignment.vehicle_name}{assignment.registration_number ? ` (${assignment.registration_number})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          {assignments.data?.length === 0 && !assignments.isLoading && (
            <p className="text-sm text-muted-foreground">Não existem afectações activas de motorista a viaturas neste momento.</p>
          )}
          {queryError && (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-destructive">Não foi possível carregar os dados de gestão do portal.</p>
              <Button size="sm" variant="outline" onClick={() => void Promise.all([memberships.refetch(), assignments.refetch(), grants.refetch()])}>Tentar novamente</Button>
            </div>
          )}
          <Button onClick={grantAccess} disabled={saving || !userId || !selectedAssignment || loading}>
            <ShieldCheck className="mr-2 h-4 w-4" />{saving ? 'A conceder…' : 'Conceder acesso à viatura'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Acessos de motoristas</CardTitle>
          <CardDescription>As concessões são específicas por afectação. A revogação é aplicada no servidor às consultas seguintes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-md space-y-2">
            <Label htmlFor="fleet-portal-revoke-reason">Motivo de revogação</Label>
            <Input id="fleet-portal-revoke-reason" value={revokeReason} onChange={(event) => setRevokeReason(event.target.value)} maxLength={1000} />
          </div>
          {loading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar acessos…</p>
          ) : grants.data?.length ? (
            <div className="space-y-3">
              {grants.data.map((grant) => (
                <div key={grant.grant_id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{grant.person_name}</p>
                      <Badge variant={grant.status === 'active' ? 'default' : 'secondary'}>{grant.status === 'active' ? 'Activo' : 'Revogado'}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{grant.email}</p>
                    <p className="text-sm"><CarFront className="mr-1 inline h-4 w-4" />{grant.vehicle_name}{grant.registration_number ? ` · ${grant.registration_number}` : ''}</p>
                  </div>
                  {grant.status === 'active' && (
                    <Button variant="outline" size="sm" className="shrink-0 text-destructive hover:text-destructive" onClick={() => void revokeAccess(grant.grant_id)}>
                      <XCircle className="mr-2 h-4 w-4" />Revogar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Ainda não foram concedidos acessos de motorista.</p>
          )}
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tarefas do Core publicadas no Portal</CardTitle>
          <CardDescription>Publique tarefas Fleet já existentes no FKT Core Planner. A publicação é específica para o motorista e para a afectação seleccionada.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Motorista e viatura</Label>
              <Select value={taskDriverGrantId} onValueChange={(value) => { setTaskDriverGrantId(value); setTaskId(''); }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar acesso activo" /></SelectTrigger>
                <SelectContent>
                  {(grants.data ?? []).filter((grant) => grant.status === 'active').map((grant) => (
                    <SelectItem key={grant.grant_id} value={grant.grant_id}>{grant.person_name} — {grant.vehicle_name} ({grant.email})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tarefa Fleet</Label>
              <Select value={taskId} onValueChange={setTaskId} disabled={!selectedTaskDriverGrant || taskOptions.isLoading}>
                <SelectTrigger><SelectValue placeholder={taskOptions.isLoading ? "A carregar tarefas…" : "Seleccionar tarefa"} /></SelectTrigger>
                <SelectContent>
                  {(taskOptions.data ?? []).map((task) => (
                    <SelectItem key={task.task_id} value={task.task_id}>{task.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {taskOptions.error && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as tarefas Fleet.</p>}
          {selectedTaskDriverGrant && taskOptions.data?.length === 0 && !taskOptions.isLoading && (
            <p className="text-sm text-muted-foreground">Não existem tarefas Fleet abertas ou em curso disponíveis para publicação.</p>
          )}
          {taskId && taskOptions.data?.find((task) => task.task_id === taskId)?.description && (
            <div className="rounded-md bg-muted/40 p-3">
              <p className="text-xs font-medium">Descrição que será partilhada com o motorista</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{taskOptions.data?.find((task) => task.task_id === taskId)?.description}</p>
            </div>
          )}
          <Button onClick={() => void publishTask()} disabled={!selectedTaskDriverGrant || !taskId}>
            Publicar tarefa no Portal
          </Button>
          <div className="space-y-2 border-t pt-3">
            <Label htmlFor="portal-task-revoke-reason">Motivo para retirar uma tarefa</Label>
            <Input id="portal-task-revoke-reason" value={taskRevokeReason} onChange={(event) => setTaskRevokeReason(event.target.value)} maxLength={1000} />
          </div>
          {publishedTasks.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar tarefas publicadas…</p>
          ) : publishedTasks.error ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar as tarefas publicadas.</p>
          ) : publishedTasks.data?.length ? publishedTasks.data.map((task) => (
            <div key={task.grant_id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="font-medium">{task.title}</p>
                <p className="text-xs text-muted-foreground">{task.driver_email} · {task.vehicle_name}</p>
                <p className="text-xs text-muted-foreground">{task.grant_status === 'revoked' ? 'Retirada' : task.acknowledged_at ? `Recebida em ${new Date(task.acknowledged_at).toLocaleString('pt-PT')}` : 'A aguardar confirmação do motorista'}</p>
                {task.acknowledgement_note && <p className="text-sm">{task.acknowledgement_note}</p>}
              </div>
              {task.grant_status === 'active' && (
                <Button variant="outline" size="sm" className="shrink-0 text-destructive hover:text-destructive" onClick={() => void revokeTask(task.grant_id)} disabled={taskRevokeReason.trim().length < 3}>
                  <XCircle className="mr-2 h-4 w-4" />Retirar
                </Button>
              )}
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">Ainda não foram publicadas tarefas para motoristas.</p>
          )}
        </CardContent>
      </Card>


      <Card>
        <CardHeader>
          <CardTitle className="text-base">Instruções independentes</CardTitle>
          <CardDescription>Publique orientações directamente para uma afectação, sem criar uma tarefa no Core. O motorista pode confirmar a leitura e deixar uma nota.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Motorista e viatura</Label>
            <Select value={instructionDriverGrantId} onValueChange={setInstructionDriverGrantId}>
              <SelectTrigger><SelectValue placeholder="Seleccionar acesso activo" /></SelectTrigger>
              <SelectContent>
                {(grants.data ?? []).filter((grant) => grant.status === 'active').map((grant) => (
                  <SelectItem key={grant.grant_id} value={grant.grant_id}>{grant.person_name} — {grant.vehicle_name} ({grant.email})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="portal-instruction-title">Título</Label>
            <Input id="portal-instruction-title" value={instructionTitle} onChange={(event) => setInstructionTitle(event.target.value)} maxLength={180} placeholder="Procedimento para abastecimento" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="portal-instruction-body">Instrução</Label>
            <Textarea id="portal-instruction-body" value={instructionBody} onChange={(event) => setInstructionBody(event.target.value)} maxLength={5000} rows={5} placeholder="Escreva a orientação que o motorista deve seguir." />
          </div>
          <Button onClick={() => void publishInstruction()} disabled={instructionSaving || !instructionDriverGrantId || !instructionTitle.trim() || !instructionBody.trim()}>
            {instructionSaving ? 'A publicar…' : 'Publicar instrução'}
          </Button>
          <div className="space-y-2 border-t pt-3">
            <Label htmlFor="portal-instruction-revoke-reason">Motivo para retirar uma instrução</Label>
            <Input id="portal-instruction-revoke-reason" value={instructionRevokeReason} onChange={(event) => setInstructionRevokeReason(event.target.value)} maxLength={1000} />
          </div>
          {instructions.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar instruções…</p>
          ) : instructions.error ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar as instruções.</p>
          ) : instructions.data?.length ? instructions.data.map((instruction) => (
            <div key={instruction.instruction_id} className="space-y-2 rounded-md border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{instruction.title}</p>
                <Badge variant={instruction.status === 'acknowledged' ? 'secondary' : instruction.status === 'active' ? 'default' : 'outline'}>
                  {instruction.status === 'acknowledged' ? 'Confirmada' : instruction.status === 'active' ? 'Por confirmar' : 'Retirada'}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{instruction.driver_email} · {instruction.vehicle_name} · {new Date(instruction.published_at).toLocaleString('pt-PT')}</p>
              <p className="whitespace-pre-wrap text-sm">{instruction.body}</p>
              {instruction.acknowledged_at && <p className="text-xs text-muted-foreground">Confirmada em {new Date(instruction.acknowledged_at).toLocaleString('pt-PT')} {instruction.acknowledgement_note ? '· ' + instruction.acknowledgement_note : ''}</p>}
              {instruction.status !== 'revoked' && (
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => void revokeInstruction(instruction.instruction_id)} disabled={instructionSaving || instructionRevokeReason.trim().length < 3}>
                  <XCircle className="mr-2 h-4 w-4" />{instructionSaving ? 'A retirar…' : 'Retirar instrução'}
                </Button>
              )}
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">Ainda não foram publicadas instruções independentes.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Checklists do motorista</CardTitle>
          <CardDescription>Crie um checklist operacional para uma afectação. Escreva um item por linha; o motorista terá de responder a cada item.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Motorista e viatura</Label>
            <Select value={checklistDriverGrantId} onValueChange={setChecklistDriverGrantId}>
              <SelectTrigger><SelectValue placeholder="Seleccionar acesso activo" /></SelectTrigger>
              <SelectContent>
                {(grants.data ?? []).filter((grant) => grant.status === 'active').map((grant) => (
                  <SelectItem key={grant.grant_id} value={grant.grant_id}>{grant.person_name} — {grant.vehicle_name} ({grant.email})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="portal-checklist-title">Título</Label>
            <Input id="portal-checklist-title" value={checklistTitle} onChange={(event) => setChecklistTitle(event.target.value)} maxLength={180} placeholder="Verificação antes da deslocação" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="portal-checklist-description">Instruções (opcional)</Label>
            <Textarea id="portal-checklist-description" value={checklistDescription} onChange={(event) => setChecklistDescription(event.target.value)} maxLength={2000} placeholder="Indicações para o preenchimento." />
          </div>
          <div className="space-y-2">
            <Label htmlFor="portal-checklist-items">Itens — um por linha</Label>
            <Textarea id="portal-checklist-items" value={checklistItems} onChange={(event) => setChecklistItems(event.target.value)} rows={5} placeholder={'Pneus e rodas em condições\nLuzes e sinalização funcionais\nDocumentos da viatura presentes'} />
          </div>
          <Button onClick={() => void assignChecklist()} disabled={checklistSaving || !checklistDriverGrantId || !checklistTitle.trim() || !checklistItems.trim()}>
            {checklistSaving ? 'A guardar…' : 'Atribuir checklist'}
          </Button>
          <div className="space-y-2 border-t pt-3">
            <Label htmlFor="portal-checklist-revoke-reason">Motivo para retirar um checklist</Label>
            <Input id="portal-checklist-revoke-reason" value={checklistRevokeReason} onChange={(event) => setChecklistRevokeReason(event.target.value)} maxLength={1000} />
          </div>
          {checklists.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar checklists…</p>
          ) : checklists.error ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar os checklists.</p>
          ) : checklists.data?.length ? checklists.data.map((checklist) => {
            const items = checklist.items as unknown as Array<{ id: string; label: string; required: boolean }>;
            const responses = checklist.responses as unknown as Record<string, string> | null;
            return (
              <div key={checklist.checklist_id} className="space-y-2 rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{checklist.title}</p>
                  <Badge variant={checklist.status === 'completed' ? 'secondary' : checklist.status === 'assigned' ? 'default' : 'outline'}>
                    {checklist.status === 'completed' ? 'Submetido' : checklist.status === 'assigned' ? 'Por preencher' : 'Revogado'}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{checklist.driver_email} · {checklist.vehicle_name}</p>
                {checklist.description && <p className="text-sm">{checklist.description}</p>}
                {checklist.status === 'completed' && (
                  <div className="space-y-1 rounded-md bg-muted/40 p-2">
                    {items.map((item) => (
                      <p key={item.id} className="text-sm">{item.label}: {responses?.[item.id] === 'ok' ? 'Conforme' : responses?.[item.id] === 'issue' ? 'Com anomalia' : 'Não aplicável'}</p>
                    ))}
                    {checklist.notes && <p className="border-t pt-1 text-sm">Observações: {checklist.notes}</p>}
                    {checklist.submitted_at && <p className="text-xs text-muted-foreground">Submetido em {new Date(checklist.submitted_at).toLocaleString('pt-PT')}</p>}
                  </div>
                )}
                {checklist.status === 'assigned' && (
                  <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => void revokeChecklist(checklist.checklist_id)} disabled={checklistSaving || checklistRevokeReason.trim().length < 3}>
                    <XCircle className="mr-2 h-4 w-4" />{checklistSaving ? 'A retirar…' : 'Retirar checklist'}
                  </Button>
                )}
              </div>
            );
          }) : (
            <p className="text-sm text-muted-foreground">Ainda não foram atribuídos checklists.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ocorrências comunicadas pelos motoristas</CardTitle>
          <CardDescription>Registos recebidos através do FKT Portal, associados à afectação e viatura autorizadas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {incidents.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">A carregar ocorrências…</p>
          ) : incidents.error ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar as ocorrências.</p>
          ) : incidents.data?.length ? incidents.data.map((incident) => (
            <IncidentManagerCard key={incident.incident_id} incident={incident} onSaved={refresh} />
          )) : (
            <p className="text-sm text-muted-foreground">Ainda não foram comunicadas ocorrências.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
