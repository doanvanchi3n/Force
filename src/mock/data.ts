// Dữ liệu giả cho bản mẫu UI tại /mock. Chưa nối backend; tải lại trang sẽ về dữ liệu gốc.

export type EventFormat = "offline" | "online" | "hybrid";
export type EventCategory = "Hội thảo" | "Workshop" | "Giao lưu" | "Cuộc thi" | "Tình nguyện" | "Thể thao";
export type GuestRole = "Diễn giả" | "Khách mời" | "MC" | "Giám khảo";
export type GuestStatus = "invited" | "confirmed" | "declined";
export type RegStatus = "registered" | "checked" | "cancelled";
export type UserRole = "organizer" | "collaborator" | "participant";

export type Guest = { id: string; name: string; title: string; org: string; role: GuestRole; status: GuestStatus; email?: string; bio?: string };
export type AgendaItem = { id: string; start: string; end: string; title: string; note?: string };
export type MockEvent = {
  id: string; slug: string; title: string; summary: string; description: string;
  category: EventCategory; format: EventFormat; cover: number;
  startsAt: string; endsAt: string; location: string; address: string; onlineUrl?: string;
  capacity: number | null; deadline: string; registrationOpen: boolean;
  published: boolean; cancelled: boolean;
  audience: string; organizer: string; contactName: string; contactEmail: string; contactPhone: string;
  tags: string[]; guests: Guest[]; agenda: AgendaItem[]; team: { userId: string; permissions: string[] }[];
};
export type Registration = { id: string; eventId: string; userId: string; code: string; status: RegStatus; createdAt: string; checkedAt?: string; note?: string };
export type MockUser = { id: string; name: string; email: string; phone: string; studentId?: string; faculty?: string; role: UserRole; locked: boolean; joinedAt: string };

/** "Hôm nay" cố định để trạng thái sự kiện không đổi giữa server và trình duyệt. */
export const NOW = "2026-12-22T09:00:00+07:00";

export const CATEGORIES: EventCategory[] = ["Hội thảo", "Workshop", "Giao lưu", "Cuộc thi", "Tình nguyện", "Thể thao"];
export const FORMAT_LABEL: Record<EventFormat, string> = { offline: "Trực tiếp", online: "Trực tuyến", hybrid: "Kết hợp" };
export const PERMISSIONS = [
  { id: "read", label: "Xem danh sách" },
  { id: "edit", label: "Sửa thông tin" },
  { id: "check_in", label: "Check-in" },
  { id: "guests", label: "Quản lý khách mời" },
  { id: "report", label: "Báo cáo & xuất file" },
];

export const USERS: MockUser[] = [
  { id: "u1", name: "Trần Minh Anh", email: "minhanh@example.com", phone: "0901 234 567", role: "organizer", locked: false, joinedAt: "2026-09-02" },
  { id: "u2", name: "Lê Hoàng Phúc", email: "hoangphuc@example.com", phone: "0912 345 678", role: "organizer", locked: false, joinedAt: "2026-09-02" },
  { id: "u3", name: "Phạm Thu Hà", email: "thuha@example.com", phone: "0933 111 222", role: "collaborator", locked: false, joinedAt: "2026-10-10" },
  { id: "u4", name: "Võ Đức Thịnh", email: "ducthinh@example.com", phone: "0977 888 999", role: "collaborator", locked: true, joinedAt: "2026-10-12" },
  { id: "u5", name: "Nguyễn Gia Bảo", email: "giabao@example.com", phone: "0905 555 010", studentId: "22IT101", faculty: "Khoa học máy tính", role: "participant", locked: false, joinedAt: "2026-11-01" },
  { id: "u6", name: "Đặng Khánh Linh", email: "khanhlinh@example.com", phone: "0905 555 011", studentId: "22BA045", faculty: "Kinh tế số", role: "participant", locked: false, joinedAt: "2026-11-03" },
  { id: "u7", name: "Huỳnh Quốc Việt", email: "quocviet@example.com", phone: "0905 555 012", studentId: "23IT220", faculty: "Khoa học máy tính", role: "participant", locked: false, joinedAt: "2026-11-05" },
  { id: "u8", name: "Bùi Ngọc Trâm", email: "ngoctram@example.com", phone: "0905 555 013", studentId: "23DA017", faculty: "Thiết kế số", role: "participant", locked: false, joinedAt: "2026-11-09" },
  { id: "u9", name: "Lý Thành Nam", email: "thanhnam@example.com", phone: "0905 555 014", studentId: "21IT330", faculty: "Kỹ thuật máy tính", role: "participant", locked: false, joinedAt: "2026-11-12" },
  { id: "u10", name: "Mai Phương Thảo", email: "phuongthao@example.com", phone: "0905 555 015", studentId: "24BA002", faculty: "Kinh tế số", role: "participant", locked: false, joinedAt: "2026-11-20" },
];

