import { PendingLink as Link } from "./PendingLink";
import { PageHeading } from "./PageHeading";
export function EventFailure({ href }: { href: string }) {
  return <section className="panel narrow"><PageHeading>Chưa tải được sự kiện</PageHeading><p role="alert">Hệ thống tạm thời không thể đọc thông tin. Chưa thể nhận đăng ký lúc này.</p><Link className="button primary" href={href}>Thử tải lại</Link></section>;
}
