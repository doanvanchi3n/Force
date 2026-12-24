import { describe, expect, it, vi } from "vitest";
import {
  answerQuestion,
  askQuestion,
  issueCertificate,
  rankRecommendedEvents,
  removeDraftEvent,
  reportEvent,
  toggleFavorite,
  updateClubByRole,
  type EmsStore,
} from "../../src/application/ems";
import { createBtcEvent, requireBtcPrincipal, type BtcExpansionStore, type BtcSessionPrincipal } from "../../src/application/btc-access";
import { adminReviewClub, type PlatformStore } from "../../src/application/platform";
import { computeSummaryMetrics } from "../../src/domain/csv";
import { canAccessBtcPortal, canEditClubProfile, canManageClubEvents } from "../../src/domain/rbac";
import { avatarInitials, cleanDisplayName, shortDisplayName } from "../../src/ui/PosterUi";
import type { EventDto } from "../../src/contracts/registration";

const sampleUser = {
  id: "10",
  email: "sv@force.local",
  displayName: "Nguyễn An",
  role: "participant" as const,
  phone: "",
  studentId: "SV01",
  faculty: "CNTT",
  createdAt: "2026-12-01T00:00:00Z",
  clubs: [],
};

describe("EMS Multi-role RBAC", () => {
  it("allows participant with club access into BTC portal while blocking plain participant", async () => {
    expect(canAccessBtcPortal("participant", false)).toBe(false);
    expect(canAccessBtcPortal("participant", true)).toBe(true);
    expect(canEditClubProfile("participant", null)).toBe(false);
    expect(canEditClubProfile("participant", "staff")).toBe(false);
    expect(canEditClubProfile("participant", "lead")).toBe(true);
    expect(canEditClubProfile("organizer", "lead")).toBe(true);
    expect(canEditClubProfile("organizer", "coordinator")).toBe(false);
    expect(canManageClubEvents("member", "coordinator")).toBe(true);
    expect(canManageClubEvents("member", "staff")).toBe(false);

    const allowedStore = {
      principal: vi.fn().mockResolvedValue({
        principalId: "10",
        displayName: "An",
        email: "an@force.local",
        role: "participant",
        hasClubAccess: true,
      } satisfies BtcSessionPrincipal),
    } as unknown as BtcExpansionStore;
    const p = await requireBtcPrincipal(allowedStore, "a".repeat(64));
    expect(p.hasClubAccess).toBe(true);
  });
});

describe("EMS Analytics Metrics", () => {
  it("computes attendanceRate, cancelRate, and noShowRate accurately", () => {
    const m = computeSummaryMetrics({ registered: 2, checked: 6, cancelled: 2 });
    expect(m.total).toBe(10);
    expect(m.active).toBe(8);
    expect(m.attendanceRate).toBe(75);
    expect(m.noShowRate).toBe(25);
    expect(m.cancelRate).toBe(20);
  });
});

