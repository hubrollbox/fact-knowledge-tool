import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';

export function useHistoricoLongitudinal(animalId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_historico_longitudinal', workspaceId, animalId],
    enabled: !!workspaceId && !!animalId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_eventos_historico')
        .select('id, workspace_id, animal_id, entidade, entidade_id, evento, valores_anteriores, valores_novos, actor_id, occurred_at')
        .eq('workspace_id', workspaceId!)
        .eq('animal_id', animalId!)
        .order('occurred_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}
