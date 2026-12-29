import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspaceId } from './useWorkspaceId';

/** Reservas ligadas ao animal; RLS e workspace_id continuam a limitar o acesso. */
export function useReservasDoAnimal(animalId: string | undefined) {
  const workspaceId = useWorkspaceId();
  return useQuery({
    queryKey: ['canil_reservas_animal', workspaceId, animalId],
    enabled: !!workspaceId && !!animalId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('canil_reservas')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('animal_id', animalId!)
        .order('data_entrada', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}
