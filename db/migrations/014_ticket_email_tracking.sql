-- 014: Theo dõi trạng thái gửi email vé điện tử trên bảng registrations
-- Giúp hiển thị rõ Đã gửi vé / Gửi lỗi / Chưa gửi, hỗ trợ gửi lại không tạo trùng đăng ký.

ALTER TABLE registrations
  ADD COLUMN IF NOT EXISTS ticket_email_status text NOT NULL DEFAULT 'not_sent'
    CHECK (ticket_email_status IN ('not_sent', 'sent', 'failed')),
  ADD COLUMN IF NOT EXISTS ticket_email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS ticket_email_error text NOT NULL DEFAULT ''
    CHECK (char_length(ticket_email_error) <= 500),
  ADD COLUMN IF NOT EXISTS ticket_email_attempts integer NOT NULL DEFAULT 0
    CHECK (ticket_email_attempts >= 0),
  ADD COLUMN IF NOT EXISTS ticket_email_provider_id text NOT NULL DEFAULT ''
    CHECK (char_length(ticket_email_provider_id) <= 120);
