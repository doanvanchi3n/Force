import type { Metadata } from "next";
import { ClubProposalForm } from "../../../src/ui/ClubProposalForm";

export const metadata: Metadata = { title: "Đề xuất mở Câu lạc bộ · Force" };

export default function RegisterClubPage() {
  return <ClubProposalForm />;
}
