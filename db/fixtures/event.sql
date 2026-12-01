INSERT INTO events (public_code, name, description, starts_at, ends_at, timezone, location, accepting_registrations)
VALUES ('force-dev', 'Một buổi kết nối, nhiều ý tưởng mới',
  'Cùng thử một hành trình đăng ký sự kiện CLB đơn giản và rõ ràng. Đây là sự kiện hư cấu dành riêng cho phát triển Force, không phải thông báo hoặc lịch của VSC.',
  '2026-12-20T02:00:00Z', '2026-12-20T04:00:00Z', 'Asia/Ho_Chi_Minh',
  'Phòng sinh hoạt CLB giả lập · Khuôn viên demo', true)
ON CONFLICT (public_code) DO NOTHING;
