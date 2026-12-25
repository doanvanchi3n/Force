"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { AiAssistantResponse, AiSourceRef } from "../contracts/ai";
import { ArrowRightIcon, SendIcon, SparklesIcon, XIcon } from "./Icons";
import { PendingLink as Link } from "./PendingLink";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: AiSourceRef[];
  provider?: "gemini" | "grounded_fallback";
  missingDataNotice?: boolean;
};

function detectEventCode(pathname: string): string | null {
  const match = pathname.match(/^\/events\/([^/]+)/);
  if (!match) return null;
  const code = decodeURIComponent(match[1]);
  return code && code !== "register" ? code : null;
}

function renderFormattedText(text: string) {
  return text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={i} className="ai-msg-line">
        {parts.map((part, j) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={j}>{part.slice(2, -2)}</strong>
          ) : (
            <span key={j}>{part}</span>
          ),
        )}
      </span>
    );
  });
}

export function AiCampusAssistant() {
  const pathname = usePathname() ?? "/";
  const eventCode = useMemo(() => detectEventCode(pathname), [pathname]);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const seqRef = useRef(0);
  const nextId = (prefix: string) => `${prefix}-${++seqRef.current}`;

  const suggestions = useMemo(
    () =>
      eventCode
        ? [
            "Giải thích thể lệ và điều kiện tham gia dễ hiểu",
            "Tôi cần chuẩn bị gì trước khi tham dự sự kiện này?",
            "Thời hạn đăng ký và lưu ý quan trọng là gì?",
          ]
        : [
            "Sự kiện nào phù hợp với sinh viên thích công nghệ?",
            "Khác nhau giữa đăng ký cần duyệt và đăng ký trực tiếp?",
            "Khi tham gia cuộc thi trên Force cần lưu ý gì?",
          ],
    [eventCode],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, busy]);

  async function ask(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (question.length < 2 || busy) return;
    setError("");
    const userMsg: UiMessage = { id: nextId("u"), role: "user", content: question };
    const nextHistory = [...messages, userMsg].slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          eventCode: eventCode ?? undefined,
          history: nextHistory,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.message || "Chưa thể gửi câu hỏi tới Trợ lý AI. Hãy thử lại.");
        return;
      }
      const data = body.data as AiAssistantResponse;
      setMessages((prev) => [
        ...prev,
        {
          id: nextId("a"),
          role: "assistant",
          content: data.answer,
          sources: data.sources,
          provider: data.provider,
          missingDataNotice: data.missingDataNotice,
        },
      ]);
    } catch {
      setError("Mất kết nối tới máy chủ. Vui lòng thử lại sau ít giây.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ai-widget">
      {open && (
        <section className="ai-drawer" role="dialog" aria-modal="false" aria-label="Trợ lý AI Force">
          <header className="ai-drawer-head">
            <div className="ai-drawer-title">
              <span className="ai-drawer-icon" aria-hidden="true">
                <SparklesIcon size={16} />
              </span>
              <div>
                <strong>Trợ lý AI Force</strong>
                <small>
                  {eventCode ? `Ngữ cảnh: ${eventCode}` : "Hỏi đáp sự kiện & thể lệ (Gemini AI)"}
                </small>
              </div>
            </div>
            <button
              type="button"
              className="ai-close-btn"
              aria-label="Đóng Trợ lý AI"
              onClick={() => setOpen(false)}
            >
              <XIcon size={17} />
            </button>
          </header>

          <div className="ai-drawer-body" ref={listRef}>
            {messages.length === 0 ? (
              <div className="ai-welcome">
                <p>
                  Mình giải đáp ngữ nghĩa về nội dung sự kiện, thể lệ cuộc thi và điều kiện tham gia dựa trên{" "}
                  <strong>dữ liệu chính thức trên Force</strong>.
                </p>
                <div className="ai-suggestions">
                  {suggestions.map((s) => (
                    <button key={s} type="button" className="ai-chip-btn" onClick={() => void ask(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <article key={m.id} className={`ai-msg is-${m.role}`}>
                  <div className="ai-msg-bubble">{renderFormattedText(m.content)}</div>
                  {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                    <div className="ai-sources" aria-label="Nguồn tham chiếu">
                      {m.sources.map((src) => (
                        <Link
                          key={src.eventCode}
                          href={src.href}
                          className="ai-source-chip"
                          onClick={() => setOpen(false)}
                        >
                          {src.eventName} <ArrowRightIcon size={11} />
                        </Link>
                      ))}
                    </div>
                  )}
                  {m.role === "assistant" && m.provider === "grounded_fallback" && (
                    <small className="ai-fallback-note">Trích xuất cục bộ tạm thời (Gemini gián đoạn).</small>
                  )}
                </article>
              ))
            )}
            {busy && (
              <div className="ai-msg is-assistant">
                <div className="ai-msg-bubble is-typing">Đang phân tích dữ liệu chính thức…</div>
              </div>
            )}
            {error && <p className="ai-error">{error}</p>}
          </div>

          <form
            className="ai-drawer-form"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              maxLength={600}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về thể lệ, điều kiện, thuật ngữ…"
              aria-label="Câu hỏi cho Trợ lý AI"
              disabled={busy}
            />
            <button type="submit" className="ai-send-btn" aria-label="Gửi câu hỏi" disabled={busy || input.trim().length < 2}>
              <SendIcon size={16} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-fab"
        aria-expanded={open}
        aria-label={open ? "Ẩn Trợ lý AI Force" : "Mở Trợ lý AI Force"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <XIcon size={18} /> : <SparklesIcon size={18} />}
        <span>{open ? "Đóng AI" : "Trợ lý AI"}</span>
      </button>
    </div>
  );
}