const contact = { organizer: "CLB Kỹ năng Sinh viên", contactName: "Trần Minh Anh", contactEmail: "lienhe.clb@example.com", contactPhone: "0901 234 567" };

export const EVENTS: MockEvent[] = [
  {
    id: "e1", slug: "ai-cho-sinh-vien-2027", title: "AI cho sinh viên: Học nhanh, làm thật",
    summary: "Hội thảo về cách dùng công cụ AI trong học tập và dự án nhóm, kèm phần thực hành ngắn.",
    description: "Buổi hội thảo giúp sinh viên hiểu cách đặt câu hỏi cho công cụ AI, kiểm chứng kết quả và dùng AI một cách có trách nhiệm trong học tập.\n\nPhần cuối có 30 phút thực hành theo nhóm, mang theo laptop nếu có.",
    category: "Hội thảo", format: "hybrid", cover: 0,
    startsAt: "2027-01-09T08:00:00+07:00", endsAt: "2027-01-09T11:30:00+07:00",
    location: "Hội trường A", address: "Tòa A, 470 Trần Đại Nghĩa, Đà Nẵng", onlineUrl: "https://meet.example.com/ai-sv",
    capacity: 200, deadline: "2027-01-07T23:59:00+07:00", registrationOpen: true, published: true, cancelled: false,
    audience: "Sinh viên mọi khóa", ...contact, tags: ["AI", "Kỹ năng học tập"],
    guests: [
      { id: "g1", name: "TS. Nguyễn Văn Khoa", title: "Giảng viên", org: "Khoa Khoa học máy tính", role: "Diễn giả", status: "confirmed", email: "khoa@example.com", bio: "10 năm nghiên cứu học máy ứng dụng trong giáo dục." },
      { id: "g2", name: "Lê Thị Mai", title: "Product Manager", org: "Công ty Sao Mai Tech", role: "Diễn giả", status: "confirmed", email: "mai@example.com" },
      { id: "g3", name: "Phan Quốc Huy", title: "Cựu sinh viên", org: "Kỹ sư AI", role: "Khách mời", status: "invited", email: "huy@example.com" },
      { id: "g4", name: "Đoàn Thu Trang", title: "Thành viên CLB", org: "CLB Kỹ năng", role: "MC", status: "confirmed" },
    ],
    agenda: [
      { id: "a1", start: "07:30", end: "08:00", title: "Đón khách, check-in" },
      { id: "a2", start: "08:00", end: "08:15", title: "Khai mạc", note: "Đại diện CLB phát biểu" },
      { id: "a3", start: "08:15", end: "09:30", title: "AI trong học tập: dùng đúng, dùng đủ", note: "TS. Nguyễn Văn Khoa" },
      { id: "a4", start: "09:45", end: "10:45", title: "Từ ý tưởng đến sản phẩm với AI", note: "Lê Thị Mai" },
      { id: "a5", start: "10:45", end: "11:30", title: "Thực hành nhóm và hỏi đáp" },
    ],
    team: [{ userId: "u1", permissions: ["read", "edit", "check_in", "guests", "report"] }, { userId: "u3", permissions: ["read", "check_in"] }],
  },
  {
    id: "e2", slug: "workshop-thiet-ke-cv", title: "Workshop: Viết CV và LinkedIn cho sinh viên năm cuối",
    summary: "Sửa CV trực tiếp cùng chuyên viên tuyển dụng, số chỗ giới hạn.",
    description: "Mỗi bạn mang theo bản CV hiện tại. Chuyên viên tuyển dụng sẽ góp ý trực tiếp và hướng dẫn tối ưu hồ sơ LinkedIn.",
    category: "Workshop", format: "offline", cover: 1,
    startsAt: "2026-12-27T14:00:00+07:00", endsAt: "2026-12-27T17:00:00+07:00",
    location: "Phòng B204", address: "Tòa B, 470 Trần Đại Nghĩa, Đà Nẵng",
    capacity: 40, deadline: "2026-12-25T23:59:00+07:00", registrationOpen: true, published: true, cancelled: false,
    audience: "Sinh viên năm 3, năm 4", ...contact, tags: ["Nghề nghiệp", "CV"],
    guests: [{ id: "g5", name: "Hồ Thanh Tâm", title: "Talent Acquisition Lead", org: "Công ty Biển Xanh", role: "Diễn giả", status: "confirmed" }],
    agenda: [
      { id: "a6", start: "14:00", end: "14:45", title: "CV thế nào thì được gọi phỏng vấn" },
      { id: "a7", start: "14:45", end: "16:15", title: "Sửa CV theo nhóm nhỏ" },
      { id: "a8", start: "16:15", end: "17:00", title: "Tối ưu LinkedIn và hỏi đáp" },
    ],
    team: [{ userId: "u2", permissions: ["read", "edit", "check_in", "guests", "report"] }],
  },
  {
    id: "e3", slug: "giao-luu-cuu-sinh-vien", title: "Đêm giao lưu cựu sinh viên 2026",
    summary: "Gặp gỡ các anh chị cựu sinh viên đang làm việc tại doanh nghiệp công nghệ.",
    description: "Chương trình giao lưu thân mật, chia sẻ hành trình từ giảng đường đến doanh nghiệp. Có tiệc nhẹ và trò chơi kết nối.",
    category: "Giao lưu", format: "offline", cover: 2,
    startsAt: "2026-12-22T18:30:00+07:00", endsAt: "2026-12-22T21:00:00+07:00",
    location: "Sân khấu ngoài trời", address: "Khuôn viên trường, 470 Trần Đại Nghĩa",
    capacity: 150, deadline: "2026-12-21T23:59:00+07:00", registrationOpen: false, published: true, cancelled: false,
    audience: "Sinh viên và cựu sinh viên", ...contact, tags: ["Kết nối"],
    guests: [
      { id: "g6", name: "Trương Minh Đức", title: "CTO", org: "Công ty Mây Trắng", role: "Khách mời", status: "confirmed" },
      { id: "g7", name: "Ngô Bảo Châu Anh", title: "Engineering Manager", org: "Công ty Gió Nam", role: "Khách mời", status: "declined" },
    ],
    agenda: [{ id: "a9", start: "18:30", end: "19:00", title: "Đón khách" }, { id: "a10", start: "19:00", end: "20:30", title: "Tọa đàm và giao lưu" }, { id: "a11", start: "20:30", end: "21:00", title: "Chụp ảnh lưu niệm" }],
    team: [{ userId: "u1", permissions: ["read", "edit", "check_in", "guests", "report"] }, { userId: "u4", permissions: ["read", "check_in"] }],
  },
  {
    id: "e4", slug: "hackathon-xanh", title: "Hackathon Xanh: Giải pháp cho thành phố",
    summary: "24 giờ xây dựng sản phẩm số giải quyết vấn đề môi trường đô thị. Đăng ký theo đội 3 đến 5 người.",
    description: "Cuộc thi dành cho các đội sinh viên. Ban giám khảo gồm giảng viên và chuyên gia doanh nghiệp. Tổng giải thưởng 20 triệu đồng.",
    category: "Cuộc thi", format: "offline", cover: 3,
    startsAt: "2027-01-16T08:00:00+07:00", endsAt: "2027-01-17T08:00:00+07:00",
    location: "Thư viện tầng 3", address: "Tòa C, 470 Trần Đại Nghĩa, Đà Nẵng",
    capacity: 100, deadline: "2027-01-10T23:59:00+07:00", registrationOpen: true, published: true, cancelled: false,
    audience: "Sinh viên CNTT, thiết kế, kinh tế", ...contact, tags: ["Cuộc thi", "Môi trường"],
    guests: [{ id: "g8", name: "PGS. Trần Hữu Lộc", title: "Trưởng khoa", org: "Khoa Kỹ thuật máy tính", role: "Giám khảo", status: "invited" }],
    agenda: [{ id: "a12", start: "08:00", end: "09:00", title: "Khai mạc, công bố đề" }, { id: "a13", start: "09:00", end: "07:00", title: "Thi đấu xuyên đêm" }, { id: "a14", start: "07:00", end: "08:00", title: "Chấm thi và trao giải" }],
    team: [{ userId: "u2", permissions: ["read", "edit", "check_in", "guests", "report"] }],
  },
  {
    id: "e5", slug: "mua-dong-am-2026", title: "Mùa đông ấm: Quyên góp áo ấm",
    summary: "Phân loại và đóng gói áo ấm gửi tới các điểm trường vùng cao.",
    description: "Hoạt động tình nguyện tại trường. Tình nguyện viên được cấp giấy chứng nhận tham gia.",
    category: "Tình nguyện", format: "offline", cover: 4,
    startsAt: "2026-12-14T07:30:00+07:00", endsAt: "2026-12-14T11:30:00+07:00",
    location: "Sảnh tòa A", address: "470 Trần Đại Nghĩa, Đà Nẵng",
    capacity: 60, deadline: "2026-12-12T23:59:00+07:00", registrationOpen: false, published: true, cancelled: false,
    audience: "Tất cả sinh viên", ...contact, tags: ["Tình nguyện"],
    guests: [], agenda: [{ id: "a15", start: "07:30", end: "11:30", title: "Phân loại, đóng gói" }],
    team: [{ userId: "u1", permissions: ["read", "edit", "check_in", "guests", "report"] }],
  },
  {
    id: "e6", slug: "webinar-an-toan-thong-tin", title: "Webinar: An toàn thông tin cho người mới",
    summary: "Những thói quen bảo mật cơ bản: mật khẩu, lừa đảo qua mạng, bảo vệ tài khoản.",
    description: "Buổi chia sẻ trực tuyến 90 phút. Link tham gia được gửi tới email sau khi đăng ký.",
    category: "Hội thảo", format: "online", cover: 5,
    startsAt: "2027-01-05T19:30:00+07:00", endsAt: "2027-01-05T21:00:00+07:00",
    location: "Trực tuyến", address: "Google Meet", onlineUrl: "https://meet.example.com/attt",
    capacity: null, deadline: "2027-01-05T18:00:00+07:00", registrationOpen: true, published: true, cancelled: false,
    audience: "Sinh viên mọi khóa", ...contact, tags: ["Bảo mật"],
    guests: [{ id: "g9", name: "Vũ Hải Đăng", title: "Chuyên gia bảo mật", org: "Công ty An Toàn Số", role: "Diễn giả", status: "confirmed" }],
    agenda: [{ id: "a16", start: "19:30", end: "20:30", title: "Chia sẻ" }, { id: "a17", start: "20:30", end: "21:00", title: "Hỏi đáp" }],
    team: [{ userId: "u2", permissions: ["read", "edit", "check_in", "guests", "report"] }],
  },
  {
    id: "e7", slug: "giai-bong-da-khoa", title: "Giải bóng đá giao hữu giữa các khoa",
    summary: "Bản nháp, chưa công bố.",
    description: "Đang hoàn thiện điều lệ giải.",
    category: "Thể thao", format: "offline", cover: 0,
    startsAt: "2027-02-20T15:00:00+07:00", endsAt: "2027-02-20T18:00:00+07:00",
    location: "Sân bóng trường", address: "470 Trần Đại Nghĩa, Đà Nẵng",
    capacity: 120, deadline: "2027-02-15T23:59:00+07:00", registrationOpen: false, published: false, cancelled: false,
    audience: "Sinh viên các khoa", ...contact, tags: ["Thể thao"], guests: [], agenda: [],
    team: [{ userId: "u1", permissions: ["read", "edit", "check_in", "guests", "report"] }],
  },
];

