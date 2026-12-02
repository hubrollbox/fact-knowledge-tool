-- FKT Perito foundation, phase 2: inspection records and report metadata.
-- All tables remain inaccessible to anon/authenticated until a reviewed RLS phase.
BEGIN;

ALTER TABLE public.perito_inspections
  ADD CONSTRAINT perito_inspections_id_workspace_case_unique UNIQUE (id, workspace_id, case_id);

CREATE TABLE public.perito_inspection_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  inspection_id uuid NOT NULL,
  parent_area_id uuid,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 160),
  area_type text NOT NULL DEFAULT 'other'
    CHECK (area_type IN ('interior', 'exterior', 'room', 'system', 'element', 'common_area', 'other')),
  description text,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_inspection_areas_id_workspace_inspection_unique UNIQUE (id, workspace_id, inspection_id),
  CONSTRAINT perito_inspection_areas_inspection_workspace_fk
    FOREIGN KEY (inspection_id, workspace_id)
    REFERENCES public.perito_inspections(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT perito_inspection_areas_parent_same_inspection_fk
    FOREIGN KEY (parent_area_id, workspace_id, inspection_id)
    REFERENCES public.perito_inspection_areas(id, workspace_id, inspection_id) ON DELETE RESTRICT,
  CONSTRAINT perito_inspection_areas_not_self_parent CHECK (parent_area_id IS NULL OR parent_area_id <> id)
);

CREATE TABLE public.perito_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  inspection_id uuid NOT NULL,
  area_id uuid,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 200),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 2 AND 5000),
  anomaly_type text,
  severity text NOT NULL DEFAULT 'not_assessed'
    CHECK (severity IN ('not_assessed', 'low', 'moderate', 'high', 'critical')),
  observed_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_observations_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT perito_observations_inspection_workspace_fk
    FOREIGN KEY (inspection_id, workspace_id)
    REFERENCES public.perito_inspections(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT perito_observations_area_same_inspection_fk
    FOREIGN KEY (area_id, workspace_id, inspection_id)
    REFERENCES public.perito_inspection_areas(id, workspace_id, inspection_id) ON DELETE RESTRICT
);

CREATE TABLE public.perito_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  observation_id uuid NOT NULL,
  storage_bucket text NOT NULL,
  storage_path text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  caption text,
  captured_at timestamptz,
  checksum_sha256 text CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[a-f0-9]{64}$'),
  uploaded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_evidence_observation_workspace_fk
    FOREIGN KEY (observation_id, workspace_id)
    REFERENCES public.perito_observations(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT perito_evidence_storage_object_unique UNIQUE (storage_bucket, storage_path),
  CONSTRAINT perito_evidence_storage_path_not_url CHECK (storage_path !~* '^https?://'),
  CONSTRAINT perito_evidence_storage_path_nonempty CHECK (length(btrim(storage_path)) > 0)
);

CREATE TABLE public.perito_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  observation_id uuid NOT NULL,
  metric text NOT NULL CHECK (length(btrim(metric)) BETWEEN 1 AND 120),
  measured_value numeric(18,6) NOT NULL,
  unit text NOT NULL CHECK (length(btrim(unit)) BETWEEN 1 AND 32),
  method text,
  instrument text,
  measured_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_measurements_observation_workspace_fk
    FOREIGN KEY (observation_id, workspace_id)
    REFERENCES public.perito_observations(id, workspace_id) ON DELETE RESTRICT
);

CREATE TABLE public.perito_analysis_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  observation_id uuid NOT NULL,
  entry_type text NOT NULL
    CHECK (entry_type IN ('hypothesis', 'analysis', 'conclusion', 'recommendation')),
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 2 AND 10000),
  rationale text,
  limitations text,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_analysis_entries_observation_workspace_fk
    FOREIGN KEY (observation_id, workspace_id)
    REFERENCES public.perito_observations(id, workspace_id) ON DELETE RESTRICT
);

CREATE TABLE public.perito_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  case_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 240),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_review', 'issued', 'superseded')),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_reports_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT perito_reports_case_workspace_fk
    FOREIGN KEY (case_id, workspace_id)
    REFERENCES public.perito_cases(id, workspace_id) ON DELETE RESTRICT
);

CREATE TABLE public.perito_report_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  report_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued')),
  content_snapshot jsonb NOT NULL CHECK (jsonb_typeof(content_snapshot) = 'object'),
  template_version text,
  storage_bucket text,
  storage_path text,
  checksum_sha256 text CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz,
  issued_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT perito_report_versions_report_workspace_fk
    FOREIGN KEY (report_id, workspace_id)
    REFERENCES public.perito_reports(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT perito_report_versions_number_unique UNIQUE (report_id, version_number),
  CONSTRAINT perito_report_versions_issue_metadata CHECK (
    (status = 'draft' AND issued_at IS NULL AND issued_by IS NULL)
    OR (status = 'issued' AND issued_at IS NOT NULL AND issued_by IS NOT NULL)
  ),
  CONSTRAINT perito_report_versions_storage_path_not_url CHECK (
    storage_path IS NULL OR storage_path !~* '^https?://'
  )
);

CREATE INDEX perito_areas_inspection_order_idx ON public.perito_inspection_areas (workspace_id, inspection_id, sort_order);
CREATE INDEX perito_observations_inspection_time_idx ON public.perito_observations (workspace_id, inspection_id, observed_at DESC);
CREATE INDEX perito_evidence_observation_idx ON public.perito_evidence (workspace_id, observation_id);
CREATE INDEX perito_measurements_observation_idx ON public.perito_measurements (workspace_id, observation_id, measured_at DESC);
CREATE INDEX perito_analysis_observation_idx ON public.perito_analysis_entries (workspace_id, observation_id, created_at);
CREATE INDEX perito_reports_case_idx ON public.perito_reports (workspace_id, case_id, created_at DESC);
CREATE INDEX perito_report_versions_report_idx ON public.perito_report_versions (workspace_id, report_id, version_number DESC);

ALTER TABLE public.perito_inspection_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_analysis_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perito_report_versions ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.perito_inspection_areas,
  public.perito_observations,
  public.perito_evidence,
  public.perito_measurements,
  public.perito_analysis_entries,
  public.perito_reports,
  public.perito_report_versions
FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE
  public.perito_inspection_areas,
  public.perito_observations,
  public.perito_evidence,
  public.perito_measurements,
  public.perito_analysis_entries,
  public.perito_reports,
  public.perito_report_versions
TO service_role;

COMMIT;
