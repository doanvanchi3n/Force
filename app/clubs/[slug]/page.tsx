import { notFound } from "next/navigation";
import { getPublicClub } from "../../../src/application/registrations";
import { AppError } from "../../../src/domain/registration";
import { store } from "../../../src/infrastructure/postgres";
import { ClubDetailView } from "../../../src/ui/ClubPages";

export const dynamic = "force-dynamic";

export default async function ClubDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let result: Awaited<ReturnType<typeof getPublicClub>>;
  try {
    result = await getPublicClub(store, slug);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    return (
      <div className="notice warning">
        <h1>Chưa tải được thông tin CLB</h1>
        <p>Vui lòng thử lại sau.</p>
      </div>
    );
  }
  return <ClubDetailView club={result.club} events={result.events} />;
}
