-- Local database rules for node:sqlite, run by lib/db/client.js AFTER the seed is loaded
-- (the seed inserts published locations before their authority contacts).
-- Supabase gets the same rules as PostgreSQL triggers (specs/002-m3-publish/research.md R1).

-- M3 BR-004 / FR-005: a location becomes published only with a verified authority contact.
-- Fires only when a location BECOMES published, so editing a contact later does not unpublish it (decision D4).
CREATE TRIGGER trg_location_publish_needs_contact
BEFORE UPDATE OF intake_status, published ON location
WHEN (NEW.intake_status = 'published' OR CAST(NEW.published AS TEXT) = 'true')
  AND NOT (OLD.intake_status = 'published' AND CAST(OLD.published AS TEXT) = 'true')
  AND NOT EXISTS (
    SELECT 1 FROM authority_contact c
    WHERE c.location_id = NEW.location_id AND CAST(c.contact_verified AS TEXT) IN ('true', '1')
  )
BEGIN
  SELECT RAISE(ABORT, 'Authority contact not verified (M3 BR-004).');
END;

-- No contact can exist before its location, so a location is never inserted already published.
CREATE TRIGGER trg_location_publish_needs_contact_insert
BEFORE INSERT ON location
WHEN NEW.intake_status = 'published' OR CAST(NEW.published AS TEXT) = 'true'
BEGIN
  SELECT RAISE(ABORT, 'Authority contact not verified (M3 BR-004).');
END;

-- M10 BR-005: audit records are append-only.
CREATE TRIGGER trg_audit_log_append_only
BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'Audit records are append-only (M10 BR-005).');
END;

CREATE TRIGGER trg_audit_log_append_only_delete
BEFORE DELETE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'Audit records are append-only (M10 BR-005).');
END;

-- M4 BR-005: a declined, withdrawn or confirmed request never changes (DELETE is not watched: no client may delete).
CREATE TRIGGER trg_collab_request_final
BEFORE UPDATE ON collab_request
WHEN OLD.status IN ('declined', 'withdrawn', 'confirmed')
BEGIN
  SELECT RAISE(ABORT, 'A declined, withdrawn or confirmed request cannot change (M4 BR-005).');
END;

-- M4 BR-009: messages cannot be edited or deleted once sent.
CREATE TRIGGER trg_collab_message_no_update
BEFORE UPDATE ON collab_message
BEGIN
  SELECT RAISE(ABORT, 'Messages cannot be edited or deleted once sent (M4 BR-009).');
END;

CREATE TRIGGER trg_collab_message_no_delete
BEFORE DELETE ON collab_message
BEGIN
  SELECT RAISE(ABORT, 'Messages cannot be edited or deleted once sent (M4 BR-009).');
END;

-- M4 BR-007: document access-log entries are append-only.
CREATE TRIGGER trg_document_access_log_append_only
BEFORE UPDATE ON document_access_log
BEGIN
  SELECT RAISE(ABORT, 'Document access-log entries are append-only (M4 BR-007).');
END;

CREATE TRIGGER trg_document_access_log_append_only_delete
BEFORE DELETE ON document_access_log
BEGIN
  SELECT RAISE(ABORT, 'Document access-log entries are append-only (M4 BR-007).');
END;

-- M2 plan D2 (Clarifications Q13): at most one approved revision per rule code (twin of uq_legal_rule_one_approved)
CREATE UNIQUE INDEX uq_legal_rule_one_approved ON legal_rule (rule_code) WHERE status = 'approved';

-- M10 D1 (specs/010-m10-backoffice research R1): one pending profile item per organisation (twin of the migration index).
CREATE UNIQUE INDEX uq_moderation_item_one_pending_org ON moderation_item (organisation_id) WHERE content_status = 'pending';

-- M10 D2, FR-008, BR-005: a moderation decision writes its audit record in the same transaction (twin of
-- app.audit_moderation_item). SQLite has no signed-in user, so the actor and the time come from the row.
CREATE TRIGGER trg_moderation_item_audit
AFTER UPDATE OF content_status ON moderation_item
WHEN NEW.content_status IN ('approved', 'hidden') AND OLD.content_status IS NOT NEW.content_status
BEGIN
  INSERT INTO audit_log (audit_log_id, action, admin_id, target_id, logged_at)
  VALUES (
    lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-'
      || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
    CASE WHEN NEW.content_status = 'approved' THEN 'content.approve' ELSE 'content.hide' END,
    NEW.decided_by, NEW.content_id, NEW.decided_at);
END;

-- M10 D2, FR-008, BR-005: *I have reread this report* writes report.reread in the same transaction (twin of
-- app.audit_quarterly_report). The actor is the new reread_by; the time is now in Vietnam time. The export record is
-- written by lib/db/sqlite/reports.js with writeAudit in the export's own transaction (SQLite has no signed-in user).
CREATE TRIGGER IF NOT EXISTS trg_quarterly_report_reread_audit
AFTER UPDATE OF reread_by ON quarterly_report
WHEN NEW.reread_by IS NOT NULL AND OLD.reread_by IS NULL
BEGIN
  INSERT INTO audit_log (audit_log_id, action, admin_id, target_id, logged_at)
  VALUES (
    lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-'
      || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
    'report.reread', NEW.reread_by, NEW.report_id, strftime('%Y-%m-%dT%H:%M:%S', 'now', '+7 hours') || '+07:00');
END;
