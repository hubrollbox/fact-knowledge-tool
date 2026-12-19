import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { AdminModuleSlug, AdminModuleWorkspace } from '@/components/admin/GlobalAdminModuleActivation';

export type GlobalAdmin = {
  user_id: string;
  email: string;
  created_at: string;
  created_by: string | null;
  note: string | null;
};

export type AuditEntry = {
  event_id: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_label: string | null;
  workspace_id: string | null;
  note: string | null;
  created_at: string;
};

export type VatRateAudit = {
  id: string;
  taxa_id: string;
  actor_user_id: string | null;
  actor_email: string;
  action: 'created' | 'activated' | 'deactivated';
  previous_data: unknown;
  new_data: unknown;
  created_at: string;
};

type DirectoryData = {
  users: {
    user_id: string;
    email: string | null;
    created_at: string;
    last_sign_in_at: string | null;
    is_global_admin: boolean;
    workspace_count: number;
  }[];
  users_total: number;
  workspaces: {
    workspace_id: string;
    name: string | null;
    module: string;
    owner_user_id: string;
    owner_email: string | null;
    created_at: string;
    member_count: number;
  }[];
  workspaces_total: number;
};

export type GlobalAdminModuleActivity = {
  activeAssignments: number;
  activeModuleTypes: number;
};

const adminModuleSlugs = ['obras', 'inspect', 'perito', 'juridico', 'canil', 'compliance', 'fleet'] as const;

type Params = {
  isGlobalAdmin: boolean;
  adminModule: AdminModuleSlug;
  usersPage: number;
  usersSearch: string;
  workspacesPage: number;
  workspacesSearch: string;
};

export function useGlobalAdminConsoleData({
  isGlobalAdmin,
  adminModule,
  usersPage,
  usersSearch,
  workspacesPage,
  workspacesSearch,
}: Params) {
  const admins = useQuery({
    queryKey: ['global-admin-list'],
    enabled: isGlobalAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_list');
      if (error) throw error;
      return (data ?? []) as GlobalAdmin[];
    },
  });

  const audit = useQuery({
    queryKey: ['global-admin-audit'],
    enabled: isGlobalAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_audit_timeline');
      if (error) throw error;
      return (data ?? []) as AuditEntry[];
    },
  });

  const vatAudit = useQuery({
    queryKey: ['global-admin-vat-audit'],
    enabled: isGlobalAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('obras_taxas_iva_audit')
        .select('id, taxa_id, actor_user_id, actor_email, action, previous_data, new_data, created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as VatRateAudit[];
    },
  });

  const overview = useQuery({
    queryKey: ['global-admin-directory', usersPage, usersSearch, workspacesPage, workspacesSearch],
    enabled: isGlobalAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_directory', {
        _users_limit: 25,
        _users_offset: usersPage * 25,
        _users_search: usersSearch.trim() || null,
        _workspaces_limit: 25,
        _workspaces_offset: workspacesPage * 25,
        _workspaces_search: workspacesSearch.trim() || null,
      });
      if (error) throw error;
      return data as unknown as DirectoryData;
    },
  });

  const moduleActivity = useQuery({
    queryKey: ['global-admin-active-module-overview'],
    enabled: isGlobalAdmin,
    queryFn: async (): Promise<GlobalAdminModuleActivity> => {
      const results = await Promise.all(adminModuleSlugs.map(async (moduleSlug) => {
        const { data, error } = await supabase.rpc('fkt_global_admin_module_workspaces', {
          _module_slug: moduleSlug,
        });
        if (error) throw error;
        const rows = (data ?? []) as { module_active: boolean }[];
        return rows.filter((workspace) => workspace.module_active).length;
      }));
      return {
        activeAssignments: results.reduce((total, count) => total + count, 0),
        activeModuleTypes: results.filter((count) => count > 0).length,
      };
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const moduleWorkspaces = useQuery({
    queryKey: ['global-admin-module-workspaces', adminModule],
    enabled: isGlobalAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fkt_global_admin_module_workspaces', {
        _module_slug: adminModule,
      });
      if (error) throw error;
      return (data ?? []) as AdminModuleWorkspace[];
    },
  });

  return { admins, audit, vatAudit, overview, moduleWorkspaces, moduleActivity };
}
