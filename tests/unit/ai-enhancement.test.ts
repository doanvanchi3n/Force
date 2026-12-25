import { beforeEach, describe, expect, it, vi } from "vitest";
import { askCampusAssistant, summarizeEventWithAi, type AiDataStore } from "../../src/application/ai";
import type { ClubSummary, EventDto } from "../../src/contracts/registration";
import {
  buildEventContextText,
  computeEventContentHash,
  parseGeminiSummaryJson,
  sanitizeUserQuestion,
} from "../../src/domain/ai-grounding";
import { clearAiSummaryCache } from "../../src/infrastructure/ai-cache";

function sampleEvent(overrides: Partial<EventDto> = {}): EventDto {
  return {
    id: "evt-1",
    publicCode: "vku-hackathon-2026",
    name: "VKU Hackathon 2026: Smart Campus",
    summary: "Cuộc thi lập trình 36 giờ cho sinh viên.",
    description: "Các đội xây dựng sản phẩm công nghệ giải quyết bài toán khuôn viên thông minh.",
    category: "Cuộc thi",
    format: "hybrid",
    startsAt: "2026-12-23T01:00:00.000Z",
    endsAt: "2026-12-25T10:00:00.000Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "Hội trường Khu K",
    address: "470 Trần Đại Nghĩa, Đà Nẵng",
    onlineUrl: "https://meet.secret-example.internal/room-123",
    audience: "Sinh viên mọi khóa",
    capacity: 20,
    acceptingRegistrations: true,
    published: true,
    cancelled: false,
    clubName: "Câu lạc bộ Lập trình VKU",
    clubSlug: "clb-lap-trinh-vic",
    clubVerified: true,
    policyTitle: "Thể lệ Hackathon 2026",
    policyContent: "Mỗi đội gồm 2 đến 4 sinh viên. Nộp mã nguồn GitHub và video demo trước 15h ngày 25/12.",
    teamMode: true,
    teamMin: 2,
    teamMax: 4,
    competitionConfig: {
      enabled: true,
      participationMode: "team",
      executionMode: "submission",
      resultMode: "score",
      submissionEnabled: true,
      submissionDeadline: "2026-12-25T08:00:00.000Z",
      submissionBrief: "Sản phẩm web/mobile chạy được kèm repo GitHub.",
      useJudges: true,
      criteria: [{ id: "c1", name: "Tính sáng tạo", maxScore: 40 }],
      multiRound: false,
      resultsPublished: false,
    },
    ...overrides,
  };
}

const sampleClub: ClubSummary = {
  id: "1",
  slug: "clb-lap-trinh-vic",
  name: "Câu lạc bộ Lập trình VKU",
  shortName: "VIC",
  tagline: "Lập trình & thuật toán",
  description: "CLB công nghệ.",
  category: "Công nghệ",
  coverTone: 0,
  contactEmail: "vic@force.local",
  eventCount: 1,
  followerCount: 15,
  status: "active",
  verified: true,
};

function makeStore(event: EventDto | null): AiDataStore {
  return {
    getEvent: async () => event,
    listPublicEvents: async () => (event ? [event] : []),
    listClubs: async () => [sampleClub],
  };
}