describe("EMS Recommendations & Core Use Cases", () => {
  it("ranks featured and interest-matched events higher", () => {
    const events: EventDto[] = [
      {
        id: "1",
        publicCode: "e1",
        name: "Tình nguyện",
        description: "desc",
        startsAt: "2027-02-01T00:00:00Z",
        endsAt: "2027-02-01T02:00:00Z",
        timezone: "Asia/Ho_Chi_Minh",
        location: "Sân A",
        acceptingRegistrations: true,
        category: "Tình nguyện",
        activeRegistrations: 5,
      },
      {
        id: "2",
        publicCode: "e2",
        name: "AI Workshop",
        description: "desc",
        startsAt: "2027-02-02T00:00:00Z",
        endsAt: "2027-02-02T02:00:00Z",
        timezone: "Asia/Ho_Chi_Minh",
        location: "Phòng B",
        acceptingRegistrations: true,
        category: "Workshop",
        featured: true,
        activeRegistrations: 15,
      },
    ];
    const ranked = rankRecommendedEvents(events, ["Workshop"], Date.parse("2027-01-01T00:00:00Z"));
    expect(ranked[0].publicCode).toBe("e2");
  });

  it("handles favorites, Q&A notifications, violation reports, certificates, and draft guards", async () => {
    const store = {
      toggleFavoriteEvent: vi.fn().mockResolvedValue({ favorited: true }),
      askEventQuestion: vi.fn().mockResolvedValue({
        item: { id: "1", authorName: "An", question: "Gửi xe ở đâu?", answer: null, answeredAt: null, createdAt: "2026-12-23T00:00:00Z" },
        clubLeadIds: ["2"],
      }),
      answerEventQuestion: vi.fn().mockResolvedValue({
        item: { id: "1", authorName: "An", question: "Gửi xe ở đâu?", answer: "Bãi B1", answeredAt: "2026-12-23T01:00:00Z", createdAt: "2026-12-23T00:00:00Z" },
        questionUserId: "10",
        eventName: "Force Dev",
      }),
      createNotification: vi.fn().mockResolvedValue(undefined),
      createEventReport: vi.fn().mockResolvedValue({ id: "5", eventName: "Force Dev" }),
      logAudit: vi.fn().mockResolvedValue(undefined),
      getOrIssueCertificate: vi.fn().mockResolvedValueOnce("not_checked").mockResolvedValueOnce({
        certificateCode: "CERT-ABCD1234",
        attendeeName: "Nguyễn An",
        eventName: "Force Dev",
        clubName: "CLB Kỹ năng",
        eventDate: "15 tháng 1, 2027",
        location: "C2.01",
        checkedAt: "15/01/2027",
      }),
      getManagedClub: vi.fn().mockResolvedValue(null),
      deleteDraftEvent: vi.fn().mockResolvedValueOnce("has_registrations").mockResolvedValueOnce({ name: "Bản nháp" }),
    } as unknown as EmsStore;

    expect(await toggleFavorite(store, "10", "force-dev")).toEqual({ favorited: true });
    await askQuestion(store, sampleUser, "force-dev", { question: "Gửi xe ở đâu?" });
    expect(store.createNotification).toHaveBeenCalledTimes(1);

    await answerQuestion(store, "2", "force-dev", { discussionId: "1", answer: "Bãi B1" });
    expect(store.createNotification).toHaveBeenCalledTimes(2);

    expect(await reportEvent(store, sampleUser, "force-dev", { reason: "Thông tin không chính xác" })).toEqual({ reported: true, id: "5" });

    await expect(issueCertificate(store, sampleUser, "force-dev", "99")).rejects.toMatchObject({ status: 409 });
    const cert = await issueCertificate(store, sampleUser, "force-dev", "99");
    expect(cert.certificateCode).toBe("CERT-ABCD1234");

    await expect(
      updateClubByRole(store, "10", "sv@force.local", "organizer", "clb-khac", { name: "CLB Khác" }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(removeDraftEvent(store, "1", "admin@force.local", "ev-1")).rejects.toMatchObject({ status: 409 });
    expect(await removeDraftEvent(store, "1", "admin@force.local", "ev-draft")).toEqual({ deleted: true });
  });

  it("cleans parenthesized role labels from display names and initials", () => {
    expect(cleanDisplayName("Lê Hoàng Nam (CTV)")).toBe("Lê Hoàng Nam");
    expect(shortDisplayName("Lê Hoàng Nam (CTV)")).toBe("Nam");
    expect(avatarInitials("Lê Hoàng Nam (CTV)")).toBe("HN");
    expect(shortDisplayName("Phạm Quốc Bảo (CLB AI)")).toBe("Bảo");
    expect(avatarInitials("Phạm Quốc Bảo (CLB AI)")).toBe("QB");
  });

  it("requires note when rejecting club proposal and notifies creator", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const btcStore = {
      principal: vi.fn().mockResolvedValue({
        principalId: "1",
        displayName: "Admin",
        email: "admin@force.local",
        role: "admin",
      }),
    } as unknown as BtcExpansionStore;
    const platformStore = {
      reviewClub: vi.fn().mockResolvedValue({
        slug: "clb-nhiep-anh",
        name: "CLB Nhiếp ảnh",
        status: "suspended",
        verified: false,
        notifyEmail: "sv@force.local",
      }),
    } as unknown as PlatformStore;

    await expect(
      adminReviewClub(platformStore, btcStore, { send }, "a".repeat(64), "clb-nhiep-anh", { action: "reject", note: "" }),
    ).rejects.toMatchObject({ code: "VALIDATION", status: 422 });

    const res = await adminReviewClub(platformStore, btcStore, { send }, "a".repeat(64), "clb-nhiep-anh", {
      action: "reject",
      note: "Thiếu kế hoạch hoạt động năm học.",
    });
    expect(res.status).toBe("suspended");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("allows multi-role participant with canCreateEvent to create event", async () => {
    const createEvent = vi.fn().mockResolvedValue("workshop-moi");
    const store = {
      principal: vi.fn().mockResolvedValue({
        principalId: "10",
        displayName: "Lan",
        email: "lan@force.local",
        role: "participant",
        hasClubAccess: true,
        canCreateEvent: true,
      } satisfies BtcSessionPrincipal),
      createEvent,
    } as unknown as BtcExpansionStore;

    const res = await createBtcEvent(store, "a".repeat(64), {
      name: "Workshop mới của CLB",
      description: "Mô tả chi tiết workshop thực hành.",
      startsAt: "2027-06-15T09:00",
      endsAt: "2027-06-15T11:00",
      location: "Phòng A1.01",
      acceptingRegistrations: true,
    });
    expect(res).toEqual({ eventCode: "workshop-moi" });
    expect(createEvent).toHaveBeenCalledTimes(1);
  });
});
