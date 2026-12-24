"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { BtcRegistrationStatus } from "../contracts/btc-access";
import type { EventDto, EventFormat } from "../contracts/registration";
import { buildRegistrationUrl, encodeTicketQrPayload, generateQrMatrix } from "../domain/qr";
import { PendingLink as Link } from "./PendingLink";

export const COVERS = [
  "linear-gradient(135deg, #3B36F4 0%, #6D68FF 100%)",
  "linear-gradient(135deg, #FF6B35 0%, #FF9654 100%)",
  "linear-gradient(135deg, #FFC83D 0%, #FFE07D 100%)",
  "linear-gradient(135deg, #16855B 0%, #34D399 100%)",
  "linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)",
  "linear-gradient(135deg, #17151F 0%, #3E3954 100%)",
];

export const CATEGORY_ICONS: Record<string, string> = {
  "Hội thảo": "🎙️",
  Workshop: "🛠️",
  "Giao lưu": "🎉",
  "Cuộc thi": "🏆",
  "Tình nguyện": "🤝",
  "Thể thao": "⚽",
};

export const FORMAT_LABELS: Record<EventFormat, string> = {
  offline: "Trực tiếp",
  online: "Trực tuyến",
  hybrid: "Kết hợp",
};

export function PosterCover({
  tone = 0,
  category = "Hội thảo",
  size = "md",
}: {
  tone?: number;
  category?: string;
  size?: "sm" | "md" | "lg";
}) {
  const safeTone = Math.abs(tone) % COVERS.length;
  return (
    <div className={`poster-cover poster-cover-${size} tone-${safeTone}`} style={{ background: COVERS[safeTone] }} aria-hidden="true">
      <span className="poster-cover-sun" />
      <span className="poster-cover-icon">{CATEGORY_ICONS[category] ?? "📅"}</span>
      {size !== "sm" && <span className="poster-cover-notes">♪ ♫</span>}
    </div>
  );
}

export function PosterSticker({
  children,
  tone = "orange",
  rotate = -10,
  className = "",
}: {
  children: React.ReactNode;
  tone?: "orange" | "yellow" | "blue" | "pink";
  rotate?: number;
  className?: string;
}) {
  return (
    <span className={`poster-sticker ${tone} ${className}`} style={{ transform: `rotate(${rotate}deg)` }} aria-hidden="true">
      {children}
    </span>
  );
}

export function EventPhasePill({ event }: { event: Pick<EventDto, "startsAt" | "endsAt" | "published" | "cancelled"> }) {
  const [now] = useState(() => Date.now());
  if (event.cancelled) return <span className="badge danger">Đã hủy</span>;
  if (event.published === false) return <span className="badge warning">Bản nháp</span>;
  if (Date.parse(event.endsAt) < now) return <span className="badge neutral">Đã diễn ra</span>;
  if (Date.parse(event.startsAt) <= now) return <span className="badge success">Đang diễn ra</span>;
  return <span className="badge">Sắp diễn ra</span>;
}

const REG_STATUS_TEXT: Record<BtcRegistrationStatus, string> = {
  pending_approval: "Chờ duyệt",
  registered: "Đã đăng ký",
  waitlisted: "Hàng chờ",
  checked: "Đã tham dự",
  cancelled: "Đã hủy",
  rejected: "Từ chối",
};

export function RegistrationStatusBadge({ status }: { status: BtcRegistrationStatus }) {
  const cls =
    status === "checked"
      ? "success"
      : status === "cancelled" || status === "rejected"
        ? "danger"
        : status === "pending_approval" || status === "waitlisted"
          ? "warning"
          : "";
  return <span className={`badge ${cls}`}>{REG_STATUS_TEXT[status] ?? status}</span>;
}

