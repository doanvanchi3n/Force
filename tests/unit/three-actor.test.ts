import { describe, expect, it, vi } from "vitest";
import {
  actorGroupOf,
  canAccessAdminPortal,
  canAccessBtcPortal,
  canManageClub,
  hasGlobalCapability,
} from "../../src/domain/rbac";
import {
  buildRegistrationUrl,
  generateQrMatrix,
  parseTicketQrPayload,
} from "../../src/domain/qr";
import { getMailerStatus } from "../../src/infrastructure/mailer";
import {
  adminReviewClub,
  adminReviewEvent,
  broadcastEventAnnouncement,
  loginWithPassword,
  registerWithPassword,
  requestUnifiedOtp,
  resetPasswordWithOtp,
  submitClubProposal,
  submitUserFeedback,
  type PlatformStore,
} from "../../src/application/platform";
import { hashPassword, verifyPassword } from "../../src/domain/password";
import { checkOwnerRequest } from "../../src/infrastructure/http";
import type { BtcExpansionStore, BtcSessionPrincipal } from "../../src/application/btc-access";
import { requireBtcPrincipal } from "../../src/application/btc-access";

describe("3-Actor RBAC & Club Isolation", () => {
  it("maps roles accurately to the 3 actor groups", () => {
    expect(actorGroupOf("admin")).toBe("admin");
    expect(actorGroupOf("organizer")).toBe("club");
    expect(actorGroupOf("member")).toBe("club");
    expect(actorGroupOf("participant")).toBe("user");
  });

  it("enforces strict portal access boundaries", () => {
    expect(canAccessAdminPortal("admin")).toBe(true);
    expect(canAccessAdminPortal("organizer")).toBe(false);
    expect(canAccessAdminPortal("member")).toBe(false);
    expect(canAccessAdminPortal("participant")).toBe(false);

    expect(canAccessBtcPortal("admin")).toBe(true);
    expect(canAccessBtcPortal("organizer")).toBe(true);
    expect(canAccessBtcPortal("member")).toBe(true);
    expect(canAccessBtcPortal("participant")).toBe(false);
  });

  it("enforces club isolation for organizers while allowing admin across clubs", () => {
    const leadClubs = [{ clubSlug: "clb-it", clubName: "CLB IT", clubRole: "lead" as const, clubStatus: "active" as const }];
    expect(canManageClub("admin", [], "clb-nhiep-anh")).toBe(true);
    expect(canManageClub("organizer", leadClubs, "clb-it")).toBe(true);
    expect(canManageClub("organizer", leadClubs, "clb-nhiep-anh")).toBe(false);
    expect(canManageClub("member", leadClubs, "clb-it")).toBe(false);
    expect(canManageClub("participant", leadClubs, "clb-it")).toBe(false);
  });

  it("checks admin-only governance capabilities", () => {
    expect(hasGlobalCapability("admin", "approve_clubs")).toBe(true);
    expect(hasGlobalCapability("admin", "approve_events")).toBe(true);
    expect(hasGlobalCapability("admin", "view_audit_logs")).toBe(true);
    expect(hasGlobalCapability("organizer", "approve_clubs")).toBe(false);
    expect(hasGlobalCapability("organizer", "approve_events")).toBe(false);
    expect(hasGlobalCapability("organizer", "create_event")).toBe(true);
    expect(hasGlobalCapability("participant", "create_event")).toBe(false);
  });

  it("blocks participant session in requireBtcPrincipal with 403", async () => {
    const fakeStore = {
      principal: vi.fn().mockResolvedValue({
        principalId: "99",
        displayName: "Sinh viên A",
        email: "sv@example.com",
        role: "participant",
      } satisfies BtcSessionPrincipal),
    } as unknown as BtcExpansionStore;
    await expect(requireBtcPrincipal(fakeStore, "a".repeat(64))).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });
});

