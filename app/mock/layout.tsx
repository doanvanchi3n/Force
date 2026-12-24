import type { Metadata } from "next";
import { Anton, Be_Vietnam_Pro } from "next/font/google";
import { MockStoreProvider } from "../../src/mock/store";
import { Toasts } from "../../src/mock/ui";
import "./mock.css";

// Phong cách poster: chữ tiêu đề đậm hẹp (Anton) + chữ thân hỗ trợ tiếng Việt (Be Vietnam Pro).
const display = Anton({ weight: "400", subsets: ["latin", "vietnamese"], variable: "--mk-display", display: "swap" });
const body = Be_Vietnam_Pro({ weight: ["400", "500", "600", "700", "800"], subsets: ["latin", "vietnamese"], variable: "--mk-body", display: "swap" });

export const metadata: Metadata = { title: "Force · Bản mẫu giao diện", robots: { index: false } };

/** Bản mẫu UI hai vai trò dùng dữ liệu giả, chưa nối backend. */
export default function MockLayout({ children }: { children: React.ReactNode }) {
  return <MockStoreProvider><div className={`mk ${display.variable} ${body.variable}`}>{children}<Toasts /></div></MockStoreProvider>;
}
