"use client";
import Link from "next/link";
import { EventForm } from "../../../../../src/mock/EventForm";
import { emptyEvent } from "../../../../../src/mock/store";

export default function NewEventPage() {
  return (
    <>
      <div className="mk-breadcrumb"><Link href="/mock/btc/events">Sự kiện</Link> / Tạo mới</div>
      <div className="mk-page-head"><div><h1>Tạo sự kiện</h1><p className="mk-muted">Điền đủ thông tin chính thống của sự kiện. Có thể lưu nháp và công bố sau.</p></div></div>
      <EventForm initial={emptyEvent()} />
    </>
  );
}
