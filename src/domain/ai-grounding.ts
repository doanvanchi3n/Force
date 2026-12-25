import { createHash } from "node:crypto";
import type { AiEventSummaryDto, AiSourceRef } from "../contracts/ai";
import type { ClubSummary, EventDto } from "../contracts/registration";
import { AppError } from "./registration";

const FORMAT_VI: Record<string, string> = {
  offline: "Trực tiếp",
  online: "Trực tuyến",
  hybrid: "Kết hợp (trực tiếp + trực tuyến)",
};

function fmtDateVi(iso: string | null | undefined, tz = "Asia/Ho_Chi_Minh"): string {
  if (!iso) return "Chưa công bố";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: tz,
  }).format(d);
}

function clip(text: string | null | undefined, max = 1400): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

/**
 * Chữ ký nội dung sự kiện phục vụ cache AI-02:
 * tự động làm mới bản tóm tắt khi BTC cập nhật tiêu đề, mô tả, thể lệ, lịch trình hoặc thông tin cuộc thi.
 */
export function computeEventContentHash(event: EventDto): string {
  const payload = {
    name: event.name,
    summary: event.summary ?? "",
    description: event.description,
    audience: event.audience ?? "",
    category: event.category ?? "",
    format: event.format ?? "offline",
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: event.location,
    address: event.address ?? "",
    capacity: event.capacity ?? null,
    acceptingRegistrations: event.acceptingRegistrations,
    requireApproval: Boolean(event.requireApproval),
    waitlistEnabled: Boolean(event.waitlistEnabled),
    registrationDeadline: event.registrationDeadline ?? null,
    policyTitle: event.policyTitle ?? "",
    policyContent: event.policyContent ?? "",
    teamMode: Boolean(event.teamMode),
    teamMin: event.teamMin ?? null,
    teamMax: event.teamMax ?? null,
    agenda: (event.agenda ?? []).map((a) => ({ s: a.start, e: a.end, t: a.title, n: a.note ?? "" })),
    guests: (event.guests ?? [])
      .filter((g) => g.status !== "declined")
      .map((g) => ({ n: g.name, r: g.role, o: g.org ?? "" })),
    materials: (event.materials ?? []).map((m) => ({ t: m.title })),
    competitionConfig: event.competitionConfig
      ? {
          enabled: event.competitionConfig.enabled,
          participationMode: event.competitionConfig.participationMode,
          executionMode: event.competitionConfig.executionMode,
          resultMode: event.competitionConfig.resultMode,
          submissionDeadline: event.competitionConfig.submissionDeadline ?? null,
          submissionBrief: event.competitionConfig.submissionBrief ?? "",
          submissionInstructions: event.competitionConfig.submissionInstructions ?? "",
          criteria: (event.competitionConfig.criteria ?? []).map((c) => ({ n: c.name, m: c.maxScore })),
          rounds: (event.competitionConfig.rounds ?? []).map((r) => ({ n: r.name, d: r.description ?? "" })),
        }
      : null,
  };
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16);
}

/**
 * Xây dựng ngữ cảnh chính thức cho một sự kiện.
 * Tuyệt đối KHÔNG đưa `onlineUrl` hay bất kỳ PII/email sinh viên nào vào ngữ cảnh gửi AI.
 */
