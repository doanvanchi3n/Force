import type { AiAssistantRequest, AiAssistantResponse, AiEventSummaryDto } from "../contracts/ai";
import type { ClubSummary, EventDto } from "../contracts/registration";
import {
  buildCampusContextText,
  buildEventContextText,
  buildGroundedFallbackAnswer,
  buildGroundedFallbackSummary,
  computeEventContentHash,
  parseGeminiSummaryJson,
  pickRelevantSources,
  sanitizeUserQuestion,
} from "../domain/ai-grounding";
import { AppError } from "../domain/registration";
import { getCachedSummary, setCachedSummary } from "../infrastructure/ai-cache";
import { generateWithGemini, type GeminiResult } from "../infrastructure/gemini";

export type AiDataStore = {
  getEvent(eventCode: string): Promise<EventDto | null>;
  listPublicEvents(): Promise<EventDto[]>;
  listClubs(): Promise<ClubSummary[]>;
};

export type GeminiCaller = (params: {
  systemInstruction: string;
  userPrompt: string;
  history?: AiAssistantRequest["history"];
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: "application/json" | "text/plain";
}) => Promise<GeminiResult | null>;

const SUMMARY_SYSTEM_PROMPT = `Bạn là trợ lý tóm tắt sự kiện chính thức của nền tảng Force (CLB sinh viên đại học).
Nguyên tắc bắt buộc:
- Chỉ sử dụng đúng dữ liệu trong phần NGỮ CẢNH SỰ KIỆN được cung cấp.
- Tuyệt đối KHÔNG tự bịa địa điểm, giờ giấc, giải thưởng, lệ phí, điểm rèn luyện hoặc điều kiện không có trong ngữ cảnh.
- Viết tiếng Việt rõ ràng, súc tích, thân thiện với sinh viên.
- Nếu thông tin nào thiếu trong ngữ cảnh (ví dụ chưa ghi rõ đối tượng hay vật dụng cần mang), hãy bỏ qua hoặc ghi ngắn gọn ở "missingInfoNote".
- Chỉ trả về DUY NHẤT một đối tượng JSON đúng schema sau (không giải thích thêm):
{
  "overview": "2-3 câu tóm tắt dễ hiểu",
  "goals": ["mục tiêu 1", "mục tiêu 2"],
  "eligibility": ["điều kiện tham gia / đối tượng"],
  "competitionHighlights": ["điểm chính thể lệ cuộc thi, vòng thi, tiêu chí chấm (mảng rỗng nếu không phải cuộc thi)"],
  "keyDatesAndNotes": ["mốc thời gian, hạn đăng ký/nộp bài, địa điểm, trạng thái mở/đóng"],
  "preparation": ["gợi ý ngắn gọn những gì sinh viên nên chuẩn bị dựa trên ngữ cảnh"],
  "missingInfoNote": "ghi chú nếu còn thông tin chưa được BTC công bố, hoặc chuỗi rỗng"
}`;

const ASSISTANT_SYSTEM_PROMPT = `Bạn là **Trợ lý AI Force** — trợ lý hội thoại chính thức giúp sinh viên đại học HIỂU rõ thông tin sự kiện, thể lệ cuộc thi, điều kiện tham gia và thuật ngữ chuyên môn trên nền tảng Force.
Quy tắc bắt buộc:
1. Chỉ dựa vào NGỮ CẢNH HỆ THỐNG do Backend cung cấp. Tuyệt đối KHÔNG bịa ngày giờ, lệ phí, giải thưởng, điểm rèn luyện, link phòng họp hay thông tin ngoài dữ liệu.
2. Nếu dữ liệu không đủ để trả lời chắc chắn, hãy nói thẳng: "Thông tin này chưa được Ban tổ chức công bố trong dữ liệu sự kiện hiện tại" và gợi ý sinh viên kiểm tra mục Hỏi đáp BTC hoặc liên hệ đơn vị tổ chức.
3. Bạn KHÔNG thực hiện đăng ký, hủy vé, check-in hay thay đổi dữ liệu thay người dùng — khi sinh viên hỏi cách làm, hãy hướng dẫn bấm đúng nút trên trang sự kiện hoặc mục Vé của tôi (/me).
4. Trình bày tiếng Việt ngắn gọn, rõ ràng, dùng gạch đầu dòng dễ đọc (tối đa ~180 từ). Không lộ dữ liệu nội bộ.`;

