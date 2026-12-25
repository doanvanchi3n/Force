"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BtcEventDetail } from "../contracts/btc-access";
import type {
  ClubSummary,
  CompetitionConfig,
  CompetitionExecutionMode,
  CompetitionParticipationMode,
  CompetitionResultMode,
  EventAgendaItem,
  EventFormat,
  EventQuestion,
  EventQuestionType,
  EventSession,
  FieldErrors,
} from "../contracts/registration";
import {
  defaultCompetitionConfig,
  EXECUTION_MODE_LABELS,
  PARTICIPATION_MODE_LABELS,
  RESULT_MODE_LABELS,
} from "../domain/competition";
import { hasGlobalCapability } from "../domain/rbac";
import { useWorkspace } from "./BtcEvent";
import { BtcShell, Checking, FailureNotice, isEventList, useBtcResource } from "./BtcSession";
import { PlusIcon, TrashIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { FORMAT_LABELS, PosterCover } from "./PosterUi";
import { ColorSwatchPicker } from "./UiPrimitives";

type Draft = {
  name: string;
  summary: string;
  description: string;
  category: string;
  format: EventFormat;
  coverTone: number;
  clubSlug: string;
  startsAt: string;
  endsAt: string;
  location: string;
  address: string;
  onlineUrl: string;
  capacity: string;
  acceptingRegistrations: boolean;
  published: boolean;
  requireApproval: boolean;
  waitlistEnabled: boolean;
  teamMode: boolean;
  teamMin: number;
  teamMax: number;
  visibility: "public" | "unlisted";
  certificateEnabled: boolean;
  recurrenceRule: string;
  audience: string;
  organizerName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  agenda: EventAgendaItem[];
  customQuestions: EventQuestion[];
  sessions: EventSession[];
  policyTitle: string;
  policyContent: string;
  competitionConfig: CompetitionConfig;
};

const CATEGORIES = ["Hội thảo", "Workshop", "Giao lưu", "Cuộc thi", "Tình nguyện", "Thể thao"];

function isoToVnInput(iso: string | undefined) {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms + 7 * 3_600_000).toISOString().slice(0, 16);
}

function initialDraft(event?: BtcEventDetail): Draft {
  return {
    name: event?.name ?? "",
    summary: event?.summary ?? "",
    description: event?.description ?? "",
    category: event?.category ?? "Hội thảo",
    format: event?.format ?? "offline",
    coverTone: event?.coverTone ?? 0,
    clubSlug: event?.clubSlug ?? "",
    startsAt: isoToVnInput(event?.startsAt),
    endsAt: isoToVnInput(event?.endsAt),
    location: event?.location ?? "",
    address: event?.address ?? "",
    onlineUrl: event?.onlineUrl ?? "",
    capacity: event?.capacity ? String(event.capacity) : "",
    acceptingRegistrations: event?.acceptingRegistrations ?? true,
    published: event?.published ?? true,
    requireApproval: event?.requireApproval ?? false,
    waitlistEnabled: event?.waitlistEnabled ?? false,
    teamMode: event?.teamMode ?? false,
    teamMin: event?.teamMin ?? 2,
    teamMax: event?.teamMax ?? 5,
    visibility: event?.visibility ?? "public",
    certificateEnabled: event?.certificateEnabled ?? true,
    recurrenceRule: event?.recurrenceRule ?? "",
    audience: event?.audience ?? "Sinh viên mọi khóa",
    organizerName: event?.organizerName ?? "CLB Kỹ năng Sinh viên",
    contactName: event?.contactName ?? "",
    contactEmail: event?.contactEmail ?? "",
    contactPhone: event?.contactPhone ?? "",
    agenda: event?.agenda ?? [],
    customQuestions: event?.customQuestions ?? [],
    sessions: event?.sessions ?? [],
    policyTitle: event?.policyTitle ?? "",
    policyContent: event?.policyContent ?? "",
    competitionConfig: event?.competitionConfig ? { ...defaultCompetitionConfig(), ...event.competitionConfig } : defaultCompetitionConfig(),
  };
}

const fields: [keyof FieldErrors, string][] = [
  ["name", "btc-event-name"],
  ["description", "btc-event-description"],
  ["startsAt", "btc-event-start"],
  ["endsAt", "btc-event-end"],
  ["location", "btc-event-location"],
  ["onlineUrl", "btc-event-online"],
  ["capacity", "btc-event-capacity"],
];

