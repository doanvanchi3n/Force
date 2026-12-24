-- 008_password_auth.sql: Bổ sung xác thực mật khẩu chuẩn scrypt cho đăng nhập/đăng ký thông thường.
-- Giữ nguyên btc_login_codes (OTP 6 số) cho luồng Quên/Đặt lại mật khẩu và tương thích ngược BTC login cũ.

ALTER TABLE btc_principals ADD COLUMN IF NOT EXISTS password_hash TEXT;
