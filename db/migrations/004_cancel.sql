-- US-05: chủ hồ sơ hủy registered → cancelled. Chỉ mở rộng CHECK, không đổi dữ liệu cũ.
ALTER TABLE audit_entries DROP CONSTRAINT audit_entries_action_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_action_check CHECK (action IN ('create', 'cancel'));
ALTER TABLE audit_entries DROP CONSTRAINT audit_entries_next_status_check;
ALTER TABLE audit_entries ADD CONSTRAINT audit_entries_next_status_check CHECK (next_status IN ('registered', 'cancelled'));
ALTER TABLE command_receipts DROP CONSTRAINT command_receipts_command_check;
ALTER TABLE command_receipts ADD CONSTRAINT command_receipts_command_check CHECK (command IN ('create', 'cancel'));
