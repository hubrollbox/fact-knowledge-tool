import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useAuth } from '@/contexts/AuthContext';
import { Tables } from '@/integrations/supabase/types';

export type Alerta = Tables<'alertas'>;
export type AlertaModulo = 'juridico' | 'canil' | 'dev' | 'obras' | 'inspect';
type AlertaModuloActivo = Exclude<AlertaModulo, 'dev'>;

export function useAlertas() {
  const { workspace, moduloSlug, activeModules } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['alertas', workspaceId, moduloSlug],
    queryFn: async () => {
      if (!workspaceId || !user?.id) return [] as Alerta[];
      if (activeModules.includes('inspect')) {
        const { error: syncError } = await supabase.rpc('sincronizar_alertas_inspect');
        if (syncError) throw syncError;
      }
      const { data, error } = await supabase
        .from('alertas')
        .select('*')
        .eq('workspace_id', workspaceId)
        .or(`user_id.is.null,user_id.eq.${user.id}`)
        .eq('lido', false)
        .order('data_alerta', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Alerta[];
    },
    enabled: !!workspaceId && !!user?.id,
  });

  const alertas = (query.data ?? []).filter((alerta) => alerta.modulo !== 'dev');
  const grupos: Record<AlertaModuloActivo, Alerta[]> = {
    juridico: alertas.filter((a) => a.modulo === 'juridico'),
    canil: alertas.filter((a) => a.modulo === 'canil'),
    obras: alertas.filter((a) => a.modulo === 'obras'),
    inspect: alertas.filter((a) => a.modulo === 'inspect'),
  };

  return {
    alertas,
    grupos,
    total: alertas.length,
    isLoading: query.isLoading,
    workspaceId,
  };
}

export function useMarcarLido() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!user?.id) throw new Error('Sessão não autenticada');
      const { error } = await supabase
        .from('alertas')
        .update({ lido: true })
        .eq('id', id)
        .or(`user_id.is.null,user_id.eq.${user.id}`);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alertas'] });
    },
  });
}

/** Resolve a route for a given alerta based on its referencia_tipo. */
export function rotaParaAlerta(a: Alerta): string {
  switch (a.referencia_tipo) {
    case 'juridico_prazos':
    case 'juridico_processos':
      return a.referencia_id ? `/juridico/${a.referencia_id}` : '/juridico';
    case 'canil_registos_clinicos':
    case 'canil_animais':
      return a.referencia_id ? `/canil/animal/${a.referencia_id}` : '/canil';
    case 'canil_reservas':
      return '/canil/agenda';
    case 'obras_acoes':
      return '/obras/acoes';
    case 'inspect_monitoring_tasks':
    case 'inspect_cleaning_tasks':
      return '/inspect';
    default:
      return '/dashboard';
  }
}

// Helper for module code: insert an alert.
export async function criarAlerta(input: {
  workspace_id: string;
  user_id?: string | null;
  modulo: AlertaModulo;
  tipo: string;
  titulo: string;
  descricao?: string | null;
  data_alerta?: string | null;
  referencia_id?: string | null;
  referencia_tipo?: string | null;
}) {
  const { error } = await supabase.from('alertas').insert(input);
  if (error) throw error;
}

