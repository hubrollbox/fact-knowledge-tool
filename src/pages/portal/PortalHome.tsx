import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Bell, CarFront, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

function DriverChecklistCard({ checklist, onSubmitted }: {
  checklist: {
    checklist_id: string;
    title: string;
    description: string | null;
    items: Array<{ id: string; label: string; required: boolean }>;
    status: string;
    responses: Record<string, string> | null;
    notes: string | null;
    submitted_at: string | null;
  };
  onSubmitted: () => Promise<void>;
}) {
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving || checklist.items.some((item) => !responses[item.id])) {
      toast.error('Responda a todos os itens antes de submeter.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_submit_checklist', {
        _checklist_id: checklist.checklist_id,
        _responses: responses,
        _notes: notes.trim() || null,
      });
      if (error) throw error;
      await onSubmitted();
      toast.success('Checklist submetido à gestão da frota.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível submeter o checklist.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{checklist.title}</p>
        <span className="text-xs text-muted-foreground">{checklist.status === 'completed' ? 'Submetido' : 'Por preencher'}</span>
      </div>
      {checklist.description && <p className="text-sm text-muted-foreground">{checklist.description}</p>}
      {checklist.status === 'completed' ? (
        <div className="space-y-1">
          {checklist.items.map((item) => (
            <p key={item.id} className="text-sm">{item.label}: {checklist.responses?.[item.id] === 'ok' ? 'Conforme' : checklist.responses?.[item.id] === 'issue' ? 'Com anomalia' : 'Não aplicável'}</p>
          ))}
          {checklist.notes && <p className="border-t pt-2 text-sm">Observações: {checklist.notes}</p>}
          {checklist.submitted_at && <p className="text-xs text-muted-foreground">Submetido em {new Date(checklist.submitted_at).toLocaleString('pt-PT')}</p>}
        </div>
      ) : (
        <>
          {checklist.items.map((item) => (
            <div key={item.id} className="grid gap-2 sm:grid-cols-[1fr_150px] sm:items-center">
              <Label>{item.label}</Label>
              <select
                aria-label={item.label}
                value={responses[item.id] ?? ''}
                onChange={(event) => setResponses((current) => ({ ...current, [item.id]: event.target.value }))}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Seleccionar</option>
                <option value="ok">Conforme</option>
                <option value="issue">Com anomalia</option>
                <option value="na">Não aplicável</option>
              </select>
            </div>
          ))}
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} placeholder="Observações (opcional)." />
          <Button size="sm" onClick={() => void submit()} disabled={saving || checklist.items.some((item) => !responses[item.id])}>
            {saving ? 'A submeter…' : 'Submeter checklist'}
          </Button>
        </>
      )}
    </div>
  );
}

function DriverTaskCard({ task, onAcknowledged }: {
  task: {
    grant_id: string;
    title: string;
    description: string | null;
    due_date: string | null;
    priority: string;
    task_status: string;
    acknowledged_at: string | null;
    acknowledgement_note: string | null;
  };
  onAcknowledged: () => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const acknowledge = async () => {
    if (saving || task.acknowledged_at) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_acknowledge_task', {
        _grant_id: task.grant_id,
        _note: note.trim() || null,
      });
      if (error) throw error;
      await onAcknowledged();
      toast.success('Recepção da tarefa confirmada.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível confirmar a recepção.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{task.title}</p>
        <span className="text-xs text-muted-foreground">{task.acknowledged_at ? 'Recebida' : 'Por confirmar'}</span>
      </div>
      {task.description && <p className="whitespace-pre-wrap text-sm">{task.description}</p>}
      <p className="text-xs text-muted-foreground">
        Prioridade: {task.priority === 'high' ? 'Alta' : task.priority === 'low' ? 'Baixa' : 'Normal'}
        {task.due_date ? ` · Prazo: ${new Date(task.due_date + 'T00:00:00').toLocaleDateString('pt-PT')}` : ''}
      </p>
      {task.acknowledged_at ? (
        <div className="rounded-md bg-muted/40 p-2">
          <p className="text-xs text-muted-foreground">Recepção confirmada em {new Date(task.acknowledged_at).toLocaleString('pt-PT')}</p>
          {task.acknowledgement_note && <p className="mt-1 whitespace-pre-wrap text-sm">{task.acknowledgement_note}</p>}
        </div>
      ) : (
        <>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} placeholder="Observação opcional ao confirmar a recepção." />
          <Button size="sm" onClick={() => void acknowledge()} disabled={saving}>
            {saving ? 'A confirmar…' : 'Confirmar recepção'}
          </Button>
        </>
      )}
    </div>
  );
}


