import { redirect } from "next/navigation";
export default function Home() { redirect(`/events/${process.env.EVENT_PUBLIC_CODE ?? "force-dev"}`); }
