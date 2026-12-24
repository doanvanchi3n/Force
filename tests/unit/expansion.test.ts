import { describe, expect, it, vi } from "vitest";
import {
  checkInBtcRegistration,
  createBtcClub,
  createBtcEvent,
  mutateBtcEventTeam,
  prepareBtcExport,
  reviewBtcRegistration,
  undoCheckInBtcRegistration,
  type BtcExpansionStore,
} from "../../src/application/btc-access";
import { hashToken } from "../../src/application/owner-access";
import type { BtcEvent } from "../../src/contracts/btc-access";
import type { EventDto } from "../../src/contracts/registration";
import { buildRegistrationCsvSnapshot, computeSummaryMetrics, sanitizeCsvCell } from "../../src/domain/csv";
import { encodeTicketQrPayload, generateQrMatrix, parseTicketQrPayload } from "../../src/domain/qr";
import {
  expandPermissions,
  findPermissionDependencyViolations,
  hasGlobalCapability,
  matchPreset,
  PERMISSION_PRESETS,
  togglePermissionWithDependencies,
} from "../../src/domain/rbac";
import { validateAdvancedRegistration } from "../../src/domain/registration";

describe("RBAC ma trận phân quyền rõ ràng & logic", () => {
  it("phân biệt đúng GlobalCapability giữa admin, organizer và member", () => {
    expect(hasGlobalCapability("admin", "manage_users")).toBe(true);
    expect(hasGlobalCapability("admin", "manage_clubs")).toBe(true);
    expect(hasGlobalCapability("admin", "create_event")).toBe(true);
    expect(hasGlobalCapability("admin", "view_all_events")).toBe(true);

    expect(hasGlobalCapability("organizer", "create_event")).toBe(true);
    expect(hasGlobalCapability("organizer", "manage_users")).toBe(false);
    expect(hasGlobalCapability("organizer", "manage_clubs")).toBe(false);

    expect(hasGlobalCapability("member", "create_event")).toBe(false);
    expect(hasGlobalCapability("member", "manage_users")).toBe(false);
  });

  it("tự động bật quyền tiên quyết và tắt quyền phụ thuộc khi toggle", () => {
    const withUndo = togglePermissionWithDependencies(["read"], "undo_check_in", true);
    expect(withUndo).toEqual(["read", "check_in", "undo_check_in"]);

    const withoutCheckIn = togglePermissionWithDependencies(withUndo, "check_in", false);
    expect(withoutCheckIn).toEqual(["read"]);

    const withExport = togglePermissionWithDependencies(["read"], "export", true);
    expect(withExport).toEqual(["read", "report", "export"]);

    const withoutReport = togglePermissionWithDependencies(withExport, "report", false);
    expect(withoutReport).toEqual(["read"]);
  });

  it("phát hiện thiếu quyền tiên quyết và khớp preset", () => {
    expect(findPermissionDependencyViolations(["read", "export"])).toHaveLength(1);
    expect(findPermissionDependencyViolations(["read", "undo_check_in"])).toHaveLength(1);
    expect(findPermissionDependencyViolations(expandPermissions(["export", "undo_check_in"]))).toEqual([]);

    const doorStaff = PERMISSION_PRESETS.find((p) => p.id === "door_staff")!;
    expect(matchPreset(doorStaff.permissions)).toBe("door_staff");
    expect(matchPreset(["read", "check_in", "report"])).toBe("custom");
  });
});

describe("QR Code SVG & CSV BR-12/BR-13", () => {
  it("sinh ma trận QR vuông hợp lệ và parse đúng payload vé", () => {
    const payload = encodeTicketQrPayload("force-dev", "FORCE-001");
    expect(payload).toBe("FORCE|force-dev|FORCE-001");
    expect(parseTicketQrPayload(payload)).toEqual({ eventCode: "force-dev", query: "FORCE-001" });
    expect(parseTicketQrPayload("FORCE-009")).toEqual({ eventCode: null, query: "FORCE-009" });

    const matrix = generateQrMatrix(payload);
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);
    // Finder pattern góc trên trái (0,0) luôn tối
    expect(matrix[0][0]).toBe(true);
  });

  it("tính đúng tỷ lệ tham dự BR-12 và vô hiệu công thức CSV BR-13", () => {
    expect(computeSummaryMetrics({ registered: 2, checked: 1, cancelled: 1 })).toMatchObject({
      total: 4,
      active: 3,
      attendanceRate: 33,
    });
    expect(computeSummaryMetrics({ registered: 0, checked: 0, cancelled: 2 })).toMatchObject({
      total: 2,
      active: 0,
      attendanceRate: 0,
    });

    expect(sanitizeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(sanitizeCsvCell("  +1+1")).toBe("'  +1+1");
    expect(sanitizeCsvCell('An, "CLB"')).toBe('"An, ""CLB"""');

    const snapshot = buildRegistrationCsvSnapshot([
      {
        displayCode: "FORCE-001",
        name: "Nguyễn, Văn An",
        email: "=evil@example.test",
        status: "checked",
        createdAt: "2026-12-20T00:00:00.000Z",
        checkedAt: "2026-12-20T01:00:00.000Z",
      },
    ]);
    expect(snapshot.columns).toEqual(["Mã", "Tên", "Email", "Trạng thái"]);
    expect(snapshot.csvText).toContain('"Nguyễn, Văn An"');
    expect(snapshot.csvText).toContain("'=evil@example.test");
  });
});