function DriverInstructionCard({ instruction, onAcknowledged }: {
  instruction: {
    instruction_id: string;
    title: string;
    body: string;
    status: string;
    published_at: string;
    acknowledged_at: string | null;
    acknowledgement_note: string | null;
  };
  onAcknowledged: () => Promise<void>;
}) {
  const [note, setNote] = useState(instruction.acknowledgement_note ?? '');
  const [saving, setSaving] = useState(false);

  const acknowledge = async () => {
    if (saving || instruction.status !== 'active') return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_acknowledge_instruction', {
        _instruction_id: instruction.instruction_id,
        _note: note.trim() || null,
      });
      if (error) throw error;
      await onAcknowledged();
      toast.success('Leitura da instrução confirmada.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível confirmar a instrução.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{instruction.title}</p>
        <span className="text-xs text-muted-foreground">{instruction.acknowledged_at ? 'Leitura confirmada' : 'Por confirmar'}</span>
      </div>
      <p className="whitespace-pre-wrap text-sm">{instruction.body}</p>
      <p className="text-xs text-muted-foreground">Publicada em {new Date(instruction.published_at).toLocaleString('pt-PT')}</p>
      {instruction.acknowledged_at ? (
        <div className="rounded-md bg-muted/40 p-2">
          <p className="text-xs text-muted-foreground">Confirmada em {new Date(instruction.acknowledged_at).toLocaleString('pt-PT')}</p>
          {instruction.acknowledgement_note && <p className="mt-1 whitespace-pre-wrap text-sm">{instruction.acknowledgement_note}</p>}
        </div>
      ) : (
        <>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} placeholder="Nota opcional ao confirmar a leitura." />
          <Button size="sm" onClick={() => void acknowledge()} disabled={saving}>
            {saving ? 'A confirmar…' : 'Confirmar leitura'}
          </Button>
        </>
      )}
    </div>
  );
}

function DriverIncidentForm({ assignmentId, onSubmitted }: { assignmentId: string; onSubmitted: () => Promise<void> }) {
  const [category, setCategory] = useState('avaria');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (description.trim().length < 10 || saving) {
      toast.error('Descreva a ocorrência com pelo menos 10 caracteres.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc('fleet_portal_report_incident', {
        _assignment_id: assignmentId,
        _category: category,
        _description: description.trim(),
      });
      if (error) throw error;
      setDescription('');
      await onSubmitted();
      toast.success('Ocorrência enviada à gestão da frota.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível enviar a ocorrência.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <p className="text-sm font-medium">Comunicar ocorrência</p>
      <select aria-label="Tipo de ocorrência" value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
        <option value="avaria">Avaria</option>
        <option value="acidente">Acidente</option>
        <option value="manutencao">Manutenção</option>
        <option value="documentacao">Documentação</option>
        <option value="outro">Outro</option>
      </select>
      <Textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} placeholder="Descreva o que aconteceu (mínimo 10 caracteres)." />
      <Button size="sm" onClick={() => void submit()} disabled={saving || description.trim().length < 10}>
        {saving ? 'A enviar…' : 'Enviar ocorrência'}
      </Button>
    </div>
  );
}

