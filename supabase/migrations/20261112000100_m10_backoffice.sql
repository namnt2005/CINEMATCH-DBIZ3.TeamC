-- M10 VFDA back office (specs/010-m10-backoffice data-model §2, §6, research R1–R4, R11).
-- Slice 1 — moderation (US-1): decisions D1 (the submitted version waits on the item), D2 (audit record by trigger),
-- D4 (photos decided through location_image.status).
-- New databases already get moderation_item.submitted_content and ck_moderation_item_snapshot from
-- 20261101000100_schema.sql (regenerated from data/schema); this file brings databases pushed before 12/11/2026 to the
-- same shape. Every statement is safe on both shapes and when the file runs twice. The seed snapshots themselves come
-- with node scripts/seed-supabase.mjs --reset.

-- ---- D1: the submitted version of a profile ------------------------------------------------------------------------
ALTER TABLE public.moderation_item ADD COLUMN IF NOT EXISTS submitted_content JSONB;

-- Profile items pushed before D1 carry no snapshot: give them the live member-layer text so the CHECK holds.
UPDATE public.moderation_item m
   SET submitted_content = jsonb_build_object(
         'capability_desc_vi', l.capability_desc_vi,
         'capability_desc_en', l.capability_desc_en,
         'working_languages', l.working_languages,
         'resubmissions', 0)
  FROM public.organisation_member_layer l
 WHERE m.content_type = 'org_profile' AND m.submitted_content IS NULL AND l.org_id = m.organisation_id;
UPDATE public.moderation_item SET submitted_content = jsonb_build_object('resubmissions', 0)
 WHERE content_type = 'org_profile' AND submitted_content IS NULL;
UPDATE public.moderation_item SET submitted_content = NULL WHERE content_type <> 'org_profile' AND submitted_content IS NOT NULL;

ALTER TABLE public.moderation_item DROP CONSTRAINT IF EXISTS ck_moderation_item_snapshot;
ALTER TABLE public.moderation_item ADD CONSTRAINT ck_moderation_item_snapshot
  CHECK ((content_type = 'org_profile') = (submitted_content IS NOT NULL));

-- One pending profile item per organisation (research R1; the twin is in lib/db/local-triggers.sql).
CREATE UNIQUE INDEX IF NOT EXISTS uq_moderation_item_one_pending_org
  ON public.moderation_item (organisation_id) WHERE content_status = 'pending';

-- ---- R11: writes only through the functions below (the generated staff UPDATE policy is closed) -----------------
DROP POLICY IF EXISTS rls_moderation_item_update_vfda_staff ON public.moderation_item;
REVOKE INSERT, UPDATE, DELETE ON public.moderation_item FROM anon, authenticated;

