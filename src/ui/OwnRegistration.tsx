"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { OwnRegistration as OwnRegistrationDto } from "../contracts/owner-access";
import type { EventDto } from "../contracts/registration";
import { validRegistrationId } from "../domain/owner-access";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { QrCodeSvg } from "./PosterUi";

type PendingCancel = { registrationId: string; expectedVersion: number; requestKey: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const validVersion = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
const cancelKey = (eventCode: string) => `force:cancel:${eventCode}`;

const VALID_OWN_STATUSES = ["pending_approval", "registered", "waitlisted", "checked", "cancelled", "rejected"];

function isOwnRegistration(value: unknown, eventCode: string): value is OwnRegistrationDto {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    validRegistrationId(row.registrationId) &&
    row.displayCode === `FORCE-${row.registrationId.padStart(3, "0")}` &&
    row.eventCode === eventCode &&
    typeof row.status === "string" &&
    VALID_OWN_STATUSES.includes(row.status) &&
    validVersion(row.version) &&
    typeof row.createdAt === "string" &&
    Number.isFinite(Date.parse(row.createdAt)) &&
    (row.status === "checked" ? typeof row.checkedAt === "string" && Number.isFinite(Date.parse(row.checkedAt)) : row.checkedAt === null)
  );
}

function readPendingCancel(eventCode: string): PendingCancel | null {
  if (typeof window === "undefined") return null;
  try {
    const value = JSON.parse(sessionStorage.getItem(cancelKey(eventCode)) ?? "null") as Record<string, unknown> | null;
    if (
      value &&
      validRegistrationId(value.registrationId) &&
      validVersion(value.expectedVersion) &&
      typeof value.requestKey === "string" &&
      uuid.test(value.requestKey)
    ) {
      return { registrationId: value.registrationId, expectedVersion: value.expectedVersion, requestKey: value.requestKey };
    }
  } catch {
    /* Bản giữ hỏng: bỏ qua, người dùng đọc lại trạng thái từ máy chủ. */
  }
  return null;
}