export function buildEventContextText(event: EventDto): string {
  const tz = event.timezone || "Asia/Ho_Chi_Minh";
  const lines: string[] = [
    `[SỰ KIỆN: ${event.publicCode}]`,
    `Tên: ${event.name}`,
    `Đơn vị tổ chức: ${event.clubName || event.organizerName || "CLB sinh viên"}${event.clubVerified ? " (Đã xác minh)" : ""}`,
    `Thể loại: ${event.category ?? "Hội thảo"} | Hình thức: ${FORMAT_VI[event.format ?? "offline"] ?? event.format}`,
    `Thời gian: ${fmtDateVi(event.startsAt, tz)} đến ${fmtDateVi(event.endsAt, tz)} (${tz})`,
    `Địa điểm: ${event.location}${event.address ? ` — ${event.address}` : ""}`,
    `Trạng thái nhận đăng ký: ${event.cancelled ? "Đã hủy sự kiện" : event.acceptingRegistrations ? "Đang mở nhận đăng ký" : "Đã ngừng nhận đăng ký"}`,
  ];

  if (event.capacity != null) {
    lines.push(`Sức chứa: ${event.capacity} chỗ (đã ghi nhận hiện tại: ${event.activeRegistrations ?? 0})`);
  }
  if (event.registrationDeadline) {
    lines.push(`Hạn đăng ký: ${fmtDateVi(event.registrationDeadline, tz)}`);
  }
  if (event.requireApproval) lines.push("Chế độ đăng ký: Cần Ban tổ chức duyệt hồ sơ.");
  if (event.waitlistEnabled) lines.push("Hàng chờ: Có bật danh sách chờ tự động khi hết chỗ.");
  if (event.teamMode) lines.push(`Thi/đăng ký theo đội: ${event.teamMin ?? 2}–${event.teamMax ?? 5} thành viên.`);
  if (event.certificateEnabled) lines.push("Chứng nhận điện tử: Có phát hành sau khi xác nhận tham dự.");
  if (event.audience) lines.push(`Đối tượng tham gia: ${clip(event.audience, 300)}`);
  if (event.summary) lines.push(`Tóm lược: ${clip(event.summary, 400)}`);
  if (event.description) lines.push(`Mô tả chi tiết: ${clip(event.description, 1500)}`);

  const guests = (event.guests ?? []).filter((g) => g.status !== "declined");
  if (guests.length) {
    lines.push(
      `Diễn giả/Khách mời: ${guests
        .slice(0, 8)
        .map((g) => `${g.name} (${g.role}${g.org ? ` - ${g.org}` : ""})`)
        .join("; ")}`,
    );
  }

  if (event.agenda?.length) {
    lines.push(
      `Lịch trình: ${event.agenda
        .slice(0, 12)
        .map((a) => `${a.start}–${a.end}: ${a.title}${a.note ? ` (${clip(a.note, 80)})` : ""}`)
        .join(" | ")}`,
    );
  }

  if (event.policyTitle || event.policyContent) {
    lines.push(`Thể lệ/Chính sách (${event.policyTitle || "Quy định chung"}): ${clip(event.policyContent, 2000)}`);
  }

  if (event.competitionConfig?.enabled) {
    const c = event.competitionConfig;
    lines.push(
      `Cấu hình cuộc thi: tham gia=${c.participationMode}, thực hiện=${c.executionMode}, chấm kết quả=${c.resultMode}, nộp bài=${c.submissionEnabled ? "có" : "không"}`,
    );
    if (c.submissionDeadline) lines.push(`Hạn nộp bài thi: ${fmtDateVi(c.submissionDeadline, tz)}`);
    if (c.submissionBrief) lines.push(`Yêu cầu bài nộp: ${clip(c.submissionBrief, 600)}`);
    if (c.submissionInstructions) lines.push(`Hướng dẫn nộp bài: ${clip(c.submissionInstructions, 600)}`);
    if (c.criteria?.length) {
      lines.push(`Tiêu chí chấm: ${c.criteria.map((x) => `${x.name} (tối đa ${x.maxScore} điểm)`).join("; ")}`);
    }
    if (c.rounds?.length) {
      lines.push(`Các vòng thi: ${c.rounds.map((r) => `${r.name}${r.description ? ` (${clip(r.description, 80)})` : ""}`).join(" → ")}`);
    }
  }

  if (event.materials?.length) {
    lines.push(
      `Tài liệu công bố (chỉ liệt kê tên, không cấp đường dẫn bí mật): ${event.materials
        .slice(0, 10)
        .map((m) => m.title)
        .join("; ")}`,
    );
  }

  return lines.join("\n");
}

export function buildCampusContextText(
  events: EventDto[],
  clubs: ClubSummary[],
  focusedEvent?: EventDto | null,
): string {
  const parts: string[] = [];
  if (focusedEvent) {
    parts.push("=== SỰ KIỆN SINH VIÊN ĐANG XEM (ƯU TIÊN TRẢ LỜI) ===");
    parts.push(buildEventContextText(focusedEvent));
  }

  const others = events.filter((e) => e.publicCode !== focusedEvent?.publicCode).slice(0, 12);
  if (others.length) {
    parts.push("=== DANH SÁCH SỰ KIỆN CÔNG KHAI KHÁC TRÊN FORCE ===");
    for (const e of others) {
      const tz = e.timezone || "Asia/Ho_Chi_Minh";
      parts.push(
        `- [${e.publicCode}] ${e.name} | CLB: ${e.clubName || "CLB"} | Thể loại: ${e.category ?? "Hội thảo"} | ${FORMAT_VI[e.format ?? "offline"]} | ${fmtDateVi(e.startsAt, tz)} | ${e.location} | ĐK: ${e.acceptingRegistrations ? "Đang mở" : "Đã ngừng nhận"}${e.summary ? ` | Tóm lược: ${clip(e.summary, 140)}` : ""}`,
      );
    }
  }

  if (clubs.length) {
    parts.push("=== CÁC CÂU LẠC BỘ ĐANG HOẠT ĐỘNG ===");
    parts.push(
      clubs
        .slice(0, 22)
        .map((c) => `${c.name}${c.shortName ? ` (${c.shortName})` : ""} [${c.category}]`)
        .join("; "),
    );
  }

  return parts.join("\n\n");
}

