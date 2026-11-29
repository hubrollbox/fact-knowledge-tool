-- FKT Inspect: auditable package-opening records with an explicitly sourced use-by date.
-- No universal shelf-life calculation is performed.
ALTER TABLE public.inspect_lot_events
 DROP CONSTRAINT inspect_lot_events_event_type_check;
ALTER TABLE public.inspect_lot_events
 ADD CONSTRAINT inspect_lot_events_event_type_check
 CHECK(event_type IN ('created','status_changed','receipt_linked','transformation_recorded',
  'transformation_input_linked','package_opened'));

CREATE TABLE public.inspect_lot_openings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 lot_id uuid NOT NULL,
 opened_at timestamptz NOT NULL,
 opened_quantity numeric(12,3) NOT NULL CHECK(opened_quantity>0),
 unit_code text NOT NULL CHECK(length(btrim(unit_code)) BETWEEN 1 AND 20),
 use_by_date date NOT NULL,
 basis_type text NOT NULL CHECK(basis_type IN ('manufacturer_label','validated_procedure','other_document')),
 basis_reference text NOT NULL CHECK(length(btrim(basis_reference)) BETWEEN 2 AND 500),
 notes text NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 recorded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 FOREIGN KEY(lot_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_lots(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 CHECK(use_by_date>=opened_at::date),
 UNIQUE(id,inspect_organisation_id,establishment_id)
);
CREATE INDEX inspect_lot_openings_lot_idx
 ON public.inspect_lot_openings(inspect_organisation_id,establishment_id,lot_id,opened_at DESC);
ALTER TABLE public.inspect_lot_openings ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_lot_openings FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_lot_openings TO authenticated;
CREATE POLICY inspect_lot_openings_select ON public.inspect_lot_openings FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
  ARRAY['manager','haccp_responsible','staff']::text[]));

CREATE OR REPLACE FUNCTION private.inspect_log_lot_opening()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
BEGIN
 INSERT INTO public.inspect_lot_events(inspect_organisation_id,establishment_id,lot_id,event_type,actor_id,payload)
 VALUES(NEW.inspect_organisation_id,NEW.establishment_id,NEW.lot_id,'package_opened',NEW.recorded_by,
  jsonb_build_object('opening_id',NEW.id,'opened_at',NEW.opened_at,'opened_quantity',NEW.opened_quantity,
   'unit_code',NEW.unit_code,'use_by_date',NEW.use_by_date,'basis_type',NEW.basis_type,
   'basis_reference',NEW.basis_reference,'notes',NEW.notes));
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_log_lot_opening() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_lot_openings_event AFTER INSERT ON public.inspect_lot_openings
 FOR EACH ROW EXECUTE FUNCTION private.inspect_log_lot_opening();

CREATE OR REPLACE FUNCTION public.inspect_record_package_opening(
 _lot_id uuid,_opened_at timestamptz,_opened_quantity numeric,_unit_code text,
 _use_by_date date,_basis_type text,_basis_reference text,_notes text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
 v_actor uuid:=auth.uid();
 v_lot public.inspect_lots%ROWTYPE;
 v_opening_id uuid;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_lot FROM public.inspect_lots WHERE id=_lot_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Lote não encontrado' USING ERRCODE='P0002'; END IF;
 IF v_lot.status<>'active' THEN RAISE EXCEPTION 'Só é possível abrir um lote activo' USING ERRCODE='check_violation'; END IF;
 IF NOT private.inspect_has_active_establishment_role(v_lot.inspect_organisation_id,v_lot.establishment_id,
  ARRAY['manager','haccp_responsible','staff']::text[]) THEN
  RAISE EXCEPTION 'Sem competência para registar abertura' USING ERRCODE='42501';
 END IF;
 IF _opened_at IS NULL OR _opened_quantity IS NULL OR _opened_quantity<=0
  OR _unit_code IS NULL OR length(btrim(_unit_code))=0
  OR _use_by_date IS NULL OR _use_by_date<_opened_at::date
  OR _basis_type NOT IN ('manufacturer_label','validated_procedure','other_document')
  OR _basis_reference IS NULL OR length(btrim(_basis_reference))<2 THEN
  RAISE EXCEPTION 'Abertura exige quantidade, unidade, data de utilização e origem documentada válidas'
   USING ERRCODE='check_violation';
 END IF;
 IF v_lot.expiry_date IS NOT NULL AND _use_by_date>v_lot.expiry_date THEN
  RAISE EXCEPTION 'A data após abertura não pode ultrapassar a validade original registada no lote'
   USING ERRCODE='check_violation';
 END IF;
 INSERT INTO public.inspect_lot_openings(inspect_organisation_id,establishment_id,lot_id,opened_at,
  opened_quantity,unit_code,use_by_date,basis_type,basis_reference,notes,recorded_by)
 VALUES(v_lot.inspect_organisation_id,v_lot.establishment_id,v_lot.id,_opened_at,
  _opened_quantity,_unit_code,_use_by_date,_basis_type,_basis_reference,_notes,v_actor)
 RETURNING id INTO v_opening_id;
 RETURN v_opening_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)
 TO authenticated;
COMMENT ON FUNCTION public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)
 IS 'Regista abertura de embalagem e a data de utilização indicada pela fonte documentada; não calcula prazos de conservação.';
