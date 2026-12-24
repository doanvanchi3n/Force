ALTER TABLE clubs
  ADD COLUMN IF NOT EXISTS short_name text NOT NULL DEFAULT '' CHECK (char_length(short_name) <= 32),
  ADD COLUMN IF NOT EXISTS logo_url text NOT NULL DEFAULT '' CHECK (char_length(logo_url) <= 400),
  ADD COLUMN IF NOT EXISTS cover_image_url text NOT NULL DEFAULT '' CHECK (char_length(cover_image_url) <= 400);
