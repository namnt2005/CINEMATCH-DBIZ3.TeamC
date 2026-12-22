-- M10 back office: the private bucket of the quarterly report PDFs (specs/010-m10-backoffice T114; FR-007, research R6, R11).
-- Only adds; idempotent (safe to run twice). Made the way M4 (org-documents) and M5 (project-documents) make their buckets.
-- Access policy (decision of Nam Tran, 22/12/2026): only vfda_staff and admin read and write objects of this bucket,
-- through the SECURITY DEFINER role check app.has_role (admin counts as vfda_staff, D5); nothing for anon or the public;
-- no UPDATE or DELETE (each export stores a new file). The server still stores the file and signs a 60 s link after its
-- own role check (lib/storage/vfda-reports.js).

DO $storage$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'storage') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('vfda-reports', 'vfda-reports', false, 26214400, '{application/pdf}')
    ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 26214400, allowed_mime_types = '{application/pdf}';

    DROP POLICY IF EXISTS rls_vfda_reports_select_vfda_staff ON storage.objects;
    CREATE POLICY rls_vfda_reports_select_vfda_staff ON storage.objects
      FOR SELECT TO authenticated
      USING (bucket_id = 'vfda-reports' AND app.has_role('vfda_staff'));

    DROP POLICY IF EXISTS rls_vfda_reports_insert_vfda_staff ON storage.objects;
    CREATE POLICY rls_vfda_reports_insert_vfda_staff ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'vfda-reports' AND app.has_role('vfda_staff'));
  END IF;
END
$storage$;
