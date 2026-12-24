import {
  BTC_PERMISSIONS,
  type ActorGroup,
  type BtcPermission,
  type BtcPermissionPresetId,
  type BtcRole,
  type ClubMembershipDto,
  type ClubRole,
  type GlobalCapability,
} from "../contracts/btc-access";

export const CLUB_ROLE_LABELS: Record<ClubRole, string> = {
  lead: "Chủ nhiệm CLB",
  coordinator: "Ban điều hành CLB",
  staff: "Thành viên / CTV CLB",
};

export type RoleDefinition = {
  role: BtcRole;
  actorGroup: ActorGroup;
  label: string;
  badge: string;
  description: string;
  capabilities: GlobalCapability[];
  implicitAllEvents: boolean;
};

/**
 * Mô hình 3 Actor rõ ràng và đồng bộ toàn hệ thống:
 * 1. Admin (`admin`): Nhà trường / Quản trị hệ thống — duyệt CLB, duyệt sự kiện, quản lý user, xem audit.
 * 2. Câu lạc bộ (`organizer` = Ban chủ nhiệm CLB, `member` = Cộng tác viên CLB) — cô lập dữ liệu theo CLB (`club_memberships`) & quyền sự kiện (`event_memberships`).
 * 3. Người dùng (`participant`): Sinh viên / Khách tham dự — khám phá, đăng ký, vé QR, /me, đánh giá, đề xuất mở CLB.
 */
export const ROLE_DEFINITIONS: Record<BtcRole, RoleDefinition> = {
  admin: {
    role: "admin",
    actorGroup: "admin",
    label: "Quản trị hệ thống (Admin)",
    badge: "Ban tổ chức",
    description: "Quản trị toàn hệ thống: duyệt/khóa Câu lạc bộ, kiểm duyệt sự kiện trước công bố, quản lý tài khoản và nhật ký.",
    capabilities: [
      "manage_users",
      "manage_clubs",
      "approve_clubs",
      "approve_events",
      "view_audit_logs",
      "create_event",
      "view_all_events",
    ],
    implicitAllEvents: true,
  },
  organizer: {
    role: "organizer",
    actorGroup: "club",
    label: "Ban chủ nhiệm CLB",
    badge: "Chủ nhiệm CLB",
    description: "Quản lý Câu lạc bộ được giao: tạo và vận hành sự kiện của CLB mình, gửi Admin duyệt, phân công cộng tác viên.",
    capabilities: ["create_event"],
    implicitAllEvents: false,
  },
  member: {
    role: "member",
    actorGroup: "club",
    label: "Cộng tác viên CLB",
    badge: "Cộng tác viên",
    description: "Chỉ thấy và thao tác trên các sự kiện được phân công trong CLB, theo đúng quyền chi tiết.",
    capabilities: [],
    implicitAllEvents: false,
  },
  participant: {
    role: "participant",
    actorGroup: "user",
    label: "Người dùng (Sinh viên)",
    badge: "Người tham gia",
    description: "Khám phá sự kiện, đăng ký, quản lý vé QR tại trang cá nhân, đánh giá sự kiện và có thể đề xuất mở CLB mới.",
    capabilities: [],
    implicitAllEvents: false,
  },
};

export type PermissionDefinition = {
  id: BtcPermission;
  label: string;
  group: "Cơ bản" | "Quản trị sự kiện" | "Vận hành tại cửa" | "Thống kê & Dữ liệu";
  description: string;
  requires: BtcPermission[];
};

export const PERMISSION_DEFINITIONS: Record<BtcPermission, PermissionDefinition> = {
  read: {
    id: "read",
    label: "Xem danh sách",
    group: "Cơ bản",
    description: "Xem tổng quan sự kiện, danh sách người đăng ký và thành viên BTC.",
    requires: [],
  },
  edit_event: {
    id: "edit_event",
    label: "Sửa sự kiện & khách mời",
    group: "Quản trị sự kiện",
    description: "Chỉnh sửa thông tin, lịch trình, câu hỏi đăng ký, khách mời, gửi duyệt và gửi thông báo.",
    requires: ["read"],
  },
  manage_team: {
    id: "manage_team",
    label: "Quản lý đội ngũ",
    group: "Quản trị sự kiện",
    description: "Phân công, cập nhật quyền hoặc gỡ cộng tác viên trong sự kiện.",
    requires: ["read"],
  },
  approve_registration: {
    id: "approve_registration",
    label: "Duyệt & hàng chờ",
    group: "Vận hành tại cửa",
    description: "Duyệt hoặc từ chối hồ sơ chờ duyệt và xử lý danh sách hàng chờ.",
    requires: ["read"],
  },
  check_in: {
    id: "check_in",
    label: "Ghi nhận tham dự",
    group: "Vận hành tại cửa",
    description: "Thực hiện check-in / check-out tại cửa cho người đã đăng ký.",
    requires: ["read"],
  },
  undo_check_in: {
    id: "undo_check_in",
    label: "Hoàn tác tham dự",
    group: "Vận hành tại cửa",
    description: "Hoàn tác lượt check-in nhầm kèm lý do bắt buộc và nhật ký audit.",
    requires: ["read", "check_in"],
  },
  report: {
    id: "report",
    label: "Xem báo cáo",
    group: "Thống kê & Dữ liệu",
    description: "Xem số liệu tổng hợp, tỷ lệ tham dự và đánh giá sau sự kiện.",
    requires: ["read"],
  },
  export: {
    id: "export",
    label: "Xuất dữ liệu",
    group: "Thống kê & Dữ liệu",
    description: "Xem trước snapshot báo cáo và tải tệp CSV danh sách tham dự.",
    requires: ["read", "report"],
  },
  judge: {
    id: "judge",
    label: "Chấm điểm (Giám khảo)",
    group: "Quản trị sự kiện",
    description: "Xem bài dự thi và chấm điểm, ghi nhận xét cho thí sinh/đội trong cuộc thi.",
    requires: ["read"],
  },
};