describe("Phone-Scannable Registration QR (ISO/IEC 18004 V1–V10)", () => {
  it("builds clean registration URLs and encodes long HTTPS URLs up to V10", () => {
    const url = buildRegistrationUrl("https://events.university.edu.vn/", "workshop-ai-2026-hcm");
    expect(url).toBe("https://events.university.edu.vn/events/workshop-ai-2026-hcm/register");

    const matrix = generateQrMatrix(url);
    expect(matrix.length).toBeGreaterThanOrEqual(29);
    expect(matrix.length).toBe(matrix[0].length);
    // Finder pattern top-left 7x7 dark border
    expect(matrix[0][0]).toBe(true);
    expect(matrix[0][6]).toBe(true);
    expect(matrix[6][0]).toBe(true);
    expect(matrix[1][1]).toBe(false);

    // Very long URL (Version 7+, requires version info bits)
    const longUrl = buildRegistrationUrl("https://force-platform-campus-2026.university.edu.vn/campus-portal", "hoi-thao-khoi-nghiep-doi-moi-sang-tao-sinh-vien-2026-dot-2");
    const longMatrix = generateQrMatrix(longUrl);
    expect(longMatrix.length).toBeGreaterThanOrEqual(45); // Version 7 = 45x45
    expect(longMatrix.length).toBe(longMatrix[0].length);
  });

  it("parses ticket QR payload, raw display code, and URL query code", () => {
    expect(parseTicketQrPayload("FORCE|force-dev|FORCE-0042")).toEqual({ eventCode: "force-dev", query: "FORCE-0042" });
    expect(parseTicketQrPayload("FORCE-0042")).toEqual({ eventCode: null, query: "FORCE-0042" });
    expect(parseTicketQrPayload("https://force.local/events/force-dev/register?code=FORCE-0099")).toEqual({
      eventCode: "force-dev",
      query: "FORCE-0099",
    });
  });
});

describe("Real Mailer Status Detection", () => {
  it("accurately reports configured delivery mode", () => {
    const origEnv = { ...process.env };
    try {
      delete process.env.MAIL_TRANSPORT;
      delete process.env.RESEND_API_KEY;
      delete process.env.SMTP_USER;
      process.env.SMTP_HOST = "127.0.0.1";
      process.env.SMTP_PORT = "1025";
      expect(getMailerStatus().mode).toBe("smtp-local");
      expect(getMailerStatus().realDelivery).toBe(false);

      process.env.SMTP_HOST = "smtp.gmail.com";
      process.env.SMTP_PORT = "587";
      process.env.SMTP_USER = "club@gmail.com";
      expect(getMailerStatus().mode).toBe("smtp-tls");
      expect(getMailerStatus().realDelivery).toBe(true);

      process.env.RESEND_API_KEY = "re_test_123";
      expect(getMailerStatus().mode).toBe("resend");
      expect(getMailerStatus().realDelivery).toBe(true);

      process.env.MAIL_TRANSPORT = "file";
      expect(getMailerStatus().mode).toBe("file");
      expect(getMailerStatus().realDelivery).toBe(false);
    } finally {
      process.env = origEnv;
    }
  });
});

