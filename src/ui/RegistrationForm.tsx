"use client";
import { useEffect, useRef, useState } from "react";
import type { CreateRegistrationInput, EventDto, FieldErrors, RegistrationReceipt } from "../contracts/registration";
import { validRegistrationId } from "../domain/owner-access";
import { parseCreate, validateAdvancedRegistration, validateFields } from "../domain/registration";
import { OwnerHandoff } from "./OwnerHandoff";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

type FormState = {
  name: string;
  email: string;
  teamName: string;
  teamMembersText: string;
  customAnswers: Record<string, string | boolean>;
  pending: CreateRegistrationInput | null;
  unknown: boolean;
};

const empty: FormState = {
  name: "",
  email: "",
  teamName: "",
  teamMembersText: "",
  customAnswers: {},
  pending: null,
  unknown: false,
};

function isReceipt(value: unknown): value is RegistrationReceipt {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const receipt = value as Record<string, unknown>;
  return (
    validRegistrationId(receipt.registrationId) &&
    receipt.displayCode === `FORCE-${receipt.registrationId.padStart(3, "0")}` &&
    typeof receipt.status === "string" &&
    ["registered", "pending_approval", "waitlisted"].includes(receipt.status) &&
    receipt.version === 1 &&
    typeof receipt.createdAt === "string" &&
    Number.isFinite(Date.parse(receipt.createdAt)) &&
    new Date(receipt.createdAt).toISOString() === receipt.createdAt
  );
}

const fieldTarget: Record<string, string> = {
  name: "name",
  email: "email",
  teamName: "teamName",
  teamMembers: "teamMembers",
  customAnswers: "custom-questions-section",
};

