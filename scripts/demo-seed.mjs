import pg from "pg";
import { createHash, randomBytes, randomUUID, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// Dữ liệu trình bày cho DB dev: tài khoản và dữ liệu mẫu cho đầy đủ 3 Actor (Admin / CLB / Người dùng).
// Không chạy trên DB test vì các suite xóa fixture và đếm theo dữ liệu riêng.
if (process.env.TEST_DATABASE === "true" || process.argv.includes("--test")) {
  throw new Error("db:demo chỉ dành cho DB dev, không chạy trên DB test.");
}
if (!process.env.MIGRATION_DATABASE_URL) throw new Error("Thiếu cấu hình DB admin.");

function hashPassword(plain) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

const clubs = [
  {
    slug: "clb-ky-nang-sinh-vien",
    name: "Câu lạc bộ Kỹ năng VKU",
    shortName: "VSC",
    tagline: "Rèn luyện kỹ năng mềm, tư duy sáng tạo và kết nối sinh viên qua các hoạt động thực tiễn.",
    description:
      "Câu lạc bộ Kỹ năng VKU đồng hành cùng sinh viên qua các buổi workshop thuyết trình, làm việc nhóm, kỹ năng nghề nghiệp và giao lưu cộng đồng trong toàn trường.",
    category: "Kỹ năng",
    coverTone: 0,
    logoUrl: "/images/clubs/vsc-logo.png",
    coverImageUrl: "/images/clubs/vsc-cover.jpg",
    contactEmail: "clb.kynang@force.local",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-cong-nghe-ai",
    name: "CLB Công nghệ & AI",
    shortName: "AI",
    tagline: "Xây sản phẩm thật, chia sẻ kiến thức lập trình & trí tuệ nhân tạo.",
    description:
      "Cộng đồng sinh viên yêu thích phần mềm, dữ liệu, AI và Robotics. CLB chưa xác minh nên sự kiện mới sẽ qua hàng đợi Admin duyệt.",
    category: "Công nghệ",
    coverTone: 1,
    logoUrl: "",
    coverImageUrl: "",
    contactEmail: "clb.ai@force.local",
    status: "active",
    verified: false,
    upsert: true,
  },
  {
    slug: "clb-nhiep-anh-tre",
    name: "CLB Nhiếp ảnh Trẻ",
    shortName: "",
    tagline: "Ghi lại thanh xuân sinh viên qua từng khung hình.",
    description: "Đề xuất CLB mới đang chờ Quản trị viên phê duyệt để hiển thị công khai.",
    category: "Nghệ thuật",
    coverTone: 4,
    logoUrl: "",
    coverImageUrl: "",
    contactEmail: "sinhvien@force.local",
    status: "pending",
    verified: false,
    upsert: false,
  },
  {
    slug: "clb-an-toan-thong-tin-vsl",
    name: "Câu lạc bộ An toàn thông tin VKU",
    shortName: "VSL",
    tagline: "Học tập, nghiên cứu và thực hành về an toàn thông tin, bảo mật mạng.",
    description:
      "Câu lạc bộ An toàn thông tin VKU tạo môi trường trao đổi kiến thức bảo mật, luyện tập CTF và chia sẻ kinh nghiệm thực tế dành cho sinh viên yêu thích lĩnh vực an ninh mạng.",
    category: "Công nghệ",
    coverTone: 1,
    logoUrl: "",
    coverImageUrl: "/images/clubs/vsl-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-lap-trinh-vic",
    name: "Câu lạc bộ Lập trình VKU",
    shortName: "VIC",
    tagline: "Cộng đồng rèn luyện thuật toán, lập trình thi đấu và phát triển phần mềm.",
    description:
      "Câu lạc bộ Lập trình VKU tổ chức các buổi chia sẻ thuật toán, luyện tập giải quyết bài toán lập trình và kết nối sinh viên có chung niềm đam mê công nghệ phần mềm.",
    category: "Công nghệ",
    coverTone: 2,
    logoUrl: "/images/clubs/vic-logo.jpg",
    coverImageUrl: "",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-sinh-vien-khoi-nghiep-vku",
    name: "Câu lạc bộ Sinh viên Khởi nghiệp VKU",
    shortName: "VSC Startup",
    tagline: "Nuôi dưỡng ý tưởng đổi mới sáng tạo và kết nối tinh thần khởi nghiệp sinh viên.",
    description:
      "Câu lạc bộ Sinh viên Khởi nghiệp VKU khuyến khích sinh viên hình thành ý tưởng, tham gia các buổi chia sẻ dự án và rèn luyện tư duy kinh doanh, đổi mới sáng tạo.",
    category: "Khởi nghiệp",
    coverTone: 3,
    logoUrl: "/images/clubs/vku-startup-logo.jpg",
    coverImageUrl: "/images/clubs/vku-startup-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-vku-marketing",
    name: "Câu lạc bộ VKU Marketing",
    shortName: "VKU MARC",
    tagline: "Không gian học hỏi tư duy tiếp thị, sáng tạo nội dung và xây dựng thương hiệu.",
    description:
      "Câu lạc bộ VKU Marketing quy tụ sinh viên yêu thích truyền thông tiếp thị, cùng nhau tìm hiểu kiến thức ngành, thực hành chiến dịch và trao đổi góc nhìn sáng tạo.",
    category: "Truyền thông",
    coverTone: 4,
    logoUrl: "/images/clubs/vku-marc-logo.png",
    coverImageUrl: "/images/clubs/vku-marc-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-ngoai-ngu-flc",
    name: "Câu lạc bộ Ngoại ngữ VKU",
    shortName: "FLC",
    tagline: "Luyện tập giao tiếp ngoại ngữ tự nhiên qua sinh hoạt nhóm và hoạt động giao lưu.",
    description:
      "Câu lạc bộ Ngoại ngữ VKU tạo không gian mở để sinh viên thực hành phản xạ giao tiếp, mở rộng vốn từ và tham gia các buổi trao đổi văn hóa đa ngôn ngữ.",
    category: "Ngoại ngữ",
    coverTone: 0,
    logoUrl: "/images/clubs/flc-logo.jpg",
    coverImageUrl: "/images/clubs/flc-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-voice-of-vku",
    name: "Câu lạc bộ Đọc bản tin Tiếng Anh",
    shortName: "Voice of VKU",
    tagline: "Nâng cao kỹ năng phát âm, dẫn dắt và sản xuất bản tin bằng tiếng Anh.",
    description:
      "Câu lạc bộ Đọc bản tin Tiếng Anh giúp sinh viên rèn luyện khả năng nói trước công chúng, biên tập nội dung song ngữ và tự tin thể hiện giọng đọc trên các kênh sinh viên.",
    category: "Ngoại ngữ",
    coverTone: 1,
    logoUrl: "/images/clubs/voice-of-vku-logo.jpg",
    coverImageUrl: "/images/clubs/voice-of-vku-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-sach-vbc",
    name: "Câu lạc bộ Sách VKU",
    shortName: "VBC",
    tagline: "Lan tỏa văn hóa đọc và tạo diễn đàn chia sẻ góc nhìn từ những trang sách.",
    description:
      "Câu lạc bộ Sách VKU kết nối sinh viên yêu thích đọc sách thông qua các buổi thảo luận chuyên đề, giới thiệu tác phẩm và hoạt động trao đổi sách định kỳ.",
    category: "Học thuật",
    coverTone: 2,
    logoUrl: "/images/clubs/vbc-book-logo.jpg",
    coverImageUrl: "/images/clubs/vbc-book-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-truyen-thong-vm",
    name: "Câu lạc bộ Truyền thông VKU",
    shortName: "VM",
    tagline: "Ghi lại nhịp sống học đường qua nhiếp ảnh, quay dựng và sản xuất nội dung số.",
    description:
      "Câu lạc bộ Truyền thông VKU đồng hành cùng nhiều sự kiện sinh viên trong vai trò ghi hình, thiết kế ấn phẩm và chia sẻ thông tin cộng đồng năng động.",
    category: "Truyền thông",
    coverTone: 3,
    logoUrl: "/images/clubs/vm-logo.jpg",
    coverImageUrl: "/images/clubs/vm-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-bong-ro-viet-han",
    name: "Câu lạc bộ Bóng rổ Việt Hàn",
    shortName: "VBC Basketball",
    tagline: "Tập luyện thể lực, kỹ chiến thuật bóng rổ và gắn kết tinh thần đồng đội.",
    description:
      "Câu lạc bộ Bóng rổ Việt Hàn là nơi sinh viên yêu thể thao cùng rèn luyện sức khỏe, giao lưu kỹ năng bóng rổ và tham gia các giải đấu giao hữu sinh viên.",
    category: "Thể thao",
    coverTone: 0,
    logoUrl: "/images/clubs/vbc-basketball-logo.png",
    coverImageUrl: "/images/clubs/vbc-basketball-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-bong-chuyen-vsvc",
    name: "Câu lạc bộ Bóng chuyền sinh viên VKU",
    shortName: "VSVC",
    tagline: "Lan tỏa niềm đam mê bóng chuyền và xây dựng cộng đồng sinh viên năng động.",
    description:
      "Câu lạc bộ Bóng chuyền sinh viên VKU tổ chức các buổi tập luyện định kỳ, rèn luyện thể lực và tham gia thi đấu giao lưu nhằm kết nối sinh viên các khóa.",
    category: "Thể thao",
    coverTone: 1,
    logoUrl: "/images/clubs/vsvc-logo.png",
    coverImageUrl: "/images/clubs/vsvc-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-cau-long-clv",
    name: "Câu lạc bộ Cầu lông VKU",
    shortName: "CLV",
    tagline: "Sân chơi thể thao lành mạnh để rèn luyện sức khỏe và giao lưu cầu lông.",
    description:
      "Câu lạc bộ Cầu lông VKU duy trì các buổi sinh hoạt và giao lưu cầu lông thường xuyên, phù hợp cho sinh viên yêu thích vận động và tinh thần fair-play.",
    category: "Thể thao",
    coverTone: 2,
    logoUrl: "/images/clubs/clv-logo.jpg",
    coverImageUrl: "/images/clubs/clv-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-vo-thuat-karate-vku",
    name: "Câu lạc bộ Võ thuật Karate VKU",
    shortName: "Karate VKU",
    tagline: "Rèn luyện kỷ luật, thể chất và tinh thần võ đạo thông qua bộ môn Karate.",
    description:
      "Câu lạc bộ Võ thuật Karate VKU giúp sinh viên nâng cao thể lực, khả năng tự vệ và tinh thần kiên trì trong môi trường tập luyện nghiêm túc, gắn kết.",
    category: "Thể thao",
    coverTone: 3,
    logoUrl: "/images/clubs/karate-logo.jpg",
    coverImageUrl: "/images/clubs/karate-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-vo-taekwondo-tkd",
    name: "Câu lạc bộ Võ Taekwondo VKU",
    shortName: "TKD",
    tagline: "Xây dựng sự dẻo dai, tự tin và bản lĩnh sinh viên qua luyện tập Taekwondo.",
    description:
      "Câu lạc bộ Võ Taekwondo VKU mang đến môi trường rèn luyện thể chất, kỹ thuật cơ bản đến nâng cao và tinh thần đoàn kết giữa các thành viên.",
    category: "Thể thao",
    coverTone: 4,
    logoUrl: "/images/clubs/tkd-logo.png",
    coverImageUrl: "/images/clubs/tkd-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-the-thao-dien-tu-vku",
    name: "Câu lạc bộ Thể thao điện tử VKU",
    shortName: "VKU ESPORTS",
    tagline: "Kết nối cộng đồng yêu thích thể thao điện tử và tổ chức các giải đấu sinh viên.",
    description:
      "Câu lạc bộ Thể thao điện tử VKU là sân chơi giao lưu chiến thuật, đề cao tinh thần đồng đội và tổ chức các hoạt động thi đấu cộng đồng văn minh trong trường.",
    category: "Thể thao",
    coverTone: 0,
    logoUrl: "/images/clubs/esports-logo.png",
    coverImageUrl: "/images/clubs/esports-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-nhip-dieu-tre-ndt",
    name: "Câu lạc bộ Nhịp điệu trẻ",
    shortName: "NDT",
    tagline: "Thể hiện năng lượng tuổi trẻ qua vũ đạo và các tiết mục biểu diễn sân khấu.",
    description:
      "Câu lạc bộ Nhịp điệu trẻ quy tụ sinh viên đam mê nhảy múa hiện đại, cùng nhau tập luyện, sáng tạo tiết mục và khuấy động các chương trình giao lưu học đường.",
    category: "Nghệ thuật",
    coverTone: 1,
    logoUrl: "/images/clubs/ndt-logo.jpg",
    coverImageUrl: "/images/clubs/ndt-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "clb-am-nhac-vmc",
    name: "Câu lạc bộ Âm nhạc VKU",
    shortName: "VMC",
    tagline: "Nơi giao lưu của sinh viên yêu ca hát, nhạc cụ và sáng tạo âm nhạc.",
    description:
      "Câu lạc bộ Âm nhạc VKU kết nối những tâm hồn yêu nhạc qua các buổi tập luyện, giao lưu acoustic và các đêm nhạc gắn kết cộng đồng sinh viên.",
    category: "Nghệ thuật",
    coverTone: 2,
    logoUrl: "/images/clubs/vmc-logo.jpg",
    coverImageUrl: "/images/clubs/vmc-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "doi-van-nghe-xung-kich-vsa",
    name: "Đội văn nghệ xung kích VKU",
    shortName: "VSA",
    tagline: "Lực lượng nòng cốt tham gia biểu diễn văn nghệ trong các sự kiện của nhà trường.",
    description:
      "Đội văn nghệ xung kích VKU đồng hành cùng các chương trình văn hóa, lễ hội và hoạt động phong trào, góp phần tạo nên đời sống tinh thần sôi nổi cho sinh viên.",
    category: "Nghệ thuật",
    coverTone: 3,
    logoUrl: "/images/clubs/vsa-logo.jpg",
    coverImageUrl: "",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
  {
    slug: "nhom-tu-thien-hand-in-hand",
    name: "Nhóm Từ thiện Hand in Hand Việt – Hàn",
    shortName: "HIH3T",
    tagline: "Lan tỏa tinh thần sẻ chia qua các hoạt động tình nguyện và hỗ trợ cộng đồng.",
    description:
      "Nhóm Từ thiện Hand in Hand Việt – Hàn tổ chức các chương trình thiện nguyện, giao lưu cộng đồng và kêu gọi sinh viên cùng đóng góp giá trị tích cực cho xã hội.",
    category: "Tình nguyện",
    coverTone: 4,
    logoUrl: "/images/clubs/hih3t-logo.jpg",
    coverImageUrl: "/images/clubs/hih3t-cover.jpg",
    contactEmail: "",
    status: "active",
    verified: true,
    upsert: true,
  },
];

const events = [
  {
    code: process.env.EVENT_PUBLIC_CODE ?? "force-dev",
    clubSlug: "clb-ky-nang-sinh-vien",
    name: "Workshop: Tự tin thuyết trình trước đám đông",
    description:
      "Buổi workshop thực hành giúp bạn chuẩn bị nội dung, làm chủ giọng nói và ngôn ngữ cơ thể khi thuyết trình. Có phần luyện tập theo nhóm và nhận góp ý trực tiếp từ diễn giả.",
    starts: "2027-01-15T02:00:00Z",
    ends: "2027-01-15T04:30:00Z",
    location: "Phòng hội thảo C2.01 · Cơ sở chính",
    category: "Workshop",
    coverTone: 0,
    open: true,
    published: true,
    approvalStatus: "approved",
    people: 26,
    checked: 0,
    cancelled: 3,
    upsert: true,
  },
  {
    code: "dem-giao-luu-tan-sinh-vien",
    clubSlug: "clb-ky-nang-sinh-vien",
    name: "Đêm giao lưu Tân sinh viên 2026",
    description:
      "Đêm nhạc và trò chơi chào đón tân sinh viên, giới thiệu các ban của CLB và cơ hội tham gia hoạt động trong năm học mới.",
    starts: "2027-01-22T11:00:00Z",
    ends: "2027-01-22T14:00:00Z",
    location: "Sân khấu ngoài trời · Khu B",
    category: "Giao lưu",
    coverTone: 1,
    open: true,
    published: true,
    approvalStatus: "approved",
    people: 38,
    checked: 0,
    cancelled: 4,
    upsert: true,
  },
  {
    code: "workshop-thiet-ke-slide",
    clubSlug: "clb-ky-nang-sinh-vien",
    name: "Workshop: Thiết kế slide ấn tượng với Canva",
    description:
      "Hướng dẫn bố cục, màu sắc và cách kể chuyện bằng slide. Người tham gia mang theo laptop để thực hành.",
    starts: "2026-11-28T07:30:00Z",
    ends: "2026-11-28T10:00:00Z",
    location: "Phòng máy B3.05 · Cơ sở chính",
    category: "Workshop",
    coverTone: 2,
    open: false,
    published: true,
    approvalStatus: "approved",
    people: 32,
    checked: 24,
    cancelled: 3,
    upsert: true,
  },
  {
    code: "ai-bootcamp-2027",
    clubSlug: "clb-cong-nghe-ai",
    name: "AI & Robotics Bootcamp 2027",
    description:
      "Chuỗi thực hành xây dựng ứng dụng AI và điều khiển robot mini dành cho sinh viên. Sự kiện đang chờ Quản trị viên duyệt công bố.",
    starts: "2027-02-05T01:30:00Z",
    ends: "2027-02-05T09:30:00Z",
    location: "Hội trường A · Tầng 3",
    category: "Cuộc thi",
    coverTone: 3,
    open: true,
    published: false,
    approvalStatus: "pending_review",
    people: 0,
    checked: 0,
    cancelled: 0,
    upsert: false,
  },
];

const family = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"];
const middle = ["Thị", "Văn", "Minh", "Ngọc", "Thanh", "Gia", "Hoàng", "Bảo", "Khánh", "Thu", "Quốc", "Hải"];
const given = ["Anh", "Linh", "Nam", "Trang", "Huy", "Vy", "Khoa", "Thảo", "Phúc", "My", "Tuấn", "Hân", "Đạt", "Nhi", "Long", "Quỳnh", "Duy", "Hương", "Khang", "Ngân", "Sơn", "Uyên", "Tâm", "Yến"];
const ascii = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
function person(index) {
  const f = family[(index * 7) % family.length];
  const m = middle[(index * 5 + 3) % middle.length];
  const g = given[(index * 11 + 1) % given.length];
  return { name: `${f} ${m} ${g}`, email: `${ascii(g)}.${ascii(f)}${String(index + 1).padStart(2, "0")}@example.com` };
}

const demoAccounts = [
  {
    email: "admin@force.local",
    displayName: "Nguyễn Minh Quản Trị",
    role: "admin",
    password: process.env.DEMO_ADMIN_PASSWORD ?? "Admin@123",
    phone: "0900000001",
    studentId: "",
    faculty: "Phòng Công tác Sinh viên",
    clubMemberships: [],
    eventMemberships: {},
  },
  {
    email: "clb.kynang@force.local",
    displayName: "Trần Lan Anh",
    role: "organizer",
    password: process.env.DEMO_CLUB_PASSWORD ?? "Club@123",
    phone: "0900000002",
    studentId: "SV2024010",
    faculty: "Kinh tế",
    clubMemberships: [{ clubSlug: "clb-ky-nang-sinh-vien", clubRole: "lead" }],
    eventMemberships: {},
  },
  {
    email: "clb.ai@force.local",
    displayName: "Phạm Quốc Bảo",
    role: "organizer",
    password: process.env.DEMO_CLUB_PASSWORD ?? "Club@123",
    phone: "0900000003",
    studentId: "SV2024025",
    faculty: "Công nghệ thông tin",
    clubMemberships: [{ clubSlug: "clb-cong-nghe-ai", clubRole: "lead" }],
    eventMemberships: {},
  },
  {
    email: "ctv@force.local",
    displayName: "Lê Hoàng Nam",
    role: "member",
    password: process.env.DEMO_CLUB_PASSWORD ?? "Club@123",
    phone: "0900000004",
    studentId: "SV2025012",
    faculty: "Truyền thông",
    clubMemberships: [],
    eventMemberships: {
      [process.env.EVENT_PUBLIC_CODE ?? "force-dev"]: ["read", "check_in", "undo_check_in"],
    },
  },
  {
    email: "sinhvien@force.local",
    displayName: "Nguyễn Gia Bảo",
    role: "participant",
    password: process.env.DEMO_USER_PASSWORD ?? "User@123",
    phone: "0905123456",
    studentId: "SV2026001",
    faculty: "Công nghệ thông tin",
    clubMemberships: [],
    eventMemberships: {},
  },
  {
    email: "giamkhao@force.local",
    displayName: "TS. Phạm Minh Khôi",
    role: "member",
    password: process.env.DEMO_JUDGE_PASSWORD ?? "Judge@123",
    phone: "0905000099",
    studentId: "",
    faculty: "Hội đồng Ban Giám khảo",
    clubMemberships: [],
    eventMemberships: {
      "vku-hackathon-2026": ["read", "judge"],
      "vku-design-challenge-2026": ["read", "judge"],
    },
  },
];

const legacyMembers = [
  {
    email: "hoang.nam@example.com",
    name: "Lê Hoàng Nam",
    password: process.env.DEMO_CLUB_PASSWORD ?? "Club@123",
    events: { [process.env.EVENT_PUBLIC_CODE ?? "force-dev"]: ["read", "check_in", "undo_check_in"] },
  },
  {
    email: "thu.ha@example.com",
    name: "Phạm Thu Hà",
    password: process.env.DEMO_CLUB_PASSWORD ?? "Club@123",
    events: { "dem-giao-luu-tan-sinh-vien": ["read", "check_in", "report"], "workshop-thiet-ke-slide": ["read"] },
  },
];

const seedNeedsSsl =
  process.env.DATABASE_SSL === "true" ||
  /supabase\.(co|com)|neon\.tech|sslmode=require/i.test(process.env.MIGRATION_DATABASE_URL);
const db = new pg.Client({
  connectionString: process.env.MIGRATION_DATABASE_URL,
  ...(seedNeedsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});
await db.connect();
try {
  await db.query("BEGIN");

  // 1. Nạp tài khoản mẫu 3 Actor (có mật khẩu scrypt).
  const accountIds = new Map();
  for (const acc of demoAccounts) {
    const { rows: [principal] } = await db.query(
      `INSERT INTO btc_principals(email, display_name, role, password_hash, phone, student_id, faculty, disabled_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NULL)
       ON CONFLICT (email) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         role = EXCLUDED.role,
         password_hash = EXCLUDED.password_hash,
         phone = EXCLUDED.phone,
         student_id = EXCLUDED.student_id,
         faculty = EXCLUDED.faculty,
         disabled_at = NULL
       RETURNING id`,
      [acc.email, acc.displayName, acc.role, hashPassword(acc.password), acc.phone, acc.studentId, acc.faculty],
    );
    accountIds.set(acc.email, principal.id);
  }

  // 2. Nạp danh sách câu lạc bộ (gồm 19 CLB VKU với ảnh nhận diện chính thức + 2 CLB demo nội bộ).
  const clubIds = new Map();
  for (const club of clubs) {
    const creatorId = club.slug === "clb-nhiep-anh-tre" ? accountIds.get("sinhvien@force.local") ?? null : null;
    if (club.upsert) {
      const { rows: [row] } = await db.query(
        `INSERT INTO clubs(slug, name, short_name, tagline, description, category, cover_tone, logo_url, cover_image_url, contact_email, status, verified, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           short_name = EXCLUDED.short_name,
           tagline = EXCLUDED.tagline,
           description = EXCLUDED.description,
           category = EXCLUDED.category,
           cover_tone = EXCLUDED.cover_tone,
           logo_url = EXCLUDED.logo_url,
           cover_image_url = EXCLUDED.cover_image_url,
           contact_email = EXCLUDED.contact_email,
           status = EXCLUDED.status,
           verified = EXCLUDED.verified
         RETURNING id`,
        [
          club.slug,
          club.name,
          club.shortName ?? "",
          club.tagline,
          club.description,
          club.category,
          club.coverTone,
          club.logoUrl ?? "",
          club.coverImageUrl ?? "",
          club.contactEmail,
          club.status,
          club.verified,
          creatorId,
        ],
      );
      clubIds.set(club.slug, row.id);
    } else {
      await db.query(
        `INSERT INTO clubs(slug, name, short_name, tagline, description, category, cover_tone, logo_url, cover_image_url, contact_email, status, verified, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (slug) DO NOTHING`,
        [
          club.slug,
          club.name,
          club.shortName ?? "",
          club.tagline,
          club.description,
          club.category,
          club.coverTone,
          club.logoUrl ?? "",
          club.coverImageUrl ?? "",
          club.contactEmail,
          club.status,
          club.verified,
          creatorId,
        ],
      );
      const { rows: [existing] } = await db.query("SELECT id FROM clubs WHERE slug = $1", [club.slug]);
      if (existing) clubIds.set(club.slug, existing.id);
    }
  }

  // 3. Nạp sự kiện mẫu gắn đúng CLB và trạng thái kiểm duyệt.
  let offset = 0;
  const eventIds = new Map();
  for (const event of events) {
    const clubId = clubIds.get(event.clubSlug) ?? null;
    const creatorId =
      event.clubSlug === "clb-cong-nghe-ai"
        ? accountIds.get("clb.ai@force.local") ?? null
        : accountIds.get("clb.kynang@force.local") ?? null;
    let eventId;
    if (event.upsert) {
      const { rows: [row] } = await db.query(
        `INSERT INTO events(
           public_code, club_id, created_by, name, description, starts_at, ends_at, timezone,
           location, category, cover_tone, accepting_registrations, published, approval_status
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,'Asia/Ho_Chi_Minh',$8,$9,$10,$11,$12,$13)
         ON CONFLICT (public_code) DO UPDATE SET
           club_id = EXCLUDED.club_id,
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           starts_at = EXCLUDED.starts_at,
           ends_at = EXCLUDED.ends_at,
           location = EXCLUDED.location,
           category = EXCLUDED.category,
           cover_tone = EXCLUDED.cover_tone,
           accepting_registrations = EXCLUDED.accepting_registrations,
           published = EXCLUDED.published,
           approval_status = EXCLUDED.approval_status
         RETURNING id`,
        [
          event.code,
          clubId,
          creatorId,
          event.name,
          event.description,
          event.starts,
          event.ends,
          event.location,
          event.category,
          event.coverTone,
          event.open,
          event.published,
          event.approvalStatus,
        ],
      );
      eventId = row.id;
    } else {
      await db.query(
        `INSERT INTO events(
           public_code, club_id, created_by, name, description, starts_at, ends_at, timezone,
           location, category, cover_tone, accepting_registrations, published, approval_status
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,'Asia/Ho_Chi_Minh',$8,$9,$10,$11,$12,$13)
         ON CONFLICT (public_code) DO NOTHING`,
        [
          event.code,
          clubId,
          creatorId,
          event.name,
          event.description,
          event.starts,
          event.ends,
          event.location,
          event.category,
          event.coverTone,
          event.open,
          event.published,
          event.approvalStatus,
        ],
      );
      const { rows: [existing] } = await db.query("SELECT id FROM events WHERE public_code = $1", [event.code]);
      eventId = existing?.id;
    }
    if (eventId) eventIds.set(event.code, eventId);

    let added = 0;
    for (let index = 0; index < event.people && eventId; index++) {
      const { name, email } = person(offset + index);
      const status = index < event.checked ? "checked" : index >= event.people - event.cancelled ? "cancelled" : "registered";
      const days = 1 + ((index * 13) % 12);
      const inserted = await db.query(
        `INSERT INTO registrations(event_id,name,normalized_email,access_secret_hash,status,version,created_at,checked_at)
         VALUES ($1,$2,$3,$4,$5,$6, $7::timestamptz - make_interval(days => $8, mins => $9), CASE WHEN $5 = 'checked' THEN $7::timestamptz + make_interval(mins => $9 % 40) END)
         ON CONFLICT (event_id, normalized_email) DO NOTHING RETURNING id`,
        [eventId, name, email, createHash("sha256").update(randomBytes(32)).digest("hex"), status, status === "registered" ? 1 : 2, event.starts, days, (index * 37) % 600],
      );
      if (inserted.rowCount) {
        added++;
        await db.query(
          "INSERT INTO audit_entries(event_id,registration_id,actor_id,action,next_status,occurred_at,request_id) SELECT event_id,id,'seed:demo','create','registered',created_at,$2 FROM registrations WHERE id=$1",
          [inserted.rows[0].id, randomUUID()],
        );
      }
    }
    offset += event.people;
    console.log(`${event.name}: thêm ${added} lượt đăng ký.`);
  }

  // 4. Gán club_memberships & event_memberships cho các tài khoản mẫu 3 Actor.
  for (const acc of demoAccounts) {
    const principalId = accountIds.get(acc.email);
    for (const cm of acc.clubMemberships) {
      const clubId = clubIds.get(cm.clubSlug);
      if (!clubId) continue;
      await db.query(
        `INSERT INTO club_memberships(principal_id, club_id, club_role) VALUES ($1, $2, $3)
         ON CONFLICT (principal_id, club_id) DO UPDATE SET club_role = EXCLUDED.club_role`,
        [principalId, clubId, cm.clubRole],
      );
    }
    for (const [code, permissions] of Object.entries(acc.eventMemberships)) {
      await db.query(
        `INSERT INTO event_memberships(principal_id, event_id, permissions)
         SELECT $1, id, $3 FROM events WHERE public_code = $2
         ON CONFLICT (principal_id, event_id) DO UPDATE SET permissions = EXCLUDED.permissions`,
        [principalId, code, permissions],
      );
    }
  }

  // 5. Gán 2 vé mẫu cho tài khoản sinh viên (1 sắp tới để xem QR/hủy, 1 đã check-in để đánh giá sao tại /me).
  const studentId = accountIds.get("sinhvien@force.local");
  const studentRegs = [
    { eventCode: process.env.EVENT_PUBLIC_CODE ?? "force-dev", status: "registered", checkedAt: null },
    { eventCode: "workshop-thiet-ke-slide", status: "checked", checkedAt: "2026-11-28T07:45:00Z" },
  ];
  for (const reg of studentRegs) {
    const evId = eventIds.get(reg.eventCode);
    if (!evId || !studentId) continue;
    await db.query(
      `INSERT INTO registrations(event_id, user_id, name, normalized_email, access_secret_hash, status, version, checked_at)
       VALUES ($1, $2, 'Nguyễn Gia Bảo', 'sinhvien@force.local', $3, $4, $5, $6)
       ON CONFLICT (event_id, normalized_email) DO UPDATE SET user_id = EXCLUDED.user_id`,
      [evId, studentId, createHash("sha256").update(randomBytes(32)).digest("hex"), reg.status, reg.status === "checked" ? 2 : 1, reg.checkedAt],
    );
  }

  // 6. Giữ 2 thành viên BTC cũ và bổ sung mật khẩu mặc định Club@123.
  for (const member of legacyMembers) {
    const { rows: [principal] } = await db.query(
      `INSERT INTO btc_principals(email, display_name, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, disabled_at = NULL RETURNING id`,
      [member.email, member.name, hashPassword(member.password)],
    );
    for (const [code, permissions] of Object.entries(member.events)) {
      await db.query(
        `INSERT INTO event_memberships(principal_id, event_id, permissions)
         SELECT $1, id, $3 FROM events WHERE public_code = $2
         ON CONFLICT (principal_id, event_id) DO NOTHING`,
        [principal.id, code, permissions],
      );
    }
  }

  // 7. Dữ liệu EMS nâng cao: featured event, sở thích sinh viên, Q&A, đánh giá sao, thông báo.
  const primaryCode = process.env.EVENT_PUBLIC_CODE ?? "force-dev";
  const primaryEvId = eventIds.get(primaryCode);
  const slideEvId = eventIds.get("workshop-thiet-ke-slide");
  if (primaryEvId) {
    await db.query("UPDATE events SET featured = true WHERE id = $1", [primaryEvId]);
    const hasQa = await db.query("SELECT 1 FROM event_discussions WHERE event_id = $1 LIMIT 1", [primaryEvId]);
    if (!hasQa.rowCount && studentId) {
      await db.query(
        `INSERT INTO event_discussions(event_id, user_id, author_name, question, answer, answered_at)
         VALUES ($1, $2, 'Nguyễn Gia Bảo', 'Mình có cần mang theo laptop khi tham dự workshop không?', 'Không bắt buộc nhé, ban tổ chức có chuẩn bị tài liệu giấy và slide tham khảo.', clock_timestamp())`,
        [primaryEvId, studentId],
      );
    }
  }
  if (studentId) {
    await db.query(
      "UPDATE btc_principals SET interests = ARRAY['Workshop', 'Công nghệ', 'Cuộc thi'] WHERE id = $1",
      [studentId],
    );
    const hasNotif = await db.query("SELECT 1 FROM notifications WHERE user_id = $1 LIMIT 1", [studentId]);
    if (!hasNotif.rowCount) {
      await db.query(
        `INSERT INTO notifications(user_id, kind, title, message, link)
         VALUES ($1, 'event', 'Chào mừng đến với Force EMS!', 'Bạn có 1 vé sắp diễn ra tại Workshop Thuyết trình và 1 chứng nhận sẵn sàng tải ở trang Của tôi.', '/me')`,
        [studentId],
      );
    }
  }
  if (slideEvId && studentId) {
    const { rows: [regRow] } = await db.query(
      "SELECT id FROM registrations WHERE event_id = $1 AND normalized_email = 'sinhvien@force.local' LIMIT 1",
      [slideEvId],
    );
    if (regRow) {
      await db.query(
        `INSERT INTO event_feedbacks(event_id, registration_id, user_id, rating, comment)
         VALUES ($1, $2, $3, 5, 'Nội dung thực hành Canva rất dễ hiểu và ứng dụng ngay được cho bài thuyết trình trên lớp!')
         ON CONFLICT (registration_id) DO NOTHING`,
        [slideEvId, regRow.id, studentId],
      );
    }
  }

  // Seed chính sách/thể lệ + tài liệu mẫu cho sự kiện force-dev
  const storageDir = path.resolve(process.env.MATERIALS_STORAGE_DIR ?? path.join(process.cwd(), ".data", "materials"));
  mkdirSync(storageDir, { recursive: true });
  function ensureDemoPdf(fileKey, lines) {
    const full = path.join(storageDir, fileKey);
    const esc = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\x20-\x7E]/g, "").replace(/[()\\]/g, "\\$&");
    const textOps = lines.map((line, idx) => `BT /F1 ${idx === 0 ? 15 : 11} Tf 50 ${760 - idx * 24} Td (${esc(line)}) Tj ET`).join("\n");
    const stream = textOps;
    const obj1 = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
    const obj2 = "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n";
    const obj3 = "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n";
    const obj4 = `4 0 obj\n<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream\nendobj\n`;
    const obj5 = "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n";
    let body = "%PDF-1.4\n";
    const offsets = [0];
    for (const obj of [obj1, obj2, obj3, obj4, obj5]) {
      offsets.push(Buffer.byteLength(body));
      body += obj;
    }
    const xrefOffset = Buffer.byteLength(body);
    body += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n `).join("\n")}\n`;
    body += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    const buf = Buffer.from(body, "latin1");
    if (!existsSync(full)) {
      writeFileSync(full, buf);
    }
    return { key: fileKey, size: buf.byteLength, data: existsSync(full) ? readFileSync(full) : buf };
  }

  async function upsertPolicyPdf(eventId, clubId, title, description, fileKey, fileName, pdfLines) {
    const { size, data } = ensureDemoPdf(fileKey, pdfLines);
    const existing = await db.query(
      "SELECT id, file_data IS NULL AS missing_data FROM event_materials WHERE event_id = $1 AND storage_key = $2 LIMIT 1",
      [eventId, fileKey],
    );
    if (!existing.rowCount) {
      await db.query(
        `INSERT INTO event_materials(event_id, club_id, title, description, category, source_type, file_name, mime_type, file_size, storage_key, file_data, access_level, release_timing, published)
         VALUES ($1, $2, $3, $4, 'policy', 'file', $5, 'application/pdf', $6, $7, $8, 'public', 'before', true)`,
        [eventId, clubId, title, description, fileName, size, fileKey, data],
      );
    } else if (existing.rows[0].missing_data) {
      await db.query(
        "UPDATE event_materials SET file_data = $2, file_size = $3 WHERE id = $1",
        [existing.rows[0].id, data, size],
      );
    }
  }

  const { rows: [forceDevEv] } = await db.query("SELECT id, club_id FROM events WHERE public_code = 'force-dev'");
  if (forceDevEv) {
    await db.query(
      `UPDATE events SET
         policy_title = 'Chính sách tham dự Workshop',
         policy_content = $2
       WHERE id = $1`,
      [
        forceDevEv.id,
        "1. Check-in sớm 15 phút trước giờ khai mạc bằng mã vé QR cá nhân.\n2. Giữ trật tự, tắt chuông điện thoại và tôn trọng diễn giả cùng người tham dự.\n3. Giấy chứng nhận tham dự điện tử chỉ cấp cho sinh viên đã check-in hợp lệ.\n4. Nếu có việc đột xuất, vui lòng hủy chỗ trước 24 giờ để nhường suất cho người khác.",
      ],
    );
    await upsertPolicyPdf(
      forceDevEv.id,
      forceDevEv.club_id,
      "Chính sách & Nội quy tham dự Workshop (PDF)",
      "Bản PDF tổng hợp nội quy tham gia, điều kiện check-in và cấp chứng nhận.",
      "demo-policy-workshop-force-dev.pdf",
      "Chinh-sach-Workshop-Thuyet-trinh.pdf",
      [
        "FORCE - CHINH SACH THAM DU WORKSHOP",
        "Su kien: Workshop Tu tin thuyet trinh truoc dam dong",
        "1. Check-in bang ma ve QR truoc gio bat dau 15 phut.",
        "2. Ton trong dien gia va khong gay on trong hoi truong.",
        "3. Chung nhan chi cap cho sinh vien da check-in thuc te.",
        "4. Huy ve truoc 24h neu khong the tham du.",
      ],
    );

    const sampleMaterials = [
      {
        title: "Đề cương & Hướng dẫn chuẩn bị trước hội thảo",
        description: "Tài liệu giới thiệu khung nội dung, mục tiêu và bài tập khởi động ngắn.",
        category: "document",
        externalUrl: "https://developer.mozilla.org/vi/docs/Learn",
        accessLevel: "public",
        releaseTiming: "before",
      },
      {
        title: "Phiếu bài tập thực hành thuyết trình",
        description: "Chỉ dành cho sinh viên đã đăng ký hợp lệ để chuẩn bị nội dung thảo luận tại lớp.",
        category: "worksheet",
        externalUrl: "https://docs.google.com/document/u/0/",
        accessLevel: "registered",
        releaseTiming: "before",
      },
      {
        title: "Bộ slide tổng kết & checklist sau buổi học",
        description: "Tài liệu tổng hợp dành riêng cho người đã check-in tham dự thực tế sau khi sự kiện kết thúc.",
        category: "slide",
        externalUrl: "https://slides.google.com/",
        accessLevel: "checked_in",
        releaseTiming: "after",
      },
    ];
    for (const m of sampleMaterials) {
      const existing = await db.query(
        "SELECT 1 FROM event_materials WHERE event_id = $1 AND title = $2 LIMIT 1",
        [forceDevEv.id, m.title],
      );
      if (!existing.rowCount) {
        await db.query(
          `INSERT INTO event_materials(event_id, club_id, title, description, category, source_type, external_url, access_level, release_timing, published)
           VALUES ($1, $2, $3, $4, $5, 'link', $6, $7, $8, true)`,
          [forceDevEv.id, forceDevEv.club_id, m.title, m.description, m.category, m.externalUrl, m.accessLevel, m.releaseTiming],
        );
      }
    }
  }

  // 8. Seed 5 cuộc thi đa hình thức (đang mở / đang diễn ra / đã kết thúc; cá nhân / đội; nộp bài / trực tiếp / nhiều vòng)
  const vscClubId = clubIds.get("clb-ky-nang-sinh-vien") ?? null;
  const vicClubId = clubIds.get("clb-lap-trinh-vic") ?? vscClubId;
  const vkuOrgId = accountIds.get("clb.kynang@force.local") ?? null;
  const judgeId = accountIds.get("giamkhao@force.local") ?? null;

  async function upsertCompetitionEvent(def) {
    const { rows: [row] } = await db.query(
      `INSERT INTO events(
         public_code, club_id, created_by, name, summary, description, category, format, cover_tone,
         starts_at, ends_at, timezone, location, accepting_registrations, published, approval_status,
         team_mode, team_min, team_max, capacity, policy_title, policy_content, competition_config
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9,
         $10, $11, 'Asia/Ho_Chi_Minh', $12, $13, true, 'approved',
         $14, $15, $16, $17, $18, $19, $20::jsonb
       )
       ON CONFLICT (public_code) DO UPDATE SET
         club_id = EXCLUDED.club_id,
         name = EXCLUDED.name,
         summary = EXCLUDED.summary,
         description = EXCLUDED.description,
         category = EXCLUDED.category,
         format = EXCLUDED.format,
         cover_tone = EXCLUDED.cover_tone,
         starts_at = EXCLUDED.starts_at,
         ends_at = EXCLUDED.ends_at,
         location = EXCLUDED.location,
         accepting_registrations = EXCLUDED.accepting_registrations,
         team_mode = EXCLUDED.team_mode,
         team_min = EXCLUDED.team_min,
         team_max = EXCLUDED.team_max,
         capacity = EXCLUDED.capacity,
         policy_title = EXCLUDED.policy_title,
         policy_content = EXCLUDED.policy_content,
         competition_config = EXCLUDED.competition_config
       RETURNING id`,
      [
        def.code, def.clubId, vkuOrgId, def.name, def.summary, def.description, def.category, def.format, def.coverTone,
        def.starts, def.ends, def.location, def.open, def.teamMode, def.teamMin ?? 2, def.teamMax ?? 5, def.capacity ?? null,
        def.policyTitle, def.policyContent, JSON.stringify(def.config),
      ],
    );
    eventIds.set(def.code, row.id);
    if (vkuOrgId) {
      await db.query(
        `INSERT INTO event_memberships(principal_id, event_id, permissions)
         VALUES ($1, $2, ARRAY['read','edit_event','manage_team','approve_registration','check_in','undo_check_in','report','export','judge']::text[])
         ON CONFLICT (principal_id, event_id) DO NOTHING`,
        [vkuOrgId, row.id],
      );
    }
    return row.id;
  }

  async function ensureReg(eventId, { email, name, status = "registered", checked = false, teamName = null, teamMembers = [], userId = null }) {
    const hash = createHash("sha256").update(`demo-comp:${eventId}:${email}`).digest("hex");
    await db.query(
      `INSERT INTO registrations(event_id, user_id, name, normalized_email, access_secret_hash, status, team_name, team_members, checked_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
       ON CONFLICT (event_id, normalized_email) DO NOTHING`,
      [eventId, userId, name, email, hash, checked ? "checked" : status, teamName, JSON.stringify(teamMembers), checked ? new Date("2026-12-20T01:30:00Z") : null],
    );
    const { rows: [reg] } = await db.query(
      "SELECT id FROM registrations WHERE event_id = $1 AND normalized_email = $2 LIMIT 1",
      [eventId, email],
    );
    return reg.id;
  }

  // (1) Hackathon — Theo đội · Nộp sản phẩm · Có Giám khảo · Đang diễn ra (chưa công bố kết quả)
  const hackId = await upsertCompetitionEvent({
    code: "vku-hackathon-2026",
    clubId: vicClubId,
    name: "VKU Hackathon 2026: Smart Campus",
    summary: "Xây dựng giải pháp phần mềm giải quyết bài toán đời sống sinh viên trong 36 giờ.",
    description: "Cuộc thi lập trình theo đội dành cho sinh viên. Các đội nộp liên kết GitHub, bản demo video và slide thuyết trình để Hội đồng Giám khảo đánh giá trước khi BTC công bố kết quả.",
    category: "Cuộc thi",
    format: "hybrid",
    coverTone: 0,
    starts: "2026-12-23T01:00:00Z",
    ends: "2026-12-25T10:00:00Z",
    location: "Hội trường Khu K · VKU",
    open: false,
    teamMode: true,
    teamMin: 2,
    teamMax: 4,
    capacity: 20,
    policyTitle: "Thể lệ VKU Hackathon 2026",
    policyContent: "1. Mỗi đội gồm 2–4 sinh viên, chỉ được đăng ký 1 đội.\n2. Sản phẩm phải là mã nguồn tự phát triển trong thời gian diễn ra cuộc thi.\n3. Khi nộp link Google Drive/slide/video, bắt buộc bật quyền 'Bất kỳ ai có liên kết đều xem được'.\n4. Quyết định cuối cùng thuộc về Hội đồng Ban Giám khảo và BTC.",
    config: {
      enabled: true,
      participationMode: "team",
      executionMode: "submission",
      resultMode: "score",
      submissionEnabled: true,
      submissionDeadline: "2026-12-26T16:59:00Z",
      submissionBrief: "Xây dựng prototype ứng dụng web/mobile giúp tối ưu học tập, quản lý thời khóa biểu hoặc kết nối cộng đồng sinh viên.",
      submissionInstructions: "Nộp link GitHub Repo công khai + Slide/Video demo. Với Google Drive hãy mở quyền xem trước khi bấm Nộp.",
      useJudges: true,
      criteria: [
        { id: "sang-tao", name: "Tính sáng tạo & giá trị thực tiễn", maxScore: 30 },
        { id: "ky-thuat", name: "Độ hoàn thiện kỹ thuật", maxScore: 40 },
        { id: "trinh-bay", name: "UX/UI & Thuyết trình", maxScore: 30 },
      ],
      multiRound: false,
      rounds: [],
      resultsPublished: false,
      resultsPublishedAt: null,
    },
  });
  await upsertPolicyPdf(
    hackId, vicClubId,
    "Thể lệ chi tiết VKU Hackathon 2026 (PDF)",
    "Quy định đội thi, bản quyền mã nguồn và hướng dẫn nộp link demo.",
    "demo-policy-hackathon-2026.pdf",
    "The-le-VKU-Hackathon-2026.pdf",
    [
      "VKU HACKATHON 2026 - THE LE CUOC THI",
      "Hinh thuc: Theo doi (2-4 thanh vien) - Nop san pham",
      "1. Tu phat trien ma nguon trong thoi gian cuoc thi.",
      "2. Nop GitHub repo + Slide/Video demo dung han.",
      "3. Bat quyen xem cong khai cho link Google Drive.",
    ],
  );
  if (judgeId) {
    await db.query(
      `INSERT INTO event_memberships(principal_id, event_id, permissions)
       VALUES ($1, $2, ARRAY['read','judge']::text[])
       ON CONFLICT (principal_id, event_id) DO UPDATE SET permissions = ARRAY['read','judge']::text[]`,
      [judgeId, hackId],
    );
  }
  const hTeams = [
    { email: "sinhvien@force.local", name: "Nguyễn Gia Bảo", team: "VKU-Nova", members: ["an.vku@example.test", "linh.vku@example.test"], userId: studentId, title: "Smart Study Room Finder", summary: "Ứng dụng xem phòng học trống theo thời gian thực tại campus.", links: [{ label: "GitHub Repo", url: "https://github.com/example/vku-study-room", kind: "github" }, { label: "Video Demo", url: "https://youtu.be/dQw4w9WgXcQ", kind: "video" }], subStatus: "under_review", gScore: 88, oScore: 85, comment: "Sản phẩm bám sát nhu cầu thực tế, luồng demo mượt mà." },
    { email: "minh.team@example.test", name: "Trần Quang Minh", team: "GreenCode", members: ["vy.vku@example.test"], title: "EcoPoint Campus", summary: "Tích điểm đổi quà khi phân loại rác và dùng bình nước cá nhân.", links: [{ label: "GitHub Repo", url: "https://github.com/example/ecopoint-campus", kind: "github" }], subStatus: "under_review", gScore: 81, oScore: 83, comment: "Ý tưởng bền vững tốt, nên bổ sung cơ chế chống gian lận tích điểm." },
    { email: "hoa.team@example.test", name: "Lê Thị Hoa", team: "ByteMakers", members: ["khoa.vku@example.test", "dat.vku@example.test"], title: "BusTrack VKU", summary: "Theo dõi tuyến xe buýt sinh viên và dự báo thời gian đến trạm.", links: [{ label: "Slide PDF", url: "https://drive.google.com/file/d/1DemoHackathonSlide/view?usp=sharing", kind: "drive" }], subStatus: "submitted", gScore: null, oScore: null, comment: "" },
    { email: "son.team@example.test", name: "Phạm Tùng Sơn", team: "AlphaLab", members: ["han.vku@example.test"], title: "", summary: "", links: [], subStatus: null, gScore: null, oScore: null, comment: "" },
  ];
  for (const t of hTeams) {
    const regId = await ensureReg(hackId, { email: t.email, name: t.name, checked: true, teamName: t.team, teamMembers: t.members, userId: t.userId ?? null });
    let subId = null;
    if (t.subStatus) {
      const { rows: [sub] } = await db.query(
        `INSERT INTO competition_submissions(event_id, registration_id, round_id, title, summary, links, access_confirmed, status, submitted_by)
         VALUES ($1, $2, 'main', $3, $4, $5::jsonb, true, $6, $7)
         ON CONFLICT (event_id, registration_id, round_id) DO NOTHING RETURNING id`,
        [hackId, regId, t.title, t.summary, JSON.stringify(t.links), t.subStatus, t.userId ?? null],
      );
      subId = sub?.id ?? null;
    }
    if (t.gScore !== null && judgeId) {
      await db.query(
        `INSERT INTO competition_evaluations(event_id, registration_id, submission_id, round_id, judge_principal_id, score, criteria_scores, comment, status)
         VALUES ($1, $2, $3, 'main', $4, $5, $6::jsonb, $7, 'scored')
         ON CONFLICT (event_id, registration_id, round_id, judge_principal_id) DO NOTHING`,
        [hackId, regId, subId, judgeId, t.gScore, JSON.stringify({ "sang-tao": 26, "ky-thuat": 35, "trinh-bay": t.gScore - 61 }), t.comment],
      );
    }
    if (t.oScore !== null && vkuOrgId) {
      await db.query(
        `INSERT INTO competition_evaluations(event_id, registration_id, submission_id, round_id, judge_principal_id, score, criteria_scores, comment, status)
         VALUES ($1, $2, $3, 'main', $4, $5, $6::jsonb, 'Giao diện rõ ràng, đúng trọng tâm đề bài.', 'scored')
         ON CONFLICT (event_id, registration_id, round_id, judge_principal_id) DO NOTHING`,
        [hackId, regId, subId, vkuOrgId, t.oScore, JSON.stringify({ "sang-tao": 25, "ky-thuat": 34, "trinh-bay": t.oScore - 59 })],
      );
    }
  }

  // (2) Thi thiết kế — Cá nhân · Nộp sản phẩm · Có Giám khảo · Đã kết thúc & ĐÃ công bố kết quả
  const designId = await upsertCompetitionEvent({
    code: "vku-design-challenge-2026",
    clubId: vscClubId,
    name: "Cuộc thi Thiết kế Poster Chào Tân sinh viên 2026",
    summary: "Thi thiết kế ấn phẩm truyền thông cá nhân theo chủ đề thanh xuân đại học.",
    description: "Sinh viên nộp tác phẩm thiết kế qua liên kết Google Drive hoặc Figma. Hội đồng Giám khảo chấm điểm và BTC đã công bố kết quả chính thức.",
    category: "Cuộc thi",
    format: "online",
    coverTone: 4,
    starts: "2026-11-01T01:00:00Z",
    ends: "2026-11-20T10:00:00Z",
    location: "Trực tuyến qua Force",
    open: false,
    teamMode: false,
    capacity: 100,
    policyTitle: "Thể lệ cuộc thi Thiết kế Poster",
    policyContent: "1. Tác phẩm là sản phẩm gốc của thí sinh, không sao chép bản quyền.\n2. Nộp file PNG/PDF chất lượng cao kèm file thiết kế gốc qua Google Drive hoặc Figma.\n3. Kết quả công bố sau khi Hội đồng hoàn tất chấm điểm.",
    config: {
      enabled: true,
      participationMode: "individual",
      executionMode: "submission",
      resultMode: "score",
      submissionEnabled: true,
      submissionDeadline: "2026-11-18T16:59:00Z",
      submissionBrief: "Thiết kế 01 poster khổ A3 chủ đề chào đón Tân sinh viên năng động, hiện đại.",
      submissionInstructions: "Đính kèm link Figma/Drive đã mở quyền xem công khai.",
      useJudges: true,
      criteria: [
        { id: "y-tuong", name: "Ý tưởng & thông điệp", maxScore: 40 },
        { id: "tham-my", name: "Bố cục & màu sắc", maxScore: 40 },
        { id: "ung-dung", name: "Khả năng ứng dụng thực tế", maxScore: 20 },
      ],
      multiRound: false,
      rounds: [],
      resultsPublished: true,
      resultsPublishedAt: "2026-11-22T09:00:00Z",
    },
  });
  await upsertPolicyPdf(
    designId, vscClubId,
    "Thể lệ cuộc thi Thiết kế Poster 2026 (PDF)",
    "Tiêu chuẩn kích thước, quy định bản quyền và khung điểm đánh giá.",
    "demo-policy-design-2026.pdf",
    "The-le-Thiet-ke-Poster-2026.pdf",
    [
      "CUOC THI THIET KE POSTER 2026",
      "Hinh thuc: Ca nhan - Nop san pham",
      "1. Kich thuoc A3, dinh dang PNG/PDF.",
      "2. Khong su dung tac pham vi pham ban quyen.",
    ],
  );
  if (judgeId) {
    await db.query(
      `INSERT INTO event_memberships(principal_id, event_id, permissions)
       VALUES ($1, $2, ARRAY['read','judge']::text[])
       ON CONFLICT (principal_id, event_id) DO UPDATE SET permissions = ARRAY['read','judge']::text[]`,
      [judgeId, designId],
    );
  }
  const dEntries = [
    { email: "trang.des@example.test", name: "Đặng Thu Trang", title: "Chạm Thanh Xuân VKU", score: 92, rank: 1, award: "Giải Nhất", status: "completed", comment: "Bố cục cân đối, hệ chữ nổi bật và rất hợp truyền thông số." },
    { email: "sinhvien@force.local", name: "Nguyễn Gia Bảo", userId: studentId, title: "Khởi Đầu Mới - Năng Lượng Mới", score: 87.5, rank: 2, award: "Giải Nhì", status: "completed", comment: "Màu sắc trẻ trung, có chiều sâu thị giác tốt." },
    { email: "duc.des@example.test", name: "Ngô Anh Đức", title: "Bước Chân Đầu Tiên", score: 82, rank: 3, award: "Giải Ba", status: "completed", comment: "Ý tưởng rõ ràng, phần chân trang có thể thoáng hơn." },
    { email: "ngan.des@example.test", name: "Võ Kim Ngân", title: "Hello Freshmen 2026", score: 75, rank: 4, award: "Khuyến khích", status: "completed", comment: "Đạt đầy đủ yêu cầu đề bài." },
    { email: "huy.des@example.test", name: "Bùi Quốc Huy", title: null, score: null, rank: null, award: "", status: "not_completed", comment: "" },
  ];
  for (const d of dEntries) {
    const regId = await ensureReg(designId, { email: d.email, name: d.name, checked: Boolean(d.title), userId: d.userId ?? null });
    let subId = null;
    if (d.title) {
      const { rows: [sub] } = await db.query(
        `INSERT INTO competition_submissions(event_id, registration_id, round_id, title, summary, links, access_confirmed, status, submitted_by)
         VALUES ($1, $2, 'main', $3, 'Poster A3 phiên bản chuẩn in ấn & mạng xã hội.', $4::jsonb, true, 'accepted', $5)
         ON CONFLICT (event_id, registration_id, round_id) DO NOTHING RETURNING id`,
        [designId, regId, d.title, JSON.stringify([{ label: "Google Drive", url: "https://drive.google.com/file/d/1DemoPosterDesign/view?usp=sharing", kind: "drive" }]), d.userId ?? null],
      );
      subId = sub?.id ?? null;
      if (judgeId && d.score !== null) {
        await db.query(
          `INSERT INTO competition_evaluations(event_id, registration_id, submission_id, round_id, judge_principal_id, score, comment, status)
           VALUES ($1, $2, $3, 'main', $4, $5, $6, 'scored')
           ON CONFLICT (event_id, registration_id, round_id, judge_principal_id) DO NOTHING`,
          [designId, regId, subId, judgeId, d.score, d.comment],
        );
      }
    }
    await db.query(
      `INSERT INTO competition_results(event_id, registration_id, round_id, score, rank, award_label, completion_status, remark, recorded_by)
       VALUES ($1, $2, 'final', $3, $4, $5, $6, $7, $8)
       ON CONFLICT (event_id, registration_id, round_id) DO NOTHING`,
      [designId, regId, d.score, d.rank, d.award, d.status, d.title ? d.comment : "Không nộp bài đúng hạn.", vkuOrgId],
    );
  }

  // (3) Giải chạy bộ 5km — Cá nhân · Trực tiếp ngoài trời · KHÔNG nộp bài · KHÔNG giám khảo · Theo thời gian
  const runId = await upsertCompetitionEvent({
    code: "vku-campus-run-5km",
    clubId: vscClubId,
    name: "VKU Campus Run 5KM 2026",
    summary: "Giải chạy bộ phong trào rèn luyện sức khỏe toàn trường, ghi nhận theo thời gian hoàn thành.",
    description: "Cuộc thi thể thao ngoài trời không yêu cầu nộp sản phẩm và không dùng ban giám khảo chấm điểm. BTC check-in trực tiếp và ghi nhận thời gian hoàn thành cự ly 5KM.",
    category: "Thể thao",
    format: "offline",
    coverTone: 1,
    starts: "2026-12-05T23:00:00Z",
    ends: "2026-12-06T03:00:00Z",
    location: "Sân vận động & Cung đường Campus VKU",
    open: false,
    teamMode: false,
    capacity: 200,
    policyTitle: "Quy định an toàn đường chạy 5KM",
    policyContent: "1. VĐV tự đảm bảo tình trạng sức khỏe phù hợp khi tham gia chạy cự ly 5KM.\n2. Có mặt khởi động trước giờ xuất phát 20 phút.\n3. Thành tích tính theo thời gian về đích thực tế do BTC bấm giờ tại vạch đích.",
    config: {
      enabled: true,
      participationMode: "individual",
      executionMode: "onsite",
      resultMode: "time",
      submissionEnabled: false,
      submissionDeadline: null,
      submissionBrief: "",
      submissionInstructions: "",
      useJudges: false,
      criteria: [],
      multiRound: false,
      rounds: [],
      resultsPublished: true,
      resultsPublishedAt: "2026-12-06T06:00:00Z",
    },
  });
  const runners = [
    { email: "khang.run@example.test", name: "Nguyễn Hoàng Khang", time: "22:45", rank: 1, award: "Nhất nam", status: "completed", checked: true },
    { email: "sinhvien@force.local", name: "Nguyễn Gia Bảo", userId: studentId, time: "24:18", rank: 2, award: "Hạng Nhì", status: "completed", checked: true },
    { email: "nhi.run@example.test", name: "Trần Yến Nhi", time: "25:04", rank: 3, award: "Nhất nữ", status: "completed", checked: true },
    { email: "duy.run@example.test", name: "Lê Khánh Duy", time: "27:32", rank: 4, award: "Hoàn thành 5KM", status: "completed", checked: true },
    { email: "tam.run@example.test", name: "Phạm Minh Tâm", time: "29:15", rank: 5, award: "Hoàn thành 5KM", status: "completed", checked: true },
    { email: "quan.run@example.test", name: "Đỗ Anh Quân", time: "", rank: null, award: "", status: "not_completed", checked: false },
  ];
  for (const r of runners) {
    const regId = await ensureReg(runId, { email: r.email, name: r.name, checked: r.checked, userId: r.userId ?? null });
    await db.query(
      `INSERT INTO competition_results(event_id, registration_id, round_id, time_metric, rank, award_label, completion_status, remark, recorded_by)
       VALUES ($1, $2, 'final', $3, $4, $5, $6, $7, $8)
       ON CONFLICT (event_id, registration_id, round_id) DO NOTHING`,
      [runId, regId, r.time, r.rank, r.award, r.status, r.checked ? "Hoàn thành cự ly hợp lệ." : "Vắng mặt tại vạch xuất phát.", vkuOrgId],
    );
  }

  // (4) Rung chuông vàng — Cá nhân · Thử thách nhiều vòng · KHÔNG nộp bài · Đang diễn ra
  const rcvId = await upsertCompetitionEvent({
    code: "vku-rung-chuong-vang-2026",
    clubId: vscClubId,
    name: "Rung Chuông Vàng: Kiến thức Sinh viên 2026",
    summary: "Đấu trường kiến thức tổng hợp qua 3 vòng thi: Vòng loại, Bán kết và Chung kết.",
    description: "Thí sinh thi trực tiếp tại hội trường, KHÔNG cần nộp sản phẩm. Kết quả từng vòng (Đi tiếp / Dừng bước) được BTC ghi nhận ngay sau mỗi lượt thi.",
    category: "Cuộc thi",
    format: "offline",
    coverTone: 2,
    starts: "2026-12-24T01:00:00Z",
    ends: "2026-12-24T11:00:00Z",
    location: "Hội trường A · Tầng 3",
    open: false,
    teamMode: false,
    capacity: 100,
    policyTitle: "Thể lệ Rung Chuông Vàng 2026",
    policyContent: "1. Thí sinh không sử dụng điện thoại hoặc tài liệu khi thi.\n2. Giơ bảng đáp án đúng thời hiệu 15 giây của BTC.\n3. Thí sinh vượt qua Vòng loại sẽ tiến vào Bán kết và Chung kết.",
    config: {
      enabled: true,
      participationMode: "individual",
      executionMode: "challenge",
      resultMode: "rank",
      submissionEnabled: false,
      submissionDeadline: null,
      submissionBrief: "",
      submissionInstructions: "",
      useJudges: false,
      criteria: [],
      multiRound: true,
      rounds: [
        { id: "vong-loai", name: "Vòng loại", description: "10 câu hỏi khởi động nhanh", order: 1 },
        { id: "ban-ket", name: "Bán kết", description: "15 câu hỏi tăng tốc", order: 2 },
        { id: "chung-ket", name: "Chung kết", description: "Đối đầu tranh cúp Rung Chuông Vàng", order: 3 },
      ],
      resultsPublished: true,
      resultsPublishedAt: "2026-12-24T04:00:00Z",
    },
  });
  await upsertPolicyPdf(
    rcvId, vscClubId,
    "Thể lệ & Luật chơi Rung Chuông Vàng 2026 (PDF)",
    "Quy tắc giơ bảng, cứu trợ và cách tính điểm từng vòng thi.",
    "demo-policy-rung-chuong-vang-2026.pdf",
    "The-le-Rung-Chuong-Vang-2026.pdf",
    [
      "RUNG CHUONG VANG 2026 - THE LE",
      "3 vong: Vong loai -> Ban ket -> Chung ket",
      "Khong su dung dien thoai trong khu vuc thi.",
      "Gio bang dung hieu lenh 15 giay.",
    ],
  );
  const rcvPlayers = [
    { email: "sinhvien@force.local", name: "Nguyễn Gia Bảo", userId: studentId, r1Score: 90, r1Status: "advanced", r2Score: 85, r2Status: "advanced" },
    { email: "mai.rcv@example.test", name: "Hoàng Ngọc Mai", r1Score: 100, r1Status: "advanced", r2Score: 90, r2Status: "advanced" },
    { email: "phuc.rcv@example.test", name: "Vũ Thiên Phúc", r1Score: 80, r1Status: "advanced", r2Score: 70, r2Status: "advanced" },
    { email: "thao.rcv@example.test", name: "Nguyễn Thu Thảo", r1Score: 80, r1Status: "advanced", r2Score: 55, r2Status: "eliminated" },
    { email: "long.rcv@example.test", name: "Đặng Hoàng Long", r1Score: 50, r1Status: "eliminated", r2Score: null, r2Status: null },
    { email: "uyen.rcv@example.test", name: "Phan Nhã Uyên", r1Score: 40, r1Status: "eliminated", r2Score: null, r2Status: null },
  ];
  for (const p of rcvPlayers) {
    const regId = await ensureReg(rcvId, { email: p.email, name: p.name, checked: true, userId: p.userId ?? null });
    await db.query(
      `INSERT INTO competition_results(event_id, registration_id, round_id, score, completion_status, recorded_by)
       VALUES ($1, $2, 'vong-loai', $3, $4, $5)
       ON CONFLICT (event_id, registration_id, round_id) DO NOTHING`,
      [rcvId, regId, p.r1Score, p.r1Status, vkuOrgId],
    );
    if (p.r2Score !== null && p.r2Status) {
      await db.query(
        `INSERT INTO competition_results(event_id, registration_id, round_id, score, completion_status, recorded_by)
         VALUES ($1, $2, 'ban-ket', $3, $4, $5)
         ON CONFLICT (event_id, registration_id, round_id) DO NOTHING`,
        [rcvId, regId, p.r2Score, p.r2Status, vkuOrgId],
      );
    }
  }

  // (5) Team Building & Giải mật thư — Đang mở đăng ký · Theo đội · Trực tiếp ngoài trời · KHÔNG nộp bài · BTC nhập điểm thủ công
  const tbId = await upsertCompetitionEvent({
    code: "vku-teambuilding-mat-thu-2027",
    clubId: vscClubId,
    name: "Ngày hội Team Building & Giải Mật Thư 2027",
    summary: "Chinh phục chuỗi trò chơi vận động và trạm mật thư đồng đội ngoài trời.",
    description: "Cuộc thi vận động theo đội đang mở đăng ký. Đội tham gia trực tiếp tại sân trường, không yêu cầu nộp bài trực tuyến; điểm các trạm sẽ do BTC nhập thủ công sau ngày hội.",
    category: "Cuộc thi",
    format: "offline",
    coverTone: 3,
    starts: "2027-02-18T00:30:00Z",
    ends: "2027-02-18T09:00:00Z",
    location: "Sân bóng & Khu vực Khu C · VKU",
    open: true,
    teamMode: true,
    teamMin: 3,
    teamMax: 6,
    capacity: 25,
    policyTitle: "Thể lệ Team Building & Giải Mật Thư",
    policyContent: "1. Mỗi đội gồm 3–6 thành viên mặc trang phục thể thao gọn gàng.\n2. Tuân thủ hiệu lệnh an toàn của trọng tài tại từng trạm.\n3. Điểm mỗi trạm do BTC ghi nhận thủ công.",
    config: {
      enabled: true,
      participationMode: "team",
      executionMode: "onsite",
      resultMode: "manual",
      submissionEnabled: false,
      submissionDeadline: null,
      submissionBrief: "",
      submissionInstructions: "",
      useJudges: false,
      criteria: [],
      multiRound: false,
      rounds: [],
      resultsPublished: false,
      resultsPublishedAt: null,
    },
  });
  await ensureReg(tbId, { email: "team1.tb@example.test", name: "Nguyễn Văn An", teamName: "Chiến Binh Cờ Đỏ", teamMembers: ["m1@example.test", "m2@example.test"] });
  await ensureReg(tbId, { email: "team2.tb@example.test", name: "Lê Minh Thư", teamName: "Bão Táp Thanh Xuân", teamMembers: ["m3@example.test", "m4@example.test", "m5@example.test"] });
  await ensureReg(tbId, { email: "team3.tb@example.test", name: "Trần Đức Anh", teamName: "VKU Runners", teamMembers: ["m6@example.test", "m7@example.test"] });

  // Thành viên mẫu (Trưởng CLB / Ban điều hành / Thành viên) & người theo dõi cho toàn bộ 20 CLB đang hoạt động.
  const clubStaffRoster = [
    ["clb-ky-nang-sinh-vien", "vsc", "Khoa Khoa học máy tính", "clb.kynang@force.local", "Trần Lan Anh", "Nguyễn Minh Tân", "Phạm Ngọc Ánh", 14],
    ["clb-cong-nghe-ai", "ai", "Khoa Khoa học máy tính", "clb.ai@force.local", "Phạm Quốc Bảo", "Lê Hoàng Khải", "Đỗ Thảo Ngân", 11],
    ["clb-an-toan-thong-tin-vsl", "vsl", "Khoa Kỹ thuật máy tính & Điện tử", null, "Nguyễn Đức Anh", "Trần Gia Phúc", "Võ Minh Thư", 12],
    ["clb-lap-trinh-vic", "vic", "Khoa Khoa học máy tính", null, "Lê Minh Hoàng", "Nguyễn Nhật Hào", "Bùi Phương Uyên", 15],
    ["clb-sinh-vien-khoi-nghiep-vku", "startup", "Khoa Kinh tế số & TMĐT", null, "Võ Thảo Vy", "Phạm Anh Tuấn", "Hồ Khánh Vy", 10],
    ["clb-vku-marketing", "marc", "Khoa Kinh tế số & TMĐT", null, "Trần Phương Nhi", "Đặng Minh Đức", "Lý Ngọc Trâm", 13],
    ["clb-ngoai-ngu-flc", "flc", "Khoa Kinh tế số & TMĐT", null, "Huỳnh Ngọc Hân", "Ngô Hải Nam", "Phan Gia Linh", 12],
    ["clb-voice-of-vku", "voice", "Khoa Kinh tế số & TMĐT", null, "Đặng Gia Huy", "Trương Minh Quân", "Nguyễn Bảo Châu", 9],
    ["clb-sach-vbc", "vbc", "Khoa Khoa học máy tính", null, "Phan Thanh Trúc", "Vũ Đức Thịnh", "Trần Yến Nhi", 8],
    ["clb-truyen-thong-vm", "vm", "Khoa Kinh tế số & TMĐT", null, "Bùi Khánh Linh", "Mai Tuấn Anh", "Lê Hồng Ngọc", 11],
    ["clb-bong-ro-viet-han", "basketball", "Khoa Kỹ thuật máy tính & Điện tử", null, "Ngô Tuấn Kiệt", "Hoàng Văn Đạt", "Đỗ Minh Khôi", 12],
    ["clb-bong-chuyen-vsvc", "vsvc", "Khoa Kỹ thuật máy tính & Điện tử", null, "Đỗ Quang Vinh", "Lý Minh Tâm", "Nguyễn Thanh Hải", 10],
    ["clb-cau-long-clv", "clv", "Khoa Khoa học máy tính", null, "Trương Bảo Long", "Phạm Hữu Nghị", "Võ Ngọc Bích", 11],
    ["clb-vo-thuat-karate-vku", "karate", "Khoa Kỹ thuật máy tính & Điện tử", null, "Hoàng Nhật Minh", "Trần Trọng Hiếu", "Bùi Bảo Trân", 9],
    ["clb-vo-taekwondo-tkd", "tkd", "Khoa Kỹ thuật máy tính & Điện tử", null, "Lý Hải Đăng", "Nguyễn Công Thành", "Phan Thảo My", 9],
    ["clb-the-thao-dien-tu-vku", "esports", "Khoa Khoa học máy tính", null, "Mai Quốc Khang", "Đặng Chí Kiên", "Hồ Minh Phát", 15],
    ["clb-nhip-dieu-tre-ndt", "ndt", "Khoa Kinh tế số & TMĐT", null, "Vũ Mỹ Duyên", "Lê Bảo Hân", "Trần Anh Thư", 12],
    ["clb-am-nhac-vmc", "vmc", "Khoa Kinh tế số & TMĐT", null, "Phạm Tường Lam", "Nguyễn Hoàng Việt", "Đỗ Phương Linh", 13],
    ["doi-van-nghe-xung-kich-vsa", "vsa", "Khoa Kinh tế số & TMĐT", null, "Dương Quỳnh Anh", "Võ Gia Bảo", "Lê Ngọc Hà", 11],
    ["nhom-tu-thien-hand-in-hand", "hih3t", "Khoa Khoa học máy tính", null, "Hồ Thiên Ân", "Phạm Minh Đức", "Nguyễn Thu Thủy", 14],
  ];
  let staffSeq = 100;
  for (const [slug, code, faculty, existingLead, leadName, coordName, staffName, followerCount] of clubStaffRoster) {
    const clubId = clubIds.get(slug);
    if (!clubId) continue;
    const members = [
      ...(existingLead
        ? [[existingLead, leadName, "organizer", null, "lead"]]
        : [[`clb.${code}@force.local`, leadName, "organizer", "Club@123", "lead"]]),
      [`bdh.${code}@force.local`, coordName, "member", "Club@123", "coordinator"],
      [`tv.${code}@force.local`, staffName, "participant", "User@123", "staff"],
    ];
    for (const [email, displayName, role, plainPassword, clubRole] of members) {
      if (plainPassword) {
        await db.query(
          `INSERT INTO btc_principals(email, display_name, role, student_id, faculty, password_hash)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (email) DO NOTHING`,
          [email, displayName, role, `${role === "participant" ? "24IT" : "23IT"}${staffSeq++}`, faculty, hashPassword(plainPassword)],
        );
      }
      await db.query(
        `INSERT INTO club_memberships(principal_id, club_id, club_role)
         SELECT p.id, $2, $3 FROM btc_principals p WHERE p.email = $1
         ON CONFLICT (principal_id, club_id) DO UPDATE SET club_role = EXCLUDED.club_role`,
        [email, clubId, clubRole],
      );
    }
    await db.query(
      `INSERT INTO club_followers(club_id, follower_email)
       SELECT $1, 'follower.' || $2 || '.' || lpad(g::text, 2, '0') || '@example.com'
       FROM generate_series(1, $3) AS g
       ON CONFLICT (club_id, follower_email) DO NOTHING`,
      [clubId, code, followerCount],
    );
  }

  await db.query("COMMIT");
  console.log("\n=== TÀI KHOẢN MẪU 3 ACTOR (Đăng nhập tại /login) ===");
  for (const acc of demoAccounts) {
    console.log(`- [${acc.role}] ${acc.displayName}: ${acc.email} / ${acc.password}`);
  }
  console.log(`- [member] Thành viên BTC cũ: ${legacyMembers.map((m) => `${m.email} / ${m.password}`).join(" | ")}`);
  console.log("Đã nạp dữ liệu trình bày. Chạy lại không tạo trùng.");
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