export function sanitizeUserQuestion(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new AppError("VALIDATION", 422, "Câu hỏi không hợp lệ.");
  }
  const clean = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ").replace(/\s+/g, " ").trim();
  const len = Array.from(clean).length;
  if (len < 2) {
    throw new AppError("VALIDATION", 422, "Hãy nhập câu hỏi tối thiểu 2 ký tự.");
  }
  if (len > 600) {
    throw new AppError("VALIDATION", 422, "Câu hỏi tối đa 600 ký tự.");
  }
  return clean;
}

function asStringArray(value: unknown, limit = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.replace(/\s+/g, " ").trim() : ""))
    .filter(Boolean)
    .slice(0, limit);
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function parseGeminiSummaryJson(
  rawText: string,
  event: EventDto,
  contentHash: string,
  model: string,
): AiEventSummaryDto | null {
  const obj = extractJsonObject(rawText);
  if (!obj) return null;
  const overview = typeof obj.overview === "string" ? obj.overview.trim() : "";
  if (!overview) return null;

  return {
    eventCode: event.publicCode,
    eventName: event.name,
    overview,
    goals: asStringArray(obj.goals, 5),
    eligibility: asStringArray(obj.eligibility, 5),
    competitionHighlights: asStringArray(obj.competitionHighlights, 6),
    keyDatesAndNotes: asStringArray(obj.keyDatesAndNotes, 6),
    preparation: asStringArray(obj.preparation, 5),
    missingInfoNote:
      typeof obj.missingInfoNote === "string" && obj.missingInfoNote.trim()
        ? obj.missingInfoNote.trim()
        : null,
    model,
    provider: "gemini",
    cached: false,
    contentHash,
    generatedAt: new Date().toISOString(),
  };
}

export function pickRelevantSources(
  answer: string,
  events: EventDto[],
  focusedEvent?: EventDto | null,
): AiSourceRef[] {
  const refs: AiSourceRef[] = [];
  const seen = new Set<string>();
  const add = (e: EventDto) => {
    if (seen.has(e.publicCode) || refs.length >= 4) return;
    seen.add(e.publicCode);
    refs.push({
      eventCode: e.publicCode,
      eventName: e.name,
      clubName: e.clubName ?? undefined,
      href: `/events/${e.publicCode}`,
    });
  };
  if (focusedEvent) add(focusedEvent);

  const hay = answer.toLowerCase();
  for (const e of events) {
    if (hay.includes(e.publicCode.toLowerCase()) || hay.includes(e.name.toLowerCase().slice(0, 22))) {
      add(e);
    }
  }
  return refs;
}