describe("Mảng 2: Đăng ký nâng cao (câu hỏi riêng & theo đội)", () => {
  const baseEvent: EventDto = {
    id: "1",
    publicCode: "hack-2027",
    name: "Hackathon",
    description: "Mô tả dài đủ điều kiện",
    startsAt: "2027-01-16T01:00:00.000Z",
    endsAt: "2027-01-17T01:00:00.000Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "Hội trường",
    acceptingRegistrations: true,
    teamMode: true,
    teamMin: 2,
    teamMax: 4,
    customQuestions: [
      { id: "size", label: "Size áo", type: "select", required: true, options: ["S", "M", "L"] },
      { id: "agree", label: "Cam kết tham dự", type: "checkbox", required: true },
    ],
  };

  it("chặn khi thiếu câu trả lời bắt buộc hoặc sai số thành viên đội", () => {
    const cmd = {
      name: "An",
      email: "an@example.test",
      requestKey: "d189284a-d7fe-4148-b4be-c5f9f942820f",
      accessSecret: "ab".repeat(32),
    };
    expect(() => validateAdvancedRegistration(baseEvent, cmd)).toThrowError(
      expect.objectContaining({
        status: 422,
        fieldErrors: expect.objectContaining({ customAnswers: expect.stringMatching(/Size áo|Cam kết/) }),
      }),
    );
    expect(() =>
      validateAdvancedRegistration(baseEvent, {
        ...cmd,
        customAnswers: { size: "M", agree: true },
        teamName: "Đội A",
        teamMembers: [],
      }),
    ).toThrowError(
      expect.objectContaining({
        status: 422,
        fieldErrors: expect.objectContaining({ teamMembers: expect.stringMatching(/Số thành viên/) }),
      }),
    );

    expect(() =>
      validateAdvancedRegistration(baseEvent, {
        ...cmd,
        customAnswers: { size: "M", agree: true },
        teamName: "Đội A",
        teamMembers: ["ban2@example.test"],
      }),
    ).not.toThrow();
  });
});

