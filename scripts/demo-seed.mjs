import pg from "pg";
import { createHash, randomBytes, randomUUID } from "node:crypto";

// Dữ liệu trình bày cho DB dev: tên/email là mẫu (email @example.com không gửi tới ai thật).
// Không chạy trên DB test vì các suite xóa fixture và đếm theo dữ liệu riêng.
if (process.env.TEST_DATABASE === "true" || process.argv.includes("--test")) throw new Error("db:demo chỉ dành cho DB dev, không chạy trên DB test.");
if (!process.env.MIGRATION_DATABASE_URL) throw new Error("Thiếu cấu hình DB admin.");

const events = [
  { code: process.env.EVENT_PUBLIC_CODE ?? "force-dev", name: "Workshop: Tự tin thuyết trình trước đám đông",
    description: "Buổi workshop thực hành giúp bạn chuẩn bị nội dung, làm chủ giọng nói và ngôn ngữ cơ thể khi thuyết trình. Có phần luyện tập theo nhóm và nhận góp ý trực tiếp từ diễn giả.",
    starts: "2026-12-20T02:00:00Z", ends: "2026-12-20T04:30:00Z", location: "Phòng hội thảo C2.01 · Cơ sở chính", open: true,
    people: 26, checked: 0, cancelled: 3 },
  { code: "dem-giao-luu-tan-sinh-vien", name: "Đêm giao lưu Tân sinh viên 2026",
    description: "Đêm nhạc và trò chơi chào đón tân sinh viên, giới thiệu các ban của CLB và cơ hội tham gia hoạt động trong năm học mới.",
    starts: "2026-12-27T11:00:00Z", ends: "2026-12-27T14:00:00Z", location: "Sân khấu ngoài trời · Khu B", open: true,
    people: 38, checked: 0, cancelled: 4 },
  { code: "workshop-thiet-ke-slide", name: "Workshop: Thiết kế slide ấn tượng với Canva",
    description: "Hướng dẫn bố cục, màu sắc và cách kể chuyện bằng slide. Người tham gia mang theo laptop để thực hành.",
    starts: "2026-11-28T07:30:00Z", ends: "2026-11-28T10:00:00Z", location: "Phòng máy B3.05 · Cơ sở chính", open: false,
    people: 32, checked: 24, cancelled: 3 },
];
const family = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"];
const middle = ["Thị", "Văn", "Minh", "Ngọc", "Thanh", "Gia", "Hoàng", "Bảo", "Khánh", "Thu", "Quốc", "Hải"];
const given = ["Anh", "Linh", "Nam", "Trang", "Huy", "Vy", "Khoa", "Thảo", "Phúc", "My", "Tuấn", "Hân", "Đạt", "Nhi", "Long", "Quỳnh", "Duy", "Hương", "Khang", "Ngân", "Sơn", "Uyên", "Tâm", "Yến"];
const ascii = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
function person(index) {
  const f = family[(index * 7) % family.length], m = middle[(index * 5 + 3) % middle.length], g = given[(index * 11 + 1) % given.length];
  return { name: `${f} ${m} ${g}`, email: `${ascii(g)}.${ascii(f)}${String(index + 1).padStart(2, "0")}@example.com` };
}
const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await db.connect();
try {
  await db.query("BEGIN");
  let offset = 0;
  for (const event of events) {
    const { rows: [row] } = await db.query(`INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location,accepting_registrations)
      VALUES ($1,$2,$3,$4,$5,'Asia/Ho_Chi_Minh',$6,$7)
      ON CONFLICT (public_code) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description, starts_at=EXCLUDED.starts_at,
        ends_at=EXCLUDED.ends_at, location=EXCLUDED.location, accepting_registrations=EXCLUDED.accepting_registrations
      RETURNING id`, [event.code, event.name, event.description, event.starts, event.ends, event.location, event.open]);
    let added = 0;
    for (let index = 0; index < event.people; index++) {
      const { name, email } = person(offset + index);
      const status = index < event.checked ? "checked" : index >= event.people - event.cancelled ? "cancelled" : "registered";
      const days = 1 + ((index * 13) % 12);
      const inserted = await db.query(`INSERT INTO registrations(event_id,name,normalized_email,access_secret_hash,status,version,created_at,checked_at)
        VALUES ($1,$2,$3,$4,$5,$6, $7::timestamptz - make_interval(days => $8, mins => $9), CASE WHEN $5 = 'checked' THEN $7::timestamptz + make_interval(mins => $9 % 40) END)
        ON CONFLICT (event_id, normalized_email) DO NOTHING RETURNING id`,
        [row.id, name, email, createHash("sha256").update(randomBytes(32)).digest("hex"), status, status === "registered" ? 1 : 2, event.starts, days, (index * 37) % 600]);
      if (inserted.rowCount) {
        added++;
        await db.query("INSERT INTO audit_entries(event_id,registration_id,actor_id,action,next_status,occurred_at,request_id) SELECT event_id,id,'seed:demo','create','registered',created_at,$2 FROM registrations WHERE id=$1", [inserted.rows[0].id, randomUUID()]);
      }
    }
    offset += event.people;
    console.log(`${event.name}: thêm ${added} lượt đăng ký.`);
  }
  // Thành viên BTC mẫu để trình bày trang Người dùng; quản trị đầu tiên vẫn tạo bằng db:btc:admin.
  const members = [
    { email: "hoang.nam@example.com", name: "Lê Hoàng Nam", events: { "force-dev": ["read", "check_in", "undo_check_in"] } },
    { email: "thu.ha@example.com", name: "Phạm Thu Hà", events: { "dem-giao-luu-tan-sinh-vien": ["read", "check_in", "report"], "workshop-thiet-ke-slide": ["read"] } },
  ];
  for (const member of members) {
    const { rows: [principal] } = await db.query(`INSERT INTO btc_principals(email, display_name) VALUES ($1, $2)
      ON CONFLICT (email) DO UPDATE SET display_name = btc_principals.display_name RETURNING id`, [member.email, member.name]);
    for (const [code, permissions] of Object.entries(member.events)) {
      await db.query(`INSERT INTO event_memberships(principal_id, event_id, permissions) SELECT $1, id, $3 FROM events WHERE public_code = $2
        ON CONFLICT (principal_id, event_id) DO NOTHING`, [principal.id, code, permissions]);
    }
  }
  console.log(`Thành viên BTC mẫu: ${members.map((member) => member.email).join(", ")}.`);
  await db.query("COMMIT");
  console.log("Đã nạp dữ liệu trình bày. Chạy lại không tạo trùng.");
} catch (error) { await db.query("ROLLBACK"); throw error; }
finally { await db.end(); }
