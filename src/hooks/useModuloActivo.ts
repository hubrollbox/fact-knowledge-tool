import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ModuloSlug } from '@/types/modulos';
import { modulos } from '@/data/modulos';
import { toast } from '@/hooks/use-toast';

export function useModuloActivo() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: workspace, isLoading: workspaceLoading } = useQuery({
    queryKey: ['workspace', user?.id],
    queryFn: async () => {
      if (!user) return null;

      const { data: ownWorkspace, error: ownError } = await supabase
        .from('workspaces')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (ownError) throw ownError;
      if (ownWorkspace) return ownWorkspace;

      // A member must enter the workspace to which they were invited,
      // not create a second workspace of their own.
      const { data: membership, error: membershipError } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (membershipError) throw membershipError;
      if (!membership) return null;

      const { data: memberWorkspace, error: memberWorkspaceError } = await supabase
        .from('workspaces')
        .select('*')
        .eq('id', membership.workspace_id)
        .maybeSingle();

      if (memberWorkspaceError) throw memberWorkspaceError;
      return memberWorkspace;
    },
    enabled: !!user,
  });

  const { data: activeModules = [], isLoading: modulesLoading } = useQuery({
    queryKey: ['workspace-modules', workspace?.id],
    queryFn: async () => {
      if (!workspace) return [];
      const { data, error } = await supabase
        .from('workspace_modules')
        .select('module_slug')
        .eq('workspace_id', workspace.id)
        .eq('is_active', true);

      if (error) throw error;
      return (data ?? []).map((item) => item.module_slug as ModuloSlug);
    },
    enabled: !!workspace,
  });

  const { data: preference, isLoading: preferenceLoading } = useQuery({
    queryKey: ['workspace-module-preference', workspace?.id, user?.id],
    queryFn: async () => {
      if (!workspace || !user) return null;
      const { data, error } = await supabase
        .from('user_workspace_preferences')
        .select('active_module_slug')
        .eq('workspace_id', workspace.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;
      return data?.active_module_slug as ModuloSlug | null ?? null;
    },
    enabled: !!workspace && !!user,
  });

  const preferredSlug = preference ?? (workspace?.modulo as ModuloSlug | undefined) ?? null;
  const moduloSlug = preferredSlug && activeModules.includes(preferredSlug)
    ? preferredSlug
    : activeModules[0] ?? null;
  const moduloActivo = moduloSlug
    ? modulos.find((item) => item.slug === moduloSlug) ?? null
    : null;

  const createWorkspace = useMutation({
    mutationFn: async ({ slug, name }: { slug: ModuloSlug; name: string }) => {
      if (!user) throw new Error('Não autenticado');
      if (workspace) throw new Error('A conta já está associada a um workspace.');

      const { data, error } = await supabase.rpc('create_workspace_with_module', {
        _name: name.trim() || 'O meu espaço FKT',
        _module_slug: slug,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-modules'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-module-preference'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-module-onboarding'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-role'] }),
      ]);
    },
    onError: (error) => {
      toast({
        title: 'Não foi possível concluir a configuração',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const setModulo = useMutation({
    mutationFn: async (slug: ModuloSlug) => {
      if (!user) throw new Error('Não autenticado');
      if (!workspace) throw new Error('Conclua primeiro a configuração do workspace.');
      if (!activeModules.includes(slug)) {
        throw new Error('Este módulo não está activado neste workspace.');
      }

      const { error } = await supabase
        .from('user_workspace_preferences')
        .upsert({
          workspace_id: workspace.id,
          user_id: user.id,
          active_module_slug: slug,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'workspace_id,user_id' });

      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['workspace-module-preference', workspace?.id, user?.id],
      });
    },
    onError: (error) => {
      toast({
        title: 'Não foi possível alterar o módulo',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    workspace,
    moduloActivo,
    activeModules,
    createWorkspace: createWorkspace.mutateAsync,
    isCreatingWorkspace: createWorkspace.isPending,
    moduloSlug,
    isLoading: workspaceLoading || (!!workspace && (modulesLoading || preferenceLoading)),
    setModulo: setModulo.mutateAsync,
    isChanging: setModulo.isPending,
  };
}