let regSeq = 0;
function reg(eventId: string, userId: string, status: RegStatus, createdAt: string): Registration {
  regSeq += 1;
  return { id: `r${regSeq}`, eventId, userId, code: `FRC-${String(1000 + regSeq * 37).slice(-4)}`, status, createdAt, checkedAt: status === "checked" ? createdAt : undefined };
}

export const REGISTRATIONS: Registration[] = [
  reg("e1", "u5", "registered", "2026-12-15T10:02:00+07:00"),
  reg("e1", "u6", "registered", "2026-12-15T13:40:00+07:00"),
  reg("e1", "u7", "registered", "2026-12-16T08:11:00+07:00"),
  reg("e1", "u8", "cancelled", "2026-12-17T20:05:00+07:00"),
  reg("e1", "u9", "registered", "2026-12-18T09:30:00+07:00"),
  reg("e2", "u5", "registered", "2026-12-18T15:20:00+07:00"),
  reg("e2", "u10", "registered", "2026-12-19T07:45:00+07:00"),
  reg("e3", "u6", "registered", "2026-12-10T12:00:00+07:00"),
  reg("e3", "u7", "registered", "2026-12-11T12:00:00+07:00"),
  reg("e3", "u9", "cancelled", "2026-12-12T12:00:00+07:00"),
  reg("e4", "u7", "registered", "2026-12-20T21:10:00+07:00"),
  reg("e4", "u9", "registered", "2026-12-21T10:00:00+07:00"),
  reg("e5", "u5", "checked", "2026-12-14T07:40:00+07:00"),
  reg("e5", "u8", "checked", "2026-12-14T07:52:00+07:00"),
  reg("e5", "u10", "registered", "2026-12-10T19:00:00+07:00"),
  reg("e6", "u8", "registered", "2026-12-20T22:00:00+07:00"),
];

