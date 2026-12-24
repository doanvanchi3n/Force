-- 010: Quản lý & chia sẻ tài liệu hội thảo có phân quyền + liên kết vé điện tử
CREATE TABLE IF NOT EXISTS event_materials (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  club_id bigint REFERENCES clubs(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'slide'
    CHECK (category IN ('slide', 'document', 'worksheet', 'recording', 'other')),
  source_type text NOT NULL CHECK (source_type IN ('file', 'link')),
  external_url text,
  file_name text,
  mime_type text,
  file_size bigint CHECK (file_size IS NULL OR file_size > 0),
  storage_key text,
  access_level text NOT NULL DEFAULT 'public'
    CHECK (access_level IN ('public', 'registered', 'checked_in')),
  release_timing text NOT NULL DEFAULT 'before'
    CHECK (release_timing IN ('before', 'during', 'after')),
  published boolean NOT NULL DEFAULT true,
  hidden_by_admin boolean NOT NULL DEFAULT false,
  admin_note text,
  download_count integer NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  uploaded_by bigint REFERENCES btc_principals(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_event_materials_source CHECK (
    (source_type = 'link' AND external_url IS NOT NULL)
    OR (source_type = 'file' AND storage_key IS NOT NULL AND file_name IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_event_materials_event_id
  ON event_materials (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_materials_club_id
  ON event_materials (club_id)
  WHERE club_id IS NOT NULL;
