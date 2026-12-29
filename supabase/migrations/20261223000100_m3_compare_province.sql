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

-- ---- R8, R9: provincial readiness (US-5, FR-019, BR-007; data-model §5, decisions 1–5) ----
-- Rendered from lib/db/province-readiness-view.sql by lib/provinces/render-view.js (postgres); node:sqlite builds the
-- same body in lib/db/client.js. The view runs with its owner's rights, so it counts notices that RLS hides from one
-- member; it returns only counts and percentages per province, never a row of a project. Signed-in users only (Q4).
CREATE OR REPLACE VIEW public.v_province_readiness AS
WITH loc AS (
  SELECT
    l.province_id,
    SUM(CASE WHEN l.intake_status IN ('awaiting_contact', 'published') THEN 1 ELSE 0 END) AS c1_n,
    SUM(CASE WHEN l.intake_status = 'published' THEN 1 ELSE 0 END) AS c2_n,
    AVG(CASE WHEN l.intake_status = 'published' THEN
      (CASE WHEN l.crew_capacity IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.airport_km IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.lodging_20km IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.truck_access IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.grid_power IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.months_to_avoid IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.rainy_months IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.night_shooting_allowed IS NOT NULL THEN 1 ELSE 0 END
       + CASE WHEN l.permit_complexity IS NOT NULL THEN 1 ELSE 0 END) * 100.0 / 9 END) AS c2_mean
  FROM location l
  GROUP BY l.province_id
),
partner AS (
  SELECT p.province_id, COUNT(o.org_id) AS c3_n
  FROM province p
  JOIN organisation o ON o.org_status = 'active' AND o.verified_until IS NOT NULL AND o.verified_until >= CURRENT_DATE
    AND o.provinces @> to_jsonb(p.province_id)
  GROUP BY p.province_id
),
notice AS (
  SELECT n.province_id, COUNT(*) AS c4_n, SUM(CASE WHEN n.response IS NOT NULL THEN 1 ELSE 0 END) AS answered
  FROM province_notice n
  WHERE n.delivery_status = 'downloaded'
  GROUP BY n.province_id
),
fresh AS (
  SELECT l.province_id, COUNT(*) AS fresh_n
  FROM authority_contact c
  JOIN location l ON l.location_id = c.location_id
  WHERE c.verified_at IS NOT NULL AND c.verified_at >= now() - interval '12 months'
  GROUP BY l.province_id
),
base AS (
  SELECT
    p.province_id, p.slug, p.name, p.region,
    COALESCE(loc.c1_n, 0) AS c1_n,
    COALESCE(loc.c2_n, 0) AS c2_n,
    loc.c2_mean,
    COALESCE(partner.c3_n, 0) AS c3_n,
    COALESCE(notice.c4_n, 0) AS c4_n,
    COALESCE(notice.answered, 0) AS answered,
    COALESCE(fresh.fresh_n, 0) AS fresh_n
  FROM province p
  LEFT JOIN loc ON loc.province_id = p.province_id
  LEFT JOIN partner ON partner.province_id = p.province_id
  LEFT JOIN notice ON notice.province_id = p.province_id
  LEFT JOIN fresh ON fresh.province_id = p.province_id
),
comp AS (
  SELECT
    base.*,
    CASE WHEN c1_n > 0 THEN ROUND(CAST(100.0 * c2_n / c1_n AS NUMERIC), 1) END AS c1_raw,
    CASE WHEN c2_n > 0 THEN ROUND(CAST(c2_mean AS NUMERIC), 1) END AS c2_raw,
    CASE WHEN c3_n > 0 THEN c3_n END AS c3_raw,
    CASE WHEN c3_n > 0 THEN CAST(CASE WHEN c3_n >= 5 THEN 100 ELSE c3_n * 20 END AS NUMERIC) END AS c3_score,
    CASE WHEN c4_n > 0 THEN ROUND(CAST(100.0 * answered / c4_n AS NUMERIC), 1) END AS c4_raw,
    (CASE WHEN c1_n > 0 THEN 1 ELSE 0 END + CASE WHEN c2_n > 0 THEN 1 ELSE 0 END
     + CASE WHEN c3_n > 0 THEN 1 ELSE 0 END + CASE WHEN c4_n > 0 THEN 1 ELSE 0 END) AS components_used
  FROM base
)
SELECT
  province_id, slug, name, region,
  c1_raw, c1_raw AS c1_score, c1_n,
  c2_raw, c2_raw AS c2_score, c2_n,
  c3_raw, c3_score, c3_n,
  c4_raw, c4_raw AS c4_score, c4_n,
  c1_n < 10 AS c1_small, c2_n < 10 AS c2_small, c3_n < 10 AS c3_small, c4_n < 10 AS c4_small,
  components_used,
  c2_n AS verified_locations,
  fresh_n > 0 AS fresh_contact,
  (c2_n >= 5 AND fresh_n > 0) AS enough_data,
  CASE WHEN c2_n >= 5 AND fresh_n > 0 AND components_used > 0
       THEN ROUND(CAST((COALESCE(c1_raw, 0) + COALESCE(c2_raw, 0) + COALESCE(c3_score, 0) + COALESCE(c4_raw, 0)) * 1.0 / components_used AS NUMERIC), 2)
  END AS readiness_index,
  CURRENT_TIMESTAMP AS computed_at
FROM comp;

REVOKE ALL ON public.v_province_readiness FROM PUBLIC, anon;
GRANT SELECT ON public.v_province_readiness TO authenticated;
