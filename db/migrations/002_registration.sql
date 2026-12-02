CREATE TABLE registrations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id),
  display_code text GENERATED ALWAYS AS ('FORCE-' || lpad(id::text, greatest(3, length(id::text)), '0')) STORED,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  normalized_email text NOT NULL CHECK (char_length(normalized_email) <= 254 AND normalized_email = lower(btrim(normalized_email))),
  access_secret_hash text NOT NULL CHECK (access_secret_hash ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'checked', 'cancelled')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  checked_at timestamptz,
  CHECK ((status = 'checked') = (checked_at IS NOT NULL)),
  UNIQUE (event_id, normalized_email),
  UNIQUE (event_id, display_code)
);

CREATE TABLE audit_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id),
  registration_id bigint NOT NULL REFERENCES registrations(id),
  actor_id text NOT NULL,
  action text NOT NULL CHECK (action = 'create'),
  previous_status text,
  next_status text NOT NULL CHECK (next_status = 'registered'),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  request_id uuid NOT NULL
);
CREATE INDEX audit_event_idx ON audit_entries(event_id);
CREATE INDEX audit_registration_idx ON audit_entries(registration_id);

CREATE TABLE command_receipts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id),
  command text NOT NULL CHECK (command = 'create'),
  access_secret_hash text NOT NULL CHECK (access_secret_hash ~ '^[0-9a-f]{64}$'),
  request_key uuid NOT NULL,
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  registration_id bigint NOT NULL REFERENCES registrations(id),
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (event_id, command, access_secret_hash, request_key)
);
CREATE INDEX receipt_registration_idx ON command_receipts(registration_id);
