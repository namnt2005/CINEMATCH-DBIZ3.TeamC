-- M10 VFDA back office, slices 3 and 4 (specs/010-m10-backoffice data-model §2, §6, research R5, R6, R11).
-- A separate migration because 20261112000100_m10_backoffice.sql (slice 1) is already on main and may already be
-- applied: Supabase does not run a version again, so these statements live in their own version.
-- Applies after 20261112000100_m10_backoffice.sql (it uses app.has_role, public.audit_log and public.quarterly_report from earlier versions).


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
