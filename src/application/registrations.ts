import { createHash } from "node:crypto";
import type {
  ClubSummary,
  CreateRegistrationInput,
  EventDto,
  RegistrationReceipt,
} from "../contracts/registration";
import { AppError, parseCreate, validateAdvancedRegistration, validateFields } from "../domain/registration";

export type CreateCommand = Omit<CreateRegistrationInput, "accessSecret"> & {
  accessSecretHash: string;
  requestId: string;
  userId?: string | null;
};

export interface RegistrationStore {
  getEvent(publicCode: string): Promise<EventDto | null>;
  create(
    publicCode: string,
    command: CreateCommand,
    fingerprint: (eventId: string) => string,
  ): Promise<RegistrationReceipt>;
  listPublicEvents?(): Promise<EventDto[]>;
  listClubs?(): Promise<ClubSummary[]>;
  getClub?(slug: string): Promise<{ club: ClubSummary; events: EventDto[] } | null>;
  followClub?(slug: string, email: string): Promise<{ followed: boolean; followerCount: number } | null>;
  lookupByEmail?(email: string): Promise<{
    email: string;
    registrations: {
      displayCode: string;
      eventCode: string;
      eventName: string;
      startsAt: string;
      endsAt: string;
      location: string;
      status: string;
      createdAt: string;
      checkedAt: string | null;
      teamName: string | null;
      waitlistPosition: number | null;
    }[];
  }>;
}

export async function getEvent(store: RegistrationStore, code: string) {
  const event = await store.getEvent(code);
  if (!event) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  return event;
}

export async function listPublicEvents(store: RegistrationStore): Promise<EventDto[]> {
  return store.listPublicEvents ? store.listPublicEvents() : [];
}

export async function listPublicClubs(store: RegistrationStore): Promise<ClubSummary[]> {
  return store.listClubs ? store.listClubs() : [];
}

export async function getPublicClub(store: RegistrationStore, slug: string) {
  if (!store.getClub) throw new AppError("NOT_FOUND", 404, "Không tìm thấy câu lạc bộ.");
  const found = await store.getClub(slug);
  if (!found) throw new AppError("NOT_FOUND", 404, "Không tìm thấy câu lạc bộ.");
  return found;
}

export async function followPublicClub(store: RegistrationStore, slug: string, input: unknown) {
  const rawEmail = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>).email : undefined;
  const { email, fieldErrors } = validateFields({ name: "Follower", email: rawEmail });
  if (fieldErrors.email) throw new AppError("VALIDATION", 422, "Kiểm tra lại email theo dõi.", { email: fieldErrors.email });
  if (!store.followClub) throw new AppError("NOT_FOUND", 404, "Không tìm thấy câu lạc bộ.");
  const result = await store.followClub(slug, email);
  if (!result) throw new AppError("NOT_FOUND", 404, "Không tìm thấy câu lạc bộ.");
  return result;
}

export async function createRegistration(
  store: RegistrationStore,
  code: string,
  input: unknown,
  requestId: string,
  userId?: string | null,
) {
  const parsed = parseCreate(input);
  const existingEvent = await store.getEvent(code);
  if (existingEvent) {
    validateAdvancedRegistration(existingEvent, parsed);
  }
  const { accessSecret, ...fields } = parsed;
  const accessSecretHash = createHash("sha256").update(accessSecret).digest("hex");
  return store.create(code, { ...fields, accessSecretHash, requestId, ...(userId ? { userId } : {}) }, (eventId) =>
    createHash("sha256")
      .update(
        JSON.stringify({
          command: "create",
          eventId,
          name: parsed.name,
          email: parsed.email,
          accessSecretHash,
          ...(parsed.customAnswers ? { customAnswers: parsed.customAnswers } : {}),
          ...(parsed.teamName ? { teamName: parsed.teamName } : {}),
          ...(parsed.teamMembers?.length ? { teamMembers: parsed.teamMembers } : {}),
        }),
      )
      .digest("hex"),
  );
}
