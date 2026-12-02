import { notFound } from "next/navigation";
import { getEvent } from "../../../../src/application/registrations";
import { AppError } from "../../../../src/domain/registration";
import { store } from "../../../../src/infrastructure/postgres";
import { OwnerAccessForm } from "../../../../src/ui/OwnerAccessForm";
import { EventFailure } from "../../../../src/ui/EventFailure";
export const dynamic = "force-dynamic";
export default async function OwnerAccessFormPage({ params }: { params: Promise<{ eventCode: string }> }) {
  const { eventCode } = await params;
  let event;
  try { event = await getEvent(store, eventCode); }
  catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    return <EventFailure href={`/events/${eventCode}/lookup`} />;
  }
  return <OwnerAccessForm event={event} />;
}
