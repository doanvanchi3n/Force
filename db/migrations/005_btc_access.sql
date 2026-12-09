-- US-06 core dev (D-09/D-10/D-12): BTC đăng nhập bằng email + mã OTP gửi qua mail; không có mật khẩu.
CREATE TABLE btc_principals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (char_length(email) <= 254 AND email = lower(btrim(email)) AND email LIKE '%_@_%'),
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  -- admin: quản trị BTC thấy mọi event với đủ quyền và quản lý người dùng; member: chỉ event có membership.
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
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
-- Mã OTP 6 số: chỉ lưu SHA-256 (gắn id lượt mã), hạn 10 phút, tối đa 5 lần nhập sai, dùng một lần.
CREATE TABLE btc_login_codes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  principal_id bigint NOT NULL REFERENCES btc_principals(id),
  code_hash text NOT NULL CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '10 minutes'),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  consumed_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX btc_login_code_principal_idx ON btc_login_codes(principal_id, created_at DESC);
CREATE TABLE btc_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  principal_id bigint NOT NULL REFERENCES btc_principals(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '8 hours'),
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX btc_session_principal_idx ON btc_sessions(principal_id);
