"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BtcRegistrationList, BtcRegistrationRow } from "../contracts/btc-access";
import { parseTicketQrPayload } from "../domain/qr";
import { useWorkspace } from "./BtcEvent";
import { Checking, FailureNotice, useBtcResource } from "./BtcSession";
import { ArrowLeftIcon, CameraIcon, CheckCircleIcon, MonitorIcon } from "./Icons";
import { PendingLink as Link } from "./PendingLink";
import { RegistrationStatusBadge } from "./PosterUi";

function isList(value: unknown): value is BtcRegistrationList {
  return !!value && typeof value === "object" && Array.isArray((value as BtcRegistrationList).registrations);
}

export function BtcCheckInView({ kiosk = false }: { kiosk?: boolean }) {
  const { event } = useWorkspace();
  const canCheckIn = event.permissions.includes("check_in");
  const canUndo = event.permissions.includes("undo_check_in");
  const sessions = event.sessions ?? [];

  const [query, setQuery] = useState("");
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [undoReason, setUndoReason] = useState("");
  const [undoing, setUndoing] = useState(false);

  // Camera QR Scanner via BarcodeDetector (hỗ trợ Chrome/Edge/Android hiện đại; có fallback nhập tay).
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const { data, failure, reload } = useBtcResource(
    `/api/btc/events/${encodeURIComponent(event.eventCode)}/registrations`,
    isList,
    { keepOnError: true },
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const rows = useMemo(() => data?.registrations ?? [], [data?.registrations]);
  const lookupRow = useCallback(
    (raw: string): { row: BtcRegistrationRow | null; wrongEvent: boolean } => {
      const parsed = parseTicketQrPayload(raw);
      if (parsed.eventCode && parsed.eventCode !== event.eventCode) {
        return { row: null, wrongEvent: true };
      }
      const needle = parsed.query.toLowerCase();
      if (!needle) return { row: null, wrongEvent: false };
      const found =
        rows.find(
          (r) =>
            r.displayCode.toLowerCase() === needle ||
            r.email.toLowerCase() === needle ||
            r.name.toLowerCase() === needle,
        ) ?? null;
      return { row: found, wrongEvent: false };
    },
    [rows, event.eventCode],
  );

  async function startCamera() {
    setCameraError("");
    if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
      setCameraError("Trình duyệt hiện tại chưa hỗ trợ BarcodeDetector. Dùng ô nhập mã/máy quét QR USB bên dưới.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const Detector = (window as unknown as { BarcodeDetector: new (opts: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
      const detector = new Detector({ formats: ["qr_code"] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0 && codes[0].rawValue) {
            const raw = codes[0].rawValue;
            setQuery(raw);
            const res = lookupRow(raw);
            if (res.wrongEvent) {
              setSelectedCode(null);
              setErrorMsg("Mã QR này thuộc một sự kiện khác, không thể check-in tại sự kiện hiện tại.");
            } else if (res.row) {
              setSelectedCode(res.row.displayCode);
            } else {
              setSelectedCode(null);
              setErrorMsg("Không tìm thấy hồ sơ khớp mã QR này trong sự kiện.");
            }
            stopCamera();
            return;
          }
        } catch {
          /* skip frame */
        }
        if (streamRef.current) requestAnimationFrame(() => void tick());
      };
      requestAnimationFrame(() => void tick());
    } catch {
      setCameraError("Không mở được camera. Kiểm tra quyền truy cập camera của trình duyệt.");
      stopCamera();
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    setErrorMsg("");
    const res = lookupRow(query);
    if (res.wrongEvent) {
      setSelectedCode(null);
      setErrorMsg("Mã QR này thuộc một sự kiện khác, không thể check-in tại đây.");
    } else if (!res.row) {
      setSelectedCode(null);
      setErrorMsg("Không tìm thấy hồ sơ khớp mã vé, QR hoặc email này trong sự kiện.");
    } else {
      setSelectedCode(res.row.displayCode);
    }
  }

  async function submitCheckIn(row: BtcRegistrationRow, mode: "check_in" | "check_out") {
    if (!row.registrationId || busy) return;
    setBusy(true);
    setNotice("");
    setErrorMsg("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: row.registrationId,
          expectedVersion: row.version ?? 1,
          requestKey: crypto.randomUUID(),
          sessionId: selectedSession || null,
          mode,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setErrorMsg(body?.message || "Chưa ghi nhận được.");
        await reload();
        return;
      }
      setNotice(
        mode === "check_out"
          ? `Đã ghi nhận check-out cho ${row.name} (${row.displayCode}).`
          : `Đã check-in thành công cho ${row.name} (${row.displayCode})!`,
      );
      setQuery("");
      await reload();
    } catch {
      setErrorMsg("Mất kết nối máy chủ. Bấm Đọc lại để kiểm tra trạng thái mới nhất.");
    } finally {
      setBusy(false);
    }
  }

  async function submitUndo(row: BtcRegistrationRow) {
    if (!row.registrationId || busy) return;
    if (!undoReason.trim()) {
      setErrorMsg("Nhập lý do hoàn tác (1–300 ký tự).");
      return;
    }
    setBusy(true);
    setNotice("");
    setErrorMsg("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/undo-check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: row.registrationId,
          expectedVersion: row.version ?? 1,
          requestKey: crypto.randomUUID(),
          reason: undoReason.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setErrorMsg(body?.fieldErrors?.reason || body?.message || "Không hoàn tác được.");
        return;
      }
      setNotice(`Đã hoàn tác check-in của ${row.displayCode}.`);
      setUndoing(false);
      setUndoReason("");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  if (failure === "forbidden") return <FailureNotice failure="forbidden" />;
  if (!data && !failure) return <Checking leaving={false} text="Đang tải dữ liệu check-in…" />;
  if (!canCheckIn) {
    return (
      <div className="notice warning">
        <h2>Chưa có quyền ghi nhận tham dự</h2>
        <p>Tài khoản của bạn chỉ có quyền xem. Liên hệ Ban tổ chức nếu bạn phụ trách check-in.</p>
      </div>
    );
  }

  const activeTotal = rows.filter((r) => r.status === "registered" || r.status === "checked").length;
  const checkedTotal = rows.filter((r) => r.status === "checked").length;
  const notCheckedTotal = rows.filter((r) => r.status === "registered").length;
  const remainingSlots = event.capacity !== null && event.capacity !== undefined ? Math.max(0, event.capacity - activeTotal) : null;
  const recent = rows
    .filter((r) => r.status === "checked" && r.checkedAt)
    .sort((a, b) => (b.checkedAt ?? "").localeCompare(a.checkedAt ?? ""))
    .slice(0, 8);
  const current = selectedCode ? rows.find((r) => r.displayCode === selectedCode) ?? null : null;

  return (
    <div style={kiosk ? { maxWidth: 960, margin: "0 auto", padding: 24 } : undefined}>
      {kiosk && (
        <div className="btc-hero-row" style={{ marginBottom: 20 }}>
          <div>
            <p className="eyebrow">Màn hình tự check-in tại cửa</p>
            <h1>{event.name}</h1>
          </div>
          <Link className="button secondary sm" href={`/btc/events/${event.eventCode}/check-in`}>
            <ArrowLeftIcon size={15} /> Thoát Kiosk
          </Link>
        </div>
      )}

      <div className="btc-bento">
        <section className="btc-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0 }}>Đối chiếu & Check-in</h2>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="button secondary sm"
                onClick={() => (cameraOn ? stopCamera() : void startCamera())}
              >
                <CameraIcon size={15} /> {cameraOn ? "Tắt camera" : "Quét mã QR"}
              </button>
              {!kiosk && (
                <Link className="button secondary sm" href={`/btc/events/${event.eventCode}/kiosk`}>
                  <MonitorIcon size={15} /> Chế độ Kiosk
                </Link>
              )}
            </div>
          </div>
          <p className="helper">Nhập mã vé (VD: FORCE-001), email, hoặc quét mã QR. Tìm kiếm không tự động check-in.</p>

          {sessions.length > 0 && (
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="checkin-session">Phiên check-in</label>
              <select id="checkin-session" value={selectedSession} onChange={(e) => setSelectedSession(e.target.value)}>
                <option value="">Toàn sự kiện (check-in chính)</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {cameraOn && (
            <div style={{ marginBottom: 14 }}>
              <video ref={videoRef} style={{ width: "100%", maxHeight: 260, borderRadius: 12, background: "#000" }} muted playsInline />
            </div>
          )}
          {cameraError && (
            <p className="notice warning" role="status">
              {cameraError}
            </p>
          )}

          <form onSubmit={handleSearch} style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <input
              aria-label="Mã vé, QR hoặc email"
              placeholder="FORCE-001, email hoặc dán chuỗi QR…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            <button className="button primary" type="submit">
              Tìm
            </button>
          </form>

          {notice && (
            <p className="notice success" role="status">
              {notice}
            </p>
          )}
          {errorMsg && (
            <p className="notice danger" role="alert">
              {errorMsg}
            </p>
          )}

          {current && (
            <div
              className={`checkin-result-card ${
                current.status === "checked"
                  ? "is-checked"
                  : current.status === "registered"
                    ? "is-ready"
                    : "is-blocked"
              }`}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <span className="btc-code">{current.displayCode}</span>
                  <h3 style={{ margin: "6px 0 4px" }}>{current.name}</h3>
                  <p className="helper" style={{ margin: 0 }}>
                    {current.email}
                    {current.teamName ? ` · Đội: ${current.teamName}` : ""}
                  </p>
                  <div style={{ marginTop: 8 }}>
                    <RegistrationStatusBadge status={current.status} />
                  </div>
                  {(current.status === "cancelled" || current.status === "rejected") && (
                    <p className="field-error" style={{ marginTop: 6 }}>
                      Vé này không còn hiệu lực nên không thể check-in.
                    </p>
                  )}
                  {(current.status === "pending_approval" || current.status === "waitlisted") && (
                    <p className="helper" style={{ marginTop: 6, color: "var(--warning)", fontWeight: 600 }}>
                      Hồ sơ chưa được duyệt chính thức / đang ở hàng chờ nên chưa có vé hợp lệ.
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {(current.status === "registered" || (selectedSession && current.status === "checked")) && (
                    <button
                      type="button"
                      className="button orange"
                      disabled={busy}
                      onClick={() => void submitCheckIn(current, "check_in")}
                    >
                      <CheckCircleIcon size={16} /> Xác nhận có mặt
                    </button>
                  )}
                  {current.status === "checked" && !current.checkedOutAt && (
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() => void submitCheckIn(current, "check_out")}
                    >
                      Check-out
                    </button>
                  )}
                  {canUndo && current.status === "checked" && (
                    <button type="button" className="button secondary" disabled={busy} onClick={() => setUndoing((v) => !v)}>
                      Hoàn tác
                    </button>
                  )}
                </div>
              </div>

              {undoing && (
                <div style={{ marginTop: 14, borderTop: "1px solid var(--border)", paddingTop: 12 }}>
                  <label htmlFor="kiosk-undo-reason">Lý do hoàn tác (bắt buộc)</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      id="kiosk-undo-reason"
                      value={undoReason}
                      onChange={(e) => setUndoReason(e.target.value)}
                      maxLength={300}
                      placeholder="Nhập lý do…"
                    />
                    <button type="button" className="button danger-action sm" disabled={busy} onClick={() => void submitUndo(current)}>
                      Xác nhận
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="btc-card">
          <h2>Tiến độ có mặt</h2>
          <p style={{ fontSize: "2.2rem", fontFamily: "var(--poster-display),Impact,sans-serif", margin: "4px 0" }}>
            {checkedTotal} <span style={{ fontSize: "1rem", color: "var(--muted)", fontFamily: "var(--poster-body),sans-serif" }}>/ {activeTotal} người</span>
          </p>
          <div className="poster-bar" style={{ marginBottom: 16 }}>
            <span style={{ width: `${activeTotal ? Math.round((checkedTotal / activeTotal) * 100) : 0}%` }} />
          </div>
          <ul className="club-metrics-strip" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginBottom: 18 }}>
            <li>
              <span>Tổng đăng ký</span>
              <strong>{activeTotal}</strong>
            </li>
            <li>
              <span>Đã check-in</span>
              <strong style={{ color: "var(--success)" }}>{checkedTotal}</strong>
            </li>
            <li>
              <span>Chưa check-in</span>
              <strong>{notCheckedTotal}</strong>
            </li>
            <li>
              <span>Chỗ còn lại</span>
              <strong>{remainingSlots === null ? "Tự do" : remainingSlots}</strong>
            </li>
          </ul>

          <h3>Check-in gần nhất</h3>
          {recent.length ? (
            <ul className="btc-list">
              {recent.map((r) => (
                <li key={r.displayCode}>
                  <span className="btc-code">{r.displayCode}</span>
                  <div>
                    <strong>{r.name}</strong>
                    <span>{r.email}</span>
                  </div>
                  <span className="helper" style={{ margin: 0 }}>
                    {r.checkedAt
                      ? new Intl.DateTimeFormat("vi-VN", { timeStyle: "short", timeZone: event.timezone }).format(new Date(r.checkedAt))
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="helper">Chưa có ai check-in.</p>
          )}
        </section>
      </div>
    </div>
  );
}
