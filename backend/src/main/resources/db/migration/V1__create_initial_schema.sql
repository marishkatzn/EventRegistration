CREATE TABLE events (
    id uuid PRIMARY KEY,
    title varchar(255) NOT NULL,
    description text NOT NULL,
    venue varchar(255) NOT NULL,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
    capacity integer NOT NULL CHECK (capacity > 0),
    status varchar(255) NOT NULL CHECK (status = 'PUBLISHED')
);
CREATE INDEX events_status_start_idx ON events (status, starts_at);

CREATE TABLE staff_users (
    id uuid PRIMARY KEY,
    name varchar(255) NOT NULL,
    username varchar(255) NOT NULL UNIQUE,
    password_hash varchar(255) NOT NULL,
    role varchar(255) NOT NULL CHECK (role = 'STAFF')
);

CREATE TABLE registrations (
    id uuid PRIMARY KEY,
    event_id uuid NOT NULL REFERENCES events (id),
    full_name varchar(120) NOT NULL,
    email varchar(254) NOT NULL CHECK (email = lower(btrim(email))),
    mobile varchar(11) NOT NULL CHECK (mobile ~ '^09[0-9]{9}$'),
    ticket_code varchar(40) NOT NULL UNIQUE,
    status varchar(255) NOT NULL CHECK (status IN ('CONFIRMED', 'CHECKED_IN')),
    registered_at timestamptz NOT NULL,
    checked_in_at timestamptz,
    checked_in_by uuid REFERENCES staff_users (id),
    CHECK ((status = 'CHECKED_IN' AND checked_in_at IS NOT NULL AND checked_in_by IS NOT NULL)
        OR (status = 'CONFIRMED' AND checked_in_at IS NULL AND checked_in_by IS NULL))
);
CREATE UNIQUE INDEX registrations_active_email_idx ON registrations (event_id, email)
    WHERE status IN ('CONFIRMED', 'CHECKED_IN');
CREATE INDEX registrations_event_idx ON registrations (event_id, registered_at);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON events, staff_users, registrations FROM PUBLIC;

DO $$
DECLARE client_role text;
BEGIN
    FOR client_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
    LOOP
        EXECUTE format('REVOKE ALL ON events, staff_users, registrations FROM %I', client_role);
    END LOOP;
END $$;
