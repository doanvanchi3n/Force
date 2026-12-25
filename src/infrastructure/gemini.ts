import type { AiChatMessage } from "../contracts/ai";

export type GeminiResult = {
  text: string;
  model: string;
};

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-flash-lite-latest";

function configuredModels(): string[] {
  const primary = (process.env.GEMINI_MODEL ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  return primary === FALLBACK_MODEL ? [primary] : [primary, FALLBACK_MODEL];
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

/**
 * Gọi Google Gemini REST API từ phía Server (không bao giờ lộ API Key ra client).
 * Sử dụng header `x-goog-api-key`, timeout ngắn và fallback model nếu gặp 404/503.
 */
export async function generateWithGemini(params: {
  systemInstruction: string;
  userPrompt: string;
  history?: AiChatMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: "application/json" | "text/plain";
}): Promise<GeminiResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const contents = [
    ...(params.history ?? []).slice(-6).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content.slice(0, 800) }],
    })),
    { role: "user", parts: [{ text: params.userPrompt }] },
  ];

  const payload = JSON.stringify({
    system_instruction: { parts: [{ text: params.systemInstruction }] },
    contents,
    generationConfig: {
      temperature: params.temperature ?? 0.25,
      maxOutputTokens: params.maxOutputTokens ?? 900,
      ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
    },
  });

  for (const model of configuredModels()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18_000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: payload,
          signal: controller.signal,
          cache: "no-store",
        },
      );

      if (!res.ok) {
        console.error(JSON.stringify({ service: "gemini", model, status: res.status }));
        if (res.status === 404 || res.status === 503) continue;
        return null;
      }

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts
        ?.map((p) => (typeof p.text === "string" ? p.text : ""))
        .join("")
        .trim();
      if (text) return { text, model };
    } catch (err) {
      const reason = err instanceof Error ? err.name : "unknown";
      console.error(JSON.stringify({ service: "gemini", model, error: reason }));
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
