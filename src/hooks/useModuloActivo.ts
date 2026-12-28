import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useFktAccountAccess } from '@/hooks/useFktAccountAccess';
import { useFktGlobalAdmin } from '@/hooks/useFktGlobalAdmin';
import { ModuloSlug } from '@/types/modulos';
import { modulos } from '@/data/modulos';
import { toast } from '@/hooks/use-toast';
import { resolveWorkspaceId, setSelectedWorkspaceId, useSelectedWorkspaceId } from '@/hooks/workspaceSelection';

type RegistrationProfile = {
  type: 'company' | 'professional' | 'individual';
  taxId?: string | null;
  legalRepresentativeName?: string | null;
  professionalName?: string | null;
  professionalCategory?: string | null;
  professionalCertification?: string | null;
};

export async function fetchWorkspaceContext(
  userId: string,
  selectedWorkspaceId: string | null,
  isGlobalAdmin: boolean,
) {
  if (isGlobalAdmin) {
    // The Global Admin is deliberately not a workspace member or owner.
    // RLS grants read access through workspace_can_read(); enumerate only
    // through the authenticated client, never through service_role.
    const { data, error } = await supabase.from('workspaces').select('*');
    if (error) throw error;
    const choices = data ?? [];
    const activeId = resolveWorkspaceId(choices, selectedWorkspaceId, userId);
    return { workspace: choices.find((item) => item.id === activeId) ?? null, choices };
  }

  const [{ data: owned, error: ownerError }, { data: memberships, error: membershipError }] = await Promise.all([
    supabase.from('workspaces').select('*').eq('user_id', userId),
    supabase.from('workspace_members').select('workspace_id').eq('user_id', userId),
  ]);
  if (ownerError) throw ownerError;
  if (membershipError) throw membershipError;

  const workspaceIds = [...new Set([...(owned ?? []).map((item) => item.id), ...(memberships ?? []).map((item) => item.workspace_id)])];
  if (workspaceIds.length === 0) return { workspace: null, choices: [] };

  const { data: accessible, error: accessibleError } = await supabase
    .from('workspaces')
    .select('*')
    .in('id', workspaceIds);
  if (accessibleError) throw accessibleError;

  const choices = accessible ?? [];
  const activeId = resolveWorkspaceId(choices, selectedWorkspaceId, userId);
  return { workspace: choices.find((item) => item.id === activeId) ?? null, choices };
}

export function useModuloActivo() {
  const { user } = useAuth();
  const accountAccess = useFktAccountAccess();
  const { isGlobalAdmin, isLoading: globalAdminLoading, isError: globalAdminError } = useFktGlobalAdmin();
  const queryClient = useQueryClient();
  const selectedWorkspaceId = useSelectedWorkspaceId(user?.id);

  const { data: workspaceContext, isLoading: workspaceLoading, error: workspaceError, isError: workspaceIsError } = useQuery({
    queryKey: ['workspace-context', user?.id, selectedWorkspaceId, isGlobalAdmin],
    queryFn: async () => {
      if (!user) return { workspace: null, choices: [] };
      return fetchWorkspaceContext(user.id, selectedWorkspaceId, isGlobalAdmin);
    },
    enabled: !!user && accountAccess.hasAccess && !globalAdminLoading && !globalAdminError,
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const workspace = workspaceContext?.workspace ?? null;
  const workspaceChoices = workspaceContext?.choices ?? [];

  const { data: activeModules = [], isLoading: modulesLoading, error: modulesError, isError: modulesIsError, refetch: refetchModules } = useQuery({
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
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const { data: preference, isLoading: preferenceLoading, error: preferenceError, isError: preferenceIsError } = useQuery({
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
    refetchOnReconnect: true,
  });

  const { data: workMode = 'office', isLoading: workModeLoading, error: workModeError, isError: workModeIsError } = useQuery({
    queryKey: ['workspace-work-mode', workspace?.id, user?.id],
    queryFn: async () => {
      if (!workspace || !user) return 'office' as const;
      const { data, error } = await supabase
        .from('user_workspace_preferences')
        .select('work_mode')
        .eq('workspace_id', workspace.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;
      // The generated Supabase types predate the work_mode migration.
      const preferenceData = data as unknown as { work_mode?: string } | null;
      return preferenceData?.work_mode === 'field' ? 'field' as const : 'office' as const;
    },
    enabled: !!workspace && !!user,
    refetchOnReconnect: true,
  });

  const preferredSlug = preference ?? (workspace?.modulo as ModuloSlug | undefined) ?? null;
  const moduloSlug = preferredSlug && activeModules.includes(preferredSlug)
    ? preferredSlug
    : activeModules[0] ?? null;
  const moduloActivo = moduloSlug
    ? modulos.find((item) => item.slug === moduloSlug) ?? null
    : null;

  const selectWorkspace = useMutation({
    mutationFn: async (workspaceId: string) => {
      if (!user) throw new Error('Não autenticado');
      if (!workspaceChoices.some((item) => item.id === workspaceId)) throw new Error('Não tem acesso a este workspace.');
      setSelectedWorkspaceId(user.id, workspaceId);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace-context', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['workspace'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-modules'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-module-preference'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-module-onboarding'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-role'] }),
      ]);
    },
    onError: (error) => {
      toast({
        title: 'Não foi possível mudar de workspace',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const createWorkspace = useMutation({
    mutationFn: async ({ slug, name, profile }: { slug: ModuloSlug; name: string; profile: RegistrationProfile }) => {
      if (!user) throw new Error('Não autenticado');
      if (workspace) throw new Error('A conta já está associada a um workspace.');
      if (slug !== 'core') throw new Error('A configuração inicial cria apenas o FKT Core.');

      const { data, error } = await supabase.rpc('create_fkt_workspace_with_profile', {
        _name: name.trim(),
        _profile_type: profile.type,
        _tax_id: profile.taxId?.trim() || null,
        _legal_representative_name: profile.legalRepresentativeName?.trim() || null,
        _professional_name: profile.professionalName?.trim() || null,
        _professional_category: profile.professionalCategory?.trim() || null,
        _professional_certification: profile.professionalCertification?.trim() || null,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace-context', user?.id] }),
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

      const { error } = await supabase.rpc('select_workspace_module', {
        _workspace_id: workspace.id,
        _module_slug: slug,
      });

      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace-module-preference', workspace?.id, user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-modules', workspace?.id] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-module-onboarding', workspace?.id] }),
      ]);
    },
    onError: (error) => {
      toast({
        title: 'Não foi possível seleccionar o módulo',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    workspace,
    workspaceChoices,
    setWorkspace: selectWorkspace.mutateAsync,
    isChangingWorkspace: selectWorkspace.isPending,
    moduloActivo,
    activeModules,
    isModulesError: modulesIsError,
    refetchModules,
    workMode,
    createWorkspace: createWorkspace.mutateAsync,
    isCreatingWorkspace: createWorkspace.isPending,
    moduloSlug,
    preferredModuloSlug: preference,
    isLoading: accountAccess.isLoading || globalAdminLoading || workspaceLoading || (!!workspace && (modulesLoading || preferenceLoading || workModeLoading)),
    isError: accountAccess.isError || globalAdminError || workspaceIsError || modulesIsError || preferenceIsError || workModeIsError,
    error: workspaceError ?? modulesError ?? preferenceError ?? workModeError ?? null,
    setModulo: setModulo.mutateAsync,
    isChanging: setModulo.isPending,
  };
}
