import type pg from "pg";
import type { BtcExpansionStore, BtcSessionPrincipal, LoginCodeIssue } from "../application/btc-access";
import {
  BTC_PERMISSIONS,
  type BtcCheckInResult,
  type BtcDashboardData,
  type BtcEvent,
  type BtcEventDetail,
  type BtcEventInput,
  type BtcEventPatch,
  type BtcMembership,
  type BtcPermission,
  type BtcRegistrationQuery,
  type BtcRegistrationRow,
  type BtcRegistrationStatus,
  type BtcReviewResult,
  type BtcRole,
  type BtcSummary,
  type BtcUser,
  type BtcUserInput,
  type BtcUserUpdate,
} from "../contracts/btc-access";
import type {
  ClubSummary,
  EventAgendaItem,
  EventFormat,
  EventGuest,
  EventQuestion,
  EventSession,
} from "../contracts/registration";
import type { SessionCheckinRecord } from "../contracts/owner-access";
import { eventSlug, isBtcPermission, isBtcRole } from "../domain/btc-access";
import { computeSummaryMetrics } from "../domain/csv";
import { hashPassword } from "../domain/password";
import { parseClubInput } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { pool } from "./postgres";

type EventRow = {
  public_code: string;
  name: string;
  starts_at: Date;
  ends_at: Date;
  timezone: string;
  location: string;
  permissions: string[];
  category?: string;
  format?: string;
  cover_tone?: number;
  capacity?: number | null;
  published?: boolean;
  cancelled?: boolean;
  approval_status?: string;
  approval_note?: string | null;
  accepting_registrations?: boolean;
  active_count?: number;
  checked_count?: number;
  club_slug?: string | null;
  club_name?: string | null;
};

function toEvent(row: EventRow): BtcEvent {
  return {
    eventCode: row.public_code,
    name: row.name,
    startsAt: row.starts_at.toISOString(),
    endsAt: row.ends_at.toISOString(),
    timezone: row.timezone,
    location: row.location,
    permissions: row.permissions.filter(isBtcPermission),
    ...(row.category !== undefined ? { category: row.category } : {}),
    ...(row.format !== undefined ? { format: row.format as EventFormat } : {}),
    ...(row.cover_tone !== undefined ? { coverTone: Number(row.cover_tone ?? 0) } : {}),
    ...(row.capacity !== undefined ? { capacity: row.capacity === null ? null : Number(row.capacity) } : {}),
    ...(row.published !== undefined ? { published: Boolean(row.published) } : {}),
    ...(row.cancelled !== undefined ? { cancelled: Boolean(row.cancelled) } : {}),
    ...(row.approval_status !== undefined ? { approvalStatus: row.approval_status as BtcEvent["approvalStatus"] } : {}),
    ...(row.approval_note !== undefined ? { approvalNote: row.approval_note ?? null } : {}),
    ...(row.accepting_registrations !== undefined ? { acceptingRegistrations: Boolean(row.accepting_registrations) } : {}),
    ...(row.active_count !== undefined ? { activeCount: Number(row.active_count ?? 0) } : {}),
    ...(row.checked_count !== undefined ? { checkedCount: Number(row.checked_count ?? 0) } : {}),
    ...(row.club_slug !== undefined ? { clubSlug: row.club_slug ?? null } : {}),
    ...(row.club_name !== undefined ? { clubName: row.club_name ?? null } : {}),
    ...((row as Record<string, unknown>).visibility !== undefined ? { visibility: String((row as Record<string, unknown>).visibility) as BtcEvent["visibility"] } : {}),
    ...((row as Record<string, unknown>).featured !== undefined ? { featured: Boolean((row as Record<string, unknown>).featured) } : {}),
    ...((row as Record<string, unknown>).hidden_by_admin !== undefined ? { hiddenByAdmin: Boolean((row as Record<string, unknown>).hidden_by_admin) } : {}),
    ...((row as Record<string, unknown>).certificate_enabled !== undefined ? { certificateEnabled: Boolean((row as Record<string, unknown>).certificate_enabled) } : {}),
    ...((row as Record<string, unknown>).recurrence_rule !== undefined ? { recurrenceRule: (row as Record<string, unknown>).recurrence_rule ? String((row as Record<string, unknown>).recurrence_rule) : null } : {}),
    ...((row as Record<string, unknown>).policy_title !== undefined ? { policyTitle: String((row as Record<string, unknown>).policy_title ?? "") } : {}),
    ...((row as Record<string, unknown>).policy_content !== undefined ? { policyContent: String((row as Record<string, unknown>).policy_content ?? "") } : {}),
    ...((row as Record<string, unknown>).competition_config !== undefined ? { competitionConfig: ((row as Record<string, unknown>).competition_config ?? null) as BtcEvent["competitionConfig"] } : {}),
  };
}

// Phân quyền 3 Actor cô lập theo CLB + hỗ trợ Multi-role:
// - admin: mọi sự kiện với đủ 8 quyền.
// - organizer hoặc member có club_role IN ('lead', 'coordinator') tại CLB active: quản lý sự kiện thuộc CLB đó (cô lập với CLB khác).
// - thành viên khác (kể cả participant được mời vào club_memberships/event_memberships): theo event_memberships.
const ALL_PERMS_SQL = `ARRAY['${BTC_PERMISSIONS.join("','")}']::text[]`;
const visibleEvents = `
  SELECT e.public_code, e.name, e.starts_at, e.ends_at, e.timezone, e.location,
    e.category, e.format, e.cover_tone, e.capacity, e.published, e.cancelled,
    e.approval_status, e.approval_note, e.accepting_registrations,
    e.visibility, e.featured, e.hidden_by_admin, e.certificate_enabled, e.recurrence_rule,
    e.policy_title, e.policy_content, e.competition_config,
    c.slug AS club_slug, c.name AS club_name,
    (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status IN ('registered', 'checked')) AS active_count,
    (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status = 'checked') AS checked_count,
    CASE
      WHEN p.role = 'admin' THEN ${ALL_PERMS_SQL}
      WHEN cm.club_role IN ('lead', 'coordinator') AND c.status = 'active' THEN ${ALL_PERMS_SQL}
      ELSE m.permissions
    END AS permissions
  FROM btc_principals p
  CROSS JOIN events e
  LEFT JOIN clubs c ON c.id = e.club_id
  LEFT JOIN club_memberships cm ON cm.principal_id = p.id AND cm.club_id = e.club_id
  LEFT JOIN event_memberships m ON m.principal_id = p.id AND m.event_id = e.id
  WHERE p.id = $1
    AND (p.role = 'admin' OR (cm.club_role IN ('lead', 'coordinator') AND c.status = 'active') OR m.principal_id IS NOT NULL)
`;

const roleOf = (value: string): BtcRole => (isBtcRole(value) ? value : "member");

async function transaction<T>(db: pg.Pool, work: (tx: pg.PoolClient) => Promise<T>) {
  const tx = await db.connect();
  try {
    await tx.query("BEGIN");
    const result = await work(tx);
    await tx.query("COMMIT");
    return result;
  } catch (error) {
    await tx.query("ROLLBACK");
    throw error;
  } finally {
    tx.release();
  }
}

