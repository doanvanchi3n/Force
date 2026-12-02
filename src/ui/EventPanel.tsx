import { PendingLink as Link } from "./PendingLink";
import type { EventDto } from "../contracts/registration";
import { PageHeading } from "./PageHeading";

export function eventTime(event: EventDto) {
  const format = new Intl.DateTimeFormat("vi-VN", { timeZone: event.timezone, dateStyle: "full", timeStyle: "short" });
  return `${format.format(new Date(event.startsAt))} – ${format.format(new Date(event.endsAt))}`;
}
export function EventPanel({ event }: { event: EventDto }) {
  return <div className="bento">
    <section className="event-story panel">
      <p className="eyebrow">Gặp gỡ · Chia sẻ · Kết nối</p>
      <PageHeading>{event.name}</PageHeading>
      <div className="letter-art" aria-hidden="true"><span>F</span><span>+</span><span>↗</span></div>
      <h2>Một không gian cho ý tưởng của bạn</h2>
      <p>{event.description}</p>
    </section>
    <section className="panel event-details" aria-labelledby="details-title">
      <p className="eyebrow">Thông tin sự kiện</p>
      <h2 id="details-title">Hẹn gặp bạn ở đây</h2>
      <dl>
        <dt>Thời gian</dt><dd>{eventTime(event)}</dd>
        <dt>Múi giờ</dt><dd>{event.timezone} (UTC+07:00)</dd>
        <dt>Địa điểm</dt><dd>{event.location}</dd>
        <dt>Nhận đăng ký</dt><dd><span className="badge">{event.acceptingRegistrations ? "Đang nhận đăng ký" : "Đã ngừng nhận đăng ký"}</span></dd>
      </dl>
      <div className="notice info"><strong>Điều kiện bản thử</strong><p>Chỉ dùng tên và email hư cấu. Đăng ký được ghi nhận ngay khi lưu; không có duyệt hoặc hàng chờ.</p></div>
      {event.acceptingRegistrations ? <Link className="button primary" href={`/events/${event.publicCode}/register`}>Đăng ký tham gia</Link> : <><button className="button primary" disabled>Đã ngừng nhận đăng ký</button><p>Chưa thể nhận lượt mới. Bạn vẫn có thể đọc thông tin sự kiện tại đây.</p></>}
      <Link className="button secondary" href={`/events/${event.publicCode}/lookup`}>Tìm lại hồ sơ riêng</Link>
    </section>
  </div>;
}