describe("AI-01 & AI-02 grounding and application logic", () => {
  beforeEach(() => {
    clearAiSummaryCache();
  });

  it("changes contentHash when BTC updates policy or schedule", () => {
    const base = sampleEvent();
    const h1 = computeEventContentHash(base);
    const h2 = computeEventContentHash(sampleEvent({ policyContent: "Cập nhật: mỗi đội tối đa 5 người." }));
    const h3 = computeEventContentHash(sampleEvent({ startsAt: "2026-12-24T01:00:00.000Z" }));
    expect(h1).toHaveLength(16);
    expect(h2).not.toBe(h1);
    expect(h3).not.toBe(h1);
  });

  it("never leaks secret onlineUrl into AI context", () => {
    const ctx = buildEventContextText(sampleEvent());
    expect(ctx).not.toContain("meet.secret-example.internal");
    expect(ctx).toContain("Thể lệ Hackathon 2026");
    expect(ctx).toContain("Tính sáng tạo");
  });

  it("validates user question length and strips control chars", () => {
    expect(sanitizeUserQuestion("  Thể lệ\u0000 thế nào?  ")).toBe("Thể lệ thế nào?");
    expect(() => sanitizeUserQuestion("a")).toThrow();
    expect(() => sanitizeUserQuestion("x".repeat(601))).toThrow();
  });

  it("parses fenced JSON response from Gemini cleanly", () => {
    const raw = "```json\n{\"overview\":\"Tóm tắt ngắn\",\"goals\":[\"Học hỏi\"],\"eligibility\":[\"SV\"],\"competitionHighlights\":[\"2-4 người\"],\"keyDatesAndNotes\":[\"23/12\"],\"preparation\":[\"Laptop\"],\"missingInfoNote\":\"\"}\n```";
    const parsed = parseGeminiSummaryJson(raw, sampleEvent(), "abc123", "gemini-3.5-flash-lite");
    expect(parsed?.provider).toBe("gemini");
    expect(parsed?.overview).toBe("Tóm tắt ngắn");
    expect(parsed?.competitionHighlights).toEqual(["2-4 người"]);
    expect(parsed?.missingInfoNote).toBeNull();
  });

  it("caches AI-02 summaries by contentHash and invalidates on update or forceRefresh", async () => {
    const caller = vi.fn().mockResolvedValue({
      text: JSON.stringify({
        overview: "Cuộc thi lập trình 36 giờ.",
        goals: ["Giải quyết bài toán khuôn viên"],
        eligibility: ["Sinh viên mọi khóa"],
        competitionHighlights: ["Đội 2-4 người"],
        keyDatesAndNotes: ["Hạn nộp 25/12"],
        preparation: ["Laptop, GitHub"],
        missingInfoNote: "",
      }),
      model: "gemini-3.5-flash-lite",
    });

    const store = makeStore(sampleEvent());
    const first = await summarizeEventWithAi(store, "vku-hackathon-2026", { caller });
    const second = await summarizeEventWithAi(store, "vku-hackathon-2026", { caller });
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(caller).toHaveBeenCalledTimes(1);

    await summarizeEventWithAi(store, "vku-hackathon-2026", { caller, forceRefresh: true });
    expect(caller).toHaveBeenCalledTimes(2);

    const updatedStore = makeStore(sampleEvent({ policyContent: "Cập nhật thể lệ mới." }));
    const third = await summarizeEventWithAi(updatedStore, "vku-hackathon-2026", { caller });
    expect(third.cached).toBe(false);
    expect(caller).toHaveBeenCalledTimes(3);
  });

  it("returns honest grounded fallback when Gemini is unavailable", async () => {
    const caller = vi.fn().mockResolvedValue(null);
    const res = await summarizeEventWithAi(makeStore(sampleEvent()), "vku-hackathon-2026", { caller });
    expect(res.provider).toBe("grounded_fallback");
    expect(res.model).toBe("local-grounded");
    expect(res.overview.length).toBeGreaterThan(10);
  });

  it("returns grounded answer with event source refs for AI-01 assistant", async () => {
    const caller = vi.fn().mockResolvedValue({
      text: "Đội thi gồm 2–4 sinh viên và cần nộp repo GitHub kèm video demo cho VKU Hackathon 2026.",
      model: "gemini-3.5-flash-lite",
    });
    const res = await askCampusAssistant(
      makeStore(sampleEvent()),
      { question: "Thể lệ đội thi ra sao?", eventCode: "vku-hackathon-2026" },
      { caller },
    );
    expect(res.provider).toBe("gemini");
    expect(res.sources[0]?.eventCode).toBe("vku-hackathon-2026");
    expect(res.missingDataNotice).toBe(false);
  });
});