export function OwnRegistration({ event }: { event: EventDto }) {
  const [registration, setRegistration] = useState<OwnRegistrationDto | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const [pendingCancel, setPendingCancel] = useState<PendingCancel | null>(() => readPendingCancel(event.publicCode));
  const [cancelBusy, setCancelBusy] = useState(false);
  const current = useRef<AbortController | null>(null);
  const readsBlocked = useRef(false);
  const cancelling = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    if (readsBlocked.current) return;
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/events/${event.publicCode}/registration`, { cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (current.current !== controller || readsBlocked.current) return;
      if (response.status === 401) {
        setRegistration(null);
        setUnauthorized(true);
        setMessage("Phiên truy cập thiếu, đã hết hạn hoặc không còn hợp lệ. Hãy mở lại bằng mã riêng đã lưu.");
      } else if (!response.ok || !isOwnRegistration(body?.data, event.publicCode)) {
        throw new Error("Unavailable");
      } else {
        setUnauthorized(false);
        setRegistration(body.data);
      }
    } catch {
      if (current.current === controller) {
        setRegistration(null);
        setMessage("Chưa tải được hồ sơ từ máy chủ. Kiểm tra kết nối rồi thử lại; chưa có trạng thái mới.");
      }
    } finally {
      window.clearTimeout(timeout);
      if (current.current === controller) setBusy(false);
    }
  }, [event.publicCode]);

  const refresh = useCallback(() => {
    if (readsBlocked.current) return;
    setBusy(true);
    setRegistration(null);
    setMessage("");
    void load();
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo query cookie sau hydration.
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible" && !cancelling.current) refresh();
    };
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      current.current?.abort();
      current.current = null;
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, refresh]);

  useEffect(() => {
    if (message) summary.current?.focus();
  }, [message]);
  useEffect(() => {
    if (notice) result.current?.focus();
  }, [notice]);

  function clearPendingCancel() {
    try {
      sessionStorage.removeItem(cancelKey(event.publicCode));
    } catch {
      /* noop */
    }
    setPendingCancel(null);
  }

  async function sendCancel(command: PendingCancel) {
    if (cancelling.current) return;
    cancelling.current = true;
    setCancelBusy(true);
    setMessage("");
    setNotice("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/events/${event.publicCode}/registration/cancel`, {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: command.expectedVersion, requestKey: command.requestKey }),
      });
      let body: { code?: unknown; data?: Record<string, unknown> } | null = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      const data = body?.data;
      if (response.ok && data?.status === "cancelled" && data.registrationId === command.registrationId && validVersion(data.version)) {
        const version = data.version;
        clearPendingCancel();
        setRegistration((previous) =>
          previous?.registrationId === command.registrationId ? { ...previous, status: "cancelled", version, checkedAt: null } : previous,
        );
        setNotice(
          "Đã hủy đăng ký này. Hồ sơ vẫn được giữ với trạng thái “Đã hủy”; bản thử không khôi phục hoặc cho đăng ký lại bằng cùng email.",
        );
      } else if (response.status === 401) {
        setRegistration(null);
        setUnauthorized(true);
        setMessage("Phiên truy cập không còn hợp lệ nên chưa xác định được lượt hủy. Hãy mở lại bằng mã riêng đã lưu để đọc trạng thái hiện tại và đối soát.");
      } else if ((response.status === 409 && body?.code === "STATE_CONFLICT") || response.status === 422) {
        clearPendingCancel();
        setMessage("Trạng thái hồ sơ đã thay đổi hoặc không còn hủy được, nên lượt này không thay đổi gì. Trạng thái hiện tại đã được đọc lại; hãy kiểm tra trước khi thao tác tiếp.");
        void load();
      } else {
        throw new Error("Unknown");
      }
    } catch {
      setMessage("Chưa xác định kết quả hủy. Lượt hủy vẫn được giữ trong tab này; bấm “Đối soát lượt hủy” để gửi lại đúng lượt đó. Chưa có trạng thái mới.");
    } finally {
      window.clearTimeout(timeout);
      cancelling.current = false;
      setCancelBusy(false);
    }
  }

  function openCancelDialog() {
    setNotice("");
    dialog.current?.showModal();
    keep.current?.focus();
  }

  function confirmCancel() {
    if (!registration || !["registered", "pending_approval", "waitlisted"].includes(registration.status)) return;
    const command: PendingCancel = {
      registrationId: registration.registrationId,
      expectedVersion: registration.version,
      requestKey: crypto.randomUUID(),
    };
    dialog.current?.close();
    try {
      sessionStorage.setItem(cancelKey(event.publicCode), JSON.stringify(command));
    } catch {
      setMessage("Trình duyệt không cho giữ lượt hủy trong tab, nên chưa gửi yêu cầu hủy. Hãy bật lưu trữ phiên rồi thử lại.");
      return;
    }
    setPendingCancel(command);
    void sendCancel(command);
  }

  async function logout() {
    if (readsBlocked.current) return;
    readsBlocked.current = true;
    current.current?.abort();
    current.current = null;
    setRegistration(null);
    setBusy(true);
    setMessage("");
    setNotice("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/events/${event.publicCode}/owner-access`, {
        method: "DELETE",
        cache: "no-store",
        signal: controller.signal,
      });
      const body = await response.json();
      if (!response.ok || body?.data?.authenticated !== false || typeof body.requestId !== "string" || !body.requestId.trim()) {
        throw new Error("Logout failed");
      }
      setRegistration(null);
      setUnauthorized(true);
      setMessage("Đã đăng xuất và thu hồi phiên này. Bạn có thể dùng mã riêng đã lưu để mở lại.");
    } catch {
      readsBlocked.current = false;
      setMessage("Chưa xác định kết quả đăng xuất. Hãy thử lại để bảo đảm phiên được thu hồi.");
    } finally {
      window.clearTimeout(timeout);
      setBusy(false);
    }
  }

  const time = (value: string) =>
    new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: event.timezone }).format(new Date(value));
  const ownPending = registration && pendingCancel?.registrationId === registration.registrationId ? pendingCancel : null;
  const cancellable = registration && ["registered", "pending_approval", "waitlisted"].includes(registration.status);

  const badgeText =
    registration?.status === "checked"
      ? "Đã tham dự"
      : registration?.status === "cancelled"
        ? "Đã hủy"
        : registration?.status === "pending_approval"
          ? "Chờ duyệt"
          : registration?.status === "waitlisted"
            ? "Hàng chờ"
            : registration?.status === "rejected"
              ? "Từ chối"
              : "Đã đăng ký";
  const badgeClass =
    registration?.status === "checked"
      ? "success"
      : registration?.status === "cancelled" || registration?.status === "rejected"
        ? "danger"
        : registration?.status === "pending_approval" || registration?.status === "waitlisted"
          ? "warning"
          : "";

  return (
    <section className="panel narrow poster-form">
      <Link className="back-link" href={`/events/${event.publicCode}`}>
        ← Thông tin sự kiện
      </Link>
      <p className="eyebrow">Hồ sơ riêng</p>
      <PageHeading>Trạng thái đăng ký</PageHeading>
      <p className="event-name">{event.name}</p>
      {busy && <p role="status">Đang đọc trạng thái hiện tại từ máy chủ…</p>}
      {cancelBusy && <p role="status">Đang gửi lượt hủy, chưa có kết quả…</p>}
      {message && (
        <div className="notice warning" ref={summary} tabIndex={-1} role="alert" aria-labelledby="owner-status-error-title">
          <h2 id="owner-status-error-title">{unauthorized ? "Cần mở lại quyền truy cập" : "Chưa có kết quả mới"}</h2>
          <p>{message}</p>
        </div>
      )}
      {notice && (
        <div className="notice info" ref={result} tabIndex={-1} role="status" aria-labelledby="owner-cancel-result-title">
          <h2 id="owner-cancel-result-title">Đã hủy đăng ký</h2>
          <p>{notice}</p>
        </div>
      )}
      {!unauthorized && registration?.eventCode === event.publicCode && (
        <>
          <span className={`badge ${badgeClass}`.trim()}>{badgeText}</span>
        <dl>
            <dt>Đơn vị tổ chức</dt>
            <dd>{event.clubName || event.organizerName || "Ban tổ chức Force"}</dd>
            <dt>Mã đối chiếu</dt>
            <dd className="display-code">{registration.displayCode}</dd>
            {registration.teamName && (
              <>
                <dt>Đội tham gia</dt>
                <dd>{registration.teamName}</dd>
              </>
            )}
            {registration.waitlistPosition && (
              <>
                <dt>Vị trí hàng chờ</dt>
                <dd>#{registration.waitlistPosition}</dd>
              </>
            )}
            <dt>Thời điểm đăng ký</dt>
            <dd>
              {time(registration.createdAt)} · {event.timezone}
            </dd>
            {registration.checkedAt && (
              <>
                <dt>Thời điểm tham dự</dt>
                <dd>
                  {time(registration.checkedAt)} · {event.timezone}
                </dd>
              </>
            )}
            {registration.checkedOutAt && (
              <>
                <dt>Thời điểm check-out</dt>
                <dd>
                  {time(registration.checkedOutAt)} · {event.timezone}
                </dd>
              </>
            )}
            {registration.onlineUrl && (
              <>
                <dt>Link tham gia trực tuyến</dt>
                <dd>
                  <a href={registration.onlineUrl} target="_blank" rel="noreferrer">
                    {registration.onlineUrl}
                  </a>
                </dd>
              </>
            )}
            {registration.reviewNote && (
              <>
                <dt>Ghi chú từ Ban tổ chức</dt>
                <dd>{registration.reviewNote}</dd>
              </>
            )}
          </dl>

          {(registration.status === "registered" || registration.status === "checked") && (
            <QrCodeSvg eventCode={event.publicCode} displayCode={registration.displayCode} />
          )}

          <p>
            Trạng thái được đọc từ máy chủ.
            {cancellable
              ? " Nếu không thể tham gia, bạn có thể hủy đăng ký này."
              : registration.status === "checked"
                ? " Hồ sơ đã ghi nhận tham dự nên không hủy được."
                : " Hồ sơ đã hủy được giữ lại; bản thử không cho đăng ký lại tự động."}
          </p>
        </>
      )}
      <div className="actions">
        {!unauthorized && (
          <>
            {ownPending ? (
              <button className="button primary" onClick={() => void sendCancel(ownPending)} disabled={busy || cancelBusy}>
                Đối soát lượt hủy
              </button>
            ) : (
              cancellable && (
                <button ref={opener} className="button secondary" onClick={openCancelDialog} disabled={busy || cancelBusy}>
                  Hủy đăng ký
                </button>
              )
            )}
            <button className="button secondary" onClick={refresh} disabled={busy || cancelBusy}>
              Đọc lại trạng thái
            </button>
            <button className="button secondary" onClick={() => void logout()} disabled={busy || cancelBusy}>
              Đăng xuất phiên này
            </button>
          </>
        )}
        <Link className="button secondary" href={`/events/${event.publicCode}/lookup`}>
          Nhập mã truy cập riêng
        </Link>
        <Link className="button secondary" href={`/events/${event.publicCode}#tai-lieu`}>
          Xem tài liệu sự kiện
        </Link>
      </div>
      <p className="helper">
        Phiên hết hạn sau 8 giờ kể từ lúc mở quyền, không gia hạn khi đọc. Giữ mã riêng để dùng lại hoặc trên thiết bị khác; mất mã chưa được cấp lại.
      </p>
      <dialog
        ref={dialog}
        className="confirm-dialog"
        aria-labelledby="cancel-dialog-title"
        aria-describedby="cancel-dialog-description"
        onClose={() => opener.current?.focus()}
      >
        <h2 id="cancel-dialog-title">Hủy đăng ký này?</h2>
        <p id="cancel-dialog-description">
          Hồ sơ {registration?.displayCode} sẽ chuyển sang “Đã hủy”. Hồ sơ không bị xóa, nhưng bản thử không khôi phục hoặc cho đăng ký lại bằng cùng
          email.
        </p>
        <div className="actions">
          <button ref={keep} className="button secondary" onClick={() => dialog.current?.close()}>
            Giữ đăng ký
          </button>
          <button className="button danger-action" onClick={confirmCancel}>
            Xác nhận hủy
          </button>
        </div>
      </dialog>
    </section>
  );
}
