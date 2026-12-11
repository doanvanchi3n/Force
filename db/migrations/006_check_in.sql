-- US-08: BTC ghi nhận tham dự đúng một lần (registered → checked) với audit và command_receipts theo BTC scope.
ALTER TABLE audit_entries DROP CONSTRAINT audit_entries_action_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_action_check CHECK (action IN ('create', 'cancel', 'check_in'));

ALTER TABLE audit_entries DROP CONSTRAINT audit_entries_next_status_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_next_status_check CHECK (next_status IN ('registered', 'cancelled', 'checked'));

ALTER TABLE command_receipts DROP CONSTRAINT command_receipts_command_check;
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_command_check CHECK (command IN ('create', 'cancel', 'check_in'));

ALTER TABLE command_receipts ALTER COLUMN access_secret_hash DROP NOT NULL;
ALTER TABLE command_receipts ADD COLUMN principal_id text;
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_actor_scope_check CHECK (
  (command IN ('create', 'cancel') AND access_secret_hash IS NOT NULL AND principal_id IS NULL)
  OR (command = 'check_in' AND principal_id IS NOT NULL AND btrim(principal_id) <> '' AND access_secret_hash IS NULL)
);
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_btc_scope_key UNIQUE (event_id, principal_id, command, request_key);