export default function PortalHome() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const organizations = useQuery({
    queryKey: ['fkt-portal-organizations', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_fkt_portal_organizations');
      if (error) throw error;
      return data ?? [];
    },
  });
  const driverContexts = useQuery({
    queryKey: ['fleet-portal-my-contexts', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_my_contexts');
      if (error) throw error;
      return data ?? [];
    },
  });
  const driverIncidents = useQuery({
    queryKey: ['fleet-portal-my-incidents', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_my_incidents');
      if (error) throw error;
      return data ?? [];
    },
  });
  const driverTasks = useQuery({
    queryKey: ['fleet-portal-my-tasks', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_my_tasks');
      if (error) throw error;
      return data ?? [];
    },
  });
  const driverChecklists = useQuery({
    queryKey: ['fleet-portal-my-checklists', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_my_checklists');
      if (error) throw error;
      return data ?? [];
    },
  });

  const driverInstructions = useQuery({
    queryKey: ['fleet-portal-my-instructions', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_my_instructions');
      if (error) throw error;
      return data ?? [];
    },
  });

  const notifications = useQuery({
    queryKey: ['fleet-portal-my-notifications', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fleet_portal_my_notifications');
      if (error) throw error;
      return data ?? [];
    },
  });

  const markNotificationRead = async (notificationId: string) => {
    try {
      const { error } = await supabase.rpc('fleet_portal_mark_notification_read', {
        _notification_id: notificationId,
      });
      if (error) throw error;
      await notifications.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível actualizar a notificação.');
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    window.location.assign('/login');
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-lg font-semibold">FKT Portal</p>
            <p className="text-xs text-muted-foreground">Acesso externo autorizado</p>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Terminar sessão
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Os seus acessos</h1>
          <p className="text-sm text-muted-foreground">
            {user?.email ? `Sessão iniciada como ${user.email}.` : 'Consulte os contextos que lhe foram autorizados.'}
          </p>
        </div>


        {driverInstructions.isError && (
          <Card>
            <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">As instruções estão temporariamente indisponíveis. Os restantes acessos continuam disponíveis.</p>
              <Button size="sm" variant="outline" onClick={() => void driverInstructions.refetch()}>Tentar novamente</Button>
            </CardContent>
          </Card>
        )}

        {notifications.isError ? (
          <Card>
            <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">As notificações estão temporariamente indisponíveis. Os restantes acessos continuam disponíveis.</p>
              <Button size="sm" variant="outline" onClick={() => void notifications.refetch()}>Tentar novamente</Button>
            </CardContent>
          </Card>
        ) : !notifications.isLoading && notifications.data.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-base">Notificações</CardTitle>
                <span className="text-xs text-muted-foreground">
                  {notifications.data.filter((item) => !item.read_at).length} por ler
                </span>
              </div>
              <CardDescription>Actualizações de tarefas, checklists e ocorrências dos seus contextos autorizados.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {notifications.data.map((item) => (
                <div key={item.notification_id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{item.title}</p>
                      {!item.read_at && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">Nova</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">{item.workspace_name} · {item.vehicle_name}</p>
                    {item.body && <p className="text-sm text-muted-foreground">{item.body}</p>}
                    <p className="text-xs text-muted-foreground">{item.workspace_name} · {item.vehicle_name}</p>
                    <p className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString('pt-PT')}</p>
                  </div>
                  {!item.read_at && (
                    <Button size="sm" variant="outline" className="shrink-0" onClick={() => void markNotificationRead(item.notification_id)}>
                      Marcar como lida
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {organizations.isLoading || driverContexts.isLoading || driverIncidents.isLoading || driverTasks.isLoading || driverChecklists.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">A carregar os acessos…</p>
        ) : organizations.isError || driverContexts.isError || driverIncidents.isError || driverTasks.isError || driverChecklists.isError ? (
          <Card>
            <CardContent className="py-6">
              <p role="alert" className="text-sm text-destructive">Não foi possível carregar os seus acessos. Tente novamente.</p>
              <Button className="mt-3" variant="outline" onClick={() => { void organizations.refetch(); void driverContexts.refetch(); void driverIncidents.refetch(); void driverTasks.refetch(); void driverChecklists.refetch(); }}>Tentar novamente</Button>
            </CardContent>
          </Card>
        ) : organizations.data.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Sem acessos externos activos</CardTitle>
              <CardDescription>
                Quando aceitar um convite de uma organização, os contextos que lhe forem autorizados serão apresentados aqui.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-3">
            {organizations.data.map((organization) => {
              const vehicles = driverContexts.data.filter((item) => item.workspace_id === organization.workspace_id);
              return (
                <Card key={organization.workspace_id}>
                  <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                    <ShieldCheck className="mt-1 h-5 w-5 text-muted-foreground" />
                    <div className="min-w-0">
                      <CardTitle className="text-base">{organization.workspace_name}</CardTitle>
                      <CardDescription>Relação externa activa</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {vehicles.length > 0 ? (
                      <div className="space-y-2">
                        {vehicles.map((vehicle) => (
                          <div key={vehicle.assignment_id} className="flex items-start gap-3 rounded-md border p-3">
                            <CarFront className="mt-0.5 h-5 w-5 text-muted-foreground" />
                            <div className="min-w-0">
                              <p className="font-medium">{vehicle.vehicle_name}</p>
                              <p className="text-sm text-muted-foreground">
                                {[vehicle.registration_number, vehicle.make, vehicle.model].filter(Boolean).join(' · ') || 'Viatura atribuída'}
                              </p>
                              {driverChecklists.data.filter((checklist) => checklist.assignment_id === vehicle.assignment_id).length > 0 && (
                                <div className="mt-4 space-y-2 border-t pt-3">
                                  <p className="text-sm font-medium">Checklists</p>
                                  {driverChecklists.data.filter((checklist) => checklist.assignment_id === vehicle.assignment_id).map((checklist) => (
                                    <DriverChecklistCard
                                      key={checklist.checklist_id}
                                      checklist={{
                                        ...checklist,
                                        items: checklist.items as unknown as Array<{ id: string; label: string; required: boolean }>,
                                        responses: checklist.responses as unknown as Record<string, string> | null,
                                      }}
                                      onSubmitted={() => queryClient.invalidateQueries({ queryKey: ['fleet-portal-my-checklists', user?.id] })}
                                    />
                                  ))}
                                </div>
                              )}

                              {(driverInstructions.data ?? []).filter((instruction) => instruction.assignment_id === vehicle.assignment_id).length > 0 && (
                                <div className="mt-4 space-y-2 border-t pt-3">
                                  <p className="text-sm font-medium">Instruções</p>
                                  {(driverInstructions.data ?? []).filter((instruction) => instruction.assignment_id === vehicle.assignment_id).map((instruction) => (
                                    <DriverInstructionCard
                                      key={instruction.instruction_id}
                                      instruction={instruction}
                                      onAcknowledged={() => Promise.all([
                                        queryClient.invalidateQueries({ queryKey: ['fleet-portal-my-instructions', user?.id] }),
                                        queryClient.invalidateQueries({ queryKey: ['fleet-portal-my-notifications', user?.id] }),
                                      ]).then(() => undefined)}
                                    />
                                  ))}
                                </div>
                              )}
                              {driverTasks.data.filter((task) => task.assignment_id === vehicle.assignment_id).length > 0 && (
                                <div className="mt-4 space-y-2 border-t pt-3">
                                  <p className="text-sm font-medium">Tarefas</p>
                                  {driverTasks.data.filter((task) => task.assignment_id === vehicle.assignment_id).map((task) => (
                                    <DriverTaskCard
                                      key={task.grant_id}
                                      task={task}
                                      onAcknowledged={() => queryClient.invalidateQueries({ queryKey: ['fleet-portal-my-tasks', user?.id] })}
                                    />
                                  ))}
                                </div>
                              )}
                              <DriverIncidentForm
                                assignmentId={vehicle.assignment_id}
                                onSubmitted={() => queryClient.invalidateQueries({ queryKey: ['fleet-portal-my-incidents', user?.id] })}
                              />
                              {driverIncidents.data.filter((incident) => incident.assignment_id === vehicle.assignment_id).length > 0 && (
                                <div className="mt-4 space-y-2 border-t pt-3">
                                  <p className="text-sm font-medium">Histórico de ocorrências</p>
                                  {driverIncidents.data.filter((incident) => incident.assignment_id === vehicle.assignment_id).map((incident) => (
                                    <div key={incident.incident_id} className="space-y-1 rounded-md bg-muted/40 p-3">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-medium">{incident.category}</p>
                                        <span className="text-xs text-muted-foreground">{incident.status === 'received' ? 'Recebida' : incident.status === 'in_review' ? 'Em análise' : incident.status === 'resolved' ? 'Resolvida' : 'Fechada'}</span>
                                      </div>
                                      <p className="whitespace-pre-wrap text-sm">{incident.description}</p>
                                      {incident.manager_response && (
                                        <div className="rounded-md border bg-background p-2">
                                          <p className="text-xs font-medium">Resposta da gestão</p>
                                          <p className="whitespace-pre-wrap text-sm">{incident.manager_response}</p>
                                          {incident.responded_at && <p className="mt-1 text-xs text-muted-foreground">{new Date(incident.responded_at).toLocaleString('pt-PT')}</p>}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Ainda não existem contextos de módulos autorizados nesta organização.</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
