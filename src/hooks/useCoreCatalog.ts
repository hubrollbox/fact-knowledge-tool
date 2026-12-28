import { useQuery } from '@tanstack/react-query';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type CoreCatalogItem = Database['public']['Tables']['core_catalog_items']['Row'];
export type CoreCatalogUnit = Database['public']['Tables']['core_units']['Row'];
export type CoreCatalogCategory = Database['public']['Tables']['core_catalog_categories']['Row'];
export type CoreCatalogTaxProfile = Database['public']['Tables']['core_tax_profiles']['Row'];

export interface CoreCatalogData {
  items: CoreCatalogItem[];
  units: CoreCatalogUnit[];
  categories: CoreCatalogCategory[];
  taxProfiles: CoreCatalogTaxProfile[];
}

export interface CoreCatalogItemSnapshot {
  catalog_item_id: string;
  item_type: string;
  reference: string | null;
  name: string;
  description: string | null;
  unit_id: string;
  unit_code: string;
  unit_name: string;
  base_price: number | null;
  currency_code: string | null;
}

export function createCoreCatalogItemSnapshot(
  item: CoreCatalogItem,
  units: CoreCatalogUnit[],
): CoreCatalogItemSnapshot | null {
  const unit = units.find(value => value.id === item.unit_id);
  if (!unit) return null;
  return {
    catalog_item_id: item.id,
    item_type: item.item_type,
    reference: item.reference,
    name: item.name,
    description: item.description,
    unit_id: unit.id,
    unit_code: unit.code,
    unit_name: unit.name,
    base_price: item.base_price,
    currency_code: item.currency_code,
  };
}

export function useCoreCatalog(options: { activeOnly?: boolean } = {}) {
  const { workspace } = useModuloActivo();
  const workspaceId = workspace?.id ?? null;
  const activeOnly = options.activeOnly ?? true;

  return useQuery({
    queryKey: ['core-product-service-catalog', workspaceId, activeOnly],
    enabled: Boolean(workspaceId),
    queryFn: async (): Promise<CoreCatalogData> => {
      if (!workspaceId) throw new Error('Workspace não disponível.');
      const [itemsResult, unitsResult, categoriesResult, taxProfilesResult] = await Promise.all([
        supabase.from('core_catalog_items').select('*').eq('workspace_id', workspaceId).order('name'),
        supabase.from('core_units').select('*').eq('workspace_id', workspaceId).order('name'),
        supabase.from('core_catalog_categories').select('*').eq('workspace_id', workspaceId).order('name'),
        supabase.from('core_tax_profiles').select('*').eq('workspace_id', workspaceId).order('name'),
      ]);

      if (itemsResult.error) throw itemsResult.error;
      if (unitsResult.error) throw unitsResult.error;
      if (categoriesResult.error) throw categoriesResult.error;
      if (taxProfilesResult.error) throw taxProfilesResult.error;

      const items = itemsResult.data ?? [];
      const units = unitsResult.data ?? [];
      const categories = categoriesResult.data ?? [];
      const taxProfiles = taxProfilesResult.data ?? [];

      return activeOnly
        ? {
            items: items.filter(item => item.is_active),
            units: units.filter(unit => unit.is_active),
            categories: categories.filter(category => category.is_active),
            taxProfiles: taxProfiles.filter(profile => profile.is_active),
          }
        : { items, units, categories, taxProfiles };
    },
  });
}