function EventEditorForm({
  mode,
  eventCode,
  initial,
}: {
  mode: "create" | "edit";
  eventCode?: string;
  initial?: BtcEventDetail;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(initial));
  const [clubs, setClubs] = useState<ClubSummary[]>([]);
  const [managedSlugs, setManagedSlugs] = useState<string[] | null>(null);
  const [actorRole, setActorRole] = useState<string>("admin");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const summary = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/btc/clubs", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (res.ok && Array.isArray(body?.data?.clubs)) {
          const allClubs = body.data.clubs as ClubSummary[];
          const role = String(body.data.role ?? "admin");
          setActorRole(role);
          if (role === "organizer" && Array.isArray(body.data.managedClubs)) {
            const leadSlugs = (body.data.managedClubs as { clubSlug: string; clubRole: string; clubStatus?: string }[])
              .filter((c) => c.clubRole === "lead" && c.clubStatus === "active")
              .map((c) => c.clubSlug);
            setManagedSlugs(leadSlugs);
            const scoped = allClubs.filter((c) => leadSlugs.includes(c.slug));
            setClubs(scoped);
            if (!initial?.clubSlug && scoped[0]) {
              setDraft((prev) => ({ ...prev, clubSlug: scoped[0].slug, organizerName: scoped[0].name }));
            }
          } else {
            setManagedSlugs(null);
            setClubs(allClubs.filter((c) => c.status !== "suspended"));
          }
        }
      })
      .catch(() => undefined);
  }, [initial?.clubSlug]);

  useEffect(() => {
    if (message) summary.current?.focus();
  }, [message]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  async function submit() {
    if (sending.current) return;
    sending.current = true;
    setSaving(true);
    setErrors({});
    setMessage("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    const payload = {
      name: draft.name,
      summary: draft.summary,
      description: draft.description,
      category: draft.category,
      format: draft.format,
      coverTone: draft.coverTone,
      clubSlug: draft.clubSlug || null,
      startsAt: draft.startsAt,
      endsAt: draft.endsAt,
      location: draft.location,
      address: draft.address,
      onlineUrl: draft.onlineUrl,
      capacity: draft.capacity.trim() ? Number(draft.capacity) : null,
      acceptingRegistrations: draft.acceptingRegistrations,
      published: draft.published,
      requireApproval: draft.requireApproval,
      waitlistEnabled: draft.waitlistEnabled,
      teamMode: draft.teamMode,
      teamMin: draft.teamMin,
      teamMax: draft.teamMax,
      visibility: draft.visibility,
      certificateEnabled: draft.certificateEnabled,
      recurrenceRule: draft.recurrenceRule || null,
      audience: draft.audience,
      organizerName: draft.organizerName,
      contactName: draft.contactName,
      contactEmail: draft.contactEmail,
      contactPhone: draft.contactPhone,
      agenda: draft.agenda,
      customQuestions: draft.customQuestions,
      sessions: draft.sessions,
      policyTitle: draft.policyTitle,
      policyContent: draft.policyContent,
      competitionConfig: draft.competitionConfig.enabled ? draft.competitionConfig : null,
    };
    try {
      const url = mode === "create" ? "/api/btc/events" : `/api/btc/events/${encodeURIComponent(eventCode!)}`;
      const response = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const body = await response.json();
      if (response.status === 401) {
        router.replace("/btc/login?reason=expired");
        return;
      }
      if (response.status === 403) {
        setMessage("Tài khoản này không được phép thực hiện thao tác này.");
        return;
      }
      if (response.status === 422) {
        setErrors(body?.fieldErrors ?? {});
        setMessage(typeof body?.message === "string" ? body.message : "Kiểm tra lại thông tin sự kiện.");
        return;
      }
      if (!response.ok || typeof body?.data?.eventCode !== "string") throw new Error("Unavailable");
      router.push(`/btc/events/${body.data.eventCode}`);
    } catch {
      setMessage(
        mode === "create"
          ? "Chưa xác định được sự kiện đã tạo hay chưa. Xem lại danh sách sự kiện trước khi tạo lại để tránh trùng."
          : "Chưa lưu được thay đổi. Kiểm tra kết nối rồi thử lại.",
      );
    } finally {
      window.clearTimeout(timeout);
      sending.current = false;
      setSaving(false);
    }
  }

  const describedBy = (key: keyof FieldErrors, help?: string) => [help, errors[key] ? `${key}-error` : ""].filter(Boolean).join(" ") || undefined;
  const error = (key: keyof FieldErrors) =>
    errors[key] && (
      <p id={`${key}-error`} className="field-error">
        {errors[key]}
      </p>
    );

  return (
    <div className="btc-bento">
      <section className="btc-card btc-event-form poster-card" aria-label="Thông tin sự kiện">
        {message && (
          <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="btc-event-error-title">
            <h2 id="btc-event-error-title">{mode === "create" ? "Chưa tạo được sự kiện" : "Chưa lưu được thay đổi"}</h2>
            <p>{message}</p>
            {fields
              .filter(([key]) => errors[key])
              .map(([key, id]) => (
                <p key={key}>
                  <a href={`#${id}`}>{errors[key]}</a>
                </p>
              ))}
          </div>
        )}

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="form-section-head">
            <span className="form-section-num">1</span>
            <h2>Thông tin cơ bản</h2>
          </div>
          <div className="field">
            <label htmlFor="btc-event-name">Tên sự kiện</label>
            <input
              id="btc-event-name"
              value={draft.name}
              maxLength={120}
              disabled={saving}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ví dụ: Workshop kỹ năng phỏng vấn"
              aria-invalid={!!errors.name}
              aria-describedby={describedBy("name")}
            />
            {error("name")}
          </div>

          <div className="field">
            <label htmlFor="btc-event-summary">Tóm tắt ngắn</label>
            <input
              id="btc-event-summary"
              value={draft.summary}
              maxLength={280}
              disabled={saving}
              onChange={(e) => set("summary", e.target.value)}
              placeholder="1–2 câu giới thiệu hiện trên thẻ sự kiện"
            />
          </div>

          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="btc-event-category">Thể loại</label>
              <select id="btc-event-category" value={draft.category} disabled={saving} onChange={(e) => set("category", e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="btc-event-format">Hình thức</label>
              <select
                id="btc-event-format"
                value={draft.format}
                disabled={saving}
                onChange={(e) => set("format", e.target.value as EventFormat)}
              >
                {(Object.keys(FORMAT_LABELS) as EventFormat[]).map((f) => (
                  <option key={f} value={f}>
                    {FORMAT_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="btc-event-club">Câu lạc bộ tổ chức</label>
              <select
                id="btc-event-club"
                value={draft.clubSlug}
                disabled={saving}
                onChange={(e) => {
                  const chosen = clubs.find((c) => c.slug === e.target.value);
                  setDraft((prev) => ({
                    ...prev,
                    clubSlug: e.target.value,
                    ...(chosen ? { organizerName: chosen.name } : {}),
                  }));
                }}
              >
                {actorRole !== "organizer" && <option value="">Mặc định</option>}
                {clubs.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                    {c.verified ? " ✓" : " (Cần Admin duyệt SK)"}
                  </option>
                ))}
              </select>
              {actorRole === "organizer" && managedSlugs !== null && managedSlugs.length === 0 && (
                <p className="field-error">Bạn chưa được gán làm Chủ nhiệm của CLB đang hoạt động nào.</p>
              )}
              {actorRole === "organizer" && clubs.find((c) => c.slug === draft.clubSlug && !c.verified) && (
                <p className="helper">
                  CLB này chưa bật tích Xác minh: sự kiện mới sẽ chuyển vào hàng đợi Quản trị viên kiểm duyệt trước khi công bố.
                </p>
              )}
            </div>
            <div className="field">
              <label>Màu bìa poster</label>
              <ColorSwatchPicker
                value={draft.coverTone}
                onChange={(tone) => set("coverTone", tone)}
                label="Màu bìa poster"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="btc-event-description">Mô tả</label>
            <textarea
              id="btc-event-description"
              rows={5}
              maxLength={2000}
              value={draft.description}
              disabled={saving}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Nội dung, diễn giả, đối tượng tham gia, những gì cần mang theo…"
              aria-invalid={!!errors.description}
              aria-describedby={describedBy("description", "btc-event-description-help")}
            />
            <p id="btc-event-description-help" className="helper">
              Hiện trên trang công khai. Xuống dòng được giữ nguyên.
            </p>
            {error("description")}
          </div>

          <div className="form-section-head">
            <span className="form-section-num">2</span>
            <h2>Thời gian & địa điểm</h2>
          </div>
          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="btc-event-start">
                Bắt đầu <span>(giờ Việt Nam)</span>
              </label>
              <input
                id="btc-event-start"
                type="datetime-local"
                value={draft.startsAt}
                disabled={saving}
                onChange={(e) => set("startsAt", e.target.value)}
                aria-invalid={!!errors.startsAt}
                aria-describedby={describedBy("startsAt")}
              />
              {error("startsAt")}
            </div>
            <div className="field">
              <label htmlFor="btc-event-end">
                Kết thúc <span>(giờ Việt Nam)</span>
              </label>
              <input
                id="btc-event-end"
                type="datetime-local"
                value={draft.endsAt}
                min={draft.startsAt || undefined}
                disabled={saving}
                onChange={(e) => set("endsAt", e.target.value)}
                aria-invalid={!!errors.endsAt}
                aria-describedby={describedBy("endsAt")}
              />
              {error("endsAt")}
            </div>
          </div>

          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="btc-event-location">Địa điểm</label>
              <input
                id="btc-event-location"
                value={draft.location}
                maxLength={160}
                disabled={saving}
                onChange={(e) => set("location", e.target.value)}
                placeholder="Ví dụ: Phòng hội thảo C2.01 · Cơ sở chính"
                aria-invalid={!!errors.location}
                aria-describedby={describedBy("location")}
              />
              {error("location")}
            </div>
            <div className="field">
              <label htmlFor="btc-event-address">Địa chỉ chi tiết</label>
              <input
                id="btc-event-address"
                value={draft.address}
                maxLength={200}
                disabled={saving}
                onChange={(e) => set("address", e.target.value)}
                placeholder="470 Trần Đại Nghĩa, Đà Nẵng"
              />
            </div>
          </div>

          {draft.format !== "offline" && (
            <div className="field">
              <label htmlFor="btc-event-online">Link phòng họp trực tuyến</label>
              <input
                id="btc-event-online"
                type="url"
                value={draft.onlineUrl}
                disabled={saving}
                onChange={(e) => set("onlineUrl", e.target.value)}
                placeholder="https://meet.example.com/..."
                aria-invalid={!!errors.onlineUrl}
              />
              <p className="helper">Chỉ hiển thị cho người đã đăng ký thành công.</p>
              {error("onlineUrl")}
            </div>
          )}

          <div className="form-section-head">
            <span className="form-section-num">3</span>
            <h2>Cấu hình đăng ký & nâng cao</h2>
          </div>
          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="btc-event-capacity">Sức chứa tối đa (để trống = không giới hạn)</label>
              <input
                id="btc-event-capacity"
                type="number"
                min={1}
                value={draft.capacity}
                disabled={saving}
                onChange={(e) => set("capacity", e.target.value)}
                aria-invalid={!!errors.capacity}
              />
              {error("capacity")}
            </div>
            <div className="field">
              <label htmlFor="btc-event-audience">Đối tượng tham gia</label>
              <input id="btc-event-audience" value={draft.audience} disabled={saving} onChange={(e) => set("audience", e.target.value)} />
            </div>
          </div>

          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="btc-event-visibility">Quyền hiển thị</label>
              <select
                id="btc-event-visibility"
                value={draft.visibility}
                disabled={saving}
                onChange={(e) => set("visibility", e.target.value as "public" | "unlisted")}
              >
                <option value="public">Công khai (hiện trên trang chủ)</option>
                <option value="unlisted">Riêng tư (chỉ người có link / mã QR)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="btc-event-recurrence">Lặp lại định kỳ</label>
              <select
                id="btc-event-recurrence"
                value={draft.recurrenceRule}
                disabled={saving}
                onChange={(e) => set("recurrenceRule", e.target.value)}
              >
                <option value="">Không lặp lại</option>
                <option value="weekly">Hàng tuần</option>
                <option value="biweekly">Hai tuần một lần</option>
                <option value="monthly">Hàng tháng</option>
              </select>
            </div>
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={draft.certificateEnabled}
              disabled={saving}
              onChange={(e) => set("certificateEnabled", e.target.checked)}
            />
            Cấp giấy chứng nhận tham dự điện tử cho người đã check-in
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={draft.acceptingRegistrations}
              disabled={saving}
              onChange={(e) => set("acceptingRegistrations", e.target.checked)}
            />
            Mở nhận đăng ký ngay sau khi tạo
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={draft.published} disabled={saving} onChange={(e) => set("published", e.target.checked)} />
            Công bố lên trang khám phá công khai
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={draft.requireApproval}
              disabled={saving}
              onChange={(e) => set("requireApproval", e.target.checked)}
            />
            Bật chế độ Ban tổ chức duyệt hồ sơ trước khi giữ chỗ
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={draft.waitlistEnabled}
              disabled={saving}
              onChange={(e) => set("waitlistEnabled", e.target.checked)}
            />
            Bật hàng chờ tự động khi hết sức chứa
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={draft.teamMode} disabled={saving} onChange={(e) => set("teamMode", e.target.checked)} />
            Cho phép đăng ký theo đội (cuộc thi / hackathon)
          </label>

          {draft.teamMode && (
            <div className="btc-form-row">
              <div className="field">
                <label htmlFor="btc-team-min">Số người tối thiểu / đội</label>
                <input
                  id="btc-team-min"
                  type="number"
                  min={1}
                  max={10}
                  value={draft.teamMin}
                  onChange={(e) => set("teamMin", Math.max(1, Number(e.target.value) || 2))}
                />
              </div>
              <div className="field">
                <label htmlFor="btc-team-max">Số người tối đa / đội</label>
                <input
                  id="btc-team-max"
                  type="number"
                  min={draft.teamMin}
                  max={20}
                  value={draft.teamMax}
                  onChange={(e) => set("teamMax", Math.max(draft.teamMin, Number(e.target.value) || 5))}
                />
              </div>
            </div>
          )}

          <div className="form-section-head">
            <span className="form-section-num">4</span>
            <h2>Câu hỏi riêng trong form đăng ký ({draft.customQuestions.length})</h2>
          </div>
          {draft.customQuestions.map((q, idx) => (
            <div key={q.id} className="btc-card" style={{ marginBottom: 10, background: "var(--background)", padding: 14 }}>
              <div className="btc-form-row">
                <div className="field" style={{ margin: "6px 0" }}>
                  <label>Nội dung câu hỏi</label>
                  <input
                    value={q.label}
                    placeholder="VD: Size áo, chế độ ăn, kinh nghiệm…"
                    onChange={(e) =>
                      set(
                        "customQuestions",
                        draft.customQuestions.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      )
                    }
                  />
                </div>
                <div className="field" style={{ margin: "6px 0" }}>
                  <label>Kiểu nhập</label>
                  <select
                    value={q.type}
                    onChange={(e) =>
                      set(
                        "customQuestions",
                        draft.customQuestions.map((item, i) => (i === idx ? { ...item, type: e.target.value as EventQuestionType } : item)),
                      )
                    }
                  >
                    <option value="text">Chữ ngắn</option>
                    <option value="textarea">Đoạn văn</option>
                    <option value="select">Chọn từ danh sách</option>
                    <option value="checkbox">Checkbox xác nhận</option>
                  </select>
                </div>
              </div>
              {q.type === "select" && (
                <div className="field" style={{ margin: "6px 0" }}>
                  <label>Các lựa chọn (phân cách bằng dấu phẩy)</label>
                  <input
                    value={(q.options ?? []).join(", ")}
                    placeholder="S, M, L, XL"
                    onChange={(e) =>
                      set(
                        "customQuestions",
                        draft.customQuestions.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                options: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              }
                            : item,
                        ),
                      )
                    }
                  />
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                <label className="checkbox-label" style={{ minHeight: 32 }}>
                  <input
                    type="checkbox"
                    checked={q.required}
                    onChange={(e) =>
                      set(
                        "customQuestions",
                        draft.customQuestions.map((item, i) => (i === idx ? { ...item, required: e.target.checked } : item)),
                      )
                    }
                  />
                  Bắt buộc trả lời
                </label>
                <button
                  type="button"
                  className="button secondary sm"
                  onClick={() =>
                    set(
                      "customQuestions",
                      draft.customQuestions.filter((_, i) => i !== idx),
                    )
                  }
                >
                  Xóa câu hỏi
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="button secondary sm"
            onClick={() =>
              set("customQuestions", [
                ...draft.customQuestions,
                { id: `q_${Date.now()}`, label: "", type: "text", required: false },
              ])
            }
          >
            <PlusIcon size={14} /> Thêm câu hỏi riêng
          </button>

          <div className="form-section-head">
            <span className="form-section-num">5</span>
            <h2>Lịch trình & phiên check-in</h2>
          </div>
          {draft.agenda.map((a, idx) => (
            <div key={a.id} className="btc-form-row" style={{ marginBottom: 8 }}>
              <input
                placeholder="Bắt đầu (08:00)"
                value={a.start}
                onChange={(e) =>
                  set(
                    "agenda",
                    draft.agenda.map((x, i) => (i === idx ? { ...x, start: e.target.value } : x)),
                  )
                }
              />
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  placeholder="Tên hoạt động"
                  value={a.title}
                  onChange={(e) =>
                    set(
                      "agenda",
                      draft.agenda.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                    )
                  }
                />
                <button
                  type="button"
                  className="btn-icon-only"
                  aria-label="Xóa mốc lịch trình"
                  onClick={() => set("agenda", draft.agenda.filter((_, i) => i !== idx))}
                >
                  <TrashIcon size={16} />
                </button>
              </div>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            <button
              type="button"
              className="button secondary sm"
              onClick={() => set("agenda", [...draft.agenda, { id: `a_${Date.now()}`, start: "08:00", end: "09:00", title: "" }])}
            >
              <PlusIcon size={14} /> Thêm mốc lịch trình
            </button>
            <button
              type="button"
              className="button secondary sm"
              onClick={() => set("sessions", [...draft.sessions, { id: `s_${Date.now()}`, name: `Buổi ${draft.sessions.length + 1}` }])}
            >
              <PlusIcon size={14} /> Thêm phiên check-in
            </button>
          </div>

          {draft.sessions.map((s, idx) => (
            <div key={s.id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <input
                placeholder="Tên phiên (VD: Buổi sáng)"
                value={s.name}
                onChange={(e) =>
                  set(
                    "sessions",
                    draft.sessions.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                  )
                }
              />
              <button
                type="button"
                className="btn-icon-only"
                aria-label="Xóa phiên check-in"
                onClick={() => set("sessions", draft.sessions.filter((_, i) => i !== idx))}
              >
                <TrashIcon size={16} />
              </button>
            </div>
          ))}

          <div className="form-section-head">
            <span className="form-section-num">6</span>
            <h2>Chính sách &amp; Thể lệ (Hội thảo / Cuộc thi)</h2>
          </div>
          <div className="field">
            <label htmlFor="btc-policy-title">Tiêu đề chính sách / thể lệ (tùy chọn)</label>
            <input
              id="btc-policy-title"
              maxLength={160}
              value={draft.policyTitle}
              disabled={saving}
              onChange={(e) => set("policyTitle", e.target.value)}
              placeholder="VD: Thể lệ cuộc thi & quy định tham dự"
            />
          </div>
          <div className="field">
            <label htmlFor="btc-policy-content">Nội dung chính sách / thể lệ</label>
            <textarea
              id="btc-policy-content"
              rows={4}
              maxLength={10000}
              value={draft.policyContent}
              disabled={saving}
              onChange={(e) => set("policyContent", e.target.value)}
              placeholder="Quy định check-in, trang phục, điều kiện dự thi, cách xử lý vi phạm… (Để trống nếu chưa có). Có thể đính kèm tệp PDF tại tab Tài liệu."
            />
          </div>

          <div className="form-section-head">
            <span className="form-section-num">7</span>
            <h2>Cấu hình Cuộc thi linh hoạt (tùy chọn)</h2>
          </div>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={draft.competitionConfig.enabled}
              disabled={saving}
              onChange={(e) =>
                set("competitionConfig", { ...draft.competitionConfig, enabled: e.target.checked })
              }
            />
            Bật nghiệp vụ quản lý Cuộc thi (nộp bài, giám khảo, vòng thi hoặc bảng kết quả)
          </label>
          {draft.competitionConfig.enabled && (
            <div className="btc-card" style={{ background: "var(--background)", padding: 14, display: "grid", gap: 10 }}>
              <div className="btc-form-row">
                <div className="field">
                  <label htmlFor="comp-part-mode">Hình thức tham gia</label>
                  <select
                    id="comp-part-mode"
                    value={draft.competitionConfig.participationMode}
                    onChange={(e) => {
                      const pm = e.target.value as CompetitionParticipationMode;
                      setDraft((prev) => ({
                        ...prev,
                        teamMode: pm === "team",
                        competitionConfig: { ...prev.competitionConfig, participationMode: pm },
                      }));
                    }}
                  >
                    {(Object.keys(PARTICIPATION_MODE_LABELS) as CompetitionParticipationMode[]).map((k) => (
                      <option key={k} value={k}>{PARTICIPATION_MODE_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="comp-exec-mode">Hình thức thực hiện</label>
                  <select
                    id="comp-exec-mode"
                    value={draft.competitionConfig.executionMode}
                    onChange={(e) => {
                      const em = e.target.value as CompetitionExecutionMode;
                      set("competitionConfig", {
                        ...draft.competitionConfig,
                        executionMode: em,
                        submissionEnabled: em === "submission" ? true : draft.competitionConfig.submissionEnabled && em !== "onsite",
                      });
                    }}
                  >
                    {(Object.keys(EXECUTION_MODE_LABELS) as CompetitionExecutionMode[]).map((k) => (
                      <option key={k} value={k}>{EXECUTION_MODE_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="comp-res-mode">Phương thức ghi nhận kết quả</label>
                <select
                  id="comp-res-mode"
                  value={draft.competitionConfig.resultMode}
                  onChange={(e) =>
                    set("competitionConfig", { ...draft.competitionConfig, resultMode: e.target.value as CompetitionResultMode })
                  }
                >
                  {(Object.keys(RESULT_MODE_LABELS) as CompetitionResultMode[]).map((k) => (
                    <option key={k} value={k}>{RESULT_MODE_LABELS[k]}</option>
                  ))}
                </select>
              </div>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.competitionConfig.submissionEnabled}
                  onChange={(e) => set("competitionConfig", { ...draft.competitionConfig, submissionEnabled: e.target.checked })}
                />
                Cho phép nộp sản phẩm dự thi qua liên kết (Google Drive, GitHub, video…)
              </label>
              {draft.competitionConfig.submissionEnabled && (
                <>
                  <div className="field">
                    <label htmlFor="comp-brief">Đề bài &amp; yêu cầu sản phẩm</label>
                    <textarea
                      id="comp-brief"
                      rows={3}
                      value={draft.competitionConfig.submissionBrief ?? ""}
                      onChange={(e) => set("competitionConfig", { ...draft.competitionConfig, submissionBrief: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="comp-instr">Hướng dẫn nộp &amp; quyền truy cập Drive</label>
                    <textarea
                      id="comp-instr"
                      rows={2}
                      value={draft.competitionConfig.submissionInstructions ?? ""}
                      onChange={(e) => set("competitionConfig", { ...draft.competitionConfig, submissionInstructions: e.target.value })}
                      placeholder="VD: Mở quyền 'Bất kỳ ai có liên kết đều xem được' trước khi nộp."
                    />
                  </div>
                </>
              )}
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.competitionConfig.useJudges}
                  onChange={(e) => set("competitionConfig", { ...draft.competitionConfig, useJudges: e.target.checked })}
                />
                Sử dụng Ban giám khảo chấm điểm &amp; nhận xét
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.competitionConfig.multiRound}
                  onChange={(e) =>
                    set("competitionConfig", {
                      ...draft.competitionConfig,
                      multiRound: e.target.checked,
                      rounds:
                        e.target.checked && !(draft.competitionConfig.rounds?.length)
                          ? [
                              { id: "vong-loai", name: "Vòng loại", order: 1 },
                              { id: "chung-ket", name: "Chung kết", order: 2 },
                            ]
                          : draft.competitionConfig.rounds,
                    })
                  }
                />
                Cuộc thi gồm nhiều vòng (VD: Vòng loại → Bán kết → Chung kết)
              </label>
              {draft.competitionConfig.multiRound && (
                <div style={{ display: "grid", gap: 6 }}>
                  {(draft.competitionConfig.rounds ?? []).map((rd, idx) => (
                    <div key={rd.id} style={{ display: "flex", gap: 8 }}>
                      <input
                        value={rd.name}
                        placeholder={`Tên vòng ${idx + 1}`}
                        onChange={(e) =>
                          set("competitionConfig", {
                            ...draft.competitionConfig,
                            rounds: (draft.competitionConfig.rounds ?? []).map((x, i) =>
                              i === idx ? { ...x, name: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="btn-icon-only"
                        aria-label="Xóa vòng thi"
                        onClick={() =>
                          set("competitionConfig", {
                            ...draft.competitionConfig,
                            rounds: (draft.competitionConfig.rounds ?? []).filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <TrashIcon size={15} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="button secondary sm"
                    style={{ width: "fit-content" }}
                    onClick={() =>
                      set("competitionConfig", {
                        ...draft.competitionConfig,
                        rounds: [
                          ...(draft.competitionConfig.rounds ?? []),
                          {
                            id: `round-${Date.now()}`,
                            name: `Vòng ${(draft.competitionConfig.rounds?.length ?? 0) + 1}`,
                            order: (draft.competitionConfig.rounds?.length ?? 0) + 1,
                          },
                        ],
                      })
                    }
                  >
                    <PlusIcon size={14} /> Thêm vòng thi
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="form-section-head">
            <span className="form-section-num">8</span>
            <h2>Liên hệ Ban tổ chức</h2>
          </div>
          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="btc-contact-name">Người phụ trách</label>
              <input id="btc-contact-name" value={draft.contactName} onChange={(e) => set("contactName", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="btc-contact-email">Email liên hệ</label>
              <input id="btc-contact-email" type="email" value={draft.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
            </div>
          </div>

          <div className="actions">
            <button className="button primary" disabled={saving}>
              {saving ? (mode === "create" ? "Đang tạo…" : "Đang lưu…") : mode === "create" ? "Tạo sự kiện" : "Lưu thay đổi"}
            </button>
            <Link className="button secondary" href={mode === "create" ? "/btc" : `/btc/events/${eventCode}`}>
              Hủy
            </Link>
          </div>
        </form>
      </section>

      <aside className="btc-side">
        <div className="btc-card sticky-preview">
          <p className="btc-card-label">Xem trước thẻ vé</p>
          <div className="ticket-card" style={{ transform: "none" }}>
            <div className="ticket-photo">
              <PosterCover tone={draft.coverTone} category={draft.category} title={draft.name} size="md" />
            </div>
            <div className="ticket-paper" style={{ border: "1px solid var(--border)" }}>
              <h3>{draft.name || "Tên sự kiện sẽ hiện ở đây"}</h3>
              <dl className="ticket-rows">
                <div>
                  <dt>Thể loại</dt>
                  <dd>{draft.category}</dd>
                </div>
                <div>
                  <dt>Hình thức</dt>
                  <dd>{FORMAT_LABELS[draft.format]}</dd>
                </div>
                <div>
                  <dt>Địa điểm</dt>
                  <dd>{draft.location || "Chưa nhập địa điểm"}</dd>
                </div>
                <div>
                  <dt>Sức chứa</dt>
                  <dd>{draft.capacity ? `${draft.capacity} chỗ` : "Không giới hạn"}</dd>
                </div>
              </dl>
              <div className="ticket-brand" aria-hidden="true">
                FORCE
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

/** D-14 + Mảng 1: `admin` hoặc `organizer` tạo sự kiện; `member` (cộng tác viên) thấy thông báo không có quyền. */
export function BtcCreateEventView() {
  const { data, failure, busy, leaving, reload, logout } = useBtcResource("/api/btc/events", isEventList);
  const canCreate = data
    ? hasGlobalCapability(data.principal.role, "create_event") || Boolean(data.principal.canCreateEvent)
    : false;

  return (
    <BtcShell
      principal={data?.principal}
      area="create"
      crumbs={[{ label: "Sự kiện", href: "/btc" }, { label: "Tạo sự kiện" }]}
      busy={busy}
      onReload={undefined}
      onLogout={data ? () => void logout() : undefined}
    >
      {!data && !failure && <Checking leaving={leaving} text="Đang xác minh phiên…" />}
      {failure && <FailureNotice failure={failure} />}
      {failure === "unavailable" && (
        <button className="button secondary" onClick={() => void reload()}>
          Thử lại
        </button>
      )}
      {data && !canCreate && (
        <div role="alert" className="notice warning">
          <h2>Chỉ Ban tổ chức được tạo sự kiện</h2>
          <p>Bạn là cộng tác viên, chỉ làm việc trên sự kiện được phân công.</p>
          <p>
            <Link className="button secondary" href="/btc">
              Về danh sách sự kiện
            </Link>
          </p>
        </div>
      )}
      {data && canCreate && (
        <>
          <section className="btc-hero">
            <p className="eyebrow">Ban tổ chức</p>
            <PageHeading>Tạo sự kiện</PageHeading>
            <p>Sự kiện mới có trang công khai riêng để mọi người xem thông tin và đăng ký.</p>
          </section>
          <EventEditorForm mode="create" />
        </>
      )}
    </BtcShell>
  );
}

export function BtcEditEventView() {
  const { event } = useWorkspace();
  if (!event.permissions.includes("edit_event")) {
    return (
      <div className="notice warning">
        <h2>Chưa có quyền sửa sự kiện</h2>
        <p>Bạn cần quyền “Sửa sự kiện & khách mời” để chỉnh sửa thông tin.</p>
      </div>
    );
  }
  return <EventEditorForm mode="edit" eventCode={event.eventCode} initial={event} />;
}
