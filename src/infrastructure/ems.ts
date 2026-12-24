import type pg from "pg";
import type { EmsStore } from "../application/ems";
import type {
  BtcRole,
  CertificateDto,
  ClubMemberItem,
  ClubRole,
  ClubWorkspaceDetail,
  EventCategoryItem,
  EventDiscussionItem,
  NotificationItem,
  UserProfile,
} from "../contracts/btc-access";
import type { ClubStatus, EventDto } from "../contracts/registration";
import { isBtcRole } from "../domain/btc-access";
import { pool } from "./postgres";

async function transaction<T>(db: pg.Pool, work: (tx: pg.PoolClient) => Promise<T>) {
  const tx = await db.connect();
  try {
    await tx.query("BEGIN");
    const res = await work(tx);
    await tx.query("COMMIT");
    return res;
  } catch (err) {
    await tx.query("ROLLBACK");
    throw err;
  } finally {
    tx.release();
  }
}

export class PostgresEmsStore implements EmsStore {
  constructor(private db: pg.Pool = pool) {}

  async listFavoriteEvents(userId: string): Promise<EventDto[]> {
    const { rows } = await this.db.query(
      `SELECT e.id, e.public_code, e.name, e.description, e.summary, e.category, e.format, e.cover_tone,
         e.starts_at, e.ends_at, e.timezone, e.location, e.accepting_registrations, e.published, e.cancelled,
         e.capacity, e.featured, c.slug AS club_slug, c.name AS club_name, c.verified AS club_verified,
         (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status IN ('registered', 'checked')) AS active_registrations
       FROM event_favorites f
       JOIN events e ON e.id = f.event_id
       LEFT JOIN clubs c ON c.id = e.club_id
       WHERE f.user_id = $1 AND e.hidden_by_admin = false
       ORDER BY f.created_at DESC`,
      [userId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      publicCode: String(r.public_code),
      name: String(r.name),
      description: String(r.description),
      summary: String(r.summary ?? ""),
      category: String(r.category ?? "Hội thảo"),
      format: (r.format ?? "offline") as EventDto["format"],
      coverTone: Number(r.cover_tone ?? 0),
      startsAt: (r.starts_at as Date).toISOString(),
      endsAt: (r.ends_at as Date).toISOString(),
      timezone: String(r.timezone),
      location: String(r.location),
      acceptingRegistrations: Boolean(r.accepting_registrations),
      published: Boolean(r.published),
      cancelled: Boolean(r.cancelled),
      capacity: r.capacity === null ? null : Number(r.capacity),
      featured: Boolean(r.featured),
      clubSlug: r.club_slug ? String(r.club_slug) : null,
      clubName: r.club_name ? String(r.club_name) : null,
      clubVerified: Boolean(r.club_verified),
      activeRegistrations: Number(r.active_registrations ?? 0),
    }));
  }

  async toggleFavoriteEvent(userId: string, eventCode: string) {
    return transaction(this.db, async (tx) => {
      const { rows: [ev] } = await tx.query("SELECT id FROM events WHERE public_code = $1", [eventCode]);
      if (!ev) return null;
      const existing = await tx.query("SELECT 1 FROM event_favorites WHERE user_id = $1 AND event_id = $2", [userId, ev.id]);
      if (existing.rowCount) {
        await tx.query("DELETE FROM event_favorites WHERE user_id = $1 AND event_id = $2", [userId, ev.id]);
        return { favorited: false };
      }
      await tx.query("INSERT INTO event_favorites(user_id, event_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [userId, ev.id]);
      return { favorited: true };
    });
  }

  async listNotifications(userId: string): Promise<NotificationItem[]> {
    const { rows } = await this.db.query(
      `SELECT id, kind, title, message, link, read_at, created_at
       FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 30`,
      [userId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      kind: r.kind as NotificationItem["kind"],
      title: String(r.title),
      message: String(r.message),
      link: String(r.link ?? ""),
      readAt: r.read_at ? (r.read_at as Date).toISOString() : null,
      createdAt: (r.created_at as Date).toISOString(),
    }));
  }

  async markNotificationsRead(userId: string, ids?: string[]) {
    if (ids && ids.length > 0) {
      await this.db.query(
        "UPDATE notifications SET read_at = clock_timestamp() WHERE user_id = $1 AND id = ANY($2::bigint[]) AND read_at IS NULL",
        [userId, ids],
      );
    } else {
      await this.db.query("UPDATE notifications SET read_at = clock_timestamp() WHERE user_id = $1 AND read_at IS NULL", [userId]);
    }
  }

  async createNotification(entry: {
    userId: string;
    kind: NotificationItem["kind"];
    title: string;
    message: string;
    link?: string;
  }) {
    await this.db.query(
      "INSERT INTO notifications(user_id, kind, title, message, link) VALUES ($1, $2, $3, $4, $5)",
      [entry.userId, entry.kind, entry.title.slice(0, 120), entry.message.slice(0, 500), entry.link ?? ""],
    );
  }

  async listEventDiscussions(eventCode: string): Promise<EventDiscussionItem[]> {
    const { rows } = await this.db.query(
      `SELECT d.id, d.author_name, d.question, d.answer, d.answered_at, d.created_at
       FROM event_discussions d JOIN events e ON e.id = d.event_id
       WHERE e.public_code = $1 AND d.hidden = false
       ORDER BY d.created_at DESC, d.id DESC LIMIT 50`,
      [eventCode],
    );
    return rows.map((r) => ({
      id: String(r.id),
      authorName: String(r.author_name),
      question: String(r.question),
      answer: r.answer ? String(r.answer) : null,
      answeredAt: r.answered_at ? (r.answered_at as Date).toISOString() : null,
      createdAt: (r.created_at as Date).toISOString(),
    }));
  }

  async askEventQuestion(user: UserProfile, eventCode: string, question: string) {
    const { rows: [ev] } = await this.db.query("SELECT id, club_id FROM events WHERE public_code = $1", [eventCode]);
    if (!ev) return null;
    const { rows: [row] } = await this.db.query(
      `INSERT INTO event_discussions(event_id, user_id, author_name, question)
       VALUES ($1, $2, $3, $4)
       RETURNING id, author_name, question, answer, answered_at, created_at`,
      [ev.id, user.id, user.displayName, question],
    );
    let clubLeadIds: string[] = [];
    if (ev.club_id) {
      const { rows: leads } = await this.db.query(
        "SELECT principal_id FROM club_memberships WHERE club_id = $1 AND club_role IN ('lead', 'coordinator')",
        [ev.club_id],
      );
      clubLeadIds = leads.map((l) => String(l.principal_id));
    }
    return {
      item: {
        id: String(row.id),
        authorName: String(row.author_name),
        question: String(row.question),
        answer: null,
        answeredAt: null,
        createdAt: (row.created_at as Date).toISOString(),
      },
      clubLeadIds,
    };
  }

  async answerEventQuestion(actorId: string, eventCode: string, discussionId: string, answer: string) {
    const { rows: [row] } = await this.db.query(
      `UPDATE event_discussions d SET answer = $4, answered_by = $3, answered_at = clock_timestamp()
       FROM events e
       WHERE d.id = $1 AND d.event_id = e.id AND e.public_code = $2
       RETURNING d.id, d.user_id, d.author_name, d.question, d.answer, d.answered_at, d.created_at, e.name AS event_name`,
      [discussionId, eventCode, actorId, answer],
    );
    if (!row) return null;
    return {
      item: {
        id: String(row.id),
        authorName: String(row.author_name),
        question: String(row.question),
        answer: String(row.answer),
        answeredAt: (row.answered_at as Date).toISOString(),
        createdAt: (row.created_at as Date).toISOString(),
      },
      questionUserId: row.user_id ? String(row.user_id) : null,
      eventName: String(row.event_name),
    };
  }

  async createEventReport(user: UserProfile, eventCode: string, reason: string) {
    const { rows: [ev] } = await this.db.query("SELECT id, name FROM events WHERE public_code = $1", [eventCode]);
    if (!ev) return null;
    const { rows: [row] } = await this.db.query(
      `INSERT INTO event_reports(event_id, reporter_id, reporter_email, reason)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [ev.id, user.id, user.email, reason],
    );
    return { id: String(row.id), eventName: String(ev.name) };
  }

  async getOrIssueCertificate(
    user: UserProfile,
    eventCode: string,
    registrationId: string,
    makeCode: () => string,
  ): Promise<CertificateDto | "not_checked" | "disabled" | null> {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(
        `SELECT r.id, r.name, r.status, r.checked_at, r.certificate_code,
           e.name AS event_name, e.starts_at, e.timezone, e.location, e.certificate_enabled,
           coalesce(c.name, e.organizer_name, 'CLB Sinh viên') AS club_name
         FROM registrations r
         JOIN events e ON e.id = r.event_id
         LEFT JOIN clubs c ON c.id = e.club_id
         WHERE r.id = $1 AND e.public_code = $2 AND (r.user_id = $3 OR r.normalized_email = $4)
         FOR UPDATE OF r`,
        [registrationId, eventCode, user.id, user.email],
      );
      if (!row) return null;
      if (row.status !== "checked") return "not_checked" as const;
      if (row.certificate_enabled === false) return "disabled" as const;
      let code = row.certificate_code ? String(row.certificate_code) : "";
      if (!code) {
        code = makeCode();
        await tx.query("UPDATE registrations SET certificate_code = $2 WHERE id = $1", [row.id, code]);
      }
      return {
        certificateCode: code,
        attendeeName: String(row.name),
        eventName: String(row.event_name),
        clubName: String(row.club_name),
        eventDate: new Intl.DateTimeFormat("vi-VN", {
          timeZone: String(row.timezone || "Asia/Ho_Chi_Minh"),
          dateStyle: "long",
        }).format(row.starts_at as Date),
        location: String(row.location),
        checkedAt: new Intl.DateTimeFormat("vi-VN", {
          timeZone: String(row.timezone || "Asia/Ho_Chi_Minh"),
          dateStyle: "medium",
          timeStyle: "short",
        }).format((row.checked_at ?? new Date()) as Date),
      };
    });
  }

  private async hydrateClubWorkspace(row: Record<string, unknown>, myClubRole: ClubRole | "admin"): Promise<ClubWorkspaceDetail> {
    const clubId = row.id;
    const { rows: memberRows } = await this.db.query(
      `SELECT p.id, p.display_name, p.email, p.role, cm.club_role, cm.created_at
       FROM club_memberships cm JOIN btc_principals p ON p.id = cm.principal_id
       WHERE cm.club_id = $1 ORDER BY CASE cm.club_role WHEN 'lead' THEN 0 WHEN 'coordinator' THEN 1 ELSE 2 END, p.display_name ASC`,
      [clubId],
    );
    const members: ClubMemberItem[] = memberRows.map((m) => ({
      principalId: String(m.id),
      displayName: String(m.display_name),
      email: String(m.email),
      role: (isBtcRole(m.role) ? m.role : "participant") as BtcRole,
      clubRole: (m.club_role === "lead" ? "lead" : m.club_role === "coordinator" ? "coordinator" : "staff") as ClubRole,
      joinedAt: (m.created_at as Date).toISOString(),
    }));
    const { rows: [stats] } = await this.db.query(
      `SELECT
         (SELECT count(*)::int FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.club_id = $1 AND r.status IN ('registered', 'checked')) AS active_count,
         (SELECT count(*)::int FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.club_id = $1 AND r.status = 'checked') AS checked_count,
         (SELECT round(avg(f.rating)::numeric, 1) FROM event_feedbacks f JOIN events e ON e.id = f.event_id WHERE e.club_id = $1 AND f.hidden = false) AS avg_rating,
         (SELECT count(*)::int FROM event_feedbacks f JOIN events e ON e.id = f.event_id WHERE e.club_id = $1 AND f.hidden = false) AS feedback_count`,
      [clubId],
    );
    const active = Number(stats?.active_count ?? 0);
    const checked = Number(stats?.checked_count ?? 0);
    return {
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      shortName: String(row.short_name ?? ""),
      tagline: String(row.tagline ?? ""),
      description: String(row.description ?? ""),
      category: String(row.category ?? "Kỹ năng"),
      coverTone: Number(row.cover_tone ?? 0),
      logoUrl: String(row.logo_url ?? ""),
      coverImageUrl: String(row.cover_image_url ?? ""),
      contactEmail: String(row.contact_email ?? ""),
      eventCount: Number(row.event_count ?? 0),
      followerCount: Number(row.follower_count ?? 0),
      status: (row.status ?? "active") as ClubStatus,
      verified: Boolean(row.verified),
      myClubRole,
      avgRating: stats?.avg_rating !== null && stats?.avg_rating !== undefined ? Number(stats.avg_rating) : null,
      feedbackCount: Number(stats?.feedback_count ?? 0),
      attendanceRate: active > 0 ? Math.round((100 * checked) / active) : 0,
      members,
    };
  }

  async listManagedClubs(principalId: string, role: BtcRole): Promise<ClubWorkspaceDetail[]> {
    const query =
      role === "admin"
        ? `SELECT c.*, 'admin' AS my_role,
             (SELECT count(*)::int FROM events e WHERE e.club_id = c.id) AS event_count,
             (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
           FROM clubs c ORDER BY c.name ASC`
        : `SELECT c.*, cm.club_role AS my_role,
             (SELECT count(*)::int FROM events e WHERE e.club_id = c.id) AS event_count,
             (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
           FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id
           WHERE cm.principal_id = $1 ORDER BY c.name ASC`;
    const { rows } = role === "admin" ? await this.db.query(query) : await this.db.query(query, [principalId]);
    const out: ClubWorkspaceDetail[] = [];
    for (const r of rows) {
      out.push(await this.hydrateClubWorkspace(r, r.my_role as ClubRole | "admin"));
    }
    return out;
  }

  async getManagedClub(principalId: string, role: BtcRole, slug: string): Promise<ClubWorkspaceDetail | null> {
    if (role === "admin") {
      const { rows: [r] } = await this.db.query(
        `SELECT c.*, (SELECT count(*)::int FROM events e WHERE e.club_id = c.id) AS event_count,
           (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
         FROM clubs c WHERE c.slug = $1`,
        [slug],
      );
      return r ? this.hydrateClubWorkspace(r, "admin") : null;
    }
    const { rows: [r] } = await this.db.query(
      `SELECT c.*, cm.club_role AS my_role,
         (SELECT count(*)::int FROM events e WHERE e.club_id = c.id) AS event_count,
         (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
       FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id
       WHERE cm.principal_id = $1 AND c.slug = $2`,
      [principalId, slug],
    );
    return r ? this.hydrateClubWorkspace(r, r.my_role as ClubRole) : null;
  }

  async updateClubProfile(slug: string, input: { name: string; tagline: string; description: string; category: string; contactEmail: string; coverTone: number }) {
    const res = await this.db.query(
      `UPDATE clubs SET name = $2, tagline = $3, description = $4, category = $5, contact_email = $6, cover_tone = $7
       WHERE slug = $1`,
      [slug, input.name, input.tagline, input.description, input.category, input.contactEmail, input.coverTone],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async inviteOrUpdateClubMember(slug: string, email: string, clubRole: ClubRole) {
    return transaction(this.db, async (tx) => {
      const { rows: [club] } = await tx.query("SELECT id, name FROM clubs WHERE slug = $1", [slug]);
      if (!club) return "club_not_found" as const;
      const { rows: [user] } = await tx.query(
        "SELECT id, display_name, role FROM btc_principals WHERE email = $1 AND disabled_at IS NULL",
        [email],
      );
      if (!user) return "user_not_found" as const;
      await tx.query(
        `INSERT INTO club_memberships(principal_id, club_id, club_role) VALUES ($1, $2, $3)
         ON CONFLICT (principal_id, club_id) DO UPDATE SET club_role = EXCLUDED.club_role`,
        [user.id, club.id, clubRole],
      );
      return { targetUserId: String(user.id), clubName: String(club.name), displayName: String(user.display_name) };
    });
  }

  async removeClubMember(slug: string, targetPrincipalId: string) {
    const res = await this.db.query(
      `DELETE FROM club_memberships cm USING clubs c
       WHERE cm.club_id = c.id AND c.slug = $1 AND cm.principal_id = $2`,
      [slug, targetPrincipalId],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async deleteDraftEvent(eventCode: string) {
    return transaction(this.db, async (tx) => {
      const { rows: [ev] } = await tx.query(
        "SELECT id, name, published, approval_status FROM events WHERE public_code = $1 FOR UPDATE",
        [eventCode],
      );
      if (!ev) return null;
      const isDraft = ev.published === false || ev.approval_status === "draft" || ev.approval_status === "rejected";
      if (!isDraft) return "not_draft" as const;
      const { rows: [cnt] } = await tx.query("SELECT count(*)::int AS c FROM registrations WHERE event_id = $1", [ev.id]);
      if (cnt.c > 0) return "has_registrations" as const;
      await tx.query("DELETE FROM event_memberships WHERE event_id = $1", [ev.id]);
      await tx.query("DELETE FROM events WHERE id = $1", [ev.id]);
      return { name: String(ev.name) };
    });
  }

  async listReminderTargets(eventCode: string) {
    const { rows: [ev] } = await this.db.query("SELECT id, name, starts_at, location FROM events WHERE public_code = $1", [eventCode]);
    if (!ev) return null;
    const { rows } = await this.db.query(
      "SELECT DISTINCT normalized_email, user_id FROM registrations WHERE event_id = $1 AND status = 'registered'",
      [ev.id],
    );
    const userIds = Array.from(new Set(rows.filter((r) => r.user_id).map((r) => String(r.user_id))));
    const emails = Array.from(new Set(rows.map((r) => String(r.normalized_email))));
    return { eventName: String(ev.name), startsAt: (ev.starts_at as Date).toISOString(), location: String(ev.location), userIds, emails };
  }

  async setEventFeatured(eventCode: string, featured: boolean) {
    const { rows: [ev] } = await this.db.query(
      "UPDATE events SET featured = $2 WHERE public_code = $1 RETURNING name",
      [eventCode, featured],
    );
    return ev ? { name: String(ev.name) } : null;
  }

  async setEventHidden(eventCode: string, hidden: boolean) {
    const { rows: [ev] } = await this.db.query(
      "UPDATE events SET hidden_by_admin = $2, published = CASE WHEN $2 THEN false ELSE published END WHERE public_code = $1 RETURNING name",
      [eventCode, hidden],
    );
    return ev ? { name: String(ev.name) } : null;
  }

  async resolveEventReport(reportId: string, actorId: string, status: "resolved" | "dismissed", note: string | null, hideEvent: boolean) {
    return transaction(this.db, async (tx) => {
      const { rows: [rep] } = await tx.query(
        `UPDATE event_reports r SET status = $2, resolution_note = $3, resolved_by = $4, resolved_at = clock_timestamp()
         FROM events e WHERE r.id = $1 AND r.event_id = e.id
         RETURNING e.id AS event_id, e.public_code, e.name`,
        [reportId, status, note, actorId],
      );
      if (!rep) return null;
      if (hideEvent) {
        await tx.query("UPDATE events SET hidden_by_admin = true, published = false WHERE id = $1", [rep.event_id]);
      }
      return { eventCode: String(rep.public_code), eventName: String(rep.name) };
    });
  }

  async setFeedbackHidden(feedbackId: string, hidden: boolean) {
    const res = await this.db.query("UPDATE event_feedbacks SET hidden = $2 WHERE id = $1", [feedbackId, hidden]);
    return (res.rowCount ?? 0) > 0;
  }

  async listCategories(includeInactive = false): Promise<EventCategoryItem[]> {
    const { rows } = await this.db.query(
      `SELECT id, slug, name, icon, active, sort_order FROM event_categories
       ${includeInactive ? "" : "WHERE active = true"} ORDER BY sort_order ASC, name ASC`,
    );
    return rows.map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      icon: String(r.icon),
      active: Boolean(r.active),
      sortOrder: Number(r.sort_order),
    }));
  }

  async createCategory(input: { name: string; slug: string; icon: string; sortOrder: number }) {
    const { rows: [r] } = await this.db.query(
      `INSERT INTO event_categories(slug, name, icon, active, sort_order)
       VALUES ($1, $2, $3, true, $4)
       ON CONFLICT DO NOTHING RETURNING id, slug, name, icon, active, sort_order`,
      [input.slug, input.name, input.icon, input.sortOrder],
    );
    if (!r) return "duplicate" as const;
    return {
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      icon: String(r.icon),
      active: Boolean(r.active),
      sortOrder: Number(r.sort_order),
    };
  }

  async updateCategory(id: string, input: { active?: boolean; name?: string; icon?: string }) {
    const res = await this.db.query(
      `UPDATE event_categories SET
         active = coalesce($2, active),
         name = coalesce($3, name),
         icon = coalesce($4, icon)
       WHERE id = $1`,
      [id, input.active ?? null, input.name ?? null, input.icon ?? null],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async broadcastSystemNotification(input: { title: string; message: string; targetRole: "all" | "participant" | "club" }) {
    const where =
      input.targetRole === "participant"
        ? "role = 'participant'"
        : input.targetRole === "club"
          ? "role IN ('organizer', 'member')"
          : "true";
    const res = await this.db.query(
      `INSERT INTO notifications(user_id, kind, title, message, link)
       SELECT id, 'system', $1, $2, '/me' FROM btc_principals WHERE disabled_at IS NULL AND ${where}`,
      [input.title, input.message],
    );
    return { sentCount: res.rowCount ?? 0 };
  }

  async logAudit(entry: { actorId: string; actorEmail: string; action: string; targetType: string; targetId: string; summary: string }) {
    await this.db.query(
      `INSERT INTO system_audit_logs(actor_id, actor_email, action, target_type, target_id, summary)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [entry.actorId, entry.actorEmail, entry.action, entry.targetType, entry.targetId, entry.summary],
    );
  }
}

export const emsStore = new PostgresEmsStore();