// Sinh thêm người tham gia mẫu (tất định) để danh sách của Ban tổ chức trông đầy đủ.
const HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ"];
const DEM = ["Văn", "Thị", "Minh", "Ngọc", "Gia", "Thanh", "Quốc", "Khánh"];
const TEN = ["An", "Bình", "Chi", "Dũng", "Giang", "Hiếu", "Khoa", "Lan", "My", "Nhi", "Phong", "Quân", "Sơn", "Tú", "Uyên", "Vy", "Yến", "Thư", "Hải", "Long"];
const KHOA = ["Khoa học máy tính", "Kinh tế số", "Thiết kế số", "Kỹ thuật máy tính"];
const SEATS: Record<string, number> = { e1: 46, e2: 24, e3: 38, e4: 21, e5: 30, e6: 33 };
for (let i = 0; i < 60; i += 1) {
  const name = `${HO[i % HO.length]} ${DEM[(i * 3) % DEM.length]} ${TEN[(i * 7) % TEN.length]}`;
  USERS.push({ id: `p${i}`, name, email: `sv${String(i + 1).padStart(3, "0")}@example.com`, phone: `0935 ${String(100000 + i * 1371).slice(-6, -3)} ${String(i * 17 + 100).slice(-3)}`, studentId: `2${2 + (i % 3)}IT${String(100 + i)}`, faculty: KHOA[i % KHOA.length], role: "participant", locked: false, joinedAt: "2026-11-15" });
}
for (const [eventId, n] of Object.entries(SEATS)) {
  const past = eventId === "e5";
  for (let k = 0; k < n; k += 1) {
    const idx = (k * 7 + eventId.charCodeAt(1)) % 60;
    if (REGISTRATIONS.some((r) => r.eventId === eventId && r.userId === `p${idx}`)) continue;
    const status: RegStatus = k % 11 === 5 ? "cancelled" : past && k % 4 !== 0 ? "checked" : "registered";
    const day = String(10 + (k % 11)).padStart(2, "0");
    REGISTRATIONS.push(reg(eventId, `p${idx}`, status, `2026-12-${day}T${String(8 + (k % 12)).padStart(2, "0")}:${String((k * 13) % 60).padStart(2, "0")}:00+07:00`));
  }
}
