import { createHash } from "node:crypto";
import type { CreateRegistrationInput, EventDto, RegistrationReceipt } from "../contracts/registration";
import { AppError, parseCreate } from "../domain/registration";

export type CreateCommand = Omit<CreateRegistrationInput, "accessSecret"> & { accessSecretHash: string; requestId: string };
export interface RegistrationStore {
  getEvent(publicCode: string): Promise<EventDto | null>;
  create(publicCode: string, command: CreateCommand, fingerprint: (eventId: string) => string): Promise<RegistrationReceipt>;
}
export async function getEvent(store: RegistrationStore, code: string) {
  const event = await store.getEvent(code);
  if (!event) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  return event;
}
export async function createRegistration(store: RegistrationStore, code: string, input: unknown, requestId: string) {
  const parsed = parseCreate(input);
  const { accessSecret, ...fields } = parsed;
  const accessSecretHash = createHash("sha256").update(accessSecret).digest("hex");
  return store.create(code, { ...fields, accessSecretHash, requestId }, (eventId) => createHash("sha256")
    .update(JSON.stringify({ command: "create", eventId, name: parsed.name, email: parsed.email, accessSecretHash })).digest("hex"));
}
