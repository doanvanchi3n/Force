CREATE TABLE events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  timezone text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  location text NOT NULL,
  accepting_registrations boolean NOT NULL DEFAULT false
);