export function RegistrationForm({ event }: { event: EventDto }) {
  const allowsBoth = Boolean(event.competitionConfig?.enabled && event.competitionConfig.participationMode === "both");
  const showTeamFields = Boolean(event.teamMode || allowsBoth);
  const teamRequired = Boolean(event.teamMode && !allowsBoth);
  const [joinAsTeam, setJoinAsTeam] = useState(teamRequired);

  const storageKey = `force:pending:${event.publicCode}`;
  const handoffKey = `force:handoff:${event.publicCode}`;
  const [form, setForm] = useState<FormState>(empty);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ receipt: RegistrationReceipt; command: CreateRegistrationInput } | null>(null);
  const [closed, setClosed] = useState(!event.acceptingRegistrations || Boolean(event.cancelled));
  const [storageError, setStorageError] = useState(false);
  const errorSummary = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /* eslint-disable react-hooks/set-state-in-effect -- Khôi phục dữ liệu tab sau SSR đúng một lần; chưa gửi trước khi hoàn tất. */
  useEffect(() => {
    try {
      const handoff = sessionStorage.getItem(handoffKey);
      if (handoff) {
        const stored = JSON.parse(handoff);
        const command = parseCreate(stored.command);
        if (!isReceipt(stored.receipt)) throw new Error("Invalid handoff");
        setResult({ receipt: stored.receipt, command });
        setReady(true);
        return;
      }
      const stored = sessionStorage.getItem(storageKey);
      if (stored) {
        const pending = parseCreate(JSON.parse(stored));
        setForm({
          name: pending.name,
          email: pending.email,
          teamName: pending.teamName ?? "",
          teamMembersText: (pending.teamMembers ?? []).join(", "),
          customAnswers: pending.customAnswers ?? {},
          pending,
          unknown: true,
        });
        setMessage("Chưa xác định kết quả của lượt trước. Đối soát lượt đang giữ trước khi gửi lượt mới.");
        setReady(true);
        return;
      }
    } catch {
      setStorageError(true);
      setMessage("Không đọc được lượt gửi đang giữ trong tab. Hãy giữ tab này và liên hệ người phụ trách bản thử nếu trước đó đã gửi.");
      setReady(true);
      return;
    }
    setReady(true);
    // Nếu người dùng đã đăng nhập, tự động điền sẵn Họ tên & Email lên form đăng ký.
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        const profile = body?.data?.authenticated ? body.data.profile : null;
        if (mounted.current && profile) {
          setForm((cur) =>
            cur.pending || cur.name || cur.email
              ? cur
              : { ...cur, name: String(profile.displayName ?? ""), email: String(profile.email ?? "") },
          );
        }
      })
      .catch(() => undefined);
  }, [storageKey, handoffKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (message || Object.keys(errors).length) errorSummary.current?.focus();
  }, [message, errors]);

  async function submit() {
    if (inFlight.current || !ready || storageError) return;
    setMessage("");
    setErrors({});
    const fields = validateFields(form);
    if (!form.pending && Object.keys(fields.fieldErrors).length) {
      setErrors(fields.fieldErrors);
      return;
    }

    const teamMembers = showTeamFields && (teamRequired || joinAsTeam)
      ? form.teamMembersText
          .split(/[,\n;]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      : undefined;

    if (!form.pending) {
      const draftCommand: CreateRegistrationInput = {
        name: fields.name,
        email: fields.email,
        requestKey: "00000000-0000-4000-8000-000000000000",
        accessSecret: "0".repeat(64),
        ...(Object.keys(form.customAnswers).length ? { customAnswers: form.customAnswers } : {}),
        ...(showTeamFields && (teamRequired || joinAsTeam) && form.teamName.trim() ? { teamName: form.teamName.trim() } : {}),
        ...(teamMembers?.length ? { teamMembers } : {}),
      };
      try {
        validateAdvancedRegistration(event, draftCommand);
      } catch (err: unknown) {
        const appErr = err as { fieldErrors?: FieldErrors; message?: string };
        setErrors(appErr.fieldErrors ?? {});
        if (appErr.message) setMessage(appErr.message);
        return;
      }
    }

    if (!navigator.onLine) {
      setMessage(
        form.pending
          ? "Chưa xác định kết quả. Đang mất kết nối; hãy kết nối lại rồi đối soát cùng lượt gửi."
          : "Đang mất kết nối. Chưa gửi đăng ký; thông tin vẫn được giữ trên form.",
      );
      return;
    }

    let pending = form.pending;
    try {
      if (!pending) {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        pending = {
          name: fields.name,
          email: fields.email,
          requestKey: crypto.randomUUID(),
          accessSecret: Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(""),
          ...(Object.keys(form.customAnswers).length ? { customAnswers: form.customAnswers } : {}),
          ...(event.teamMode && form.teamName.trim() ? { teamName: form.teamName.trim() } : {}),
          ...(teamMembers?.length ? { teamMembers } : {}),
        };
      }
      sessionStorage.setItem(storageKey, JSON.stringify(pending));
    } catch {
      setMessage("Không thể giữ lượt gửi an toàn trong tab này. Hãy cho phép lưu trữ của trình duyệt trước khi gửi.");
      return;
    }

    const command = pending;
    setForm((current) => ({ ...current, pending: command }));
    inFlight.current = true;
    setBusy(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/events/${event.publicCode}/registrations`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
        signal: controller.signal,
      });
      const body: unknown = await response.json();
      if (!mounted.current) return;
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Unknown result");
      const envelope = body as Record<string, unknown>;
      if (response.ok) {
        if (!isReceipt(envelope.data) || typeof envelope.requestId !== "string" || !envelope.requestId) throw new Error("Invalid receipt");
        sessionStorage.setItem(handoffKey, JSON.stringify({ receipt: envelope.data, command }));
        sessionStorage.removeItem(storageKey);
        setResult({ receipt: envelope.data, command });
        setForm((current) => ({ ...current, pending: null, unknown: false }));
      } else if (response.status === 429) {
        setForm((current) => ({ ...current, unknown: true }));
        setMessage("Hệ thống đang nhận nhiều lượt. Hãy chờ một phút rồi đối soát cùng lượt gửi; thông tin vẫn đang được giữ trong tab này.");
      } else if (
        response.status >= 500 ||
        typeof envelope.code !== "string" ||
        typeof envelope.message !== "string" ||
        !["VALIDATION", "DUPLICATE_REGISTRATION", "REGISTRATION_CLOSED", "NOT_FOUND"].includes(envelope.code)
      ) {
        throw new Error("Unknown result");
      } else {
        sessionStorage.removeItem(storageKey);
        setForm((current) => ({ ...current, pending: null, unknown: false }));
        const fieldErrors: FieldErrors = {};
        if (envelope.fieldErrors && typeof envelope.fieldErrors === "object") {
          for (const field of ["name", "email", "teamName", "teamMembers", "customAnswers"] as const) {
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
      setMessage(
        "Chưa xác định kết quả. Thông tin và lượt gửi đang được giữ trong tab này. Kết nối lại rồi đối soát cùng lượt gửi; không tạo lượt mới.",
      );
    } finally {
      window.clearTimeout(timeout);
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  if (result) return <OwnerHandoff event={event} receipt={result.receipt} command={result.command} />;

  const locked = busy || form.unknown || !ready || storageError;
  const questions = event.customQuestions ?? [];
  const isFull =
    event.capacity !== null &&
    event.capacity !== undefined &&
    (event.activeRegistrations ?? 0) >= event.capacity;

  return (
    <section className="panel narrow poster-form">
      <Link className="back-link" href={`/events/${event.publicCode}`}>
        ← Thông tin sự kiện
      </Link>
      <p className="eyebrow">Đăng ký tham gia</p>
      <PageHeading>Hẹn bạn tại sự kiện</PageHeading>
      <p className="event-name">{event.name}</p>
      <p id="form-help">Điền thông tin để nhận mã vé QR check-in ngay sau khi gửi. Nếu bạn đã đăng nhập, hệ thống tự điền sẵn họ tên và email.</p>

      {event.requireApproval && (
        <div className="notice info">
          <strong>Sự kiện có duyệt đăng ký</strong>
          <p>Hồ sơ sau khi gửi sẽ ở trạng thái Chờ duyệt cho tới khi Ban tổ chức xác nhận.</p>
        </div>
      )}
      {!event.requireApproval && isFull && event.waitlistEnabled && !closed && (
        <div className="notice warning">
          <strong>Sự kiện đã đủ chỗ chính thức</strong>
          <p>Đăng ký của bạn sẽ được xếp vào Hàng chờ và tự động đôn lên khi có người hủy.</p>
        </div>
      )}
      {closed && (
        <div className="notice warning">
          <strong>Đã ngừng nhận đăng ký</strong>
          <p>
            Chưa thể nhận lượt mới. <Link href={`/events/${event.publicCode}`}>Quay lại thông tin sự kiện</Link>.
          </p>
        </div>
      )}

      <form
        noValidate
        aria-describedby="form-help"
        onSubmit={(eventObj) => {
          eventObj.preventDefault();
          void submit();
        }}
      >
        {(message || Object.keys(errors).length > 0) && (
          <div
            ref={errorSummary}
            tabIndex={-1}
            className={`notice ${form.unknown ? "warning" : "danger"}`}
            role="alert"
            aria-labelledby="error-title"
          >
            <h2 id="error-title">{form.unknown ? "Chưa xác định kết quả" : "Kiểm tra lại thông tin"}</h2>
            {message && <p>{message}</p>}
            {Object.entries(errors).map(([field, text]) => (
              <p key={field}>
                <a href={`#${fieldTarget[field] ?? field}`}>{text}</a>
              </p>
            ))}
          </div>
        )}

        <div className="field">
          <label htmlFor="name">
            Tên của bạn <span>(bắt buộc)</span>
          </label>
          <input
            required
            id="name"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
            disabled={locked || closed}
            aria-invalid={!!errors.name}
            aria-describedby={`name-help${errors.name ? " name-error" : ""}`}
          />
          <p id="name-help" className="helper">
            Từ 2 đến 80 ký tự sau khi gộp khoảng trắng.
          </p>
          {errors.name && (
            <p id="name-error" className="field-error">
              {errors.name}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="email">
            Email <span>(bắt buộc)</span>
          </label>
          <input
            required
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={(e) => setForm((current) => ({ ...current, email: e.target.value }))}
            disabled={locked || closed}
            aria-invalid={!!errors.email}
            aria-describedby={`email-help${errors.email ? " email-error" : ""}`}
          />
          <p id="email-help" className="helper">
            Ví dụ: ban@example.test. Không cần MSSV hoặc số điện thoại.
          </p>
          {errors.email && (
            <p id="email-error" className="field-error">
              {errors.email}
            </p>
          )}
        </div>

        {showTeamFields && (
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, marginTop: 16 }}>
            {allowsBoth && (
              <div className="club-filter-chips" style={{ marginBottom: 10 }} role="group" aria-label="Hình thức tham gia">
                <button type="button" aria-pressed={!joinAsTeam} onClick={() => setJoinAsTeam(false)}>
                  Đăng ký cá nhân
                </button>
                <button type="button" aria-pressed={joinAsTeam} onClick={() => setJoinAsTeam(true)}>
                  Đăng ký theo đội
                </button>
              </div>
            )}
            {(teamRequired || joinAsTeam) && (
              <>
                <h2 style={{ fontSize: "1.05rem" }}>
                  Đăng ký theo đội ({event.teamMin ?? 2}–{event.teamMax ?? 5} thành viên)
                </h2>
                <div className="field">
                  <label htmlFor="teamName">
                    Tên đội <span>(bắt buộc)</span>
                  </label>
                  <input
                    id="teamName"
                    value={form.teamName}
                    onChange={(e) => setForm((c) => ({ ...c, teamName: e.target.value }))}
                    disabled={locked || closed}
                    aria-invalid={!!errors.teamName}
                  />
                  {errors.teamName && <p className="field-error">{errors.teamName}</p>}
                </div>
                <div className="field">
                  <label htmlFor="teamMembers">Email các thành viên khác</label>
                  <textarea
                    id="teamMembers"
                    rows={2}
                    placeholder="tv2@example.test, tv3@example.test"
                    value={form.teamMembersText}
                    onChange={(e) => setForm((c) => ({ ...c, teamMembersText: e.target.value }))}
                    disabled={locked || closed}
                    aria-invalid={!!errors.teamMembers}
                  />
                  <p className="helper">Phân cách bằng dấu phẩy hoặc xuống dòng (không tính email của bạn).</p>
                  {errors.teamMembers && <p className="field-error">{errors.teamMembers}</p>}
                </div>
              </>
            )}
          </div>
        )}

        {questions.length > 0 && (
          <div id="custom-questions-section" style={{ borderTop: "1px solid var(--border)", paddingTop: 12, marginTop: 16 }}>
            <h2 style={{ fontSize: "1.05rem" }}>Câu hỏi từ Ban tổ chức</h2>
            {questions.map((q) => {
              const val = form.customAnswers[q.id];
              return (
                <div className="field" key={q.id}>
                  {q.type === "checkbox" ? (
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={val === true}
                        disabled={locked || closed}
                        onChange={(e) =>
                          setForm((c) => ({
                            ...c,
                            customAnswers: { ...c.customAnswers, [q.id]: e.target.checked },
                          }))
                        }
                      />
                      <span>
                        {q.label} {q.required && <small>(bắt buộc)</small>}
                      </span>
                    </label>
                  ) : (
                    <>
                      <label htmlFor={`cq-${q.id}`}>
                        {q.label} {q.required && <span>(bắt buộc)</span>}
                      </label>
                      {q.type === "textarea" ? (
                        <textarea
                          id={`cq-${q.id}`}
                          rows={3}
                          placeholder={q.placeholder}
                          value={typeof val === "string" ? val : ""}
                          disabled={locked || closed}
                          onChange={(e) =>
                            setForm((c) => ({
                              ...c,
                              customAnswers: { ...c.customAnswers, [q.id]: e.target.value },
                            }))
                          }
                        />
                      ) : q.type === "select" ? (
                        <select
                          id={`cq-${q.id}`}
                          value={typeof val === "string" ? val : ""}
                          disabled={locked || closed}
                          onChange={(e) =>
                            setForm((c) => ({
                              ...c,
                              customAnswers: { ...c.customAnswers, [q.id]: e.target.value },
                            }))
                          }
                        >
                          <option value="">-- Chọn --</option>
                          {(q.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={`cq-${q.id}`}
                          placeholder={q.placeholder}
                          value={typeof val === "string" ? val : ""}
                          disabled={locked || closed}
                          onChange={(e) =>
                            setForm((c) => ({
                              ...c,
                              customAnswers: { ...c.customAnswers, [q.id]: e.target.value },
                            }))
                          }
                        />
                      )}
                    </>
                  )}
                </div>
              );
            })}
            {errors.customAnswers && <p className="field-error">{errors.customAnswers}</p>}
          </div>
        )}

        <button
          className="button primary"
          style={{ width: "100%" }}
          type="submit"
          disabled={busy || !ready || storageError || (closed && !form.pending)}
        >
          {busy ? "Đang xử lý lượt gửi…" : form.pending ? "Đối soát cùng lượt gửi" : "Gửi đăng ký"}
        </button>
        <p role="status" aria-live="polite">
          {!ready
            ? "Đang chuẩn bị form và kiểm tra lượt gửi đang giữ."
            : busy
              ? "Đang chờ máy chủ xác nhận. Thông tin của bạn được giữ nguyên."
              : form.unknown
                ? "Nội dung tạm khóa để giữ nguyên lượt chưa xác định."
                : "Kết quả chỉ xuất hiện sau khi máy chủ lưu thành công."}
        </p>
      </form>
    </section>
  );
}
