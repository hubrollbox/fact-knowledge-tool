import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, TimerReset } from 'lucide-react';
import { DashboardWidgetHeader } from '@/components/dashboard/DashboardWidgetHeader';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { getWorkspaceScopedItems } from '@/components/dashboard/workspaceScopedItems';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CountdownEvent, CountdownMode, CountdownWidget } from './CountdownWidget';
import { useLocation, useNavigate } from 'react-router-dom';

const defaultForm = {
  title: '',
  targetDate: '',
  colorTheme: '#121212',
  showSeconds: true,
  modeAfterEnd: 'finished' as CountdownMode,
};

function toUtcISOString(value: string) {
  return new Date(value).toISOString();
}

function toDatetimeLocal(value: string) {
  const date = new Date(value);
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().slice(0, 16);
}

export function CountdownWidgetsBoard() {
  const { workspace, isLoading: workspaceLoading } = useModuloActivo();
  const location = useLocation();
  const navigate = useNavigate();
  const { canWrite, isLoading: roleLoading } = useWorkspaceRole();
  const [events, setEvents] = useState<CountdownEvent[]>([]);
  const [eventsWorkspaceId, setEventsWorkspaceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(defaultForm);
  const loadRequestId = useRef(0);

  const loadEvents = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (workspaceLoading) return;
    if (!workspace?.id) {
      setEvents([]);
      setEventsWorkspaceId(null);
      setLoadError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('countdown_events')
        .select('id, title, target_date, settings')
        .eq('workspace_id', workspace.id)
        .order('target_date', { ascending: true });
      if (requestId !== loadRequestId.current) return;
      if (error) throw error;
      setEvents((data as unknown as CountdownEvent[] | null) ?? []);
      setEventsWorkspaceId(workspace.id);
    } catch (error) {
      if (requestId !== loadRequestId.current) return;
      setLoadError(error instanceof Error ? error.message : 'Ocorreu um erro inesperado.');
      toast({
        title: 'Não foi possível carregar as contagens',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [workspace?.id, workspaceLoading]);

  useEffect(() => {
    if (location.hash !== '#nova-contagem' || !canWrite) return;
    openCreate();
    navigate(`${location.pathname}${location.search}`, { replace: true });
  }, [canWrite, location.hash, location.pathname, location.search, navigate]);

  useEffect(() => {
    void loadEvents();
    return () => {
      // Invalidate any in-flight request when the workspace changes or the
      // dashboard unmounts, so old data cannot overwrite the current scope.
      loadRequestId.current += 1;
    };
  }, [loadEvents]);

  const resetForm = () => {
    setEditingId(null);
    setForm(defaultForm);
  };

  const openCreate = () => {
    resetForm();
    setOpen(true);
  };

  const openEdit = (event: CountdownEvent) => {
    setEditingId(event.id);
    setForm({
      title: event.title,
      targetDate: toDatetimeLocal(event.target_date),
      colorTheme: event.settings.colorTheme,
      showSeconds: event.settings.showSeconds,
      modeAfterEnd: event.settings.modeAfterEnd,
    });
    setOpen(true);
  };

  const saveEvent = async () => {
    if (!workspace?.id || !canWrite || !form.title.trim() || !form.targetDate) return;

    const payload = {
      workspace_id: workspace.id,
      title: form.title.trim(),
      target_date: toUtcISOString(form.targetDate),
      settings: {
        colorTheme: form.colorTheme,
        showSeconds: form.showSeconds,
        modeAfterEnd: form.modeAfterEnd,
      },
    };

    try {
      if (editingId) {
        const { data, error } = await supabase.from('countdown_events')
          .update(payload)
          .eq('id', editingId)
          .eq('workspace_id', workspace.id)
          .select('id')
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('A contagem não foi encontrada ou já não está disponível para edição.');
      } else {
        const { error } = await supabase.from('countdown_events').insert(payload);
        if (error) throw error;
      }

      setOpen(false);
      resetForm();
      toast({ title: editingId ? 'Contagem actualizada' : 'Contagem criada' });
      void loadEvents();
    } catch (error) {
      toast({
        title: 'Não foi possível guardar a contagem',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      });
    }
  };

  const removeEvent = async (event: CountdownEvent) => {
    if (!workspace?.id || !canWrite) return;
    try {
      const { data, error } = await supabase
        .from('countdown_events')
        .delete()
        .eq('id', event.id)
        .eq('workspace_id', workspace.id)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('A contagem não foi encontrada ou já não está disponível para eliminação.');
      setEvents((prev) => prev.filter((item) => item.id !== event.id));
      toast({ title: 'Contagem eliminada' });
    } catch (error) {
      toast({
        title: 'Não foi possível eliminar a contagem',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      });
    }
  };

  const visibleEvents = getWorkspaceScopedItems(
    events,
    eventsWorkspaceId,
    workspaceLoading ? null : workspace?.id ?? null,
  );

  return (
    <section className="space-y-4">
      <DashboardWidgetHeader
        title="Contagens decrescentes"
        icon={<TimerReset className="h-4 w-4" />}
      />

      {!canWrite && !roleLoading && (
        <p className="text-xs text-muted-foreground">Apenas membros com permissões de edição podem gerir as contagens.</p>
      )}

      {loadError && !loading && !workspaceLoading ? (
        <Card role="alert"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-destructive">Não foi possível carregar as contagens. {loadError}</p>
          <Button variant="outline" size="sm" onClick={() => void loadEvents()}>Tentar novamente</Button>
        </CardContent></Card>
      ) : loading || workspaceLoading || roleLoading ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-4">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-44 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <TimerReset className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Sem contagens para mostrar.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-4">
          {visibleEvents.map((event) => (
            <CountdownWidget
              key={event.id}
              event={event}
              variant="medium"
              onEdit={canWrite && !event.settings.systemEvent ? openEdit : undefined}
              onDelete={canWrite && !event.settings.systemEvent ? removeEvent : undefined}
            />
          ))}
        </div>
      )}

      {canWrite && <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'Editar contagem' : 'Nova contagem'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Título</Label>
              <Input id="title" value={form.title} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="targetDate">Data e hora</Label>
              <Input
                id="targetDate"
                type="datetime-local"
                value={form.targetDate}
                onChange={(e) => setForm((prev) => ({ ...prev, targetDate: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="colorTheme">Tema / Cor</Label>
              <Input
                id="colorTheme"
                type="color"
                className="h-11 p-1"
                value={form.colorTheme}
                onChange={(e) => setForm((prev) => ({ ...prev, colorTheme: e.target.value }))}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="showSeconds">Mostrar segundos</Label>
              <Switch
                id="showSeconds"
                checked={form.showSeconds}
                onCheckedChange={(checked) => setForm((prev) => ({ ...prev, showSeconds: checked }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Modo após terminar</Label>
              <Select
                value={form.modeAfterEnd}
                onValueChange={(value: CountdownMode) => setForm((prev) => ({ ...prev, modeAfterEnd: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="finished">Terminado</SelectItem>
                  <SelectItem value="countup">Contagem crescente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={saveEvent}>{editingId ? 'Guardar' : 'Criar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </section>
  );
}
