-- FKT Perito foundation, phase 1.
-- Creates the first tenant-scoped entities with deny-by-default access.
-- No workspace activation, API grants, Storage bucket, or production deployment.
BEGIN;

CREATE TABLE public.perito_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  reference text NOT NULL CHECK (length(btrim(reference)) BETWEEN 1 AND 64),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 240),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'in_progress', 'under_review', 'closed', 'archived')),
  scope text,
  received_at timestamptz,
  due_at timestamptz,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_cases_reference_workspace_unique UNIQUE (workspace_id, reference),
  CONSTRAINT perito_cases_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT perito_cases_due_after_received CHECK (
    due_at IS NULL OR received_at IS NULL OR due_at >= received_at
  )
);

CREATE TABLE public.perito_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  address text NOT NULL CHECK (length(btrim(address)) BETWEEN 3 AND 300),
  postal_code text,
  locality text,
  property_type text NOT NULL DEFAULT 'unknown'
    CHECK (property_type IN ('residential', 'commercial', 'industrial', 'mixed', 'land', 'other', 'unknown')),
  description text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_properties_id_workspace_unique UNIQUE (id, workspace_id)
);

CREATE TABLE public.perito_case_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  case_id uuid NOT NULL,
  property_id uuid NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_case_properties_case_workspace_fk
    FOREIGN KEY (case_id, workspace_id)
    REFERENCES public.perito_cases(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT perito_case_properties_property_workspace_fk
    FOREIGN KEY (property_id, workspace_id)
    REFERENCES public.perito_properties(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT perito_case_properties_unique UNIQUE (case_id, property_id),
  CONSTRAINT perito_case_properties_id_workspace_unique UNIQUE (id, workspace_id)
);

CREATE UNIQUE INDEX perito_case_properties_one_primary_idx
  ON public.perito_case_properties (case_id)
  WHERE is_primary;

CREATE TABLE public.perito_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  case_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'in_progress', 'completed', 'cancelled')),
  scheduled_at timestamptz,
  performed_at timestamptz,
  methodology text,
  limitations text,
  lead_technician_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_inspections_case_workspace_fk
    FOREIGN KEY (case_id, workspace_id)
    REFERENCES public.perito_cases(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT perito_inspections_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT perito_inspections_performed_after_scheduled CHECK (
    performed_at IS NULL OR scheduled_at IS NULL OR performed_at >= scheduled_at
  )
);

CREATE INDEX perito_cases_workspace_status_idx ON public.perito_cases (workspace_id, status, created_at DESC);
CREATE INDEX perito_properties_workspace_address_idx ON public.perito_properties (workspace_id, address);
CREATE INDEX perito_case_properties_property_idx ON public.perito_case_properties (workspace_id, property_id);
CREATE INDEX perito_inspections_workspace_case_idx ON public.perito_inspections (workspace_id, case_id, created_at DESC);

ALTER TABLE public.perito_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_case_properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_inspections ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.perito_cases,
  public.perito_properties,
  public.perito_case_properties,
  public.perito_inspections
FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE
  public.perito_cases,
  public.perito_properties,
  public.perito_case_properties,
  public.perito_inspections
TO service_role;

COMMIT;
