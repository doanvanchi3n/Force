import type { Metadata } from "next";
import { BtcLoginForm } from "../../../src/ui/BtcLoginForm";
export const metadata: Metadata = { title: "Đăng nhập BTC · Force" };
export default function BtcLoginPage() { return <BtcLoginForm />; }
