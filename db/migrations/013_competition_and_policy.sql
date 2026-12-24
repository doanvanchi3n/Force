-- 013: Chính sách/thể lệ cho Hội thảo & Cuộc thi + Nghiệp vụ Cuộc thi linh hoạt đa hình thức
-- Tái sử dụng event_materials (category='policy') cho tệp PDF thể lệ
-- Tái sử dụng event_memberships (permission='judge') cho vai trò Giám khảo (không thêm global role mới)

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS policy_title text NOT NULL DEFAULT '' CHECK (char_length(policy_title) <= 160),
  ADD COLUMN IF NOT EXISTS policy_content text NOT NULL DEFAULT '' CHECK (char_length(policy_content) <= 10000),
  ADD COLUMN IF NOT EXISTS competition_config jsonb;

ALTER TABLE event_materials DROP CONSTRAINT IF EXISTS event_materials_category_check;
ALTER TABLE event_materials ADD CONSTRAINT event_materials_category_check
  CHECK (category IN ('slide', 'document', 'worksheet', 'recording', 'policy', 'other'));

ALTER TABLE event_memberships DROP CONSTRAINT IF EXISTS event_memberships_permissions_check;
ALTER TABLE event_memberships ADD CONSTRAINT event_memberships_permissions_check CHECK (
  cardinality(permissions) > 0 AND 'read' = ANY(permissions)
  AND permissions <@ ARRAY[
    'read', 'edit_event', 'manage_team', 'approve_registration',
    'check_in', 'undo_check_in', 'report', 'export', 'judge'
  ]::text[]
);

CREATE TABLE IF NOT EXISTS competition_submissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  registration_id bigint NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  round_id text NOT NULL DEFAULT 'main' CHECK (char_length(round_id) BETWEEN 1 AND 48),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 160),
  summary text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 2000),
  links jsonb NOT NULL DEFAULT '[]'::jsonb,
  access_confirmed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('draft', 'submitted', 'under_review', 'needs_revision', 'accepted')),
  submitted_by bigint REFERENCES btc_principals(id) ON DELETE SET NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_competition_submissions_entry UNIQUE (event_id, registration_id, round_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_submissions_event_round
  ON competition_submissions (event_id, round_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_comp_submissions_registration
  ON competition_submissions (registration_id);

CREATE TABLE IF NOT EXISTS competition_evaluations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  registration_id bigint NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  submission_id bigint REFERENCES competition_submissions(id) ON DELETE SET NULL,
  round_id text NOT NULL DEFAULT 'main' CHECK (char_length(round_id) BETWEEN 1 AND 48),
  judge_principal_id bigint NOT NULL REFERENCES btc_principals(id) ON DELETE CASCADE,
  score numeric(6,2) CHECK (score IS NULL OR (score >= 0 AND score <= 1000)),
  criteria_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 2000),
  status text NOT NULL DEFAULT 'scored'
    CHECK (status IN ('pending', 'in_progress', 'scored')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_competition_evaluations_judge UNIQUE (event_id, registration_id, round_id, judge_principal_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_evaluations_event_round
  ON competition_evaluations (event_id, round_id);
CREATE INDEX IF NOT EXISTS idx_comp_evaluations_registration
  ON competition_evaluations (registration_id);
CREATE INDEX IF NOT EXISTS idx_comp_evaluations_judge
  ON competition_evaluations (judge_principal_id);

CREATE TABLE IF NOT EXISTS competition_results (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  registration_id bigint NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  round_id text NOT NULL DEFAULT 'final' CHECK (char_length(round_id) BETWEEN 1 AND 48),
  score numeric(8,2) CHECK (score IS NULL OR (score >= 0 AND score <= 100000)),
  time_metric text NOT NULL DEFAULT '' CHECK (char_length(time_metric) <= 40),
  rank integer CHECK (rank IS NULL OR (rank >= 1 AND rank <= 10000)),
  award_label text NOT NULL DEFAULT '' CHECK (char_length(award_label) <= 100),
  completion_status text NOT NULL DEFAULT 'pending'
    CHECK (completion_status IN ('pending', 'completed', 'not_completed', 'advanced', 'eliminated', 'disqualified')),
  remark text NOT NULL DEFAULT '' CHECK (char_length(remark) <= 1000),
  recorded_by bigint REFERENCES btc_principals(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_competition_results_entry UNIQUE (event_id, registration_id, round_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_results_event_round
  ON competition_results (event_id, round_id, rank ASC NULLS LAST, score DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_comp_results_registration
  ON competition_results (registration_id);
