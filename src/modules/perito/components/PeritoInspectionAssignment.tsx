/* eslint-disable @typescript-eslint/no-explicit-any -- Perito schema/RPC types are not yet included in the generated Supabase client. */
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

type Member = { user_id: string; role: string };

type Props = {
  workspaceId: string;
  inspectionId: string;
  assignedTechnicianId: string | null;
  canWrite: boolean;
};

export function PeritoInspectionAssignment({ workspaceId, inspectionId, assignedTechnicianId, canWrite }: Props) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState(assignedTechnicianId ?? '');

  useEffect(() => {
    setSelectedId(assignedTechnicianId ?? '');
  }, [assignedTechnicianId]);

  const membersQuery = useQuery({
    queryKey: ['perito-assignment-members', workspaceId],
    enabled: canWrite,
    queryFn: async () => {
      const [{ data: members, error: membersError }, { data: owner, error: ownerError }] = await Promise.all([
        supabase.from('workspace_members').select('user_id, role').eq('workspace_id', workspaceId),
        supabase.from('workspaces').select('user_id').eq('id', workspaceId).maybeSingle(),
      ]);
      if (membersError) throw membersError;
      if (ownerError) throw ownerError;
      const rows: Member[] = (members ?? []).map((item) => ({ user_id: item.user_id, role: item.role }));
      if (owner?.user_id && !rows.some((item) => item.user_id === owner.user_id)) rows.unshift({ user_id: owner.user_id, role: 'owner' });
      return rows.filter((item) => ['owner', 'editor', 'viewer'].includes(item.role));
    },
  });

  const assignedMember = useMemo(
    () => (membersQuery.data ?? []).find((member) => member.user_id === assignedTechnicianId),
    [membersQuery.data, assignedTechnicianId],
  );

  const assign = useMutation({
    mutationFn: async () => {
      if (!selectedId) throw new Error('Seleccione um técnico ou indique o ID de uma conta FKT existente.');
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(selectedId)) {
        throw new Error('O ID da conta não tem um formato UUID válido.');
      }
      const { error } = await (supabase as any).rpc('perito_assign_inspection', {
        _workspace_id: workspaceId,
        _inspection_id: inspectionId,
        _technician_id: selectedId,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['perito-inspections'] });
      toast.success('Técnico atribuído à vistoria.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível atribuir o técnico.'),
  });

  const unassign = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase as any).rpc('perito_unassign_inspection', {
        _workspace_id: workspaceId,
        _inspection_id: inspectionId,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setSelectedId('');
      await queryClient.invalidateQueries({ queryKey: ['perito-inspections'] });
      toast.success('Atribuição removida.');
    },
    onError: (error: Error) => toast.error(error.message || 'Não foi possível remover a atribuição.'),
  });

  if (!canWrite) return <p className="text-xs text-muted-foreground">Técnico: {assignedTechnicianId ? assignedTechnicianId : 'Não atribuído'}</p>;

  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <p className="text-xs font-medium text-foreground">Técnico responsável</p>
      <p className="text-xs text-muted-foreground">Seleccione um membro ou indique o ID de uma conta FKT já registada. A atribuição a uma conta externa não a adiciona ao workspace.</p>
      {membersQuery.isError && <p className="text-xs text-destructive">Não foi possível carregar a lista de membros; ainda pode indicar o ID de uma conta FKT existente.</p>}
      <>
          {!membersQuery.isError && <Select value={selectedId} onValueChange={setSelectedId} disabled={membersQuery.isLoading || assign.isPending || unassign.isPending}>
            <SelectTrigger aria-label="Técnico responsável"><SelectValue placeholder={membersQuery.isLoading ? 'A carregar membros…' : 'Seleccionar técnico'} /></SelectTrigger>
            <SelectContent>
              {(membersQuery.data ?? []).map((member) => (
                <SelectItem key={member.user_id} value={member.user_id}>
                  {member.role === 'owner' ? 'Proprietário' : member.role === 'editor' ? 'Editor' : 'Viewer'} · {member.user_id.slice(0, 8)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>}
          <Input
            aria-label="ID de uma conta FKT existente"
            placeholder="ID da conta FKT (UUID)"
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value.trim())}
            disabled={assign.isPending || unassign.isPending}
          />
          {assignedTechnicianId && <p className="text-xs text-muted-foreground">{assignedMember ? 'Atribuído a membro deste workspace.' : 'Conta externa ao workspace: acesso limitado à vistoria atribuída.'}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => assign.mutate()} disabled={!selectedId || selectedId === assignedTechnicianId || assign.isPending || unassign.isPending}>
              {assign.isPending ? 'A atribuir…' : 'Guardar atribuição'}
            </Button>
            {assignedTechnicianId && <Button size="sm" variant="outline" onClick={() => unassign.mutate()} disabled={assign.isPending || unassign.isPending}>Remover</Button>}
          </div>
      </>
    </div>
  );
}
