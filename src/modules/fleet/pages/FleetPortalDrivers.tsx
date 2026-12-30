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
  const [taskDriverGrantId, setTaskDriverGrantId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [taskRevokeReason, setTaskRevokeReason] = useState('Tarefa retirada do Portal');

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

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Portal do Motorista</h1>
        <p className="text-sm text-muted-foreground">Associe uma identidade externa a uma pessoa e a uma afectação Fleet activa. O motorista só verá a viatura explicitamente autorizada.</p>
      </div>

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
          {queryError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os dados de gestão do portal.</p>}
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
