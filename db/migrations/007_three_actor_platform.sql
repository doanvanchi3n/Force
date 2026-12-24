-- Migration 007: Kiến trúc 3 Actor đồng bộ (Admin / Câu lạc bộ / Người dùng),
-- duyệt CLB & sự kiện, cô lập dữ liệu theo CLB, hồ sơ sinh viên, đánh giá sau sự kiện và thông báo email.

-- 1. Mở rộng tài khoản thống nhất (btc_principals -> hỗ trợ thêm vai trò 'participant' và thông tin sinh viên).
ALTER TABLE btc_principals DROP CONSTRAINT IF EXISTS btc_principals_role_check;
ALTER TABLE btc_principals ADD CONSTRAINT btc_principals_role_check
  CHECK (role IN ('admin', 'organizer', 'member', 'participant'));

ALTER TABLE btc_principals ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE btc_principals ADD COLUMN IF NOT EXISTS student_id text NOT NULL DEFAULT '';
ALTER TABLE btc_principals ADD COLUMN IF NOT EXISTS faculty text NOT NULL DEFAULT '';

-- 2. Mở rộng bảng clubs: vòng đời duyệt CLB bởi Admin, dấu xác minh và người đề xuất.
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
  CHECK (status IN ('pending', 'active', 'suspended'));
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS created_by bigint REFERENCES btc_principals(id);
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS review_note text;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS reviewed_by bigint REFERENCES btc_principals(id);
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

UPDATE clubs SET verified = true, status = 'active' WHERE slug = 'clb-ky-nang-sinh-vien';

-- 3. Bảng thành viên theo CLB (cô lập dữ liệu giữa các CLB).
CREATE TABLE IF NOT EXISTS club_memberships (
  principal_id bigint NOT NULL REFERENCES btc_principals(id) ON DELETE CASCADE,
  club_id bigint NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  club_role text NOT NULL DEFAULT 'staff' CHECK (club_role IN ('lead', 'staff')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (principal_id, club_id)
);
CREATE INDEX IF NOT EXISTS club_memberships_club_idx ON club_memberships(club_id);

-- 4. Mở rộng bảng events: quy trình Admin duyệt sự kiện trước khi công bố.
ALTER TABLE events ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'approved'
  CHECK (approval_status IN ('draft', 'pending_review', 'approved', 'rejected'));
ALTER TABLE events ADD COLUMN IF NOT EXISTS approval_note text;
ALTER TABLE events ADD COLUMN IF NOT EXISTS approved_by bigint REFERENCES btc_principals(id);
ALTER TABLE events ADD COLUMN IF NOT EXISTS approved_at timestamptz;

CREATE INDEX IF NOT EXISTS events_approval_idx ON events(approval_status, starts_at);

-- 5. Gắn đăng ký với tài khoản người dùng (tùy chọn, vẫn tương thích đăng ký nhanh không cần tài khoản).
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS user_id bigint REFERENCES btc_principals(id);
CREATE INDEX IF NOT EXISTS registrations_user_idx ON registrations(user_id);

-- 6. Phiên đăng nhập người dùng (dùng chung cho mọi actor tại /login, /me; tách cookie force_user khỏi force_btc).
CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  principal_id bigint NOT NULL REFERENCES btc_principals(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '7 days'),
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS user_sessions_principal_idx ON user_sessions(principal_id);

-- 7. Đánh giá & phản hồi sau sự kiện.
CREATE TABLE IF NOT EXISTS event_feedbacks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  registration_id bigint NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  user_id bigint REFERENCES btc_principals(id),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (registration_id)
);
CREATE INDEX IF NOT EXISTS event_feedbacks_event_idx ON event_feedbacks(event_id);

-- 8. Nhật ký quản trị hệ thống (Admin duyệt CLB, duyệt sự kiện, broadcast email, phân quyền).
CREATE TABLE IF NOT EXISTS system_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id bigint REFERENCES btc_principals(id),
  actor_email text NOT NULL DEFAULT '',
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  summary text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS system_audit_logs_time_idx ON system_audit_logs(occurred_at DESC);