export type PermissionPreset = {
  id: BtcPermissionPresetId;
  label: string;
  description: string;
  permissions: BtcPermission[];
};

export const PERMISSION_PRESETS: PermissionPreset[] = [
  {
    id: "event_lead",
    label: "Điều phối sự kiện (Đủ quyền)",
    description: "Sửa sự kiện, quản lý đội ngũ, duyệt đăng ký, check-in, hoàn tác và xuất báo cáo.",
    permissions: [...BTC_PERMISSIONS],
  },
  {
    id: "door_supervisor",
    label: "Trưởng bàn check-in",
    description: "Duyệt đăng ký, check-in/check-out và hoàn tác check-in khi cần.",
    permissions: ["read", "approve_registration", "check_in", "undo_check_in"],
  },
  {
    id: "door_staff",
    label: "Nhân sự trực cửa",
    description: "Xem danh sách và ghi nhận check-in tại bàn đón tiếp.",
    permissions: ["read", "check_in"],
  },
  {
    id: "reporter",
    label: "Thư ký & Báo cáo",
    description: "Xem danh sách, số liệu tổng hợp và xuất tệp CSV.",
    permissions: ["read", "report", "export"],
  },
  {
    id: "judge",
    label: "Giám khảo",
    description: "Xem danh sách, bài dự thi và chấm điểm, nhận xét trong cuộc thi.",
    permissions: ["read", "judge"],
  },
  {
    id: "viewer",
    label: "Chỉ xem",
    description: "Chỉ xem thông tin sự kiện, người đăng ký và ban tổ chức.",
    permissions: ["read"],
  },
];

export function actorGroupOf(role: BtcRole): ActorGroup {
  return ROLE_DEFINITIONS[role].actorGroup;
}

export function canAccessAdminPortal(role: BtcRole): boolean {
  return role === "admin";
}

export function canAccessBtcPortal(role: BtcRole, hasClubAccess = false): boolean {
  return role === "admin" || role === "organizer" || role === "member" || hasClubAccess;
}

export function canEditClubProfile(role: BtcRole, clubRole: ClubRole | null): boolean {
  return role === "admin" || clubRole === "lead";
}

export function canManageClubEvents(role: BtcRole, clubRole: ClubRole | null): boolean {
  return role === "admin" || clubRole === "lead" || clubRole === "coordinator";
}

export function hasGlobalCapability(role: BtcRole, capability: GlobalCapability): boolean {
  return ROLE_DEFINITIONS[role].capabilities.includes(capability);
}

/** Kiểm tra quyền cô lập theo CLB: Admin quản lý mọi CLB; Chủ nhiệm CLB chỉ quản lý CLB mình làm `lead`. */
export function canManageClub(
  role: BtcRole,
  clubMemberships: readonly ClubMembershipDto[],
  targetClubSlug: string,
): boolean {
  if (role === "admin") return true;
  if (role !== "organizer") return false;
  return clubMemberships.some((m) => m.clubSlug === targetClubSlug && m.clubRole === "lead" && m.clubStatus !== "suspended");
}

export function allPermissions(): BtcPermission[] {
  return [...BTC_PERMISSIONS];
}

export function roleBadgeLabel(role: BtcRole): string {
  return ROLE_DEFINITIONS[role].badge;
}

export function expandPermissions(input: readonly BtcPermission[]): BtcPermission[] {
  const set = new Set<BtcPermission>(["read"]);
  const queue = [...input];
  while (queue.length > 0) {
    const perm = queue.shift()!;
    if (!set.has(perm)) set.add(perm);
    for (const dep of PERMISSION_DEFINITIONS[perm].requires) {
      if (!set.has(dep)) {
        set.add(dep);
        queue.push(dep);
      }
    }
  }
  return BTC_PERMISSIONS.filter((item) => set.has(item));
}

export function togglePermissionWithDependencies(
  current: readonly BtcPermission[],
  target: BtcPermission,
  checked: boolean,
): BtcPermission[] {
  if (target === "read") return expandPermissions(current);
  if (checked) return expandPermissions([...current, target]);
  const next = new Set<BtcPermission>(current);
  next.delete(target);
  let changed = true;
  while (changed) {
    changed = false;
    for (const perm of Array.from(next)) {
      if (PERMISSION_DEFINITIONS[perm].requires.some((dep) => !next.has(dep))) {
        next.delete(perm);
        changed = true;
      }
    }
  }
  next.add("read");
  return BTC_PERMISSIONS.filter((item) => next.has(item));
}

export function findPermissionDependencyViolations(permissions: readonly BtcPermission[]): string[] {
  const set = new Set(permissions);
  const issues: string[] = [];
  for (const perm of permissions) {
    for (const dep of PERMISSION_DEFINITIONS[perm].requires) {
      if (!set.has(dep)) {
        issues.push(`Quyền “${PERMISSION_DEFINITIONS[perm].label}” yêu cầu có quyền “${PERMISSION_DEFINITIONS[dep].label}”.`);
      }
    }
  }
  return issues;
}

export function matchPreset(permissions: readonly BtcPermission[]): BtcPermissionPresetId | "custom" {
  const sorted = BTC_PERMISSIONS.filter((p) => permissions.includes(p)).join(",");
  for (const preset of PERMISSION_PRESETS) {
    if (preset.permissions.join(",") === sorted) return preset.id;
  }
  return "custom";
}