describe("Platform 3-Actor Use Cases", () => {
  const adminPrincipal: BtcSessionPrincipal = {
    principalId: "1",
    displayName: "Quản trị viên",
    email: "admin@force.edu.vn",
    role: "admin",
  };
  const validToken = "b".repeat(64);

  it("sends unified OTP and rejects disabled accounts", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const store = {
      issueUserOtp: vi.fn().mockResolvedValue({
        status: "issued",
        principalId: "10",
        displayName: "Lan",
        isNew: true,
        role: "participant",
      }),
    } as unknown as PlatformStore;
    const res = await requestUnifiedOtp(store, { send }, { email: "lan@gmail.com" });
    expect(res).toEqual({ sent: true, isNew: true });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toBe("lan@gmail.com");

    const disabledStore = {
      issueUserOtp: vi.fn().mockResolvedValue({ status: "disabled" }),
    } as unknown as PlatformStore;
    await expect(requestUnifiedOtp(disabledStore, { send }, { email: "locked@gmail.com" })).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("requires rejection reason in adminReviewEvent and notifies club on approve", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const btcStore = { principal: vi.fn().mockResolvedValue(adminPrincipal) } as unknown as BtcExpansionStore;
    const platformStore = {
      reviewEvent: vi.fn().mockResolvedValue({
        eventCode: "tech-talk",
        name: "Tech Talk",
        approvalStatus: "approved",
        notifyEmail: "lead@club.edu.vn",
        followerEmails: [],
      }),
    } as unknown as PlatformStore;

    await expect(
      adminReviewEvent(platformStore, btcStore, { send }, validToken, "tech-talk", { decision: "reject", note: "   " }),
    ).rejects.toMatchObject({ code: "VALIDATION", status: 422 });

    const approved = await adminReviewEvent(platformStore, btcStore, { send }, validToken, "tech-talk", {
      decision: "approve",
      note: "OK",
    });
    expect(approved.approvalStatus).toBe("approved");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toBe("lead@club.edu.vn");
  });

  it("approves pending club and notifies creator via email", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const btcStore = { principal: vi.fn().mockResolvedValue(adminPrincipal) } as unknown as BtcExpansionStore;
    const platformStore = {
      reviewClub: vi.fn().mockResolvedValue({
        slug: "clb-ai",
        name: "CLB AI",
        status: "active",
        verified: false,
        notifyEmail: "founder@gmail.com",
      }),
    } as unknown as PlatformStore;

    const res = await adminReviewClub(platformStore, btcStore, { send }, validToken, "clb-ai", { action: "approve" });
    expect(res.status).toBe("active");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toBe("founder@gmail.com");
  });

  it("broadcasts event announcement to active registrants and logs audit", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const btcStore = {
      principal: vi.fn().mockResolvedValue(adminPrincipal),
      event: vi.fn().mockResolvedValue({
        eventCode: "force-dev",
        name: "Force Dev",
        startsAt: "2026-12-30T08:00:00Z",
        endsAt: "2026-12-30T10:00:00Z",
        timezone: "Asia/Ho_Chi_Minh",
        location: "Hội trường A",
        permissions: ["read", "edit_event"],
      }),
    } as unknown as BtcExpansionStore;
    const platformStore = {
      listEventActiveEmails: vi.fn().mockResolvedValue({
        eventName: "Force Dev",
        emails: ["a@gmail.com", "b@gmail.com"],
      }),
      logAudit: vi.fn().mockResolvedValue(undefined),
    } as unknown as PlatformStore;

    const res = await broadcastEventAnnouncement(platformStore, btcStore, { send }, validToken, "force-dev", {
      subject: "Nhắc lịch tham dự",
      body: "Hẹn gặp bạn lúc 8h sáng tại Hội trường A.",
    });
    expect(res).toEqual({ totalRecipients: 2, sentCount: 2, failedCount: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(platformStore.logAudit).toHaveBeenCalledTimes(1);
  });

  it("allows authenticated user to propose club and submit 1–5 star feedback", async () => {
    const userProfile = {
      id: "5",
      email: "sv@gmail.com",
      displayName: "Nguyễn An",
      role: "participant" as const,
      phone: "",
      studentId: "",
      faculty: "",
      createdAt: new Date().toISOString(),
      clubs: [],
    };
    const btcStore = { principal: vi.fn().mockResolvedValue(null) } as unknown as BtcExpansionStore;
    const platformStore = {
      getUserByToken: vi.fn().mockResolvedValue(userProfile),
      proposeClub: vi.fn().mockResolvedValue({ slug: "clb-ai-lab" }),
      logAudit: vi.fn().mockResolvedValue(undefined),
      saveFeedback: vi.fn().mockResolvedValue({ rating: 5, comment: "Rất hay" }),
    } as unknown as PlatformStore;

    const proposed = await submitClubProposal(platformStore, btcStore, validToken, null, {
      name: "CLB AI Lab",
      category: "Công nghệ",
      tagline: "Nghiên cứu AI ứng dụng",
    });
    expect(proposed.slug).toBe("clb-ai-lab");

    const fb = await submitUserFeedback(platformStore, btcStore, validToken, null, "force-dev", "42", {
      rating: 5,
      comment: "Rất hay",
    });
    expect(fb).toEqual({ rating: 5, comment: "Rất hay" });
  });
});