-- ---- D1, BR-001: a partner save (replaces the M4 function; M4 decision D3 "live at once" no longer holds) -------
-- The private layer is saved at once (never public). The public and member-layer fields go into the organisation's
-- single pending item, created on the first save and updated on the next ones (resubmissions + 1, SR-385).
CREATE OR REPLACE FUNCTION public.app_save_org_profile(p_org_id uuid, p_fields jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_public text[] := ARRAY['org_name', 'legal_form', 'founded_year', 'hq_province', 'service_groups', 'provinces',
                           'capability_desc_vi', 'capability_desc_en', 'portfolio', 'working_languages'];
  v_snap jsonb;
  v_item uuid;
  v_old jsonb;
  v_private boolean := COALESCE(p_fields ?| ARRAY['rate_card', 'past_clients', 'direct_contact'], false);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.organisation o WHERE o.org_id = p_org_id) THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF NOT app.is_org_user(p_org_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF (SELECT o.org_status FROM public.organisation o WHERE o.org_id = p_org_id) = 'deactivated' THEN RAISE EXCEPTION 'ORG_DEACTIVATED'; END IF;
  IF p_fields ?| ARRAY['org_id', 'slug', 'verified_at', 'verified_until', 'art13_eligible', 'org_status'] THEN RAISE EXCEPTION 'VALIDATION_ERROR'; END IF;
  IF p_fields ? 'service_groups' AND NOT app.valid_service_groups(p_fields -> 'service_groups') THEN RAISE EXCEPTION 'VALIDATION_ERROR'; END IF;

  IF v_private THEN
    INSERT INTO public.organisation_private_layer (org_id, rate_card, past_clients, direct_contact)
    VALUES (p_org_id, p_fields -> 'rate_card', p_fields -> 'past_clients', p_fields ->> 'direct_contact')
    ON CONFLICT (org_id) DO UPDATE SET
      rate_card = CASE WHEN p_fields ? 'rate_card' THEN EXCLUDED.rate_card ELSE public.organisation_private_layer.rate_card END,
      past_clients = CASE WHEN p_fields ? 'past_clients' THEN EXCLUDED.past_clients ELSE public.organisation_private_layer.past_clients END,
      direct_contact = CASE WHEN p_fields ? 'direct_contact' THEN EXCLUDED.direct_contact ELSE public.organisation_private_layer.direct_contact END;
  END IF;

  SELECT COALESCE(jsonb_object_agg(k, p_fields -> k), '{}'::jsonb) INTO v_snap
    FROM unnest(v_public) AS k WHERE p_fields ? k;
  IF v_snap = '{}'::jsonb THEN
    RETURN jsonb_build_object('pending', false, 'content_id', NULL, 'private_saved', v_private);
  END IF;

  SELECT m.content_id, m.submitted_content INTO v_item, v_old
    FROM public.moderation_item m
   WHERE m.organisation_id = p_org_id AND m.content_type = 'org_profile' AND m.content_status = 'pending'
   FOR UPDATE;
  IF v_item IS NULL THEN
    v_item := gen_random_uuid();
    INSERT INTO public.moderation_item (content_id, content_type, organisation_id, submitted_by, submitted_at, content_status, submitted_content)
    VALUES (v_item, 'org_profile', p_org_id, auth.uid(), now(), 'pending', v_snap || jsonb_build_object('resubmissions', 0));
  ELSE
    UPDATE public.moderation_item m
       SET submitted_content = (COALESCE(v_old, '{}'::jsonb) - 'resubmissions') || v_snap
                               || jsonb_build_object('resubmissions', COALESCE((v_old ->> 'resubmissions')::integer, 0) + 1),
           submitted_at = now(),
           submitted_by = auth.uid()
     WHERE m.content_id = v_item;
  END IF;
  RETURN jsonb_build_object('pending', true, 'content_id', v_item, 'private_saved', v_private);
END;
$$;

-- ---- FR-002, BR-002, D1, D4: the decision of VFDA staff ---------------------------------------------------------
-- Approve copies the snapshot into the profile tables (org_profile) or approves the photo (location_image); Hide needs
-- a reason of 10–1000 characters after trimming. The audit record is written by trg_moderation_item_audit (D2), in the
-- same transaction, so a failing audit insert rolls the decision back (BR-005).
CREATE OR REPLACE FUNCTION public.app_decide_moderation(p_content_id uuid, p_decision text, p_reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_item public.moderation_item%ROWTYPE;
  v_snap jsonb;
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_audit uuid;
BEGIN
  IF NOT app.has_role('vfda_staff') THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'hidden') THEN RAISE EXCEPTION 'VALIDATION_ERROR'; END IF;
  IF p_decision = 'hidden' AND (p_reason IS NULL OR char_length(btrim(p_reason)) < 10 OR char_length(btrim(p_reason)) > 1000) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR';
  END IF;

  SELECT * INTO v_item FROM public.moderation_item m WHERE m.content_id = p_content_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_item.content_status <> 'pending' THEN RAISE EXCEPTION 'NOT_PENDING'; END IF;

  IF p_decision = 'approved' AND v_item.content_type = 'org_profile' THEN
    v_snap := COALESCE(v_item.submitted_content, '{}'::jsonb);
    UPDATE public.organisation SET
      org_name = CASE WHEN v_snap ? 'org_name' THEN v_snap ->> 'org_name' ELSE org_name END,
      legal_form = CASE WHEN v_snap ? 'legal_form' THEN v_snap ->> 'legal_form' ELSE legal_form END,
      founded_year = CASE WHEN v_snap ? 'founded_year' THEN (v_snap ->> 'founded_year')::integer ELSE founded_year END,
      hq_province = CASE WHEN v_snap ? 'hq_province' THEN (v_snap ->> 'hq_province')::integer ELSE hq_province END,
      service_groups = CASE WHEN v_snap ? 'service_groups' THEN v_snap -> 'service_groups' ELSE service_groups END,
      provinces = CASE WHEN v_snap ? 'provinces' THEN v_snap -> 'provinces' ELSE provinces END
     WHERE org_id = v_item.organisation_id;
    INSERT INTO public.organisation_member_layer (org_id, capability_desc_vi, capability_desc_en, portfolio, intl_project_count, working_languages)
    VALUES (v_item.organisation_id, v_snap ->> 'capability_desc_vi', v_snap ->> 'capability_desc_en', v_snap -> 'portfolio', 0, v_snap -> 'working_languages')
    ON CONFLICT (org_id) DO UPDATE SET
      capability_desc_vi = CASE WHEN v_snap ? 'capability_desc_vi' THEN EXCLUDED.capability_desc_vi ELSE public.organisation_member_layer.capability_desc_vi END,
      capability_desc_en = CASE WHEN v_snap ? 'capability_desc_en' THEN EXCLUDED.capability_desc_en ELSE public.organisation_member_layer.capability_desc_en END,
      portfolio = CASE WHEN v_snap ? 'portfolio' THEN EXCLUDED.portfolio ELSE public.organisation_member_layer.portfolio END,
      working_languages = CASE WHEN v_snap ? 'working_languages' THEN EXCLUDED.working_languages ELSE public.organisation_member_layer.working_languages END;
  END IF;

  IF v_item.content_type = 'location_image' THEN
    UPDATE public.location_image SET status = p_decision WHERE image_url = v_item.location_image_id;
  END IF;

  UPDATE public.moderation_item m
     SET content_status = p_decision,
         reason = CASE WHEN p_decision = 'hidden' THEN v_reason ELSE m.reason END,
         decided_by = auth.uid(),
         decided_at = now()
   WHERE m.content_id = p_content_id;

  SELECT a.audit_log_id INTO v_audit FROM public.audit_log a
   WHERE a.target_id = p_content_id AND a.action IN ('content.approve', 'content.hide')
   ORDER BY a.logged_at DESC LIMIT 1;
  RETURN jsonb_build_object('content_id', p_content_id, 'content_status', p_decision, 'audit_log_id', v_audit,
                            'content_type', v_item.content_type, 'submitted_by', v_item.submitted_by);
END;
$$;

-- ---- D2, FR-008, BR-005: the audit record of a decision, written by a trigger in the same transaction ------------
CREATE OR REPLACE FUNCTION app.audit_moderation_item()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.content_status IS DISTINCT FROM OLD.content_status AND NEW.content_status IN ('approved', 'hidden') THEN
    INSERT INTO public.audit_log (audit_log_id, action, admin_id, target_id, logged_at)
    VALUES (gen_random_uuid(),
            CASE WHEN NEW.content_status = 'approved' THEN 'content.approve' ELSE 'content.hide' END,
            COALESCE(auth.uid(), NEW.decided_by), NEW.content_id, now());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_moderation_item_audit ON public.moderation_item;
CREATE TRIGGER trg_moderation_item_audit
  AFTER UPDATE OF content_status ON public.moderation_item
  FOR EACH ROW EXECUTE FUNCTION app.audit_moderation_item();

-- ---- Function settings (research R4: authenticated only; the role checks are inside) ---------------------------
REVOKE ALL ON FUNCTION public.app_save_org_profile(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_decide_moderation(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.audit_moderation_item() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_save_org_profile(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_decide_moderation(uuid, text, text) TO authenticated;

-- ==== Slice 3 — demand index (US-2) =================================================================================
-- ---- D3: when a project was created and when a location query was logged (FR-003, FR-005, research R5) -----------
-- data/schema (regenerated from tools/dm_model2.py) has both columns; this brings a database pushed before 22/12/2026
-- to the same shape. The column is added without a default, so rows that already exist keep NULL (they are not
-- counted in any period) instead of all falling into the quarter of the push; the seed values come with
-- node scripts/seed-supabase.mjs --reset. New rows get now() (app_create_project and the M3 query log set nothing).
ALTER TABLE public.project ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ;
ALTER TABLE public.project ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.location_query ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ;
ALTER TABLE public.location_query ALTER COLUMN created_at SET DEFAULT now();

-- ==== Slice 4 — quarterly report (US-3) =============================================================================
-- research R6, R11, D2, BR-004, BR-005. Writes go through the three functions below (staff or admin, never vfda_legal);
-- the audit records come from trg_quarterly_report_audit in the same transaction, so a failing record rolls the write
-- back. An edit of the narratives clears the reread (Open question 6) and, on an exported report, the export time too:
-- otherwise ck_quarterly_report_reread_before_export would refuse the edit, and the next export after a new reread
-- writes a new report.export record (R6). The CHECK is kept.
REVOKE INSERT, UPDATE, DELETE ON public.quarterly_report FROM anon, authenticated;
DROP POLICY IF EXISTS rls_quarterly_report_update_vfda_staff ON public.quarterly_report;

-- Creates the report of a period with its frozen index, or saves the narratives of an existing one.
CREATE OR REPLACE FUNCTION public.app_save_quarterly_report(p_report_id uuid, p_period_start date, p_period_end date,
                                                            p_demand_index jsonb, p_narrative_vi text, p_narrative_en text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_report public.quarterly_report%ROWTYPE;
  v_vi text;
  v_en text;
BEGIN
  IF NOT app.has_role('vfda_staff') THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF char_length(COALESCE(p_narrative_vi, '')) > 8000 OR char_length(COALESCE(p_narrative_en, '')) > 8000 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR';
  END IF;

  SELECT * INTO v_report FROM public.quarterly_report q WHERE q.report_id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN
    IF p_period_start IS NULL OR p_period_end IS NULL OR p_demand_index IS NULL THEN RAISE EXCEPTION 'VALIDATION_ERROR'; END IF;
    IF EXISTS (SELECT 1 FROM public.quarterly_report q WHERE q.period_start = p_period_start AND q.period_end = p_period_end) THEN
      RAISE EXCEPTION 'CONFLICT';
    END IF;
    INSERT INTO public.quarterly_report (report_id, period_start, period_end, demand_index, narrative_vi, narrative_en)
    VALUES (p_report_id, p_period_start, p_period_end, p_demand_index, COALESCE(p_narrative_vi, ''), COALESCE(p_narrative_en, ''));
    RETURN jsonb_build_object('report_id', p_report_id, 'created', true);
  END IF;

  v_vi := COALESCE(p_narrative_vi, v_report.narrative_vi);
  v_en := COALESCE(p_narrative_en, v_report.narrative_en);
  IF v_vi IS DISTINCT FROM v_report.narrative_vi OR v_en IS DISTINCT FROM v_report.narrative_en THEN
    UPDATE public.quarterly_report q
       SET narrative_vi = v_vi,
           narrative_en = v_en,
           reread_by = NULL,
           exported_at = NULL
     WHERE q.report_id = p_report_id;
  END IF;
  RETURN jsonb_build_object('report_id', p_report_id, 'created', false);
END;
$$;

-- *I have reread this report*: the reread is the current user's (staff or admin).
CREATE OR REPLACE FUNCTION public.app_mark_report_reread(p_report_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT app.has_role('vfda_staff') THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  PERFORM 1 FROM public.quarterly_report q WHERE q.report_id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  UPDATE public.quarterly_report q SET reread_by = auth.uid() WHERE q.report_id = p_report_id;
  RETURN jsonb_build_object('report_id', p_report_id, 'reread_by', auth.uid(), 'reread_at', now());
END;
$$;

-- Export: only after the reread, with both narratives; the PDF is already stored at p_pdf_path by the server.
CREATE OR REPLACE FUNCTION public.app_export_report(p_report_id uuid, p_pdf_path text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_report public.quarterly_report%ROWTYPE;
  v_at timestamptz := now();
BEGIN
  IF NOT app.has_role('vfda_staff') THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO v_report FROM public.quarterly_report q WHERE q.report_id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF v_report.reread_by IS NULL THEN RAISE EXCEPTION 'REREAD_REQUIRED'; END IF;
  IF btrim(COALESCE(v_report.narrative_vi, '')) = '' OR btrim(COALESCE(v_report.narrative_en, '')) = '' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR';
  END IF;
  IF p_pdf_path IS NULL OR p_pdf_path !~ ('^' || p_report_id::text || '/[0-9a-f-]+\.pdf$') THEN RAISE EXCEPTION 'VALIDATION_ERROR'; END IF;
  UPDATE public.quarterly_report q
     SET report_pdf_url = p_pdf_path,
         exported_at = v_at
   WHERE q.report_id = p_report_id;
  RETURN jsonb_build_object('report_id', p_report_id, 'report_pdf_url', p_pdf_path, 'exported_at', v_at);
END;
$$;

-- ---- D2, FR-008, BR-005: report.reread and report.export, written by a trigger in the same transaction -------------
CREATE OR REPLACE FUNCTION app.audit_quarterly_report()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF OLD.reread_by IS NULL AND NEW.reread_by IS NOT NULL THEN
    INSERT INTO public.audit_log (audit_log_id, action, admin_id, target_id, logged_at)
    VALUES (gen_random_uuid(), 'report.reread', NEW.reread_by, NEW.report_id, now());
  END IF;
  -- every export is recorded: the first one (NULL → set) and a later one at a new time (R6)
  IF (OLD.exported_at IS NULL AND NEW.exported_at IS NOT NULL)
     OR (OLD.exported_at IS NOT NULL AND NEW.exported_at > OLD.exported_at) THEN
    INSERT INTO public.audit_log (audit_log_id, action, admin_id, target_id, logged_at)
    VALUES (gen_random_uuid(), 'report.export', COALESCE(auth.uid(), NEW.reread_by), NEW.report_id, now());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_quarterly_report_audit ON public.quarterly_report;
CREATE TRIGGER trg_quarterly_report_audit
  AFTER UPDATE ON public.quarterly_report
  FOR EACH ROW EXECUTE FUNCTION app.audit_quarterly_report();

REVOKE ALL ON FUNCTION public.app_save_quarterly_report(uuid, date, date, jsonb, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_mark_report_reread(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_export_report(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.audit_quarterly_report() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_save_quarterly_report(uuid, date, date, jsonb, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_mark_report_reread(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_export_report(uuid, text) TO authenticated;
