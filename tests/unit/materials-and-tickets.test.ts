import { describe, expect, it } from "vitest";
import {
  buildEventUpdatedEmail,
  buildPendingReceiptEmail,
  buildTicketEmail,
  checkResendTicketCooldown,
  clearResendTicketCooldown,
  isTicketValidStatus,
} from "../../src/application/tickets";
import {
  canPreviewMaterial,
  evaluateMaterialAccess,
  MAX_MATERIAL_FILE_BYTES,
  parseMaterialMeta,
  sanitizeFileName,
  validateUploadedFile,
} from "../../src/domain/materials";

describe("Event materials domain & access control", () => {
  const eventTimes = {
    startsAt: "2026-12-25T10:00:00.000Z",
    endsAt: "2026-12-25T12:00:00.000Z",
  };
  const beforeMs = Date.parse("2026-12-25T08:00:00.000Z");
  const duringMs = Date.parse("2026-12-25T10:30:00.000Z");
  const afterMs = Date.parse("2026-12-25T13:00:00.000Z");

  it("enforces release timing before/during/after event", () => {
    const duringMat = { published: true, hiddenByAdmin: false, accessLevel: "public" as const, releaseTiming: "during" as const };
    expect(evaluateMaterialAccess(duringMat, eventTimes, { isManager: false, registrationStatus: null }, beforeMs).allowed).toBe(false);
    expect(evaluateMaterialAccess(duringMat, eventTimes, { isManager: false, registrationStatus: null }, duringMs).allowed).toBe(true);

    const afterMat = { published: true, hiddenByAdmin: false, accessLevel: "public" as const, releaseTiming: "after" as const };
    expect(evaluateMaterialAccess(afterMat, eventTimes, { isManager: false, registrationStatus: null }, duringMs).allowed).toBe(false);
    expect(evaluateMaterialAccess(afterMat, eventTimes, { isManager: false, registrationStatus: null }, afterMs).allowed).toBe(true);
  });

  it("enforces access_level matrix and revokes access when cancelled", () => {
    const regMat = { published: true, hiddenByAdmin: false, accessLevel: "registered" as const, releaseTiming: "before" as const };
    expect(evaluateMaterialAccess(regMat, eventTimes, { isManager: false, registrationStatus: null }, beforeMs).allowed).toBe(false);
    expect(evaluateMaterialAccess(regMat, eventTimes, { isManager: false, registrationStatus: "pending_approval" }, beforeMs).allowed).toBe(false);
    expect(evaluateMaterialAccess(regMat, eventTimes, { isManager: false, registrationStatus: "waitlisted" }, beforeMs).allowed).toBe(false);
    expect(evaluateMaterialAccess(regMat, eventTimes, { isManager: false, registrationStatus: "registered" }, beforeMs).allowed).toBe(true);
    expect(evaluateMaterialAccess(regMat, eventTimes, { isManager: false, registrationStatus: "checked" }, afterMs).allowed).toBe(true);

    const cancelled = evaluateMaterialAccess(regMat, eventTimes, { isManager: false, registrationStatus: "cancelled" }, afterMs);
    expect(cancelled.allowed).toBe(false);
    expect(cancelled.reason).toContain("hủy");

    const checkedMat = { published: true, hiddenByAdmin: false, accessLevel: "checked_in" as const, releaseTiming: "before" as const };
    expect(evaluateMaterialAccess(checkedMat, eventTimes, { isManager: false, registrationStatus: "registered" }, duringMs).allowed).toBe(false);
    expect(evaluateMaterialAccess(checkedMat, eventTimes, { isManager: false, registrationStatus: "checked" }, duringMs).allowed).toBe(true);
  });

  it("allows event managers to view unpublished/locked items while blocking participants from hidden items", () => {
    const hidden = { published: true, hiddenByAdmin: true, accessLevel: "public" as const, releaseTiming: "before" as const };
    expect(evaluateMaterialAccess(hidden, eventTimes, { isManager: false, registrationStatus: "checked" }, afterMs).allowed).toBe(false);
    expect(evaluateMaterialAccess(hidden, eventTimes, { isManager: true, registrationStatus: null }, beforeMs).allowed).toBe(true);
  });

  it("validates uploaded files by extension, size, and magic bytes", () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    const okPdf = validateUploadedFile("../slide buoi 1.pdf", "application/pdf", pdfBytes.byteLength, pdfBytes);
    expect(okPdf.ext).toBe("pdf");
    expect(okPdf.safeName).toBe("slide buoi 1.pdf");

    expect(() => validateUploadedFile("evil.exe", "application/octet-stream", 128, pdfBytes)).toThrow();
    expect(() => validateUploadedFile("fake.pdf", "application/pdf", 128, new Uint8Array([0x00, 0x01, 0x02, 0x03]))).toThrow();
    expect(() => validateUploadedFile("big.pdf", "application/pdf", MAX_MATERIAL_FILE_BYTES + 1, pdfBytes)).toThrow();
    expect(() => validateUploadedFile("empty.pdf", "application/pdf", 0, pdfBytes)).toThrow();
    expect(sanitizeFileName("../../a/b:c?.pdf")).toBe("b_c_.pdf");
  });

  it("parses material metadata and rejects unsafe URLs", () => {
    const link = parseMaterialMeta({
      title: "Slide Workshop",
      description: "Bản PDF",
      category: "slide",
      sourceType: "link",
      externalUrl: "https://example.com/slides.pdf",
      accessLevel: "registered",
      releaseTiming: "after",
    });
    expect(link.title).toBe("Slide Workshop");
    expect(link.accessLevel).toBe("registered");
    expect(() =>
      parseMaterialMeta({ title: "Bad", sourceType: "link", externalUrl: "javascript:alert(1)" }),
    ).toThrow();
    expect(canPreviewMaterial("file", "application/pdf")).toBe(true);
    expect(canPreviewMaterial("file", "image/png")).toBe(true);
    expect(canPreviewMaterial("file", "text/plain; charset=utf-8")).toBe(true);
    expect(canPreviewMaterial("file", "application/zip")).toBe(false);
    expect(canPreviewMaterial("link", "application/pdf")).toBe(false);
  });
});