describe("Application guard mở rộng cho RBAC, Team, Check-in, Undo, Review, Export, Club", () => {
  const orgToken = "d".repeat(64);
  const memberToken = "e".repeat(64);
  const adminToken = "f".repeat(64);
  const eventA: BtcEvent = {
    eventCode: "event-a",
    name: "Sự kiện A",
    startsAt: "2027-01-10T02:00:00.000Z",
    endsAt: "2027-01-10T04:00:00.000Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "Phòng A",
    permissions: ["read", "manage_team", "check_in", "undo_check_in", "approve_registration", "report", "export"],
  };

  function mockStore(): BtcExpansionStore {
    return {
      issueLoginCode: vi.fn(async () => ({ status: "unknown" as const })),
      verifyLoginCode: vi.fn(async () => false),
      principal: vi.fn(async (h) =>
        h === hashToken(orgToken)
          ? { principalId: "2", displayName: "Trưởng ban", email: "org@example.com", role: "organizer" as const }
          : h === hashToken(adminToken)
            ? { principalId: "1", displayName: "Admin", email: "admin@example.com", role: "admin" as const }
            : h === hashToken(memberToken)
              ? { principalId: "3", displayName: "CTV", email: "ctv@example.com", role: "member" as const }
              : null,
      ),
      events: vi.fn(async () => [eventA]),
      event: vi.fn(async (id, code) =>
        code === "event-a"
          ? id === "3"
            ? { ...eventA, permissions: ["read", "check_in"] as BtcEvent["permissions"] }
            : eventA
          : null,
      ),
      revoke: vi.fn(async () => undefined),
      summary: vi.fn(async () => ({ total: 1, registered: 1, checked: 0, cancelled: 0 })),
      eventDetail: vi.fn(async () => ({ description: "Mô tả", acceptingRegistrations: true })),
      registrations: vi.fn(async () => ({ registrations: [], matched: 0, eventTotal: 0 })),
      team: vi.fn(async () => []),
      createEvent: vi.fn(async (slug) => slug),
      users: vi.fn(async () => []),
      createUser: vi.fn(async () => "9"),
      updateUser: vi.fn(async () => "ok" as const),
      dashboard: vi.fn(async () => ({
        events: [eventA],
        clubs: [],
        recentRegistrations: [],
        dailyCounts: [],
        totals: { upcomingEvents: 1, activeRegistrations: 0, checkedIn: 0, attendanceRate: 0, draftEvents: 0 },
      })),
      updateEvent: vi.fn(async () => true),
      duplicateEvent: vi.fn(async () => "event-a-ban-sao"),
      assignableTeamUsers: vi.fn(async () => []),
      mutateEventTeam: vi.fn(async () => "ok" as const),
      checkIn: vi.fn(async () => ({
        registrationId: "1",
        displayCode: "FORCE-001",
        status: "checked" as const,
        version: 2,
        checkedAt: "2027-01-10T02:05:00.000Z",
        checkedOutAt: null,
      })),
      undoCheckIn: vi.fn(async () => ({
        registrationId: "1",
        displayCode: "FORCE-001",
        status: "registered" as const,
        version: 3,
        checkedAt: null,
        checkedOutAt: null,
      })),
      reviewRegistration: vi.fn(async () => ({
        registrationId: "1",
        displayCode: "FORCE-001",
        status: "registered" as const,
        version: 2,
      })),
      exportSnapshot: vi.fn(async () => ({
        eventName: "Sự kiện A",
        summary: { total: 1, registered: 0, checked: 1, cancelled: 0 },
        registrations: [
          {
            displayCode: "FORCE-001",
            name: "An",
            email: "an@example.test",
            status: "checked" as const,
            createdAt: "2027-01-01T00:00:00.000Z",
            checkedAt: "2027-01-10T02:05:00.000Z",
          },
        ],
      })),
      clubs: vi.fn(async () => []),
      createClub: vi.fn(async () => "clb-moi"),
    };
  }

  it("organizer tạo được sự kiện và gắn creatorId; member bị chặn 403", async () => {
    const s = mockStore();
    const valid = {
      name: "Sự kiện mới",
      description: "Mô tả hợp lệ dài hơn 10 ký tự",
      startsAt: "2099-05-01T08:00",
      endsAt: "2099-05-01T11:00",
      location: "Hội trường A",
      acceptingRegistrations: true,
    };
    await expect(createBtcEvent(s, memberToken, valid)).rejects.toMatchObject({ status: 403 });
    expect(await createBtcEvent(s, orgToken, valid)).toEqual({ eventCode: "su-kien-moi" });
    expect(s.createEvent).toHaveBeenCalledWith("su-kien-moi", expect.any(Object), "2");
  });

  it("mutateEventTeam chặn quyền thiếu phụ thuộc và chặn member không có manage_team", async () => {
    const s = mockStore();
    await expect(
      mutateBtcEventTeam(s, memberToken, "event-a", { action: "upsert", email: "x@example.com", permissions: ["read"] }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      mutateBtcEventTeam(s, orgToken, "event-a", { action: "upsert", email: "x@example.com", permissions: ["read", "export"] }),
    ).rejects.toMatchObject({ status: 422 });
    expect(
      await mutateBtcEventTeam(s, orgToken, "event-a", {
        action: "upsert",
        email: "x@example.com",
        permissions: ["read", "report", "export"],
      }),
    ).toEqual({ updated: true });
  });

  it("check-in, undo-check-in, review, export và createClub kiểm tra đúng quyền", async () => {
    const s = mockStore();
    const reqKey = "d189284a-d7fe-4148-b4be-c5f9f942820f";

    // member chỉ có read + check_in
    await expect(
      checkInBtcRegistration(s, memberToken, "event-a", { registrationId: "1", expectedVersion: 1, requestKey: reqKey }, "req-1"),
    ).resolves.toMatchObject({ status: "checked" });

    await expect(
      undoCheckInBtcRegistration(
        s,
        memberToken,
        "event-a",
        { registrationId: "1", expectedVersion: 2, requestKey: reqKey, reason: "Nhầm" },
        "req-2",
      ),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      undoCheckInBtcRegistration(
        s,
        orgToken,
        "event-a",
        { registrationId: "1", expectedVersion: 2, requestKey: reqKey, reason: "   " },
        "req-2",
      ),
    ).rejects.toMatchObject({ status: 422, fieldErrors: { reason: expect.any(String) } });

    await expect(
      undoCheckInBtcRegistration(
        s,
        orgToken,
        "event-a",
        { registrationId: "1", expectedVersion: 2, requestKey: reqKey, reason: "Quét nhầm mã" },
        "req-2",
      ),
    ).resolves.toMatchObject({ status: "registered" });

    await expect(
      reviewBtcRegistration(
        s,
        orgToken,
        "event-a",
        { registrationId: "1", expectedVersion: 1, requestKey: reqKey, decision: "approve" },
        "req-3",
      ),
    ).resolves.toMatchObject({ status: "registered" });

    await expect(prepareBtcExport(s, memberToken, "event-a")).rejects.toMatchObject({ status: 403 });
    const exported = await prepareBtcExport(s, orgToken, "event-a");
    expect(exported.csvText).toContain("FORCE-001");

    await expect(createBtcClub(s, orgToken, { name: "CLB Mới" })).rejects.toMatchObject({ status: 403 });
    await expect(createBtcClub(s, adminToken, { name: "CLB Mới" })).resolves.toEqual({ slug: "clb-moi" });
  });
});
