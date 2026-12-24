"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EventForm } from "../../../../../../src/mock/EventForm";
import { useMock } from "../../../../../../src/mock/store";
import { Empty } from "../../../../../../src/mock/ui";

export default function EditEventPage() {
  const { slug } = useParams<{ slug: string }>();
  const event = useMock().events.find((e) => e.slug === slug);
  if (!event) return <div className="mk-card"><Empty title="Không tìm thấy sự kiện"><Link href="/mock/btc/events">Về danh sách</Link></Empty></div>;
  return (
    <>
      <div className="mk-breadcrumb"><Link href="/mock/btc/events">Sự kiện</Link> / <Link href={`/mock/btc/events/${event.slug}`}>{event.title}</Link> / Chỉnh sửa</div>
      <div className="mk-page-head"><div><h1>Chỉnh sửa sự kiện</h1><p className="mk-muted">Thay đổi sẽ hiện ngay trên trang công khai.</p></div></div>
      <EventForm key={event.id} initial={event} />
    </>
  );
}
