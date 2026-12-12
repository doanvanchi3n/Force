-- US-09: hoàn tác tham dự kèm lý do và audit/receipt cùng phạm vi BTC.
ALTER TABLE audit_entries ADD COLUMN reason text;
ALTER TABLE audit_entries ADD COLUMN registration_version integer;

ALTER TABLE audit_entries DROP CONSTRAINT audit_entries_action_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_action_check CHECK (action IN ('create', 'cancel', 'check_in', 'undo_check_in'));

ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_undo_reason_check CHECK (
  action <> 'undo_check_in'
  OR (reason IS NOT NULL AND reason = btrim(reason) AND char_length(reason) BETWEEN 1 AND 300)
);

ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_undo_version_check CHECK (
  action <> 'undo_check_in'
  OR (registration_version IS NOT NULL AND registration_version > 0)
);

ALTER TABLE audit_entries DROP CONSTRAINT audit_entries_next_status_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_next_status_check CHECK (next_status IN ('registered', 'cancelled', 'checked'));

ALTER TABLE command_receipts DROP CONSTRAINT command_receipts_command_check;
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_command_check CHECK (command IN ('create', 'cancel', 'check_in', 'undo_check_in'));

ALTER TABLE command_receipts DROP CONSTRAINT command_receipts_actor_scope_check;
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_actor_scope_check CHECK (
  (command IN ('create', 'cancel') AND access_secret_hash IS NOT NULL AND principal_id IS NULL)
  OR (command IN ('check_in', 'undo_check_in') AND principal_id IS NOT NULL AND btrim(principal_id) <> '' AND access_secret_hash IS NULL)
);
