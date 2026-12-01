"use client";
import { PendingLink as Link } from "./PendingLink";
import { useEffect, useRef, useState } from "react";
import type { CreateRegistrationInput, EventDto, FieldErrors, RegistrationReceipt } from "../contracts/registration";
import { parseCreate, validateFields } from "../domain/registration";
import { PageHeading } from "./PageHeading";

type FormState = { name: string; email: string; pending: CreateRegistrationInput | null; unknown: boolean };
const empty: FormState = { name: "", email: "", pending: null, unknown: false };
function isReceipt(value: unknown): value is RegistrationReceipt {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const receipt = value as Record<string, unknown>;
  return typeof receipt.registrationId === "string" && /^[1-9]\d*$/.test(receipt.registrationId)
    && receipt.displayCode === `FORCE-${receipt.registrationId.padStart(3, "0")}`
    && receipt.status === "registered" && receipt.version === 1
    && typeof receipt.createdAt === "string" && Number.isFinite(Date.parse(receipt.createdAt))
    && new Date(receipt.createdAt).toISOString() === receipt.createdAt;
}
export function RegistrationForm({ event }: { event: EventDto }) {
  const storageKey = `force:pending:${event.publicCode}`;
  const [form, setForm] = useState<FormState>(empty);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<RegistrationReceipt | null>(null);
  const [closed, setClosed] = useState(!event.acceptingRegistrations);
  const [storageError, setStorageError] = useState(false);
  const errorSummary = useRef<HTMLDivElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  /* eslint-disable react-hooks/set-state-in-effect -- Khôi phục dữ liệu tab sau SSR đúng một lần; chưa gửi trước khi hoàn tất. */
  useEffect(() => {
    // Đồng bộ lượt chưa xác định từ bộ nhớ riêng của tab sau hydration.
    try {
      const stored = sessionStorage.getItem(storageKey);
      if (stored) {
        const pending = parseCreate(JSON.parse(stored));
        setForm({ name: pending.name, email: pending.email, pending, unknown: true });
        setMessage("Chưa xác định kết quả của lượt trước. Đối soát lượt đang giữ trước khi gửi lượt mới.");
      }
    } catch { setStorageError(true); setMessage("Không đọc được lượt gửi đang giữ trong tab. Hãy giữ tab này và liên hệ người phụ trách bản thử nếu trước đó đã gửi."); }
    setReady(true);
  }, [storageKey]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => { if (message || Object.keys(errors).length) errorSummary.current?.focus(); }, [message, errors]);
  useEffect(() => { if (result) resultHeading.current?.focus(); }, [result]);

  async function submit() {
    if (inFlight.current || !ready || storageError) return;
    setMessage("");
    setErrors({});
    const fields = validateFields(form);
    if (!form.pending && Object.keys(fields.fieldErrors).length) { setErrors(fields.fieldErrors); return; }
    if (!navigator.onLine) {
      setMessage(form.pending ? "Chưa xác định kết quả. Đang mất kết nối; hãy kết nối lại rồi đối soát cùng lượt gửi." : "Đang mất kết nối. Chưa gửi đăng ký; thông tin vẫn được giữ trên form.");
      return;
    }
    let pending = form.pending;
    try {
      if (!pending) {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        pending = { name: fields.name, email: fields.email, requestKey: crypto.randomUUID(), accessSecret: Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("") };
      }
      sessionStorage.setItem(storageKey, JSON.stringify(pending));
    } catch { setMessage("Không thể giữ lượt gửi an toàn trong tab này. Hãy cho phép lưu trữ của trình duyệt trước khi gửi."); return; }
    const command = pending;
    setForm((current) => ({ ...current, pending: command }));
    inFlight.current = true;
    setBusy(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/events/${event.publicCode}/registrations`, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command), signal: controller.signal });
      const body: unknown = await response.json();
      if (!mounted.current) return;
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Unknown result");
      const envelope = body as Record<string, unknown>;
      if (response.ok) {
        if (!isReceipt(envelope.data) || typeof envelope.requestId !== "string" || !envelope.requestId) throw new Error("Invalid receipt");
        sessionStorage.removeItem(storageKey);
        setResult(envelope.data);
        setForm((current) => ({ ...current, pending: null, unknown: false }));
      } else if (response.status === 429) {
        setForm((current) => ({ ...current, unknown: true }));
        setMessage("Hệ thống đang nhận nhiều lượt. Hãy chờ một phút rồi đối soát cùng lượt gửi; thông tin vẫn đang được giữ trong tab này.");
      } else if (response.status >= 500 || typeof envelope.code !== "string" || typeof envelope.message !== "string"
        || !["VALIDATION", "DUPLICATE_REGISTRATION", "REGISTRATION_CLOSED", "NOT_FOUND"].includes(envelope.code)) {
        throw new Error("Unknown result");
      } else {
        sessionStorage.removeItem(storageKey);
        setForm((current) => ({ ...current, pending: null, unknown: false }));
        const fieldErrors: FieldErrors = {};
        if (envelope.fieldErrors && typeof envelope.fieldErrors === "object") {
          for (const field of ["name", "email"] as const) {
            const value = (envelope.fieldErrors as Record<string, unknown>)[field];
            if (typeof value === "string") fieldErrors[field] = value;
          }
        }
        setErrors(fieldErrors);
        setMessage(envelope.message);
        if (envelope.code === "REGISTRATION_CLOSED" || envelope.code === "NOT_FOUND") setClosed(true);
      }
    } catch {
      if (!mounted.current) return;
      setForm((current) => ({ ...current, unknown: true }));
      setMessage("Chưa xác định kết quả. Thông tin và lượt gửi đang được giữ trong tab này. Kết nối lại rồi đối soát cùng lượt gửi; không tạo lượt mới.");
    } finally { window.clearTimeout(timeout); inFlight.current = false; if (mounted.current) setBusy(false); }
  }
  if (result) return <section className="panel narrow">
    <p className="eyebrow">Kết quả lượt gửi</p>
    <h1 ref={resultHeading} tabIndex={-1}>Đăng ký đã được ghi nhận</h1>
    <p>{event.name}</p><span className="badge">Đã đăng ký</span>
    <dl><dt>Mã đối chiếu</dt><dd className="display-code">{result.displayCode}</dd><dt>Thời điểm ghi nhận</dt><dd>{new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: event.timezone }).format(new Date(result.createdAt))} · {event.timezone}</dd></dl>
    <div className="notice info"><p>Đây là kết quả của lượt gửi vừa lưu, chưa phải trạng thái được tra cứu lại. Mã đối chiếu không cấp quyền xem hoặc hủy hồ sơ. Bản thử này chưa hỗ trợ tra cứu hoặc hủy đăng ký.</p></div>
    <Link className="button secondary" href={`/events/${event.publicCode}`}>Về thông tin sự kiện</Link>
  </section>;
  const locked = busy || form.unknown || !ready || storageError;
  return <section className="panel narrow">
    <Link className="back-link" href={`/events/${event.publicCode}`}>← Thông tin sự kiện</Link>
    <p className="eyebrow">Đăng ký tham gia</p><PageHeading>Hẹn bạn tại sự kiện</PageHeading><p className="event-name">{event.name}</p>
    <p id="form-help">Chỉ nhập tên và email hư cấu để thử Force. Chúng tôi chưa xác minh quyền sở hữu email.</p>
    {closed && <div className="notice warning"><strong>Đã ngừng nhận đăng ký</strong><p>Chưa thể nhận lượt mới. <Link href={`/events/${event.publicCode}`}>Quay lại thông tin sự kiện</Link>.</p></div>}
    <form noValidate aria-describedby="form-help" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      {(message || Object.keys(errors).length > 0) && <div ref={errorSummary} tabIndex={-1} className={`notice ${form.unknown ? "warning" : "danger"}`} role="alert" aria-labelledby="error-title"><h2 id="error-title">{form.unknown ? "Chưa xác định kết quả" : "Kiểm tra lại thông tin"}</h2>{message && <p>{message}</p>}{Object.entries(errors).map(([field, text]) => <p key={field}><a href={`#${field}`}>{text}</a></p>)}</div>}
      <div className="field"><label htmlFor="name">Tên của bạn <span>(bắt buộc)</span></label><input required id="name" name="name" autoComplete="name" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} disabled={locked || closed} aria-invalid={!!errors.name} aria-describedby={`name-help${errors.name ? " name-error" : ""}`} /><p id="name-help" className="helper">Từ 2 đến 80 ký tự sau khi gộp khoảng trắng.</p>{errors.name && <p id="name-error" className="field-error">{errors.name}</p>}</div>
      <div className="field"><label htmlFor="email">Email <span>(bắt buộc)</span></label><input required id="email" name="email" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} disabled={locked || closed} aria-invalid={!!errors.email} aria-describedby={`email-help${errors.email ? " email-error" : ""}`} /><p id="email-help" className="helper">Ví dụ: ban@example.test. Không cần MSSV hoặc số điện thoại.</p>{errors.email && <p id="email-error" className="field-error">{errors.email}</p>}</div>
      <button className="button primary" type="submit" disabled={busy || !ready || storageError || (closed && !form.pending)}>{busy ? "Đang xử lý lượt gửi…" : form.pending ? "Đối soát cùng lượt gửi" : "Gửi đăng ký"}</button>
      <p role="status" aria-live="polite">{!ready ? "Đang chuẩn bị form và kiểm tra lượt gửi đang giữ." : busy ? "Đang chờ máy chủ xác nhận. Thông tin của bạn được giữ nguyên." : form.unknown ? "Nội dung tạm khóa để giữ nguyên lượt chưa xác định." : "Kết quả chỉ xuất hiện sau khi máy chủ lưu thành công."}</p>
    </form>
  </section>;
}