/**
 * AI-02: Tóm tắt sự kiện có cấu trúc từ dữ liệu chính thức + cache theo chữ ký nội dung (`contentHash`).
 */
export async function summarizeEventWithAi(
  store: AiDataStore,
  eventCode: string,
  options: { forceRefresh?: boolean; caller?: GeminiCaller } = {},
): Promise<AiEventSummaryDto> {
  const code = eventCode.trim();
  if (!code) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");

  const event = await store.getEvent(code);
  if (!event || !event.published || event.hiddenByAdmin) {
    throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  }

  const contentHash = computeEventContentHash(event);
  if (!options.forceRefresh) {
    const cached = getCachedSummary(event.publicCode, contentHash);
    if (cached) return { ...cached, cached: true };
  }

  const caller = options.caller ?? generateWithGemini;
  const context = buildEventContextText(event);
  const res = await caller({
    systemInstruction: SUMMARY_SYSTEM_PROMPT,
    userPrompt: `Hãy tóm tắt có cấu trúc sự kiện sau:\n\n${context}`,
    temperature: 0.15,
    maxOutputTokens: 900,
    responseMimeType: "application/json",
  });

  if (res) {
    const parsed = parseGeminiSummaryJson(res.text, event, contentHash, res.model);
    if (parsed) {
      setCachedSummary(parsed);
      return parsed;
    }
  }

  return buildGroundedFallbackSummary(event, contentHash);
}

/**
 * AI-01: Trợ lý hội thoại AI Campus Assistant — trả lời ngữ nghĩa từ dữ liệu sự kiện/CLB công khai do Backend cấp.
 */
export async function askCampusAssistant(
  store: AiDataStore,
  input: AiAssistantRequest,
  options: { caller?: GeminiCaller } = {},
): Promise<AiAssistantResponse> {
  const question = sanitizeUserQuestion(input.question);
  const requestedCode = typeof input.eventCode === "string" ? input.eventCode.trim() : "";

  const [events, clubs, focusedRaw] = await Promise.all([
    store.listPublicEvents(),
    store.listClubs(),
    requestedCode ? store.getEvent(requestedCode) : Promise.resolve(null),
  ]);

  const focusedEvent =
    focusedRaw && focusedRaw.published && !focusedRaw.hiddenByAdmin ? focusedRaw : null;

  const context = buildCampusContextText(events, clubs, focusedEvent);
  const history = Array.isArray(input.history)
    ? input.history
        .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .slice(-6)
    : [];

  const caller = options.caller ?? generateWithGemini;
  const res = await caller({
    systemInstruction: ASSISTANT_SYSTEM_PROMPT,
    userPrompt: `NGỮ CẢNH HỆ THỐNG:\n${context}\n\nCÂU HỎI CỦA SINH VIÊN:\n${question}`,
    history,
    temperature: 0.3,
    maxOutputTokens: 650,
    responseMimeType: "text/plain",
  });

  if (res?.text) {
    const missingDataNotice = /chưa được (ban tổ chức )?công bố|chưa có thông tin|không đủ thông tin/i.test(res.text);
    return {
      answer: res.text,
      sources: pickRelevantSources(res.text, events, focusedEvent),
      focusedEventCode: focusedEvent?.publicCode ?? null,
      model: res.model,
      provider: "gemini",
      missingDataNotice,
      generatedAt: new Date().toISOString(),
    };
  }

  const fb = buildGroundedFallbackAnswer(question, events, focusedEvent);
  return {
    answer: fb.answer,
    sources: fb.sources,
    focusedEventCode: focusedEvent?.publicCode ?? null,
    model: "local-grounded",
    provider: "grounded_fallback",
    missingDataNotice: fb.missingDataNotice,
    generatedAt: new Date().toISOString(),
  };
}
