-- Mở rộng phân quyền RBAC + Mảng 1 (Sự kiện & CLB), Mảng 2 (Đăng ký nâng cao), Mảng 4 (Check-in, Phiên, Hoàn tác, Báo cáo).

CREATE TABLE clubs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{1,80}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Học thuật',
  cover_tone integer NOT NULL DEFAULT 0,
  contact_email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE club_followers (
  club_id bigint NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  follower_email text NOT NULL CHECK (char_length(follower_email) <= 254 AND follower_email = lower(btrim(follower_email))),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (club_id, follower_email)
);
CREATE INDEX club_followers_email_idx ON club_followers(follower_email);

INSERT INTO clubs (slug, name, tagline, description, category, cover_tone, contact_email)
VALUES (
  'clb-ky-nang-sinh-vien',
  'CLB Kỹ năng Sinh viên',
  'Học kỹ năng thật, kết nối bạn mới, tổ chức hoạt động cộng đồng.',
  'Câu lạc bộ tổ chức các buổi hội thảo, workshop thực hành kỹ năng mềm, nghề nghiệp và các chương trình giao lưu sinh viên.',
  'Kỹ năng',
  0,
  'lienhe.clb@example.com'
)
ON CONFLICT (slug) DO NOTHING;

-- Nâng cấp RBAC: thêm vai trò organizer (Trưởng ban sự kiện) và tập quyền chi tiết mới.
ALTER TABLE btc_principals DROP CONSTRAINT IF EXISTS btc_principals_role_check;
ALTER TABLE btc_principals ADD CONSTRAINT btc_principals_role_check CHECK (role IN ('admin', 'organizer', 'member'));

ALTER TABLE event_memberships DROP CONSTRAINT IF EXISTS event_memberships_permissions_check;
ALTER TABLE event_memberships ADD CONSTRAINT event_memberships_permissions_check CHECK (
  cardinality(permissions) > 0 AND 'read' = ANY(permissions)
  AND permissions <@ ARRAY[
    'read', 'edit_event', 'manage_team', 'approve_registration',
    'check_in', 'undo_check_in', 'report', 'export'
  ]::text[]
);

-- Mảng 1 + Mảng 2 + Mảng 4: mở rộng bảng events.
ALTER TABLE events ADD COLUMN IF NOT EXISTS club_id bigint REFERENCES clubs(id);
ALTER TABLE events ADD COLUMN IF NOT EXISTS created_by bigint REFERENCES btc_principals(id);
ALTER TABLE events ADD COLUMN IF NOT EXISTS summary text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Hội thảo';
ALTER TABLE events ADD COLUMN IF NOT EXISTS format text NOT NULL DEFAULT 'offline' CHECK (format IN ('offline', 'online', 'hybrid'));
ALTER TABLE events ADD COLUMN IF NOT EXISTS cover_tone integer NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS online_url text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS capacity integer CHECK (capacity IS NULL OR capacity > 0);
ALTER TABLE events ADD COLUMN IF NOT EXISTS registration_deadline timestamptz;
ALTER TABLE events ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true;
ALTER TABLE events ADD COLUMN IF NOT EXISTS cancelled boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'Sinh viên mọi khóa';
ALTER TABLE events ADD COLUMN IF NOT EXISTS organizer_name text NOT NULL DEFAULT 'CLB Kỹ năng Sinh viên';
ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_name text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_email text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_phone text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';
ALTER TABLE events ADD COLUMN IF NOT EXISTS guests jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE events ADD COLUMN IF NOT EXISTS agenda jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE events ADD COLUMN IF NOT EXISTS custom_questions jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE events ADD COLUMN IF NOT EXISTS require_approval boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS waitlist_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS team_mode boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS team_min integer NOT NULL DEFAULT 2 CHECK (team_min >= 1);
ALTER TABLE events ADD COLUMN IF NOT EXISTS team_max integer NOT NULL DEFAULT 5 CHECK (team_max >= team_min);
ALTER TABLE events ADD COLUMN IF NOT EXISTS sessions jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE events SET club_id = (SELECT id FROM clubs WHERE slug = 'clb-ky-nang-sinh-vien' LIMIT 1) WHERE club_id IS NULL;

CREATE INDEX IF NOT EXISTS events_club_idx ON events(club_id);
CREATE INDEX IF NOT EXISTS events_public_browse_idx ON events(published, cancelled, starts_at);

-- Mảng 2 + Mảng 4: mở rộng bảng registrations, audit_entries, command_receipts.
ALTER TABLE registrations DROP CONSTRAINT IF EXISTS registrations_status_check;
ALTER TABLE registrations ADD CONSTRAINT registrations_status_check CHECK (
  status IN ('pending_approval', 'registered', 'waitlisted', 'checked', 'cancelled', 'rejected')
);
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS custom_answers jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS team_name text;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS team_members jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS waitlist_position integer;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS checked_out_at timestamptz;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS session_checkins jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS reviewed_by bigint REFERENCES btc_principals(id);
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS review_note text;

CREATE INDEX IF NOT EXISTS registrations_event_status_created_idx ON registrations(event_id, status, created_at);

ALTER TABLE audit_entries DROP CONSTRAINT IF EXISTS audit_entries_action_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_action_check CHECK (
  action IN ('create', 'cancel', 'approve', 'reject', 'promote_waitlist', 'check_in', 'check_out', 'undo_check_in')
);
ALTER TABLE audit_entries DROP CONSTRAINT IF EXISTS audit_entries_next_status_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_next_status_check CHECK (
  next_status IN ('pending_approval', 'registered', 'waitlisted', 'checked', 'cancelled', 'rejected')
);
ALTER TABLE audit_entries ADD COLUMN IF NOT EXISTS reason text;

ALTER TABLE command_receipts DROP CONSTRAINT IF EXISTS command_receipts_command_check;
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_command_check CHECK (
  command IN ('create', 'cancel', 'check_in', 'check_out', 'undo_check_in', 'approve', 'reject')
);
ALTER TABLE command_receipts ADD COLUMN IF NOT EXISTS principal_id bigint REFERENCES btc_principals(id);
