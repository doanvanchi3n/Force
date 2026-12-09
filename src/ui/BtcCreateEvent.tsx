"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FieldErrors } from "../contracts/registration";
import { BtcShell, Checking, FailureNotice, isEventList, useBtcResource } from "./BtcSession";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

type Draft = { name: string; description: string; startsAt: string; endsAt: string; location: string; acceptingRegistrations: boolean };
const fields: [keyof FieldErrors, string][] = [["name", "btc-event-name"], ["description", "btc-event-description"], ["startsAt", "btc-event-start"], ["endsAt", "btc-event-end"], ["location", "btc-event-location"]];
/** D-14: Ban tổ chức tạo sự kiện; cộng tác viên thấy thông báo không có quyền. Giờ nhập theo giờ Việt Nam. */
export function BtcCreateEventView() {
  const router = useRouter();
  const { data, failure, busy, leaving, reload, logout } = useBtcResource("/api/btc/events", isEventList);
  const [draft, setDraft] = useState<Draft>({ name: "", description: "", startsAt: "", endsAt: "", location: "", acceptingRegistrations: true });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => { if (message) summary.current?.focus(); }, [message]);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  async function submit() {
    if (sending.current) return;
    sending.current = true; setSaving(true); setErrors({}); setMessage("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch("/api/btc/events", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft), signal: controller.signal });
      const body = await response.json();
      if (response.status === 401) { router.replace("/btc/login?reason=expired"); return; }
      if (response.status === 403) { setMessage("Tài khoản này không được tạo sự kiện."); return; }
      if (response.status === 422) { setErrors(body?.fieldErrors ?? {}); setMessage(typeof body?.message === "string" ? body.message : "Kiểm tra lại thông tin sự kiện."); return; }
      if (!response.ok || typeof body?.data?.eventCode !== "string") throw new Error("Unavailable");
      router.push(`/btc/events/${body.data.eventCode}`);
    } catch { setMessage("Chưa xác định được sự kiện đã tạo hay chưa. Xem lại danh sách sự kiện trước khi tạo lại để tránh trùng."); }
    finally { window.clearTimeout(timeout); sending.current = false; setSaving(false); }
  }
  const describedBy = (key: keyof FieldErrors, help?: string) => [help, errors[key] ? `${key}-error` : ""].filter(Boolean).join(" ") || undefined;
  const error = (key: keyof FieldErrors) => errors[key] && <p id={`${key}-error`} className="field-error">{errors[key]}</p>;
  return <BtcShell principal={data?.principal} crumbs={[{ label: "Sự kiện", href: "/btc" }, { label: "Tạo sự kiện" }]} busy={busy || saving} onReload={undefined} onLogout={data ? () => void logout() : undefined}>
    {!data && !failure && <Checking leaving={leaving} text="Đang xác minh phiên…" />}
    {failure && <FailureNotice failure={failure} />}
    {failure === "unavailable" && <button className="button secondary" onClick={() => void reload()}>Thử lại</button>}
    {data && data.principal.role !== "admin" && <div role="alert" className="notice warning"><h2>Chỉ Ban tổ chức được tạo sự kiện</h2><p>Bạn là cộng tác viên, chỉ làm việc trên sự kiện được phân công.</p><p><Link className="button secondary" href="/btc">Về danh sách sự kiện</Link></p></div>}
    {data?.principal.role === "admin" && <>
      <section className="btc-hero"><p className="eyebrow">Ban tổ chức</p><PageHeading>Tạo sự kiện</PageHeading>
        <p>Sự kiện mới có trang công khai riêng để mọi người xem thông tin và đăng ký.</p></section>
      <section className="btc-card btc-event-form" aria-label="Thông tin sự kiện">
        {message && <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="btc-event-error-title"><h2 id="btc-event-error-title">Chưa tạo được sự kiện</h2><p>{message}</p>
          {fields.filter(([key]) => errors[key]).map(([key, id]) => <p key={key}><a href={`#${id}`}>{errors[key]}</a></p>)}</div>}
        <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <div className="field"><label htmlFor="btc-event-name">Tên sự kiện</label>
            <input id="btc-event-name" value={draft.name} maxLength={120} disabled={saving} onChange={(e) => set("name", e.target.value)} placeholder="Ví dụ: Workshop kỹ năng phỏng vấn" aria-invalid={!!errors.name} aria-describedby={describedBy("name")} />{error("name")}</div>
          <div className="field"><label htmlFor="btc-event-description">Mô tả</label>
            <textarea id="btc-event-description" rows={5} maxLength={2000} value={draft.description} disabled={saving} onChange={(e) => set("description", e.target.value)} placeholder="Nội dung, diễn giả, đối tượng tham gia, những gì cần mang theo…" aria-invalid={!!errors.description} aria-describedby={describedBy("description", "btc-event-description-help")} />
            <p id="btc-event-description-help" className="helper">Hiện trên trang công khai. Xuống dòng được giữ nguyên.</p>{error("description")}</div>
          <div className="btc-form-row">
            <div className="field"><label htmlFor="btc-event-start">Bắt đầu <span>(giờ Việt Nam)</span></label>
              <input id="btc-event-start" type="datetime-local" value={draft.startsAt} disabled={saving} onChange={(e) => set("startsAt", e.target.value)} aria-invalid={!!errors.startsAt} aria-describedby={describedBy("startsAt")} />{error("startsAt")}</div>
            <div className="field"><label htmlFor="btc-event-end">Kết thúc <span>(giờ Việt Nam)</span></label>
              <input id="btc-event-end" type="datetime-local" value={draft.endsAt} min={draft.startsAt || undefined} disabled={saving} onChange={(e) => set("endsAt", e.target.value)} aria-invalid={!!errors.endsAt} aria-describedby={describedBy("endsAt")} />{error("endsAt")}</div>
          </div>
          <div className="field"><label htmlFor="btc-event-location">Địa điểm</label>
            <input id="btc-event-location" value={draft.location} maxLength={160} disabled={saving} onChange={(e) => set("location", e.target.value)} placeholder="Ví dụ: Phòng hội thảo C2.01 · Cơ sở chính" aria-invalid={!!errors.location} aria-describedby={describedBy("location")} />{error("location")}</div>
          <label className="checkbox-label"><input type="checkbox" checked={draft.acceptingRegistrations} disabled={saving} onChange={(e) => set("acceptingRegistrations", e.target.checked)} />Mở nhận đăng ký ngay sau khi tạo</label>
          <div className="actions"><button className="button primary" disabled={saving}>{saving ? "Đang tạo…" : "Tạo sự kiện"}</button><Link className="button secondary" href="/btc">Hủy</Link></div>
        </form>
      </section>
    </>}
  </BtcShell>;
}
