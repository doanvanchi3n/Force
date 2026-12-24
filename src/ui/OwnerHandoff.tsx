"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CreateRegistrationInput, EventDto, RegistrationReceipt } from "../contracts/registration";
import { ownerAccessCode } from "../domain/owner-access";
import { AppError } from "../domain/registration";
import { requestOwnerAccess } from "./OwnerAccessForm";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { QrCodeSvg } from "./PosterUi";

export function OwnerHandoff({
  event,
  receipt,
  command,
}: {
  event: EventDto;
  receipt: RegistrationReceipt;
  command: CreateRegistrationInput;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [waitSeconds, setWaitSeconds] = useState(0);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  const accessCode = ownerAccessCode(receipt.registrationId, command.accessSecret);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (message) summary.current?.focus();
  }, [message]);
  useEffect(() => {
    if (!waitSeconds) return;
    const timer = window.setTimeout(() => setWaitSeconds(0), waitSeconds * 1_000);
    return () => window.clearTimeout(timer);
  }, [waitSeconds]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(accessCode);
      if (mounted.current) setCopyMessage("Đã sao chép mã. Hãy lưu ở nơi riêng của bạn trước khi tiếp tục.");
    } catch {
      if (mounted.current) setCopyMessage("Chưa sao chép được. Hãy chọn toàn bộ mã trong ô và sao chép thủ công.");
    }
  }

  async function open() {
    if (!saved || inFlight.current || waitSeconds) return;
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    try {
      await requestOwnerAccess(event.publicCode, accessCode);
      if (!mounted.current) return;
      sessionStorage.removeItem(`force:handoff:${event.publicCode}`);
      sessionStorage.removeItem(`force:pending:${event.publicCode}`);
      router.push(`/events/${event.publicCode}/registration`);
    } catch (error) {
      if (!mounted.current) return;
      setMessage(error instanceof AppError ? error.message : "Chưa mở được hồ sơ. Mã vẫn được giữ trong tab; kết nối lại rồi thử tiếp tục.");
      if (error instanceof AppError && error.retryAfter) setWaitSeconds(error.retryAfter);
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const statusLabel =
    receipt.status === "pending_approval"
      ? "Chờ duyệt"
      : receipt.status === "waitlisted"
        ? `Hàng chờ${receipt.waitlistPosition ? ` (#${receipt.waitlistPosition})` : ""}`
        : "Đã đăng ký";

  return (
    <section className="panel narrow poster-form">
      <p className="eyebrow">Kết quả lượt gửi</p>
      <PageHeading>Đăng ký đã được ghi nhận</PageHeading>
      <p className="event-name">{event.name}</p>
      <span className={`badge ${receipt.status === "registered" ? "" : "warning"}`}>{statusLabel}</span>
      <dl>
        <dt>Mã đối chiếu</dt>
        <dd className="display-code">{receipt.displayCode}</dd>
        {receipt.teamName && (
          <>
            <dt>Đội tham gia</dt>
            <dd>{receipt.teamName}</dd>
          </>
        )}
        <dt>Thời điểm ghi nhận</dt>
        <dd>
          {new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: event.timezone }).format(
            new Date(receipt.createdAt),
          )}{" "}
          · {event.timezone}
        </dd>
      </dl>

      {receipt.status === "registered" && <QrCodeSvg eventCode={event.publicCode} displayCode={receipt.displayCode} />}

      {receipt.status === "registered" && receipt.ticketEmailStatus === "sent" && (
        <div className="notice success" role="status">
          <p>
            Đã gửi vé điện tử kèm mã QR và tệp PDF tới <strong>{command.email}</strong>. Bạn nhớ kiểm tra cả mục Quảng cáo / Thư rác nếu chưa thấy ngay.
          </p>
        </div>
      )}
      {receipt.status === "registered" && receipt.ticketEmailStatus === "failed" && (
        <div className="notice warning" role="status">
          <p>
            Đăng ký đã được ghi nhận thành công nhưng chưa gửi được email vé lúc này. Bạn vẫn dùng được mã QR ngay trên màn hình hoặc bấm <strong>Gửi lại vé</strong> trong mục <em>Vé của tôi</em>.
          </p>
        </div>
      )}

      <div className="notice info">
        <p>Đây là kết quả của lượt gửi đã lưu. Mở hồ sơ để đọc trạng thái hiện tại; mã đối chiếu không cấp quyền truy cập.</p>
      </div>
      <h2>Lưu mã truy cập riêng</h2>
      <p id="private-help">
        Giữ bí mật toàn bộ mã này ở nơi riêng ngoài tab để xem lại hoặc dùng trên thiết bị khác. Mã còn dùng được đến khi dữ liệu bản thử được
        đặt lại. Nếu mất mã, hiện chưa có cách cấp lại.
      </p>
      <label htmlFor="private-code">Mã truy cập riêng của bạn</label>
      <textarea
        id="private-code"
        className="access-code"
        readOnly
        value={accessCode}
        rows={3}
        aria-describedby="private-help"
        spellCheck={false}
      />
      <button className="button secondary" onClick={() => void copy()}>
        Sao chép mã riêng
      </button>
      <p className="helper" role="status">
        {copyMessage}
      </p>
      <div className="field">
        <label className="checkbox-label">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} disabled={busy} />
          Tôi đã lưu mã riêng ngoài tab này
        </label>
      </div>
      <p className="helper">
        Xác nhận này không kiểm tra được nơi bạn lưu mã. Khi tiếp tục thành công, bản mã giữ trong tab sẽ bị bỏ; phiên mở hồ sơ có hạn 8 giờ.
      </p>
      {message && (
        <div ref={summary} tabIndex={-1} role="alert" aria-labelledby="handoff-error-title" className="notice warning">
          <h2 id="handoff-error-title">Chưa mở được hồ sơ</h2>
          <p>{message}</p>
        </div>
      )}
      <button className="button primary" style={{ width: "100%" }} onClick={() => void open()} disabled={!saved || busy || !!waitSeconds}>
        {busy ? "Đang mở quyền…" : "Đã lưu, xem hồ sơ"}
      </button>
      {waitSeconds > 0 && <p role="status">Chờ {waitSeconds} giây trước khi thử lại.</p>}
      <p className="helper">Trước khi tiếp tục, reload vẫn giữ mã trong tab này; đóng tab có thể làm mất bản giữ.</p>
      <Link className="back-link" href={`/events/${event.publicCode}`}>
        Về thông tin sự kiện
      </Link>
    </section>
  );
}