export function QrCodeSvg({
  eventCode,
  displayCode,
  size = 152,
}: {
  eventCode: string;
  displayCode: string;
  size?: number;
}) {
  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(encodeTicketQrPayload(eventCode, displayCode));
    } catch {
      return null;
    }
  }, [eventCode, displayCode]);

  if (!matrix) return null;
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;
  return (
    <div className="qr-box">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        role="img"
        aria-label={`Mã QR check-in ${displayCode}`}
        shapeRendering="crispEdges"
      >
        <rect width={total} height={total} fill="#ffffff" />
        {matrix.map((row, r) =>
          row.map((dark, c) =>
            dark ? <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#17151F" /> : null,
          ),
        )}
      </svg>
      <span className="helper" style={{ margin: 0 }}>
        Quét mã QR hoặc đọc <strong>{displayCode}</strong> tại cửa
      </span>
    </div>
  );
}

const emptySubscribe = () => () => {};
const clientOriginSnapshot = () => (typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:3000");
const serverOriginSnapshot = () => "http://127.0.0.1:3000";

/** QR Poster thật (ISO/IEC 18004) mã hóa URL đầy đủ để quét bằng camera điện thoại mở thẳng form đăng ký. */
export function RegistrationQrPoster({
  eventCode,
  eventName,
  size = 188,
  allowCustomBase = false,
}: {
  eventCode: string;
  eventName: string;
  size?: number;
  allowCustomBase?: boolean;
}) {
  const configuredBase = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const detectedOrigin = useSyncExternalStore(emptySubscribe, clientOriginSnapshot, serverOriginSnapshot);
  const [customBase, setCustomBase] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const detectedIsLocal = /\/\/(127\.0\.0\.1|localhost)(:|\/|$)/i.test(detectedOrigin);
  const autoBase = detectedIsLocal ? (configuredBase || detectedOrigin) : detectedOrigin;
  const baseUrl = customBase ?? autoBase;

  const targetUrl = useMemo(() => buildRegistrationUrl(baseUrl, eventCode), [baseUrl, eventCode]);
  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(targetUrl);
    } catch {
      return null;
    }
  }, [targetUrl]);

  const isLocalhost = /\/\/(127\.0\.0\.1|localhost)(:|\/|$)/i.test(targetUrl);

  function downloadSvg() {
    if (!matrix) return;
    const n = matrix.length;
    const quiet = 3;
    const total = n + quiet * 2;
    const rects = matrix
      .flatMap((row, r) =>
        row.map((dark, c) => (dark ? `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#17151F"/>` : "")),
      )
      .join("");
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/>${rects}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-dang-ky-${eventCode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  if (!matrix) return null;
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;

  return (
    <div className="qr-poster-card">
      <div className="qr-poster-svg">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${total} ${total}`}
          role="img"
          aria-label={`Mã QR đăng ký sự kiện ${eventName}`}
          shapeRendering="crispEdges"
        >
          <rect width={total} height={total} fill="#ffffff" />
          {matrix.map((row, r) =>
            row.map((dark, c) =>
              dark ? <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#17151F" /> : null,
            ),
          )}
        </svg>
      </div>
      <p className="helper" style={{ margin: 0, wordBreak: "break-all" }}>
        Quét bằng camera điện thoại để mở form: <strong>{targetUrl}</strong>
      </p>
      {isLocalhost && (
        <p className="helper" style={{ margin: 0, color: "var(--warning)" }}>
          Mẹo quét bằng điện thoại: chạy <code>npm run dev:lan</code> rồi nhập IP mạng LAN (ví dụ{" "}
          <code>http://192.168.x.x:3000</code>) hoặc cấu hình <code>NEXT_PUBLIC_APP_URL</code>.
        </p>
      )}
      {allowCustomBase && (
        <div className="field" style={{ margin: "4px 0", textAlign: "left" }}>
          <label htmlFor={`qr-base-${eventCode}`} style={{ fontSize: ".75rem" }}>
            Địa chỉ máy chủ / IP LAN để điện thoại truy cập
          </label>
          <input
            id={`qr-base-${eventCode}`}
            type="url"
            value={baseUrl}
            onChange={(e) => setCustomBase(e.target.value)}
            placeholder="http://192.168.1.10:3000"
          />
        </div>
      )}
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
        <button type="button" className="button secondary sm" onClick={() => void copyUrl()}>
          {copied ? "✓ Đã sao chép link" : "Sao chép link"}
        </button>
        <button type="button" className="button secondary sm" onClick={downloadSvg}>
          Tải QR (.svg)
        </button>
      </div>
    </div>
  );
}

const STICKER_TEXTS = ["HẾT MÌNH", "VUI LÀ CHÍNH", "ĐI CÙNG NHAU", "NĂNG LƯỢNG"];
const STICKER_TONES = ["orange", "yellow", "pink", "blue"] as const;

export function TicketCard({ event, index = 0 }: { event: EventDto; index?: number }) {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const day = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", timeZone: event.timezone }).format(start);
  const weekday = new Intl.DateTimeFormat("vi-VN", { weekday: "short", timeZone: event.timezone }).format(start);
  const tStart = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: event.timezone }).format(start);
  const tEnd = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: event.timezone }).format(end);
  const href = `/events/${event.publicCode}`;
  const speaker = event.guests?.find((g) => g.role === "Diễn giả" && g.status !== "declined") ?? event.guests?.find((g) => g.status !== "declined");
  const active = event.activeRegistrations ?? 0;

  return (
    <article className="ticket-card" style={{ ["--tilt" as string]: `${index % 2 ? 1.5 : -1.5}deg` }}>
      <div className="ticket-photo">
        <PosterCover tone={event.coverTone ?? index} category={event.category ?? "Hội thảo"} size="md" />
      </div>
      <PosterSticker tone={STICKER_TONES[index % 4]} rotate={index % 2 ? 12 : -14} className="ticket-sticker">
        {STICKER_TEXTS[index % 4]}
      </PosterSticker>
      <div className="ticket-paper">
        <h3>
          <Link href={href}>{event.name}</Link>
        </h3>
        <dl className="ticket-rows">
          <div>
            <dt>Ngày</dt>
            <dd>
              {day} · {weekday}
            </dd>
          </div>
          <div>
            <dt>Giờ</dt>
            <dd>
              {tStart} – {tEnd}
            </dd>
          </div>
          <div>
            <dt>Địa điểm</dt>
            <dd>{event.location}</dd>
          </div>
          <div>
            <dt>{speaker?.role ?? "Thể loại"}</dt>
            <dd>{speaker ? speaker.name : (event.category ?? "Hội thảo")}</dd>
          </div>
          <div>
            <dt>Hình thức</dt>
            <dd>{FORMAT_LABELS[event.format ?? "offline"]}</dd>
          </div>
          <div>
            <dt>Đăng ký</dt>
            <dd>
              {event.acceptingRegistrations
                ? `Đang mở · ${active}${event.capacity ? `/${event.capacity}` : ""}`
                : "Đã ngừng nhận"}
            </dd>
          </div>
        </dl>
        <div className="ticket-brand" aria-hidden="true">
          FORCE
        </div>
        <Link className="button primary" href={href} tabIndex={-1} aria-hidden="true">
          {event.acceptingRegistrations ? "Đăng ký" : "Xem chi tiết"}
        </Link>
      </div>
    </article>
  );
}

export function cleanDisplayName(name: string) {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim() || name.trim();
}

export function shortDisplayName(name: string) {
  const cleaned = cleanDisplayName(name);
  return cleaned.split(/\s+/).slice(-1)[0] || "Bạn";
}

export function avatarInitials(name: string) {
  const cleaned = cleanDisplayName(name);
  return (
    (cleaned.match(/\p{L}+/gu) ?? [])
      .filter((part) => part !== "BTC")
      .slice(-2)
      .map((part) => [...part][0])
      .join("")
      .toUpperCase() || "FC"
  );
}
