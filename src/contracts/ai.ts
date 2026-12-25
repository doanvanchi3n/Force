export type AiProvider = "gemini" | "grounded_fallback";

export type AiSourceRef = {
  eventCode: string;
  eventName: string;
  clubName?: string;
  href: string;
};

export type AiEventSummaryDto = {
  eventCode: string;
  eventName: string;
  overview: string;
  goals: string[];
  eligibility: string[];
  competitionHighlights: string[];
  keyDatesAndNotes: string[];
  preparation: string[];
  missingInfoNote: string | null;
  model: string;
  provider: AiProvider;
  cached: boolean;
  contentHash: string;
  generatedAt: string;
};

export type AiChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AiAssistantRequest = {
  question: string;
  eventCode?: string;
  history?: AiChatMessage[];
};

export type AiAssistantResponse = {
  answer: string;
  sources: AiSourceRef[];
  focusedEventCode: string | null;
  model: string;
  provider: AiProvider;
  missingDataNotice: boolean;
  generatedAt: string;
};
