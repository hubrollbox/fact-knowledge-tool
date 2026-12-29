import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';

type EstadoReserva = 'confirmada' | 'checkin' | 'checkout' | 'cancelada';

export function useAlterarEstadoReserva() {
  const workspaceId = useWorkspaceId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, estadoActual, novoEstado }: {
      id: string;
      estadoActual: EstadoReserva;
      novoEstado: EstadoReserva;
    }) => {
      if (!workspaceId) throw new Error('Sem workspace activo');
      const transicoes: Record<EstadoReserva, EstadoReserva[]> = {
        confirmada: ['checkin', 'cancelada'],
        checkin: ['checkout'],
        checkout: [],
        cancelada: [],
      };
      if (!transicoes[estadoActual].includes(novoEstado)) {
        throw new Error('Transição de estado não permitida.');
      }
      const { data, error } = await supabase
        .from('canil_reservas')
        .update({ estado: novoEstado })
        .eq('workspace_id', workspaceId)
        .eq('id', id)
        .eq('estado', estadoActual)
        .select('id, estado')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('A reserva foi alterada entretanto. Actualiza a página antes de tentar novamente.');
      return data;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['canil_reserva_detalhe', workspaceId, variables.id] });
      qc.invalidateQueries({ queryKey: ['canil_reservas_hoje', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_reservas_periodo', workspaceId] });
      qc.invalidateQueries({ queryKey: ['canil_reserva_historico', workspaceId, variables.id] });
    },
  });
}