async function replaceClubMemberships(
  tx: pg.PoolClient,
  principalId: string,
  clubMemberships: { clubSlug: string; clubRole: "lead" | "coordinator" | "staff" }[],
) {
  await tx.query("DELETE FROM club_memberships WHERE principal_id = $1", [principalId]);
  for (const cm of clubMemberships) {
    await tx.query(
      `INSERT INTO club_memberships(principal_id, club_id, club_role)
       SELECT $1, id, $3 FROM clubs WHERE slug = $2 ON CONFLICT (principal_id, club_id) DO UPDATE SET club_role = EXCLUDED.club_role`,
      [principalId, cm.clubSlug, cm.clubRole],
    );
  }
}

async function replaceMemberships(tx: pg.PoolClient, principalId: string, memberships: BtcMembership[]) {
  await tx.query("DELETE FROM event_memberships WHERE principal_id = $1", [principalId]);
  for (const membership of memberships) {
    const inserted = await tx.query(
      `INSERT INTO event_memberships(principal_id, event_id, permissions)
       SELECT $1, id, $3::text[] FROM events WHERE public_code = $2`,
      [principalId, membership.eventCode, membership.permissions],
    );
    if (!inserted.rowCount) return false;
  }
  return true;
}

class UnknownEvent extends Error {}
class LastAdmin extends Error {}

function conflict(msg = "Trạng thái hồ sơ đã thay đổi. Hãy đọc lại danh sách rồi thử lại.") {
  return new AppError("STATE_CONFLICT", 409, msg);
}

export class PostgresBtcAccessStore implements BtcExpansionStore {
  constructor(private db: pg.Pool = pool) {}

  issueLoginCode(email: string, hashFor: (principalId: string) => string): Promise<LoginCodeIssue> {
    return transaction(this.db, async (tx) => {
      const { rows: [principal] } = await tx.query(
        "SELECT id, display_name FROM btc_principals WHERE email = $1 AND disabled_at IS NULL FOR UPDATE",
        [email],
      );
      if (!principal) return { status: "unknown" };
      const id = String(principal.id);
      const recent = await tx.query(
        `SELECT 1 FROM btc_login_codes WHERE principal_id = $1 AND consumed_at IS NULL
         AND created_at > clock_timestamp() - interval '60 seconds'`,
        [id],
      );
      if (recent.rowCount) return { status: "cooldown" };
      await tx.query("UPDATE btc_login_codes SET consumed_at = clock_timestamp() WHERE principal_id = $1 AND consumed_at IS NULL", [id]);
      await tx.query("INSERT INTO btc_login_codes(principal_id, code_hash) VALUES ($1, $2)", [id, hashFor(id)]);
      return { status: "issued", displayName: principal.display_name };
    });
  }