export function buildGroundedFallbackSummary(event: EventDto, contentHash: string): AiEventSummaryDto {
  const tz = event.timezone || "Asia/Ho_Chi_Minh";
  const keyDates = [
    `Thời gian: ${fmtDateVi(event.startsAt, tz)} – ${fmtDateVi(event.endsAt, tz)}`,
    `Địa điểm: ${event.location}${event.address ? ` (${event.address})` : ""}`,
    `Trạng thái: ${event.acceptingRegistrations ? "Đang mở nhận đăng ký" : "Đã ngừng nhận đăng ký"}`,
  ];
  if (event.registrationDeadline) keyDates.push(`Hạn đăng ký: ${fmtDateVi(event.registrationDeadline, tz)}`);

  const eligibility = [
    event.audience ? `Đối tượng: ${event.audience}` : "Mở cho sinh viên quan tâm (chưa ghi giới hạn riêng).",
    event.requireApproval ? "Hồ sơ đăng ký cần Ban tổ chức phê duyệt." : "Ghi nhận trực tiếp khi còn chỗ.",
  ];
  if (event.teamMode) eligibility.push(`Tham gia theo đội (${event.teamMin ?? 2}–${event.teamMax ?? 5} người).`);

  const competitionHighlights: string[] = [];
  if (event.competitionConfig?.enabled) {
    if (event.competitionConfig.submissionBrief) competitionHighlights.push(clip(event.competitionConfig.submissionBrief, 220));
    if (event.competitionConfig.criteria?.length) {
      competitionHighlights.push(
        `Tiêu chí chấm: ${event.competitionConfig.criteria.map((c) => `${c.name} (${c.maxScore}đ)`).join(", ")}.`,
      );
    }
    if (event.competitionConfig.submissionDeadline) {
      competitionHighlights.push(`Hạn nộp bài: ${fmtDateVi(event.competitionConfig.submissionDeadline, tz)}.`);
    }
  } else if (event.policyContent) {
    competitionHighlights.push(clip(event.policyContent, 240));
  }

  return {
    eventCode: event.publicCode,
    eventName: event.name,
    overview: clip(event.summary || event.description, 320),
    goals: event.description ? [clip(event.description, 220)] : [],
    eligibility,
    competitionHighlights,
    keyDatesAndNotes: keyDates,
    preparation: ["Kiểm tra lại lịch trình, địa điểm và mang theo mã QR/mã biên nhận khi tham dự."],
    missingInfoNote:
      "Bản tổng hợp cục bộ tạm thời (dịch vụ Gemini AI chưa phản hồi). Vui lòng đọc kỹ thông tin chính thức bên dưới.",
    model: "local-grounded",
    provider: "grounded_fallback",
    cached: false,
    contentHash,
    generatedAt: new Date().toISOString(),
  };
}

export function buildGroundedFallbackAnswer(
  question: string,
  events: EventDto[],
  focusedEvent?: EventDto | null,
): { answer: string; sources: AiSourceRef[]; missingDataNotice: boolean } {
  if (focusedEvent) {
    const tz = focusedEvent.timezone || "Asia/Ho_Chi_Minh";
    const lines = [
      `Hiện tại Gemini AI tạm thời gián đoạn nên đây là thông tin trích trực tiếp từ dữ liệu chính thức của **${focusedEvent.name}**:`,
      `• Thời gian: ${fmtDateVi(focusedEvent.startsAt, tz)} – ${fmtDateVi(focusedEvent.endsAt, tz)}.`,
      `• Địa điểm: ${focusedEvent.location}.`,
      `• Trạng thái đăng ký: ${focusedEvent.acceptingRegistrations ? "Đang mở" : "Đã ngừng nhận đăng ký"}.`,
    ];
    if (focusedEvent.policyContent) lines.push(`• Thể lệ: ${clip(focusedEvent.policyContent, 260)}`);
    return {
      answer: lines.join("\n"),
      sources: [
        {
          eventCode: focusedEvent.publicCode,
          eventName: focusedEvent.name,
          clubName: focusedEvent.clubName ?? undefined,
          href: `/events/${focusedEvent.publicCode}`,
        },
      ],
      missingDataNotice: true,
    };
  }

  const q = question.toLowerCase();
  const matched = events.filter((e) => `${e.name} ${e.category ?? ""} ${e.clubName ?? ""}`.toLowerCase().includes(q)).slice(0, 3);
  if (matched.length) {
    return {
      answer: `Dịch vụ Gemini AI tạm thời chưa phản hồi. Các sự kiện liên quan trên hệ thống:\n${matched.map((e) => `• ${e.name} (${e.acceptingRegistrations ? "Đang mở ĐK" : "Đã đóng ĐK"})`).join("\n")}`,
      sources: matched.map((e) => ({
        eventCode: e.publicCode,
        eventName: e.name,
        clubName: e.clubName ?? undefined,
        href: `/events/${e.publicCode}`,
      })),
      missingDataNotice: true,
    };
  }

  return {
    answer:
      "Dịch vụ Gemini AI tạm thời chưa phản hồi và mình chưa tìm thấy mục phù hợp. Bạn có thể mở trực tiếp trang sự kiện để đọc chi tiết hoặc thử lại sau vài giây.",
    sources: [],
    missingDataNotice: true,
  };
}