describe("Password Authentication & Reset via OTP", () => {
  it("hashes and verifies passwords with scrypt timing-safe check", () => {
    const h = hashPassword("matkhau123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("matkhau123", h)).toBe(true);
    expect(verifyPassword("sai-mat-khau", h)).toBe(false);
    expect(verifyPassword("matkhau123", null)).toBe(false);
    expect(verifyPassword("matkhau123", "invalid-format")).toBe(false);
  });

  it("registers with password and rejects duplicate email", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const profile = {
      id: "20",
      email: "moi@gmail.com",
      displayName: "Trần Bình",
      role: "participant" as const,
      phone: "",
      studentId: "",
      faculty: "",
      createdAt: new Date().toISOString(),
      clubs: [],
      hasPassword: true,
    };
    const okStore = {
      registerWithPassword: vi.fn().mockResolvedValue({ profile }),
    } as unknown as PlatformStore;
    const res = await registerWithPassword(
      okStore,
      { send },
      { displayName: "Trần Bình", email: "moi@gmail.com", password: "secret123", confirmPassword: "secret123" },
      null,
    );
    expect(res.profile.email).toBe("moi@gmail.com");
    expect(res.userToken.length).toBe(64);

    const dupStore = {
      registerWithPassword: vi.fn().mockResolvedValue("duplicate"),
    } as unknown as PlatformStore;
    await expect(
      registerWithPassword(
        dupStore,
        { send },
        { displayName: "Trần Bình", email: "moi@gmail.com", password: "secret123", confirmPassword: "secret123" },
        null,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION", status: 422 });
  });

  it("logs in with password and handles invalid, no_password, disabled accounts", async () => {
    const staffProfile = {
      id: "1",
      email: "admin@force.edu.vn",
      displayName: "Admin",
      role: "admin" as const,
      phone: "",
      studentId: "",
      faculty: "",
      createdAt: new Date().toISOString(),
      clubs: [],
      hasPassword: true,
    };
    const okStore = {
      loginWithPassword: vi.fn().mockResolvedValue({ status: "ok", profile: staffProfile, issueBtcCookie: true }),
    } as unknown as PlatformStore;
    const loggedIn = await loginWithPassword(
      okStore,
      { email: "admin@force.edu.vn", password: "secret123" },
      null,
      null,
    );
    expect(loggedIn.btcToken).not.toBeNull();
    expect(loggedIn.profile.role).toBe("admin");

    const invalidStore = {
      loginWithPassword: vi.fn().mockResolvedValue({ status: "invalid" }),
    } as unknown as PlatformStore;
    await expect(
      loginWithPassword(invalidStore, { email: "admin@force.edu.vn", password: "wrong" }, null, null),
    ).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });

    const noPwStore = {
      loginWithPassword: vi.fn().mockResolvedValue({ status: "no_password" }),
    } as unknown as PlatformStore;
    await expect(
      loginWithPassword(noPwStore, { email: "otp-only@gmail.com", password: "secret123" }, null, null),
    ).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });

    const disabledStore = {
      loginWithPassword: vi.fn().mockResolvedValue({ status: "disabled" }),
    } as unknown as PlatformStore;
    await expect(
      loginWithPassword(disabledStore, { email: "locked@gmail.com", password: "secret123" }, null, null),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("resets password via OTP and rejects invalid code", async () => {
    const profile = {
      id: "3",
      email: "sv@gmail.com",
      displayName: "Lan",
      role: "participant" as const,
      phone: "",
      studentId: "",
      faculty: "",
      createdAt: new Date().toISOString(),
      clubs: [],
      hasPassword: true,
    };
    const okStore = {
      resetPasswordWithOtp: vi.fn().mockResolvedValue({ profile, issueBtcCookie: false }),
    } as unknown as PlatformStore;
    const res = await resetPasswordWithOtp(
      okStore,
      { email: "sv@gmail.com", code: "123456", newPassword: "newpassword" },
      null,
      null,
    );
    expect(res.profile.email).toBe("sv@gmail.com");
    expect(res.btcToken).toBeNull();

    const badStore = {
      resetPasswordWithOtp: vi.fn().mockResolvedValue(null),
    } as unknown as PlatformStore;
    await expect(
      resetPasswordWithOtp(badStore, { email: "sv@gmail.com", code: "000000", newPassword: "newpassword" }, null, null),
    ).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
  });
});

describe("checkOwnerRequest Origin/Host validation", () => {
  const makeReq = (headers: Record<string, string>) =>
    new Request("http://127.0.0.1:3000/api/auth/login", { method: "POST", headers });

  it("allows same-origin loopback localhost and alternate port in local HTTP mode", () => {
    const original = process.env.APP_ORIGIN;
    try {
      process.env.APP_ORIGIN = "http://127.0.0.1:3000";
      expect(checkOwnerRequest(makeReq({ Host: "localhost:3000", Origin: "http://localhost:3000" }), true)).toBe(false);
      expect(checkOwnerRequest(makeReq({ Host: "127.0.0.1:3001", Origin: "http://127.0.0.1:3001" }), true)).toBe(false);
      expect(checkOwnerRequest(makeReq({ Host: "localhost:3000" }), false)).toBe(false);
    } finally {
      process.env.APP_ORIGIN = original;
    }
  });

  it("rejects mismatched origins, evil hosts, missing origin on mutation, cross-site, and non-loopback HTTP", () => {
    const original = process.env.APP_ORIGIN;
    try {
      process.env.APP_ORIGIN = "http://127.0.0.1:3000";
      const badCases: Record<string, string>[] = [
        { Host: "127.0.0.1:3000", Origin: "http://evil.test" },
        { Host: "127.0.0.1:3000", Origin: "" },
        { Host: "127.0.0.1:3000" },
        { Host: "evil.test", Origin: "http://evil.test" },
        { Host: "localhost:3000", Origin: "http://localhost:3000", "Sec-Fetch-Site": "cross-site" },
        { Host: "localhost:3000", Origin: "http://127.0.0.1:3000" },
      ];
      for (const headers of badCases) {
        expect(() => checkOwnerRequest(makeReq(headers), true)).toThrowError(/Yêu cầu không hợp lệ/);
      }

      process.env.APP_ORIGIN = "http://force.example.test";
      expect(() =>
        checkOwnerRequest(makeReq({ Host: "force.example.test", Origin: "http://force.example.test" }), true),
      ).toThrowError(/Yêu cầu không hợp lệ/);
    } finally {
      process.env.APP_ORIGIN = original;
    }
  });
});