describe("E-ticket lifecycle & email builders", () => {
  it("validates ticket active status correctly", () => {
    expect(isTicketValidStatus("registered")).toBe(true);
    expect(isTicketValidStatus("checked")).toBe(true);
    expect(isTicketValidStatus("pending_approval")).toBe(false);
    expect(isTicketValidStatus("waitlisted")).toBe(false);
    expect(isTicketValidStatus("cancelled")).toBe(false);
    expect(isTicketValidStatus("rejected")).toBe(false);
  });

  it("builds ticket email under organizer name with all required fields", () => {
    const mail = buildTicketEmail({
      eventCode: "force-dev",
      eventName: "Workshop Kỹ năng Thuyết trình",
      organizerName: "CLB Kỹ năng Sinh viên",
      attendeeName: "Nguyễn Minh An",
      displayCode: "FORCE-012",
      status: "registered",
      startsAt: "2026-12-30T02:00:00.000Z",
      endsAt: "2026-12-30T04:00:00.000Z",
      location: "Hội trường A",
      appUrl: "http://127.0.0.1:3000",
    });
    expect(mail.subject).toContain("CLB Kỹ năng Sinh viên");
    expect(mail.subject).toContain("FORCE-012");
    expect(mail.html).toContain("Nguyễn Minh An");
    expect(mail.html).toContain("Hội trường A");
    expect(mail.text).toContain("FORCE-012");
  });

  it("builds pending receipt email without issuing active ticket QR language", () => {
    const mail = buildPendingReceiptEmail({
      eventName: "Hackathon AI",
      organizerName: "CLB Công nghệ & AI",
      attendeeName: "Trần Bảo",
      displayCode: "FORCE-099",
      status: "pending_approval",
      location: "Phòng B2",
      startsAt: "2026-12-30T02:00:00.000Z",
      endsAt: "2026-12-30T04:00:00.000Z",
    });
    expect(mail.subject).toContain("Đã tiếp nhận đăng ký");
    expect(mail.html).toContain("chờ Ban tổ chức phê duyệt");
  });

  it("builds event updated notification email and enforces resend cooldown", () => {
    const mail = buildEventUpdatedEmail({
      eventCode: "force-dev",
      eventName: "Workshop Kỹ năng",
      organizerName: "CLB Kỹ năng",
      displayCode: "FORCE-012",
      startsAt: "2027-01-05T02:00:00.000Z",
      endsAt: "2027-01-05T04:00:00.000Z",
      location: "Phòng mới C3.02",
    });
    expect(mail.html).toContain("Phòng mới C3.02");
    expect(mail.html).toContain("FORCE-012");

    const key = "test-user:reg-1";
    clearResendTicketCooldown(key);
    expect(checkResendTicketCooldown(key, 1000)).toBe(0);
    expect(checkResendTicketCooldown(key, 20_000)).toBeGreaterThan(0);
    expect(checkResendTicketCooldown(key, 65_000)).toBe(0);
    clearResendTicketCooldown(key);
  });
});
