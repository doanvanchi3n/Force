-- 011: Mở rộng command_receipts_actor_scope_check bao gồm đầy đủ lệnh BTC (check_in, check_out, undo_check_in, approve, reject)
-- và tương thích DB mới (access_secret_hash cho phép NULL khi principal_id kiểu bigint được dùng).
ALTER TABLE command_receipts ALTER COLUMN access_secret_hash DROP NOT NULL;
ALTER TABLE command_receipts DROP CONSTRAINT IF EXISTS command_receipts_actor_scope_check;
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_actor_scope_check CHECK (
  (
    command = ANY (ARRAY['create'::text, 'cancel'::text])
    AND access_secret_hash IS NOT NULL
    AND principal_id IS NULL
  )
  OR (
    command = ANY (ARRAY['check_in'::text, 'check_out'::text, 'undo_check_in'::text, 'approve'::text, 'reject'::text])
    AND principal_id IS NOT NULL
    AND access_secret_hash IS NULL
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS command_receipts_btc_unique_idx
  ON command_receipts (event_id, command, principal_id, request_key)
  WHERE principal_id IS NOT NULL;