  verifyLoginCode(
    email: string,
    matches: (principalId: string, codeHash: string) => boolean,
    tokenHash: string,
    previousTokenHash: string | null,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(
        `SELECT c.id, c.code_hash, c.attempts, p.id AS principal_id FROM btc_login_codes c
         JOIN btc_principals p ON p.id = c.principal_id
         WHERE p.email = $1 AND p.disabled_at IS NULL AND c.consumed_at IS NULL AND c.expires_at > clock_timestamp()
         ORDER BY c.created_at DESC, c.id DESC LIMIT 1 FOR UPDATE OF c`,
        [email],
      );
      if (!row) return false;
      if (!matches(String(row.principal_id), row.code_hash)) {
        await tx.query(
          `UPDATE btc_login_codes SET attempts = attempts + 1,
             consumed_at = CASE WHEN attempts + 1 >= 5 THEN clock_timestamp() ELSE NULL END WHERE id = $1`,
          [row.id],
        );
        return false;
      }
      await tx.query("UPDATE btc_login_codes SET consumed_at = clock_timestamp() WHERE id = $1", [row.id]);
      await tx.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [tokenHash, row.principal_id]);
      if (previousTokenHash) {
        await tx.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
          previousTokenHash,
        ]);
      }
      return true;
    });
  }

  async principal(tokenHash: string): Promise<BtcSessionPrincipal | null> {
    const { rows: [row] } = await this.db.query(
      `SELECT p.id, p.display_name, p.email, p.role,
         (
           EXISTS(SELECT 1 FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id WHERE cm.principal_id = p.id AND c.status = 'active')
           OR EXISTS(SELECT 1 FROM event_memberships em WHERE em.principal_id = p.id)
         ) AS has_club_access,
         (
           p.role IN ('admin', 'organizer')
           OR EXISTS(SELECT 1 FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id WHERE cm.principal_id = p.id AND cm.club_role IN ('lead', 'coordinator') AND c.status = 'active')
         ) AS can_create_event
       FROM btc_principals p
       WHERE p.disabled_at IS NULL AND (
         EXISTS(SELECT 1 FROM btc_sessions s WHERE s.principal_id = p.id AND s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp())
         OR EXISTS(SELECT 1 FROM user_sessions u WHERE u.principal_id = p.id AND u.token_hash = $1 AND u.revoked_at IS NULL AND u.expires_at > clock_timestamp())
       )
       LIMIT 1`,
      [tokenHash],
    );
    return row
      ? {
          principalId: String(row.id),
          displayName: row.display_name,
          email: row.email,
          role: roleOf(row.role),
          hasClubAccess: Boolean(row.has_club_access),
          canCreateEvent: Boolean(row.can_create_event),
        }
      : null;
  }

  async events(principalId: string) {
    const { rows } = await this.db.query<EventRow>(`${visibleEvents} ORDER BY e.starts_at, e.public_code`, [principalId]);
    return rows.map(toEvent);
  }

  async event(principalId: string, eventCode: string) {
    const { rows: [row] } = await this.db.query<EventRow>(`${visibleEvents} AND e.public_code = $2`, [principalId, eventCode]);
    return row ? toEvent(row) : null;
  }

  async dashboard(principalId: string): Promise<Omit<BtcDashboardData, "principal">> {
    const events = await this.events(principalId);
    const clubs = await this.clubs();
    const managedClubs = await this.managedClubs(principalId);
    const visibleCodes = events.map((e) => e.eventCode);
    const { rows: recentRows } = visibleCodes.length
      ? await this.db.query(
          `SELECT r.display_code, r.name, r.status, r.created_at, e.public_code, e.name AS event_name
           FROM registrations r JOIN events e ON e.id = r.event_id
           WHERE e.public_code = ANY($1::text[])
           ORDER BY r.created_at DESC, r.id DESC LIMIT 8`,
          [visibleCodes],
        )
      : { rows: [] };

    const { rows: dailyRows } = visibleCodes.length
      ? await this.db.query(
          `SELECT to_char(date_trunc('day', d), 'YYYY-MM-DD') AS day_key,
             to_char(date_trunc('day', d), 'DD/MM') AS label,
             coalesce((
               SELECT count(*)::int FROM registrations r JOIN events e ON e.id = r.event_id
               WHERE e.public_code = ANY($1::text[])
                 AND date_trunc('day', r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = date_trunc('day', d)
             ), 0) AS cnt
           FROM generate_series(
             (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - interval '6 days',
             (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
             interval '1 day'
           ) AS d
           ORDER BY d ASC`,
          [visibleCodes],
        )
      : { rows: [] };

    const now = Date.now();
    const upcomingEvents = events.filter((e) => !e.cancelled && Date.parse(e.endsAt) >= now).length;
    const draftEvents = events.filter((e) => e.published === false).length;
    const pendingApprovalEvents = events.filter((e) => e.approvalStatus === "pending_review").length;
    const activeRegistrations = events.reduce((acc, e) => acc + (e.activeCount ?? 0), 0);
    const checkedIn = events.reduce((acc, e) => acc + (e.checkedCount ?? 0), 0);
    const attendanceRate = activeRegistrations > 0 ? Math.round((100 * checkedIn) / activeRegistrations) : 0;

    return {
      events,
      clubs,
      managedClubs,
      recentRegistrations: recentRows.map((r) => ({
        displayCode: String(r.display_code),
        name: String(r.name),
        eventCode: String(r.public_code),
        eventName: String(r.event_name),
        status: r.status as BtcRegistrationStatus,
        createdAt: (r.created_at as Date).toISOString(),
      })),
      dailyCounts: dailyRows.map((r) => ({ date: String(r.day_key), label: String(r.label), count: Number(r.cnt) })),
      totals: { upcomingEvents, activeRegistrations, checkedIn, attendanceRate, draftEvents, pendingApprovalEvents },
    };
  }

  async summary(eventCode: string): Promise<BtcSummary> {
    const { rows: [row] } = await this.db.query(
      `SELECT
        count(r.id) FILTER (WHERE r.status = 'registered')::int AS registered,
        count(r.id) FILTER (WHERE r.status = 'checked')::int AS checked,
        count(r.id) FILTER (WHERE r.status = 'cancelled')::int AS cancelled,
        count(r.id) FILTER (WHERE r.status = 'pending_approval')::int AS pending_approval,
        count(r.id) FILTER (WHERE r.status = 'waitlisted')::int AS waitlisted,
        count(r.id) FILTER (WHERE r.status = 'rejected')::int AS rejected,
        (SELECT round(avg(f.rating)::numeric, 1) FROM event_feedbacks f WHERE f.event_id = e.id) AS avg_rating,
        (SELECT count(*)::int FROM event_feedbacks f WHERE f.event_id = e.id) AS feedback_count
       FROM events e LEFT JOIN registrations r ON r.event_id = e.id WHERE e.public_code = $1
       GROUP BY e.id`,
      [eventCode],
    );
    return {
      ...computeSummaryMetrics({
        registered: row?.registered ?? 0,
        checked: row?.checked ?? 0,
        cancelled: row?.cancelled ?? 0,
        pendingApproval: row?.pending_approval ?? 0,
        waitlisted: row?.waitlisted ?? 0,
        rejected: row?.rejected ?? 0,
      }),
      avgRating: row?.avg_rating !== null && row?.avg_rating !== undefined ? Number(row.avg_rating) : null,
      feedbackCount: Number(row?.feedback_count ?? 0),
    };
  }

  async eventDetail(eventCode: string): Promise<Partial<BtcEventDetail> & Pick<BtcEventDetail, "description" | "acceptingRegistrations">> {
    const { rows: [row] } = await this.db.query(
      `SELECT description, summary, accepting_registrations, address, online_url, registration_deadline,
         audience, organizer_name, contact_name, contact_email, contact_phone, tags, guests, agenda,
         custom_questions, require_approval, waitlist_enabled, team_mode, team_min, team_max, sessions,
         visibility, featured, hidden_by_admin, materials, certificate_enabled, recurrence_rule,
         policy_title, policy_content, competition_config
       FROM events WHERE public_code = $1`,
      [eventCode],
    );
    if (!row) return { description: "", acceptingRegistrations: false };
    return {
      description: String(row.description ?? ""),
      acceptingRegistrations: row.accepting_registrations === true,
      summary: String(row.summary ?? ""),
      address: String(row.address ?? ""),
      onlineUrl: String(row.online_url ?? ""),
      registrationDeadline: row.registration_deadline ? (row.registration_deadline as Date).toISOString() : null,
      audience: String(row.audience ?? ""),
      organizerName: String(row.organizer_name ?? ""),
      contactName: String(row.contact_name ?? ""),
      contactEmail: String(row.contact_email ?? ""),
      contactPhone: String(row.contact_phone ?? ""),
      tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
      guests: Array.isArray(row.guests) ? (row.guests as EventGuest[]) : [],
      agenda: Array.isArray(row.agenda) ? (row.agenda as EventAgendaItem[]) : [],
      customQuestions: Array.isArray(row.custom_questions) ? (row.custom_questions as EventQuestion[]) : [],
      requireApproval: Boolean(row.require_approval),
      waitlistEnabled: Boolean(row.waitlist_enabled),
      teamMode: Boolean(row.team_mode),
      teamMin: Number(row.team_min ?? 2),
      teamMax: Number(row.team_max ?? 5),
      sessions: Array.isArray(row.sessions) ? (row.sessions as EventSession[]) : [],
      visibility: (row.visibility ?? "public") as BtcEventDetail["visibility"],
      featured: Boolean(row.featured),
      hiddenByAdmin: Boolean(row.hidden_by_admin),
      materials: Array.isArray(row.materials) ? (row.materials as { title: string; url: string }[]) : [],
      certificateEnabled: row.certificate_enabled !== false,
      recurrenceRule: row.recurrence_rule ? String(row.recurrence_rule) : null,
      policyTitle: String(row.policy_title ?? ""),
      policyContent: String(row.policy_content ?? ""),
      competitionConfig: (row.competition_config ?? null) as BtcEventDetail["competitionConfig"],
    };
  }

  async registrations(eventCode: string, query: BtcRegistrationQuery, limit: number) {
    const pattern = query.q ? `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
    const { rows } = await this.db.query(
      `WITH ev AS (SELECT id FROM events WHERE public_code = $1)
       SELECT r.id, r.display_code, r.name, r.normalized_email, r.status, r.version, r.created_at, r.checked_at,
         r.checked_out_at, r.waitlist_position, r.team_name, r.team_members, r.custom_answers, r.session_checkins, r.review_note,
         r.ticket_email_status, r.ticket_email_sent_at, r.ticket_email_error, r.ticket_email_attempts,
         count(*) OVER ()::int AS matched,
         (SELECT count(*)::int FROM registrations x WHERE x.event_id = (SELECT id FROM ev)) AS event_total
       FROM registrations r WHERE r.event_id = (SELECT id FROM ev)
         AND ($2::text IS NULL OR r.name ILIKE $2 OR r.normalized_email ILIKE $2 OR r.display_code ILIKE $2 OR coalesce(r.team_name, '') ILIKE $2)
         AND ($3::text IS NULL OR r.status = $3)
       ORDER BY r.created_at DESC, r.id DESC LIMIT $4`,
      [eventCode, pattern, query.status, limit],
    );
    const matched: number = rows[0]?.matched ?? 0;
    const eventTotal: number = rows[0]
      ? rows[0].event_total
      : (await this.db.query("SELECT count(*)::int AS n FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.public_code = $1", [eventCode])).rows[0].n;
    return {
      matched,
      eventTotal,
      registrations: rows.map((row): BtcRegistrationRow => ({
        registrationId: String(row.id),
        displayCode: row.display_code,
        name: row.name,
        email: row.normalized_email,
        status: row.status,
        version: Number(row.version),
        createdAt: row.created_at.toISOString(),
        checkedAt: row.checked_at ? row.checked_at.toISOString() : null,
        checkedOutAt: row.checked_out_at ? row.checked_out_at.toISOString() : null,
        waitlistPosition: row.waitlist_position !== null ? Number(row.waitlist_position) : null,
        teamName: row.team_name ? String(row.team_name) : null,
        teamMembers: Array.isArray(row.team_members) ? (row.team_members as string[]) : [],
        customAnswers: row.custom_answers ?? {},
        sessionCheckins: Array.isArray(row.session_checkins) ? (row.session_checkins as SessionCheckinRecord[]) : [],
        reviewNote: row.review_note ? String(row.review_note) : null,
        ticketEmailStatus: (row.ticket_email_status ?? "not_sent") as "not_sent" | "sent" | "failed",
        ticketEmailSentAt: row.ticket_email_sent_at ? (row.ticket_email_sent_at as Date).toISOString() : null,
        ticketEmailError: String(row.ticket_email_error ?? ""),
        ticketEmailAttempts: Number(row.ticket_email_attempts ?? 0),
      })),
    };
  }

  async team(eventCode: string) {
    const { rows } = await this.db.query(
      `SELECT p.id, p.display_name, p.email, p.role,
         CASE WHEN p.role = 'admin' THEN ${ALL_PERMS_SQL} ELSE m.permissions END AS permissions
       FROM btc_principals p CROSS JOIN events e
       LEFT JOIN event_memberships m ON m.principal_id = p.id AND m.event_id = e.id
       WHERE e.public_code = $1 AND p.disabled_at IS NULL AND (p.role = 'admin' OR m.principal_id IS NOT NULL)
       ORDER BY p.role, p.display_name`,
      [eventCode],
    );
    return rows.map((row) => ({
      id: String(row.id),
      displayName: row.display_name,
      email: row.email,
      role: roleOf(row.role),
      permissions: (row.permissions as string[]).filter(isBtcPermission),
      removable: row.role !== "admin",
    }));
  }

  async assignableTeamUsers(eventCode: string) {
    const { rows } = await this.db.query(
      `SELECT p.id, p.display_name, p.email, p.role
       FROM btc_principals p
       WHERE p.disabled_at IS NULL AND p.role <> 'admin'
         AND NOT EXISTS (
           SELECT 1 FROM event_memberships m JOIN events e ON e.id = m.event_id
           WHERE m.principal_id = p.id AND e.public_code = $1
         )
       ORDER BY p.display_name ASC`,
      [eventCode],
    );
    return rows.map((r) => ({ id: String(r.id), displayName: String(r.display_name), email: String(r.email), role: roleOf(r.role) }));
  }

  async mutateEventTeam(
    eventCode: string,
    mutation: { action: "upsert" | "remove"; email: string; permissions: BtcPermission[] },
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [principal] } = await tx.query(
        "SELECT id, role FROM btc_principals WHERE email = $1 AND disabled_at IS NULL",
        [mutation.email],
      );
      if (!principal) return "not_found" as const;
      if (principal.role === "admin") return "cannot_modify_admin" as const;
      const { rows: [ev] } = await tx.query("SELECT id FROM events WHERE public_code = $1", [eventCode]);
      if (!ev) return "not_found" as const;
      if (mutation.action === "remove") {
        await tx.query("DELETE FROM event_memberships WHERE principal_id = $1 AND event_id = $2", [principal.id, ev.id]);
      } else {
        await tx.query(
          `INSERT INTO event_memberships(principal_id, event_id, permissions)
           VALUES ($1, $2, $3::text[])
           ON CONFLICT (principal_id, event_id) DO UPDATE SET permissions = EXCLUDED.permissions`,
          [principal.id, ev.id, mutation.permissions],
        );
      }
      return "ok" as const;
    });
  }

  async createEvent(slug: string, input: BtcEventInput, creatorPrincipalId?: string) {
    return transaction(this.db, async (tx) => {
      let clubId: string | null = null;
      let clubVerified = true;
      let creatorRole: BtcRole = "admin";

      if (creatorPrincipalId) {
        const { rows: [creator] } = await tx.query("SELECT role FROM btc_principals WHERE id = $1", [creatorPrincipalId]);
        if (creator) creatorRole = roleOf(creator.role);
      }

      if (creatorRole !== "admin" && creatorPrincipalId) {
        // Cô lập theo CLB (hỗ trợ Multi-role): Lead/Coordinator chỉ tạo sự kiện thuộc CLB active của mình!
        const { rows: leadClubs } = await tx.query(
          `SELECT c.id, c.slug, c.verified FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id
           WHERE cm.principal_id = $1 AND cm.club_role IN ('lead', 'coordinator') AND c.status = 'active' ORDER BY c.id ASC`,
          [creatorPrincipalId],
        );
        if (!leadClubs.length) {
          throw new AppError("FORBIDDEN", 403, "Bạn chưa được phân công làm Chủ nhiệm / Ban điều hành của Câu lạc bộ đang hoạt động nào.");
        }
        const chosen = input.clubSlug ? leadClubs.find((c) => c.slug === input.clubSlug) : leadClubs[0];
        if (!chosen) {
          throw new AppError("FORBIDDEN", 403, "Bạn không có quyền tạo sự kiện cho Câu lạc bộ đã chọn.");
        }
        clubId = String(chosen.id);
        clubVerified = Boolean(chosen.verified);
      } else if (input.clubSlug) {
        const { rows: [club] } = await tx.query("SELECT id, verified FROM clubs WHERE slug = $1", [input.clubSlug]);
        if (club) {
          clubId = String(club.id);
          clubVerified = Boolean(club.verified);
        }
      } else {
        const { rows: [club] } = await tx.query("SELECT id, verified FROM clubs ORDER BY id ASC LIMIT 1");
        if (club) {
          clubId = String(club.id);
          clubVerified = Boolean(club.verified);
        }
      }

      // Admin tạo hoặc CLB đã xác minh -> approved ngay; CLB thường tạo -> pending_review (nếu chọn công bố) hoặc draft.
      const autoApproved = creatorRole === "admin" || clubVerified;
      const approvalStatus = autoApproved ? "approved" : input.published === false ? "draft" : "pending_review";
      const finalPublished = autoApproved ? (input.published ?? true) : false;

      for (let attempt = 1; attempt <= 50; attempt++) {
        const code = attempt === 1 ? slug : `${slug}-${attempt}`;
        const { rows: [row] } = await tx.query(
          `INSERT INTO events(
             public_code, club_id, created_by, name, summary, description, category, format, cover_tone,
             starts_at, ends_at, timezone, location, address, online_url, capacity, registration_deadline,
             accepting_registrations, published, approval_status, audience, organizer_name, contact_name, contact_email, contact_phone,
             tags, guests, agenda, custom_questions, require_approval, waitlist_enabled, team_mode, team_min, team_max, sessions,
             visibility, materials, certificate_enabled, recurrence_rule, policy_title, policy_content, competition_config
           )
           VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, $9,
             $10, $11, 'Asia/Ho_Chi_Minh', $12, $13, $14, $15, $16,
             $17, $18, $19, $20, $21, $22, $23, $24,
             $25::text[], $26::jsonb, $27::jsonb, $28::jsonb, $29, $30, $31, $32, $33, $34::jsonb,
             $35, $36::jsonb, $37, $38, $39, $40, $41::jsonb
           )
           ON CONFLICT (public_code) DO NOTHING RETURNING id, public_code`,
          [
            code,
            clubId,
            creatorPrincipalId ?? null,
            input.name,
            input.summary ?? "",
            input.description,
            input.category ?? "Hội thảo",
            input.format ?? "offline",
            input.coverTone ?? 0,
            input.startsAt,
            input.endsAt,
            input.location,
            input.address ?? "",
            input.onlineUrl ?? "",
            input.capacity ?? null,
            input.registrationDeadline ?? null,
            input.acceptingRegistrations,
            finalPublished,
            approvalStatus,
            input.audience ?? "Sinh viên mọi khóa",
            input.organizerName ?? "CLB Kỹ năng Sinh viên",
            input.contactName ?? "",
            input.contactEmail ?? "",
            input.contactPhone ?? "",
            input.tags ?? [],
            JSON.stringify(input.guests ?? []),
            JSON.stringify(input.agenda ?? []),
            JSON.stringify(input.customQuestions ?? []),
            input.requireApproval ?? false,
            input.waitlistEnabled ?? false,
            input.teamMode ?? false,
            input.teamMin ?? 2,
            input.teamMax ?? 5,
            JSON.stringify(input.sessions ?? []),
            input.visibility ?? "public",
            JSON.stringify(input.materials ?? []),
            input.certificateEnabled ?? true,
            input.recurrenceRule ?? null,
            input.policyTitle ?? "",
            input.policyContent ?? "",
            input.competitionConfig ? JSON.stringify(input.competitionConfig) : null,
          ],
        );
        if (row) {
          if (creatorPrincipalId) {
            await tx.query(
              `INSERT INTO event_memberships(principal_id, event_id, permissions)
               SELECT id, $2, ${ALL_PERMS_SQL} FROM btc_principals WHERE id = $1 AND role <> 'admin'
               ON CONFLICT DO NOTHING`,
              [creatorPrincipalId, row.id],
            );
          }
          return row.public_code as string;
        }
      }
      throw new Error("Không tạo được mã sự kiện");
    });
  }

  async updateEvent(eventCode: string, patch: BtcEventPatch): Promise<boolean> {
    return transaction(this.db, async (tx) => {
      const { rows: [current] } = await tx.query("SELECT * FROM events WHERE public_code = $1 FOR UPDATE", [eventCode]);
      if (!current) return false;
      let clubId = current.club_id;
      if (patch.clubSlug !== undefined) {
        if (patch.clubSlug === null) clubId = null;
        else {
          const { rows: [c] } = await tx.query("SELECT id FROM clubs WHERE slug = $1", [patch.clubSlug]);
          if (c) clubId = c.id;
        }
      }
      await tx.query(
        `UPDATE events SET
          club_id = $2, name = $3, summary = $4, description = $5, category = $6, format = $7, cover_tone = $8,
          starts_at = $9, ends_at = $10, location = $11, address = $12, online_url = $13, capacity = $14,
          registration_deadline = $15, accepting_registrations = $16, published = $17, cancelled = $18,
          audience = $19, organizer_name = $20, contact_name = $21, contact_email = $22, contact_phone = $23,
          tags = $24::text[], guests = $25::jsonb, agenda = $26::jsonb, custom_questions = $27::jsonb,
          require_approval = $28, waitlist_enabled = $29, team_mode = $30, team_min = $31, team_max = $32, sessions = $33::jsonb,
          visibility = $34, materials = $35::jsonb, certificate_enabled = $36, recurrence_rule = $37,
          policy_title = $38, policy_content = $39, competition_config = $40::jsonb
         WHERE id = $1`,
        [
          current.id,
          clubId,
          patch.name ?? current.name,
          patch.summary ?? current.summary,
          patch.description ?? current.description,
          patch.category ?? current.category,
          patch.format ?? current.format,
          patch.coverTone ?? current.cover_tone,
          patch.startsAt ?? current.starts_at,
          patch.endsAt ?? current.ends_at,
          patch.location ?? current.location,
          patch.address ?? current.address,
          patch.onlineUrl ?? current.online_url,
          patch.capacity !== undefined ? patch.capacity : current.capacity,
          patch.registrationDeadline !== undefined ? patch.registrationDeadline : current.registration_deadline,
          patch.acceptingRegistrations !== undefined ? patch.acceptingRegistrations : current.accepting_registrations,
          patch.published !== undefined ? patch.published : current.published,
          patch.cancelled !== undefined ? patch.cancelled : current.cancelled,
          patch.audience ?? current.audience,
          patch.organizerName ?? current.organizer_name,
          patch.contactName ?? current.contact_name,
          patch.contactEmail ?? current.contact_email,
          patch.contactPhone ?? current.contact_phone,
          patch.tags ?? current.tags,
          JSON.stringify(patch.guests ?? current.guests),
          JSON.stringify(patch.agenda ?? current.agenda),
          JSON.stringify(patch.customQuestions ?? current.custom_questions),
          patch.requireApproval !== undefined ? patch.requireApproval : current.require_approval,
          patch.waitlistEnabled !== undefined ? patch.waitlistEnabled : current.waitlist_enabled,
          patch.teamMode !== undefined ? patch.teamMode : current.team_mode,
          patch.teamMin ?? current.team_min,
          patch.teamMax ?? current.team_max,
          JSON.stringify(patch.sessions ?? current.sessions),
          patch.visibility ?? current.visibility ?? "public",
          JSON.stringify(patch.materials ?? current.materials ?? []),
          patch.certificateEnabled !== undefined ? patch.certificateEnabled : (current.certificate_enabled ?? true),
          patch.recurrenceRule !== undefined ? patch.recurrenceRule : current.recurrence_rule,
          patch.policyTitle !== undefined ? patch.policyTitle : (current.policy_title ?? ""),
          patch.policyContent !== undefined ? patch.policyContent : (current.policy_content ?? ""),
          patch.competitionConfig !== undefined
            ? (patch.competitionConfig ? JSON.stringify(patch.competitionConfig) : null)
            : (current.competition_config ? JSON.stringify(current.competition_config) : null),
        ],
      );
      return true;
    });
  }

  async duplicateEvent(eventCode: string, creatorPrincipalId: string): Promise<string | null> {
    const detail = await this.eventDetail(eventCode);
    const { rows: [ev] } = await this.db.query(
      "SELECT name, starts_at, ends_at, location, category, format, cover_tone, capacity, club_id FROM events WHERE public_code = $1",
      [eventCode],
    );
    if (!ev) return null;
    const baseName = `${ev.name} (Bản sao)`.slice(0, 120);
    return this.createEvent(
      eventSlug(baseName),
      {
        name: baseName,
        description: detail.description,
        summary: detail.summary,
        category: ev.category,
        format: ev.format,
        coverTone: ev.cover_tone,
        startsAt: (ev.starts_at as Date).toISOString(),
        endsAt: (ev.ends_at as Date).toISOString(),
        location: ev.location,
        address: detail.address,
        onlineUrl: detail.onlineUrl,
        capacity: ev.capacity,
        acceptingRegistrations: false,
        published: false,
        audience: detail.audience,
        organizerName: detail.organizerName,
        contactName: detail.contactName,
        contactEmail: detail.contactEmail,
        contactPhone: detail.contactPhone,
        tags: detail.tags,
        guests: detail.guests,
        agenda: detail.agenda,
        customQuestions: detail.customQuestions,
        requireApproval: detail.requireApproval,
        waitlistEnabled: detail.waitlistEnabled,
        teamMode: detail.teamMode,
        teamMin: detail.teamMin,
        teamMax: detail.teamMax,
        sessions: detail.sessions,
        policyTitle: detail.policyTitle,
        policyContent: detail.policyContent,
        competitionConfig: detail.competitionConfig
          ? { ...detail.competitionConfig, resultsPublished: false, resultsPublishedAt: null }
          : null,
      },
      creatorPrincipalId,
    );
  }

  async checkIn(
    eventCode: string,
    principalId: string,
    command: {
      registrationId: string;
      expectedVersion: number;
      requestKey: string;
      sessionId: string | null;
      mode: "check_in" | "check_out";
      requestId: string;
    },
    makeFingerprint: (eventId: string) => string,
  ): Promise<BtcCheckInResult> {
    return transaction(this.db, async (tx) => {
      const { rows: [ev] } = await tx.query("SELECT id FROM events WHERE public_code = $1", [eventCode]);
      if (!ev) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const fingerprint = makeFingerprint(String(ev.id));

      const { rows: [receipt] } = await tx.query(
        `SELECT fingerprint, result, registration_id FROM command_receipts
         WHERE event_id = $1 AND command = $2 AND principal_id = $3 AND request_key = $4`,
        [ev.id, command.mode, principalId, command.requestKey],
      );
      if (receipt) {
        if (receipt.fingerprint !== fingerprint || String(receipt.registration_id) !== command.registrationId) throw conflict();
        return receipt.result as BtcCheckInResult;
      }

      const { rows: [reg] } = await tx.query(
        `SELECT id, display_code, status, version, checked_at, checked_out_at, access_secret_hash, session_checkins
         FROM registrations WHERE id = $1 AND event_id = $2 FOR UPDATE`,
        [command.registrationId, ev.id],
      );
      if (!reg) throw new AppError("NOT_FOUND", 404, "Không tìm thấy hồ sơ trong sự kiện này.");
      if (reg.version !== command.expectedVersion) throw conflict();

      const nowIso = new Date().toISOString();
      const sessions: SessionCheckinRecord[] = Array.isArray(reg.session_checkins) ? [...reg.session_checkins] : [];
      let nextStatus = reg.status as BtcRegistrationStatus;
      let nextCheckedAt = reg.checked_at ? (reg.checked_at as Date).toISOString() : null;
      let nextCheckedOutAt = reg.checked_out_at ? (reg.checked_out_at as Date).toISOString() : null;

      if (command.mode === "check_in") {
        if (reg.status === "cancelled" || reg.status === "rejected" || reg.status === "pending_approval" || reg.status === "waitlisted") {
          throw conflict("Chỉ hồ sơ ở trạng thái Đã đăng ký mới được ghi nhận check-in.");
        }
        if (command.sessionId) {
          const existingIdx = sessions.findIndex((s) => s.sessionId === command.sessionId);
          if (existingIdx >= 0) throw conflict("Người tham dự đã check-in phiên này rồi.");
          sessions.push({ sessionId: command.sessionId, checkedAt: nowIso, checkedOutAt: null });
          nextStatus = "checked";
          nextCheckedAt = nextCheckedAt ?? nowIso;
        } else {
          if (reg.status === "checked") throw conflict("Hồ sơ này đã được ghi nhận tham dự trước đó.");
          nextStatus = "checked";
          nextCheckedAt = nowIso;
          nextCheckedOutAt = null;
        }
      } else {
        if (reg.status !== "checked") throw conflict("Chỉ hồ sơ đã check-in mới thực hiện check-out.");
        if (command.sessionId) {
          const existing = sessions.find((s) => s.sessionId === command.sessionId);
          if (!existing || existing.checkedOutAt) throw conflict("Phiên này chưa check-in hoặc đã check-out.");
          existing.checkedOutAt = nowIso;
        } else {
          if (reg.checked_out_at) throw conflict("Hồ sơ này đã check-out trước đó.");
          nextCheckedOutAt = nowIso;
        }
      }

      const { rows: [updated] } = await tx.query(
        `UPDATE registrations SET status = $2, version = version + 1, checked_at = $3, checked_out_at = $4, session_checkins = $5::jsonb
         WHERE id = $1 AND version = $6 RETURNING version, checked_at, checked_out_at`,
        [reg.id, nextStatus, nextCheckedAt, nextCheckedOutAt, JSON.stringify(sessions), command.expectedVersion],
      );
      if (!updated) throw conflict();

      const result: BtcCheckInResult = {
        registrationId: String(reg.id),
        displayCode: reg.display_code,
        status: nextStatus,
        version: Number(updated.version),
        checkedAt: updated.checked_at ? (updated.checked_at as Date).toISOString() : null,
        checkedOutAt: updated.checked_out_at ? (updated.checked_out_at as Date).toISOString() : null,
        sessionCheckins: sessions,
      };
      await tx.query(
        `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [ev.id, reg.id, `btc:${principalId}`, command.mode, reg.status, nextStatus, command.requestId, command.sessionId],
      );
      await tx.query(
        `INSERT INTO command_receipts(event_id, command, principal_id, request_key, fingerprint, registration_id, result)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [ev.id, command.mode, principalId, command.requestKey, fingerprint, reg.id, JSON.stringify(result)],
      );
      return result;
    });
  }

  async undoCheckIn(
    eventCode: string,
    principalId: string,
    command: {
      registrationId: string;
      expectedVersion: number;
      requestKey: string;
      reason: string;
      requestId: string;
    },
    makeFingerprint: (eventId: string) => string,
  ): Promise<BtcCheckInResult> {
    return transaction(this.db, async (tx) => {
      const { rows: [ev] } = await tx.query("SELECT id FROM events WHERE public_code = $1", [eventCode]);
      if (!ev) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const fingerprint = makeFingerprint(String(ev.id));

      const { rows: [receipt] } = await tx.query(
        `SELECT fingerprint, result, registration_id FROM command_receipts
         WHERE event_id = $1 AND command = 'undo_check_in' AND principal_id = $2 AND request_key = $3`,
        [ev.id, principalId, command.requestKey],
      );
      if (receipt) {
        if (receipt.fingerprint !== fingerprint || String(receipt.registration_id) !== command.registrationId) throw conflict();
        return receipt.result as BtcCheckInResult;
      }

      const { rows: [reg] } = await tx.query(
        `SELECT id, display_code, status, version, access_secret_hash
         FROM registrations WHERE id = $1 AND event_id = $2 FOR UPDATE`,
        [command.registrationId, ev.id],
      );
      if (!reg) throw new AppError("NOT_FOUND", 404, "Không tìm thấy hồ sơ.");
      if (reg.status !== "checked" || reg.version !== command.expectedVersion) {
        throw conflict("Chỉ hồ sơ đang ở trạng thái Đã tham dự mới hoàn tác được.");
      }

      const { rows: [updated] } = await tx.query(
        `UPDATE registrations SET status = 'registered', version = version + 1, checked_at = NULL, checked_out_at = NULL, session_checkins = '[]'::jsonb
         WHERE id = $1 AND status = 'checked' AND version = $2 RETURNING version`,
        [reg.id, command.expectedVersion],
      );
      if (!updated) throw conflict();

      const result: BtcCheckInResult = {
        registrationId: String(reg.id),
        displayCode: reg.display_code,
        status: "registered",
        version: Number(updated.version),
        checkedAt: null,
        checkedOutAt: null,
        sessionCheckins: [],
      };
      await tx.query(
        `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id, reason, registration_version)
         VALUES ($1, $2, $3, 'undo_check_in', 'checked', 'registered', $4, $5, $6)`,
        [ev.id, reg.id, `btc:${principalId}`, command.requestId, command.reason, Number(updated.version)],
      );
      await tx.query(
        `INSERT INTO command_receipts(event_id, command, principal_id, request_key, fingerprint, registration_id, result)
         VALUES ($1, 'undo_check_in', $2, $3, $4, $5, $6::jsonb)`,
        [ev.id, principalId, command.requestKey, fingerprint, reg.id, JSON.stringify(result)],
      );
      return result;
    });
  }

  async reviewRegistration(
    eventCode: string,
    principalId: string,
    command: {
      registrationId: string;
      expectedVersion: number;
      requestKey: string;
      decision: "approve" | "reject";
      note: string | null;
      requestId: string;
    },
    makeFingerprint: (eventId: string) => string,
  ): Promise<BtcReviewResult> {
    return transaction(this.db, async (tx) => {
      const { rows: [ev] } = await tx.query(
        "SELECT id, capacity, waitlist_enabled FROM events WHERE public_code = $1",
        [eventCode],
      );
      if (!ev) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const fingerprint = makeFingerprint(String(ev.id));

      const { rows: [receipt] } = await tx.query(
        `SELECT fingerprint, result, registration_id FROM command_receipts
         WHERE event_id = $1 AND command = $2 AND principal_id = $3 AND request_key = $4`,
        [ev.id, command.decision, principalId, command.requestKey],
      );
      if (receipt) {
        if (receipt.fingerprint !== fingerprint || String(receipt.registration_id) !== command.registrationId) throw conflict();
        return receipt.result as BtcReviewResult;
      }

      const { rows: [reg] } = await tx.query(
        "SELECT id, display_code, status, version, access_secret_hash FROM registrations WHERE id = $1 AND event_id = $2 FOR UPDATE",
        [command.registrationId, ev.id],
      );
      if (!reg) throw new AppError("NOT_FOUND", 404, "Không tìm thấy hồ sơ.");
      if (reg.version !== command.expectedVersion || !["pending_approval", "waitlisted"].includes(reg.status)) {
        throw conflict("Hồ sơ này không ở trạng thái chờ duyệt hoặc hàng chờ.");
      }

      let nextStatus: "registered" | "waitlisted" | "rejected" = command.decision === "reject" ? "rejected" : "registered";
      let waitlistPosition: number | null = null;
      if (command.decision === "approve" && ev.capacity !== null) {
        await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`event-cap:${ev.id}`]);
        const { rows: [cnt] } = await tx.query(
          "SELECT count(*)::int AS active FROM registrations WHERE event_id = $1 AND status IN ('registered', 'checked')",
          [ev.id],
        );
        if (cnt.active >= ev.capacity) {
          if (ev.waitlist_enabled && reg.status === "pending_approval") {
            nextStatus = "waitlisted";
            const { rows: [pos] } = await tx.query(
              "SELECT coalesce(max(waitlist_position), 0)::int + 1 AS next_pos FROM registrations WHERE event_id = $1 AND status = 'waitlisted'",
              [ev.id],
            );
            waitlistPosition = pos.next_pos;
          } else {
            throw conflict("Sự kiện đã đủ sức chứa, không thể duyệt thêm chỗ chính thức.");
          }
        }
      }

      const { rows: [updated] } = await tx.query(
        `UPDATE registrations SET status = $2, version = version + 1, waitlist_position = $3,
          reviewed_by = $4, reviewed_at = clock_timestamp(), review_note = $5
         WHERE id = $1 AND version = $6 RETURNING version`,
        [reg.id, nextStatus, waitlistPosition, principalId, command.note, command.expectedVersion],
      );
      if (!updated) throw conflict();

      const result: BtcReviewResult = {
        registrationId: String(reg.id),
        displayCode: reg.display_code,
        status: nextStatus,
        version: Number(updated.version),
        waitlistPosition,
      };
      await tx.query(
        `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [ev.id, reg.id, `btc:${principalId}`, command.decision, reg.status, nextStatus, command.requestId, command.note],
      );
      await tx.query(
        `INSERT INTO command_receipts(event_id, command, principal_id, request_key, fingerprint, registration_id, result)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [ev.id, command.decision, principalId, command.requestKey, fingerprint, reg.id, JSON.stringify(result)],
      );
      return result;
    });
  }

  async exportSnapshot(eventCode: string) {
    return transaction(this.db, async (tx) => {
      await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const { rows: [ev] } = await tx.query("SELECT id, name FROM events WHERE public_code = $1", [eventCode]);
      if (!ev) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const { rows } = await tx.query(
        `SELECT display_code, name, normalized_email, status, created_at, checked_at, team_name
         FROM registrations WHERE event_id = $1 ORDER BY id ASC`,
        [ev.id],
      );
      const counts = { registered: 0, checked: 0, cancelled: 0, pendingApproval: 0, waitlisted: 0, rejected: 0 };
      const registrations: BtcRegistrationRow[] = rows.map((row) => {
        if (row.status === "registered") counts.registered++;
        else if (row.status === "checked") counts.checked++;
        else if (row.status === "cancelled") counts.cancelled++;
        else if (row.status === "pending_approval") counts.pendingApproval++;
        else if (row.status === "waitlisted") counts.waitlisted++;
        else if (row.status === "rejected") counts.rejected++;
        return {
          displayCode: row.display_code,
          name: row.name,
          email: row.normalized_email,
          status: row.status,
          createdAt: row.created_at.toISOString(),
          checkedAt: row.checked_at ? row.checked_at.toISOString() : null,
          teamName: row.team_name ?? null,
        };
      });
      const { rows: fbRows } = await tx.query(
        `SELECT r.display_code, r.name, f.rating, f.comment, f.created_at
         FROM event_feedbacks f JOIN registrations r ON r.id = f.registration_id
         WHERE f.event_id = $1 ORDER BY f.created_at DESC LIMIT 100`,
        [ev.id],
      );
      const feedbacks = fbRows.map((f) => ({
        displayCode: String(f.display_code),
        name: String(f.name),
        rating: Number(f.rating),
        comment: String(f.comment ?? ""),
        createdAt: (f.created_at as Date).toISOString(),
      }));
      const avgRating = feedbacks.length ? Math.round((feedbacks.reduce((s, x) => s + x.rating, 0) / feedbacks.length) * 10) / 10 : null;
      return {
        eventName: String(ev.name),
        summary: { ...computeSummaryMetrics(counts), avgRating, feedbackCount: feedbacks.length },
        registrations,
        feedbacks,
      };
    });
  }

  async clubs(): Promise<ClubSummary[]> {
    const { rows } = await this.db.query(`
      SELECT c.id, c.slug, c.name, c.short_name, c.tagline, c.description, c.category, c.cover_tone, c.logo_url, c.cover_image_url, c.contact_email, c.status, c.verified,
        (SELECT count(*)::int FROM events e WHERE e.club_id = c.id) AS event_count,
        (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
      FROM clubs c ORDER BY c.name ASC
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

  async managedClubs(principalId: string) {
    const { rows: [p] } = await this.db.query("SELECT role FROM btc_principals WHERE id = $1", [principalId]);
    if (!p) return [];
    if (p.role === "admin") {
      const { rows } = await this.db.query("SELECT slug, name, status FROM clubs WHERE status = 'active' ORDER BY name ASC");
      return rows.map((r) => ({
        clubSlug: String(r.slug),
        clubName: String(r.name),
        clubRole: "lead" as const,
        clubStatus: String(r.status) as "active" | "pending" | "suspended",
      }));
    }
    const { rows } = await this.db.query(
      `SELECT c.slug, c.name, cm.club_role, c.status
       FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id
       WHERE cm.principal_id = $1 ORDER BY c.name ASC`,
      [principalId],
    );
    return rows.map((r) => ({
      clubSlug: String(r.slug),
      clubName: String(r.name),
      clubRole: (r.club_role === "lead" ? "lead" : r.club_role === "coordinator" ? "coordinator" : "staff") as "lead" | "coordinator" | "staff",
      clubStatus: String(r.status) as "active" | "pending" | "suspended",
    }));
  }

  async createClub(input: ReturnType<typeof parseClubInput>): Promise<string | "duplicate"> {
    const { rows: [row] } = await this.db.query(
      `INSERT INTO clubs(slug, name, tagline, description, category, cover_tone, contact_email, status, verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', true) ON CONFLICT (slug) DO NOTHING RETURNING slug`,
      [input.slug, input.name, input.tagline, input.description, input.category, input.coverTone, input.contactEmail],
    );
    return row ? String(row.slug) : "duplicate";
  }

  async users(): Promise<BtcUser[]> {
    const { rows } = await this.db.query(
      `SELECT p.id, p.email, p.display_name, p.role, p.created_at, p.disabled_at,
         coalesce((
           SELECT json_agg(json_build_object('eventCode', e.public_code, 'eventName', e.name, 'permissions', m.permissions) ORDER BY e.starts_at)
           FROM event_memberships m JOIN events e ON e.id = m.event_id WHERE m.principal_id = p.id
         ), '[]') AS memberships,
         coalesce((
           SELECT json_agg(json_build_object('clubSlug', c.slug, 'clubName', c.name, 'clubRole', cm.club_role, 'clubStatus', c.status) ORDER BY c.name)
           FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id WHERE cm.principal_id = p.id
         ), '[]') AS club_memberships
       FROM btc_principals p
       ORDER BY CASE p.role WHEN 'admin' THEN 0 WHEN 'organizer' THEN 1 WHEN 'member' THEN 2 ELSE 3 END, p.disabled_at NULLS FIRST, p.display_name`,
    );
    return rows.map((row) => ({
      id: String(row.id),
      email: row.email,
      displayName: row.display_name,
      role: roleOf(row.role),
      disabled: row.disabled_at !== null,
      createdAt: row.created_at.toISOString(),
      memberships: (row.memberships as { eventCode: string; eventName: string; permissions: string[] }[]).map((item) => ({
        ...item,
        permissions: item.permissions.filter(isBtcPermission),
      })),
      clubMemberships: Array.isArray(row.club_memberships) ? row.club_memberships : [],
    }));
  }

  async createUser(input: BtcUserInput) {
    try {
      return await transaction(this.db, async (tx) => {
        const passwordHash = input.password ? hashPassword(input.password) : null;
        const { rows: [row] } = await tx.query(
          "INSERT INTO btc_principals(email, display_name, role, password_hash) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id",
          [input.email, input.displayName, input.role, passwordHash],
        );
        if (!row) return "duplicate" as const;
        if (!(await replaceMemberships(tx, String(row.id), input.memberships))) throw new UnknownEvent();
        if (input.clubMemberships !== undefined) await replaceClubMemberships(tx, String(row.id), input.clubMemberships);
        return String(row.id);
      });
    } catch (error) {
      if (error instanceof UnknownEvent) return "unknown_event" as const;
      throw error;
    }
  }

  async updateUser(id: string, input: BtcUserUpdate) {
    try {
      return await transaction(this.db, async (tx) => {
        // Khóa toàn bộ quản trị theo thứ tự để hai lượt sửa đồng thời không cùng bỏ quản trị cuối.
        await tx.query("SELECT id FROM btc_principals WHERE role = 'admin' ORDER BY id FOR UPDATE");
        const { rows: [current] } = await tx.query("SELECT id FROM btc_principals WHERE id = $1 FOR UPDATE", [id]);
        if (!current) return "not_found" as const;
        if (input.password) {
          await tx.query(
            `UPDATE btc_principals SET display_name = $2, role = $3,
               disabled_at = CASE WHEN $4 THEN coalesce(disabled_at, clock_timestamp()) ELSE NULL END,
               password_hash = $5 WHERE id = $1`,
            [id, input.displayName, input.role, input.disabled, hashPassword(input.password)],
          );
        } else {
          await tx.query(
            `UPDATE btc_principals SET display_name = $2, role = $3,
               disabled_at = CASE WHEN $4 THEN coalesce(disabled_at, clock_timestamp()) ELSE NULL END WHERE id = $1`,
            [id, input.displayName, input.role, input.disabled],
          );
        }
        const { rows: [admins] } = await tx.query("SELECT count(*)::int AS count FROM btc_principals WHERE role = 'admin' AND disabled_at IS NULL");
        if (admins.count < 1) throw new LastAdmin();
        if (!(await replaceMemberships(tx, id, input.memberships))) throw new UnknownEvent();
        if (input.clubMemberships !== undefined) await replaceClubMemberships(tx, id, input.clubMemberships);
        return "ok" as const;
      });
    } catch (error) {
      if (error instanceof UnknownEvent) return "unknown_event" as const;
      if (error instanceof LastAdmin) return "last_admin" as const;
      throw error;
    }
  }

  async revoke(tokenHash: string) {
    await this.db.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [tokenHash]);
  }
}

export const btcStore = new PostgresBtcAccessStore();
