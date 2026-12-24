-- 009_ems_enterprise_upgrade.sql: Nâng cấp Force thành Event Management System (EMS) chuyên nghiệp cho đại học
-- Quan hệ chuẩn: User -> Club Membership -> Club -> Event -> Registration -> Check-in
-- Hỗ trợ Multi-role, Favorite, Q&A Discussion, Violation Report, In-app Notification, Certificate, Featured/Visibility, Categories.

-- 1. Mở rộng club_memberships: thêm vai trò coordinator (Ban điều hành CLB)
ALTER TABLE club_memberships DROP CONSTRAINT IF EXISTS club_memberships_club_role_check;
ALTER TABLE club_memberships ADD CONSTRAINT club_memberships_club_role_check
  CHECK (club_role IN ('lead', 'coordinator', 'staff'));

-- 2. Mở rộng btc_principals: sở thích danh mục & quyền riêng tư
ALTER TABLE btc_principals ADD COLUMN IF NOT EXISTS privacy_hide_email boolean NOT NULL DEFAULT false;
ALTER TABLE btc_principals ADD COLUMN IF NOT EXISTS interests text[] NOT NULL DEFAULT '{}';

-- 3. Mở rộng events: hiển thị công khai/riêng tư, nổi bật, ẩn vi phạm, tài liệu, chứng nhận, định kỳ, lượt chia sẻ
ALTER TABLE events ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public'
  CHECK (visibility IN ('public', 'unlisted'));
ALTER TABLE events ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS hidden_by_admin boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS materials jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE events ADD COLUMN IF NOT EXISTS certificate_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE events ADD COLUMN IF NOT EXISTS recurrence_rule text;
ALTER TABLE events ADD COLUMN IF NOT EXISTS share_clicks integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS events_featured_idx ON events(featured, published, cancelled, starts_at);

-- 4. Mở rộng registrations: mã chứng nhận tham dự điện tử duy nhất
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS certificate_code text UNIQUE;

-- 5. Mở rộng event_feedbacks: cờ kiểm duyệt ẩn bởi Admin
ALTER TABLE event_feedbacks ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;

-- 6. Bảng sự kiện yêu thích của người dùng
CREATE TABLE IF NOT EXISTS event_favorites (
  user_id bigint NOT NULL REFERENCES btc_principals(id) ON DELETE CASCADE,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, event_id)
);
CREATE INDEX IF NOT EXISTS event_favorites_event_idx ON event_favorites(event_id);

-- 7. Bảng hỏi đáp sự kiện (Event Q&A / Discussion)
CREATE TABLE IF NOT EXISTS event_discussions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id bigint REFERENCES btc_principals(id) ON DELETE SET NULL,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 80),
  question text NOT NULL CHECK (char_length(question) BETWEEN 3 AND 600),
  answer text,
  answered_by bigint REFERENCES btc_principals(id) ON DELETE SET NULL,
  answered_at timestamptz,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS event_discussions_event_idx ON event_discussions(event_id, created_at DESC);

-- 8. Bảng báo cáo sự kiện vi phạm
CREATE TABLE IF NOT EXISTS event_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  reporter_id bigint REFERENCES btc_principals(id) ON DELETE SET NULL,
  reporter_email text NOT NULL DEFAULT '',
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 5 AND 600),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolution_note text,
  resolved_by bigint REFERENCES btc_principals(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS event_reports_status_idx ON event_reports(status, created_at DESC);

-- 9. Bảng thông báo trong ứng dụng (In-app Notifications)
CREATE TABLE IF NOT EXISTS notifications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES btc_principals(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'info' CHECK (kind IN ('info', 'success', 'warning', 'event', 'system')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
  link text NOT NULL DEFAULT '',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON notifications(user_id, read_at, created_at DESC);

-- 10. Bảng danh mục sự kiện do Admin quản lý
CREATE TABLE IF NOT EXISTS event_categories (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{1,60}$'),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 40),
  icon text NOT NULL DEFAULT '📅',
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

INSERT INTO event_categories (slug, name, icon, active, sort_order) VALUES
  ('hoi-thao', 'Hội thảo', '🎙️', true, 1),
  ('workshop', 'Workshop', '🛠️', true, 2),
  ('giao-luu', 'Giao lưu', '🎉', true, 3),
  ('cuoc-thi', 'Cuộc thi', '🏆', true, 4),
  ('tinh-nguyen', 'Tình nguyện', '🤝', true, 5),
  ('the-thao', 'Thể thao', '⚽', true, 6)
ON CONFLICT (slug) DO NOTHING;
