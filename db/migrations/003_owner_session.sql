CREATE TABLE owner_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  registration_id bigint NOT NULL REFERENCES registrations(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '8 hours'),
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX owner_session_registration_idx ON owner_sessions(registration_id);
