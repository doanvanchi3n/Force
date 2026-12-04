CREATE TABLE btc_principals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  -- admin: quản trị BTC thấy mọi event với đủ quyền (D-10); member: chỉ event có membership.
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  access_secret_hash text NOT NULL UNIQUE CHECK (access_secret_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  disabled_at timestamptz
);
CREATE TABLE event_memberships (
  principal_id bigint NOT NULL REFERENCES btc_principals(id),
  event_id bigint NOT NULL REFERENCES events(id),
  permissions text[] NOT NULL CHECK (
    cardinality(permissions) > 0 AND 'read' = ANY(permissions)
    AND permissions <@ ARRAY['read', 'check_in', 'undo_check_in', 'report', 'export']::text[]),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (principal_id, event_id)
);
CREATE INDEX event_membership_event_idx ON event_memberships(event_id);
CREATE TABLE btc_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  principal_id bigint NOT NULL REFERENCES btc_principals(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '8 hours'),
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX btc_session_principal_idx ON btc_sessions(principal_id);
