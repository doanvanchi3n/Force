import type { AiEventSummaryDto } from "../contracts/ai";

type Entry = {
  value: AiEventSummaryDto;
  expiresAt: number;
};

const MAX_ENTRIES = 100;
const TTL_MS = 6 * 60 * 60 * 1_000; // 6 giờ

const cache = new Map<string, Entry>();

export function buildSummaryCacheKey(eventCode: string, contentHash: string): string {
  return `${eventCode}:${contentHash}`;
}

export function getCachedSummary(eventCode: string, contentHash: string, now = Date.now()): AiEventSummaryDto | null {
  const key = buildSummaryCacheKey(eventCode, contentHash);
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

export function setCachedSummary(summary: AiEventSummaryDto, now = Date.now()): void {
  const key = buildSummaryCacheKey(summary.eventCode, summary.contentHash);
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { value: summary, expiresAt: now + TTL_MS });
}

export function clearAiSummaryCache(): void {
  cache.clear();
}
