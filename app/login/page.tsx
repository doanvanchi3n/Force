import type { Metadata } from "next";
import { UnifiedLogin } from "../../src/ui/UnifiedLogin";

export const metadata: Metadata = { title: "Đăng nhập · Force" };

export default function LoginPage() {
  return <UnifiedLogin />;
}
