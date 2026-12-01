import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type InspectOrganisation = {
  id: string; workspace_id: string; organisation_type: 'consultant' | 'operator' | 'hybrid';
  display_name: string; status: 'active' | 'suspended' | 'archived';
  created_at: string; created_by: string; updated_at: string; updated_by: string | null;
};
type InspectClient = {
  id: string; inspect_organisation_id: string; display_name: string;
  external_reference: string | null; notes: string | null;
  status: 'active' | 'inactive' | 'archived'; created_at: string; created_by: string;
  updated_at: string; updated_by: string | null;
};
type InspectEstablishment = {
  id: string; inspect_organisation_id: string; display_name: string;
  activity_description: string | null; address_line: string | null; postal_code: string | null;
  locality: string | null; country_code: string; time_zone: string | null; status: 'active' | 'inactive' | 'archived';
  created_at: string; created_by: string; updated_at: string; updated_by: string | null;
};
type InspectClientEstablishment = {
  id: string; inspect_organisation_id: string; client_id: string; establishment_id: string;
  valid_from: string; valid_until: string | null; created_at: string; created_by: string;
  updated_at: string; updated_by: string | null;
};
type InspectEstablishmentMembership = {
  id: string; inspect_organisation_id: string; establishment_id: string; user_id: string;
  role: 'manager' | 'haccp_responsible' | 'staff' | 'viewer'; valid_from: string; valid_until: string | null;
  granted_by: string; created_at: string; created_by: string; updated_at: string; updated_by: string | null;
};
type InspectArea = {
  id: string; inspect_organisation_id: string; establishment_id: string; code: string; name: string;
  description: string | null; status: 'active' | 'inactive' | 'archived';
  created_at: string; created_by: string; updated_at: string; updated_by: string | null;
};
type InspectEquipment = {
  id: string; inspect_organisation_id: string; establishment_id: string; area_id: string | null;
  equipment_type: string; code: string; name: string; manufacturer: string | null; model: string | null;
  serial_number: string | null; status: 'active' | 'inactive' | 'retired'; installed_at: string | null;
  retired_at: string | null; created_at: string; created_by: string; updated_at: string; updated_by: string | null;
};

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };
type InspectDatabase = {
  public: {
    Tables: {
      inspect_organisations: Table<InspectOrganisation,
        { id?: string; workspace_id: string; organisation_type: InspectOrganisation['organisation_type']; display_name: string; status?: InspectOrganisation['status'] },
        { organisation_type?: InspectOrganisation['organisation_type']; display_name?: string; status?: InspectOrganisation['status'] }>;
      inspect_clients: Table<InspectClient,
        { id?: string; inspect_organisation_id: string; display_name: string; external_reference?: string | null; notes?: string | null; status?: InspectClient['status'] },
        { display_name?: string; external_reference?: string | null; notes?: string | null; status?: InspectClient['status'] }>;
      inspect_establishments: Table<InspectEstablishment,
        { id?: string; inspect_organisation_id: string; display_name: string; activity_description?: string | null; address_line?: string | null; postal_code?: string | null; locality?: string | null; country_code?: string; time_zone?: string | null; status?: InspectEstablishment['status'] },
        { display_name?: string; activity_description?: string | null; address_line?: string | null; postal_code?: string | null; locality?: string | null; country_code?: string; time_zone?: string | null; status?: InspectEstablishment['status'] }>;
      inspect_client_establishments: Table<InspectClientEstablishment,
        { id?: string; inspect_organisation_id: string; client_id: string; establishment_id: string; valid_from?: string; valid_until?: string | null },
        { valid_until?: string | null }>;
      inspect_establishment_memberships: Table<InspectEstablishmentMembership,
        { id?: string; inspect_organisation_id: string; establishment_id: string; user_id: string; role: InspectEstablishmentMembership['role'] },
        { valid_until?: string | null }>;
      inspect_areas: Table<InspectArea,
        { id?: string; inspect_organisation_id: string; establishment_id: string; code: string; name: string; description?: string | null },
        { code?: string; name?: string; description?: string | null; status?: InspectArea['status'] }>;
      inspect_equipment: Table<InspectEquipment,
        { id?: string; inspect_organisation_id: string; establishment_id: string; area_id?: string | null; equipment_type: string; code: string; name: string; manufacturer?: string | null; model?: string | null; serial_number?: string | null; installed_at?: string | null },
        { area_id?: string | null; equipment_type?: string; code?: string; name?: string; manufacturer?: string | null; model?: string | null; serial_number?: string | null; status?: InspectEquipment['status']; installed_at?: string | null; retired_at?: string | null }>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
export const inspectDb = supabase as unknown as SupabaseClient<InspectDatabase>;
export type { InspectOrganisation, InspectClient, InspectEstablishment, InspectClientEstablishment, InspectEstablishmentMembership, InspectArea, InspectEquipment };
