-- 015: Lưu nội dung tệp tài liệu/thể lệ (bytea) trong PostgreSQL
-- Đảm bảo chạy bền vững trên Vercel Serverless (không mất file khi redeploy/cold start)
-- vẫn tương thích hoàn toàn với bản local (.data/materials/).
-- Đồng thời đảm bảo cột audit_entries.registration_version tồn tại trên DB sạch (parity với btc-access.ts).

ALTER TABLE event_materials
  ADD COLUMN IF NOT EXISTS file_data bytea;

ALTER TABLE audit_entries
  ADD COLUMN IF NOT EXISTS registration_version integer;
