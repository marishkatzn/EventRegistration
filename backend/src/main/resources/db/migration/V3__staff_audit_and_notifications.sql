ALTER TABLE staff_users DROP CONSTRAINT staff_users_role_check;
UPDATE staff_users SET role = 'ORGANIZER' WHERE role = 'STAFF';
ALTER TABLE staff_users
    ADD COLUMN active boolean NOT NULL DEFAULT true,
    ADD COLUMN security_version bigint NOT NULL DEFAULT 0,
    ADD CONSTRAINT staff_users_role_check CHECK (role IN ('ORGANIZER','DOOR_STAFF'));

CREATE TABLE audit_logs (
    id uuid PRIMARY KEY,
    staff_user_id uuid REFERENCES staff_users(id),
    actor_type varchar(20) NOT NULL CHECK (actor_type IN ('STAFF','ATTENDEE','SYSTEM')),
    actor_identifier varchar(255) NOT NULL,
    action varchar(48) NOT NULL,
    target_type varchar(30) NOT NULL,
    target_id uuid NOT NULL,
    event_id uuid REFERENCES events(id),
    description varchar(255) NOT NULL,
    created_at timestamptz NOT NULL
);
CREATE INDEX audit_order_idx ON audit_logs(created_at DESC,id DESC);
CREATE INDEX audit_event_idx ON audit_logs(event_id,created_at DESC);
CREATE INDEX audit_staff_idx ON audit_logs(staff_user_id,created_at DESC);

CREATE TABLE notification_outbox (
    id uuid PRIMARY KEY,
    registration_id uuid NOT NULL REFERENCES registrations(id),
    kind varchar(20) NOT NULL CHECK (kind IN ('REGISTRATION','PROMOTION')),
    created_at timestamptz NOT NULL,
    next_attempt_at timestamptz NOT NULL,
    attempts integer NOT NULL DEFAULT 0,
    status varchar(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENDING','SENT','FAILED','SKIPPED')),
    UNIQUE (registration_id,kind)
);
CREATE INDEX notification_pending_idx ON notification_outbox(next_attempt_at) WHERE status IN ('PENDING','SENDING');

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON audit_logs, notification_outbox FROM PUBLIC;
DO $$
DECLARE client_role text;
BEGIN
    FOR client_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated')
    LOOP
        EXECUTE format('REVOKE ALL ON audit_logs, notification_outbox FROM %I',client_role);
    END LOOP;
END $$;
