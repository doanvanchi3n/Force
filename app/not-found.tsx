import { PendingLink as Link } from "../src/ui/PendingLink";
import { PageHeading } from "../src/ui/PageHeading";
export default function NotFound() {
  return <section className="panel narrow"><PageHeading>Không tìm thấy sự kiện</PageHeading><p>Đường dẫn này chưa có sự kiện được cấu hình. Hãy kiểm tra lại đường dẫn hoặc quay về sự kiện bản thử.</p><Link className="button primary" href="/">Về trang đầu</Link></section>;
}
