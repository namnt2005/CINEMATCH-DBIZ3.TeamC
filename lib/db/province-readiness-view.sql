-- v_province_readiness: the provincial readiness index (specs/011-m3-compare research R8, data-model §5; FR-019, BR-007,
-- decisions 1, 2, 5 of Nguyễn Trần Nam, 23/12/2026, provisional until VFDA confirms). Computed on read, one row per
-- province, platform data only. Portable SQL for SQLite 3.44+ and PostgreSQL: lib/provinces/render-view.js fills the
-- placeholders (today, a time within N months, a province id in a JSON array) and the migration embeds the PostgreSQL
-- rendering. Components (25 % each, re-weighted over the k components with n > 0):
--   C1 verified locations  n = locations awaiting_contact or published (unpublished left out, BR-008); raw = % published
--   C2 data completeness   n = published locations; raw = mean % of the 9 columns that are not NULL ([] is a value)
--   C3 verified partners   n = active organisations with verified_until >= today serving the province; score = min(n / 5, 1) × 100
--   C4 province response   n = notices downloaded; raw = % with a recorded response
-- The index needs >= 5 published locations and >= 1 authority contact verified in the last 12 months (SR-195).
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
  JOIN organisation o ON o.org_status = 'active' AND o.verified_until IS NOT NULL AND o.verified_until >= {{today}}
    AND {{json_has_int:o.provinces,p.province_id}}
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
  WHERE c.verified_at IS NOT NULL AND {{within_months:c.verified_at,12}}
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
FROM comp
