import pg from "pg";
import type {
  ClubSummary,
  EventAgendaItem,
  EventDto,
  EventGuest,
  EventQuestion,
  EventSession,
  RegistrationInitialStatus,
  RegistrationReceipt,
} from "../contracts/registration";
import type { CreateCommand, RegistrationStore } from "../application/registrations";
import { AppError } from "../domain/registration";

const dbUrl = process.env.DATABASE_URL ?? "";
const dbNeedsSsl =
  process.env.DATABASE_SSL === "true" ||
  /supabase\.(co|com)|neon\.tech|sslmode=require/i.test(dbUrl);

export const pool = new pg.Pool({
  connectionString: dbUrl || undefined,
  max: 10,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 5_000,
  idleTimeoutMillis: 10_000,
  ...(dbNeedsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});
pool.on("error", () => console.error(JSON.stringify({ action: "db_pool", code: "TEMPORARY_FAILURE" })));

function asArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

function eventDto(row: Record<string, unknown>): EventDto {
  return {
    id: String(row.id),
    publicCode: String(row.public_code),
    name: String(row.name),
    description: String(row.description),
    startsAt: (row.starts_at as Date).toISOString(),
    endsAt: (row.ends_at as Date).toISOString(),
    timezone: String(row.timezone),
    location: String(row.location),
    acceptingRegistrations: Boolean(row.accepting_registrations),
    ...(row.summary !== undefined ? { summary: String(row.summary ?? "") } : {}),
    ...(row.category !== undefined ? { category: String(row.category ?? "Hội thảo") } : {}),
    ...(row.format !== undefined ? { format: String(row.format ?? "offline") as EventDto["format"] } : {}),
    ...(row.cover_tone !== undefined ? { coverTone: Number(row.cover_tone ?? 0) } : {}),
    ...(row.address !== undefined ? { address: String(row.address ?? "") } : {}),
    ...(row.online_url !== undefined ? { onlineUrl: String(row.online_url ?? "") } : {}),
    ...(row.capacity !== undefined ? { capacity: row.capacity === null ? null : Number(row.capacity) } : {}),
    ...(row.active_registrations !== undefined ? { activeRegistrations: Number(row.active_registrations ?? 0) } : {}),
    ...(row.registration_deadline !== undefined
      ? { registrationDeadline: row.registration_deadline ? (row.registration_deadline as Date).toISOString() : null }
      : {}),
    ...(row.published !== undefined ? { published: Boolean(row.published) } : {}),
    ...(row.cancelled !== undefined ? { cancelled: Boolean(row.cancelled) } : {}),
    ...(row.approval_status !== undefined ? { approvalStatus: String(row.approval_status) as EventDto["approvalStatus"] } : {}),
    ...(row.approval_note !== undefined ? { approvalNote: row.approval_note ? String(row.approval_note) : null } : {}),
    ...(row.club_verified !== undefined ? { clubVerified: Boolean(row.club_verified) } : {}),
    ...(row.avg_rating !== undefined ? { avgRating: row.avg_rating === null ? null : Number(row.avg_rating) } : {}),
    ...(row.feedback_count !== undefined ? { feedbackCount: Number(row.feedback_count ?? 0) } : {}),
    ...(row.visibility !== undefined ? { visibility: String(row.visibility) as EventDto["visibility"] } : {}),
    ...(row.featured !== undefined ? { featured: Boolean(row.featured) } : {}),
    ...(row.hidden_by_admin !== undefined ? { hiddenByAdmin: Boolean(row.hidden_by_admin) } : {}),
    ...(row.materials !== undefined ? { materials: asArray<{ title: string; url: string }>(row.materials) } : {}),
    ...(row.certificate_enabled !== undefined ? { certificateEnabled: Boolean(row.certificate_enabled) } : {}),
    ...(row.recurrence_rule !== undefined ? { recurrenceRule: row.recurrence_rule ? String(row.recurrence_rule) : null } : {}),
    ...(row.policy_title !== undefined ? { policyTitle: String(row.policy_title ?? "") } : {}),
    ...(row.policy_content !== undefined ? { policyContent: String(row.policy_content ?? "") } : {}),
    ...(row.competition_config !== undefined ? { competitionConfig: (row.competition_config ?? null) as EventDto["competitionConfig"] } : {}),
    ...(row.audience !== undefined ? { audience: String(row.audience ?? "") } : {}),
    ...(row.organizer_name !== undefined ? { organizerName: String(row.organizer_name ?? "") } : {}),
    ...(row.contact_name !== undefined ? { contactName: String(row.contact_name ?? "") } : {}),
    ...(row.contact_email !== undefined ? { contactEmail: String(row.contact_email ?? "") } : {}),
    ...(row.contact_phone !== undefined ? { contactPhone: String(row.contact_phone ?? "") } : {}),
    ...(row.tags !== undefined ? { tags: asArray<string>(row.tags) } : {}),
    ...(row.guests !== undefined ? { guests: asArray<EventGuest>(row.guests) } : {}),
    ...(row.agenda !== undefined ? { agenda: asArray<EventAgendaItem>(row.agenda) } : {}),
    ...(row.custom_questions !== undefined ? { customQuestions: asArray<EventQuestion>(row.custom_questions) } : {}),
    ...(row.require_approval !== undefined ? { requireApproval: Boolean(row.require_approval) } : {}),
    ...(row.waitlist_enabled !== undefined ? { waitlistEnabled: Boolean(row.waitlist_enabled) } : {}),
    ...(row.team_mode !== undefined ? { teamMode: Boolean(row.team_mode) } : {}),
    ...(row.team_min !== undefined ? { teamMin: Number(row.team_min ?? 2) } : {}),
    ...(row.team_max !== undefined ? { teamMax: Number(row.team_max ?? 5) } : {}),
    ...(row.sessions !== undefined ? { sessions: asArray<EventSession>(row.sessions) } : {}),
    ...(row.club_slug !== undefined ? { clubSlug: row.club_slug ? String(row.club_slug) : null } : {}),
    ...(row.club_name !== undefined ? { clubName: row.club_name ? String(row.club_name) : null } : {}),
  };
}

const PUBLIC_EVENT_SELECT = `
  SELECT e.id, e.public_code, e.name, e.summary, e.description, e.category, e.format, e.cover_tone,
    e.starts_at, e.ends_at, e.timezone, e.location, e.address, e.online_url,
    e.capacity, e.registration_deadline, e.accepting_registrations, e.published, e.cancelled,
    e.approval_status, e.approval_note,
    e.audience, e.organizer_name, e.contact_name, e.contact_email, e.contact_phone,
    e.tags, e.guests, e.agenda, e.custom_questions, e.require_approval, e.waitlist_enabled,
    e.team_mode, e.team_min, e.team_max, e.sessions,
    e.visibility, e.featured, e.hidden_by_admin, e.materials, e.certificate_enabled, e.recurrence_rule,
    e.policy_title, e.policy_content, e.competition_config,
    c.slug AS club_slug, c.name AS club_name, c.verified AS club_verified,
    (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status IN ('registered', 'checked')) AS active_registrations,
    (SELECT round(avg(f.rating)::numeric, 1) FROM event_feedbacks f WHERE f.event_id = e.id AND f.hidden = false) AS avg_rating,
    (SELECT count(*)::int FROM event_feedbacks f WHERE f.event_id = e.id AND f.hidden = false) AS feedback_count
  FROM events e
  LEFT JOIN clubs c ON c.id = e.club_id
`;

export class PostgresRegistrationStore implements RegistrationStore {
  constructor(private db: pg.Pool = pool) {}

  async getEvent(code: string) {
    const { rows } = await this.db.query(`${PUBLIC_EVENT_SELECT} WHERE e.public_code = $1`, [code]);
    if (!rows[0]) return null;
    const dto = eventDto(rows[0]);
    // Không lộ link tham gia trực tuyến công khai trước khi đăng ký
    if (dto.onlineUrl) dto.onlineUrl = "";
    return dto;
  }

  async listPublicEvents(): Promise<EventDto[]> {
    const { rows } = await this.db.query(
      `${PUBLIC_EVENT_SELECT} WHERE e.published = true AND e.cancelled = false AND e.approval_status = 'approved' AND e.visibility = 'public' AND e.hidden_by_admin = false AND (c.id IS NULL OR c.status = 'active') ORDER BY e.featured DESC, e.starts_at ASC, e.id ASC`,
    );
    return rows.map((row) => {
      const dto = eventDto(row);
      if (dto.onlineUrl) dto.onlineUrl = "";
      return dto;
    });
  }

  async listClubs(): Promise<ClubSummary[]> {
    const { rows } = await this.db.query(`
      SELECT c.id, c.slug, c.name, c.short_name, c.tagline, c.description, c.category, c.cover_tone, c.logo_url, c.cover_image_url, c.contact_email, c.status, c.verified,
        (SELECT count(*)::int FROM events e WHERE e.club_id = c.id AND e.published = true AND e.cancelled = false AND e.approval_status = 'approved') AS event_count,
        (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
      FROM clubs c
      WHERE c.status = 'active'
      ORDER BY c.verified DESC, c.name ASC
    `);
    return rows.map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      shortName: String(r.short_name ?? ""),
      tagline: String(r.tagline ?? ""),
      description: String(r.description ?? ""),
      category: String(r.category ?? "Học thuật"),
      coverTone: Number(r.cover_tone ?? 0),
      logoUrl: String(r.logo_url ?? ""),
      coverImageUrl: String(r.cover_image_url ?? ""),
      contactEmail: String(r.contact_email ?? ""),
      eventCount: Number(r.event_count ?? 0),
      followerCount: Number(r.follower_count ?? 0),
      status: (r.status ?? "active") as ClubSummary["status"],
      verified: Boolean(r.verified),
    }));
  }

  async getClub(slug: string): Promise<{ club: ClubSummary; events: EventDto[] } | null> {
    const { rows } = await this.db.query(
      `SELECT c.id, c.slug, c.name, c.short_name, c.tagline, c.description, c.category, c.cover_tone, c.logo_url, c.cover_image_url, c.contact_email, c.status, c.verified,
        (SELECT count(*)::int FROM events e WHERE e.club_id = c.id AND e.published = true AND e.cancelled = false AND e.approval_status = 'approved') AS event_count,
        (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
      FROM clubs c WHERE c.slug = $1 AND c.status = 'active'`,
      [slug],
    );
    if (!rows[0]) return null;
    const r = rows[0];
    const club: ClubSummary = {
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      shortName: String(r.short_name ?? ""),
      tagline: String(r.tagline ?? ""),
      description: String(r.description ?? ""),
      category: String(r.category ?? "Học thuật"),
      coverTone: Number(r.cover_tone ?? 0),
      logoUrl: String(r.logo_url ?? ""),
      coverImageUrl: String(r.cover_image_url ?? ""),
      contactEmail: String(r.contact_email ?? ""),
      eventCount: Number(r.event_count ?? 0),
      followerCount: Number(r.follower_count ?? 0),
      status: (r.status ?? "active") as ClubSummary["status"],
      verified: Boolean(r.verified),
    };
    const { rows: eventRows } = await this.db.query(
      `${PUBLIC_EVENT_SELECT} WHERE e.club_id = $1 AND e.published = true AND e.cancelled = false AND e.approval_status = 'approved' ORDER BY e.starts_at ASC`,
      [r.id],
    );
    return {
      club,
      events: eventRows.map((row) => {
        const dto = eventDto(row);
        if (dto.onlineUrl) dto.onlineUrl = "";
        return dto;
      }),
    };
  }

  async followClub(slug: string, email: string): Promise<{ followed: boolean; followerCount: number } | null> {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      const { rows: [club] } = await tx.query("SELECT id FROM clubs WHERE slug = $1", [slug]);
      if (!club) {
        await tx.query("ROLLBACK");
        return null;
      }
      await tx.query(
        "INSERT INTO club_followers(club_id, follower_email) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [club.id, email],
      );
      const { rows: [cnt] } = await tx.query("SELECT count(*)::int AS c FROM club_followers WHERE club_id = $1", [club.id]);
      await tx.query("COMMIT");
      return { followed: true, followerCount: cnt.c };
    } catch (error) {
      await tx.query("ROLLBACK");
      throw error;
    } finally {
      tx.release();
    }
  }

  async create(
    code: string,
    command: CreateCommand,
    makeFingerprint: (eventId: string) => string,
  ): Promise<RegistrationReceipt> {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      // Cùng scope/key chờ lượt đầu commit rồi đọc receipt tại snapshot READ COMMITTED mới.
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
        JSON.stringify([code, "create", command.accessSecretHash, command.requestKey]),
      ]);
      const { rows: [event] } = await tx.query(
        `SELECT id, accepting_registrations, published, cancelled, approval_status, capacity, waitlist_enabled, require_approval, registration_deadline
         FROM events WHERE public_code = $1`,
        [code],
      );
      if (!event) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const fingerprint = makeFingerprint(String(event.id));
      const { rows: [receipt] } = await tx.query(
        "SELECT fingerprint, result FROM command_receipts WHERE event_id = $1 AND command = 'create' AND access_secret_hash = $2 AND request_key = $3",
        [event.id, command.accessSecretHash, command.requestKey],
      );
      if (receipt) {
        if (receipt.fingerprint !== fingerprint) {
          throw new AppError("STATE_CONFLICT", 409, "Lượt gửi đã có nội dung khác. Hãy đối soát lượt đang giữ.");
        }
        await tx.query("COMMIT");
        return receipt.result as RegistrationReceipt;
      }

      if (!event.accepting_registrations || event.cancelled || !event.published || event.approval_status !== "approved") {
        throw new AppError("REGISTRATION_CLOSED", 409, "Sự kiện đã ngừng nhận đăng ký hoặc chưa được công bố. Hãy quay lại thông tin sự kiện.");
      }
      if (event.registration_deadline && (event.registration_deadline as Date).getTime() < Date.now()) {
        throw new AppError("REGISTRATION_CLOSED", 409, "Đã quá hạn đăng ký của sự kiện này.");
      }

      let initialStatus: RegistrationInitialStatus = "registered";
      let waitlistPosition: number | null = null;

      if (event.require_approval) {
        initialStatus = "pending_approval";
      } else if (event.capacity !== null) {
        await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`event-cap:${event.id}`]);
        const { rows: [cnt] } = await tx.query(
          "SELECT count(*)::int AS active FROM registrations WHERE event_id = $1 AND status IN ('registered', 'checked')",
          [event.id],
        );
        if (cnt.active >= event.capacity) {
          if (event.waitlist_enabled) {
            initialStatus = "waitlisted";
            const { rows: [pos] } = await tx.query(
              "SELECT coalesce(max(waitlist_position), 0)::int + 1 AS next_pos FROM registrations WHERE event_id = $1 AND status = 'waitlisted'",
              [event.id],
            );
            waitlistPosition = pos.next_pos;
          } else {
            throw new AppError("REGISTRATION_CLOSED", 409, "Sự kiện đã đủ số lượng người tham gia.");
          }
        }
      }

      const { rows: [registration] } = await tx.query(
        `INSERT INTO registrations(event_id, user_id, name, normalized_email, access_secret_hash, status, custom_answers, team_name, team_members, waitlist_position)
         SELECT id, $10, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9
         FROM events WHERE id = $1 AND accepting_registrations AND NOT cancelled AND published AND approval_status = 'approved'
         ON CONFLICT (event_id, normalized_email) DO NOTHING
         RETURNING id, display_code, status, created_at, waitlist_position, team_name`,
        [
          event.id,
          command.name,
          command.email,
          command.accessSecretHash,
          initialStatus,
          JSON.stringify(command.customAnswers ?? {}),
          command.teamName ?? null,
          JSON.stringify(command.teamMembers ?? []),
          waitlistPosition,
          command.userId ?? null,
        ],
      );

      if (!registration) {
        const { rows: [currentEvent] } = await tx.query(
          "SELECT accepting_registrations, cancelled, published, approval_status FROM events WHERE id = $1",
          [event.id],
        );
        if (!currentEvent) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
        if (!currentEvent.accepting_registrations || currentEvent.cancelled || !currentEvent.published || currentEvent.approval_status !== "approved") {
          throw new AppError("REGISTRATION_CLOSED", 409, "Sự kiện đã ngừng nhận đăng ký. Hãy quay lại thông tin sự kiện.");
        }
        throw new AppError(
          "DUPLICATE_REGISTRATION",
          409,
          "Không thể tạo đăng ký mới với thông tin này. Hãy kiểm tra lại hoặc liên hệ người phụ trách bản thử.",
        );
      }

      const result: RegistrationReceipt = {
        registrationId: String(registration.id),
        displayCode: registration.display_code,
        status: registration.status as RegistrationInitialStatus,
        version: 1,
        createdAt: registration.created_at.toISOString(),
        ...(registration.waitlist_position !== null ? { waitlistPosition: Number(registration.waitlist_position) } : {}),
        ...(registration.team_name ? { teamName: String(registration.team_name) } : {}),
      };
      await tx.query(
        "INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id) VALUES ($1, $2, $3, 'create', NULL, $4, $5)",
        [event.id, registration.id, `owner:${registration.id}`, initialStatus, command.requestId],
      );
      await tx.query(
        "INSERT INTO command_receipts(event_id, command, access_secret_hash, request_key, fingerprint, registration_id, result) VALUES ($1, 'create', $2, $3, $4, $5, $6::jsonb)",
        [event.id, command.accessSecretHash, command.requestKey, fingerprint, registration.id, JSON.stringify(result)],
      );
      await tx.query("COMMIT");
      return result;
    } catch (error) {
      await tx.query("ROLLBACK");
      throw error;
    } finally {
      tx.release();
    }
  }
}

export const store = new PostgresRegistrationStore();
