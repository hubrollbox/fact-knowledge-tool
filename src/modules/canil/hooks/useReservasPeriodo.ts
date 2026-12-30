import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';

export function useReservasPeriodo(desde: string, ate: string) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_reservas_periodo', workspaceId, desde, ate],
    enabled: !!workspaceId && !!desde && !!ate && desde <= ate,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_reservas')
        .select('*, animal:canil_animais(id, nome, raca), espaco:canil_espacos(id, nome, capacidade, estado, instalacao:canil_instalacoes(id, nome))')
        .eq('workspace_id', workspaceId!)
        .not('estado', 'in', '(cancelada,checkout)')
        .lte('data_entrada', ate)
        .gt('data_saida', desde)
        .order('box', { ascending: true })
        .order('data_entrada', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}
