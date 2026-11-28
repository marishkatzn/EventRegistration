ALTER TABLE events DROP CONSTRAINT events_status_check;
ALTER TABLE events ADD CONSTRAINT events_status_check CHECK (status IN ('DRAFT','PUBLISHED','CLOSED'));
ALTER TABLE registrations DROP CONSTRAINT registrations_status_check;
ALTER TABLE registrations DROP CONSTRAINT registrations_check;
ALTER TABLE registrations
    ADD COLUMN cancelled_at timestamptz,
    ADD COLUMN promoted_at timestamptz,
    ADD COLUMN promoted_by uuid REFERENCES staff_users(id),
    ADD CONSTRAINT registrations_status_check CHECK (status IN ('CONFIRMED','CHECKED_IN','WAITLISTED','CANCELLED')),
    ADD CONSTRAINT registrations_checked_fields CHECK (
        (status = 'CHECKED_IN' AND checked_in_at IS NOT NULL AND checked_in_by IS NOT NULL)
        OR (status <> 'CHECKED_IN' AND checked_in_at IS NULL AND checked_in_by IS NULL)),
    ADD CONSTRAINT registrations_cancelled_fields CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL)),
    ADD CONSTRAINT registrations_promoted_fields CHECK ((promoted_at IS NULL) = (promoted_by IS NULL));
CREATE UNIQUE INDEX registrations_live_email_idx ON registrations(event_id,email) WHERE status <> 'CANCELLED';
DROP INDEX registrations_active_email_idx;
CREATE INDEX registrations_waitlist_idx ON registrations(event_id,registered_at,id) WHERE status = 'WAITLISTED';
CREATE TABLE checkin_history (
    id uuid PRIMARY KEY,
    registration_id uuid NOT NULL REFERENCES registrations(id),
    action varchar(24) NOT NULL CHECK (action = 'UNDO'),
    performed_by uuid NOT NULL REFERENCES staff_users(id),
    performed_at timestamptz NOT NULL,
    previous_checked_in_at timestamptz NOT NULL,
    previous_checked_in_by uuid NOT NULL REFERENCES staff_users(id)
);
CREATE INDEX checkin_history_registration_idx ON checkin_history(registration_id,performed_at);
ALTER TABLE checkin_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON checkin_history FROM PUBLIC;
DO $$
DECLARE client_role text;
BEGIN
    FOR client_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated')
    LOOP
        EXECUTE format('REVOKE ALL ON checkin_history FROM %I',client_role);
    END LOOP;
END $$;
