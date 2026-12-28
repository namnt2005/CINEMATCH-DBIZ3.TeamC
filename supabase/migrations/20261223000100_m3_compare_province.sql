-- specs/011-m3-compare: compare and shortlist (US-4), provincial readiness (US-5). Additive only: no existing table,
-- column, policy or function is changed. Safe to run twice.

-- ---- R6: the one write path of project_shortlist (US-4 Scenario 2, FR-018; data-model §4, decisions 8, 9, 10) ----
-- Rules in order: signed in; owner or edit member; role primary/backup; a published location; an existing
-- (project, location) row is updated, never duplicated; a new primary turns the old one into a backup; the result
-- carries locations_score read from the readiness view. The RLS of project_shortlist is unchanged (no update or
-- delete policy): the browser never writes the table directly.
CREATE OR REPLACE FUNCTION public.app_set_shortlist(p_project uuid, p_location uuid, p_role text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_permission text;
  v_status text;
  v_published boolean;
  v_row uuid;
  v_demoted uuid;
  v_score numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  v_permission := app.project_permission(p_project);
  IF v_permission IS NULL THEN RAISE EXCEPTION 'PROJECT_NOT_FOUND'; END IF;
  IF v_permission NOT IN ('owner', 'edit') THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_role IS NULL OR p_role NOT IN ('primary', 'backup') THEN RAISE EXCEPTION 'INVALID_ROLE'; END IF;
  SELECT l.intake_status, l.published INTO v_status, v_published FROM public.location l WHERE l.location_id = p_location;
  IF NOT FOUND THEN RAISE EXCEPTION 'LOCATION_NOT_FOUND'; END IF;
  IF v_status IS DISTINCT FROM 'published' OR v_published IS NOT TRUE THEN RAISE EXCEPTION 'NOT_PUBLISHED'; END IF;

  IF p_role = 'primary' THEN
    SELECT s.location_id INTO v_demoted FROM public.project_shortlist s
     WHERE s.project_id = p_project AND s.role = 'primary' AND s.location_id <> p_location LIMIT 1;
    UPDATE public.project_shortlist SET role = 'backup'
     WHERE project_id = p_project AND role = 'primary' AND location_id <> p_location;
  END IF;

  SELECT s.shortlist_id INTO v_row FROM public.project_shortlist s
   WHERE s.project_id = p_project AND s.location_id = p_location ORDER BY s.shortlist_id LIMIT 1;
  IF v_row IS NULL THEN
    v_row := gen_random_uuid();
    INSERT INTO public.project_shortlist (shortlist_id, project_id, location_id, role) VALUES (v_row, p_project, p_location, p_role);
  ELSE
    UPDATE public.project_shortlist SET role = p_role WHERE shortlist_id = v_row;
  END IF;

  SELECT r.locations_score INTO v_score FROM app.project_readiness r WHERE r.project_id = p_project;
  RETURN jsonb_build_object('shortlist_id', v_row, 'role', p_role, 'demoted_location_id', v_demoted, 'locations_score', v_score);
END;
$$;

REVOKE ALL ON FUNCTION public.app_set_shortlist(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_set_shortlist(uuid, uuid, text) TO authenticated;
