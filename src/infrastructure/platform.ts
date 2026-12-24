import type pg from "pg";
import type { PlatformStore } from "../application/platform";
import type {
  AdminEventReviewItem,
  AdminPortalData,
  BtcRegistrationStatus,
  BtcRole,
  ClubMembershipDto,
  MyRegistrationItem,
  SystemAuditLogItem,
  UserProfile,
} from "../contracts/btc-access";
import type { ClubStatus, ClubSummary, EventApprovalStatus, EventFormat } from "../contracts/registration";
import { isBtcRole, parseClubInput } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { materialsStore } from "./materials";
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

const roleOf = (v: unknown): BtcRole => (isBtcRole(v) ? v : "participant");

async function loadUserProfile(db: pg.Pool | pg.PoolClient, principalId: string): Promise<UserProfile | null> {
  const { rows: [p] } = await db.query(
    `SELECT id, email, display_name, role, phone, student_id, faculty, privacy_hide_email, interests, (password_hash IS NOT NULL) AS has_password, created_at
     FROM btc_principals WHERE id = $1 AND disabled_at IS NULL`,
    [principalId],
  );
  if (!p) return null;
  const { rows: clubRows } = await db.query(
    `SELECT c.slug, c.name, c.status, cm.club_role
     FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id
     WHERE cm.principal_id = $1 ORDER BY c.name ASC`,
    [principalId],
  );
  const clubs: ClubMembershipDto[] = clubRows.map((r) => ({
    clubSlug: String(r.slug),
    clubName: String(r.name),
    clubRole: (r.club_role === "lead" ? "lead" : r.club_role === "coordinator" ? "coordinator" : "staff") as ClubMembershipDto["clubRole"],
    clubStatus: r.status as ClubStatus,
  }));
  return {
    id: String(p.id),
    email: String(p.email),
    displayName: String(p.display_name),
    role: roleOf(p.role),
    phone: String(p.phone ?? ""),
    studentId: String(p.student_id ?? ""),
    faculty: String(p.faculty ?? ""),
    createdAt: (p.created_at as Date).toISOString(),
    clubs,
    hasPassword: Boolean(p.has_password),
    privacyHideEmail: Boolean(p.privacy_hide_email),
    interests: Array.isArray(p.interests) ? (p.interests as string[]) : [],
  };
}

export class PostgresPlatformStore implements PlatformStore {
  constructor(private db: pg.Pool = pool) {}

  issueUserOtp(email: string, hashFor: (principalId: string) => string) {
    return transaction(this.db, async (tx) => {
      let { rows: [principal] } = await tx.query(
        "SELECT id, display_name, role, disabled_at FROM btc_principals WHERE email = $1 FOR UPDATE",
        [email],
      );
      let isNew = false;
      if (!principal) {
        const defaultName = email.split("@")[0].replace(/[^a-zA-Z0-9\s._-]/g, "").slice(0, 40) || "Sinh viên";
        const safeName = defaultName.length >= 2 ? defaultName : "Sinh viên";
        const inserted = await tx.query(
          "INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, 'participant') RETURNING id, display_name, role, disabled_at",
          [email, safeName],
        );
        principal = inserted.rows[0];
        isNew = true;
      }
      if (principal.disabled_at !== null) {
        return { status: "disabled" as const };
      }
      const id = String(principal.id);
      const recent = await tx.query(
        `SELECT 1 FROM btc_login_codes WHERE principal_id = $1 AND consumed_at IS NULL
         AND created_at > clock_timestamp() - interval '60 seconds'`,
        [id],
      );
      if (recent.rowCount) return { status: "cooldown" as const, isNew };
      await tx.query("UPDATE btc_login_codes SET consumed_at = clock_timestamp() WHERE principal_id = $1 AND consumed_at IS NULL", [id]);
      await tx.query("INSERT INTO btc_login_codes(principal_id, code_hash) VALUES ($1, $2)", [id, hashFor(id)]);
      return {
        status: "issued" as const,
        principalId: id,
        displayName: String(principal.display_name),
        isNew,
        role: roleOf(principal.role),
      };
    });
  }

  verifyUserOtp(
    email: string,
    matches: (principalId: string, codeHash: string) => boolean,
    userTokenHash: string,
    btcTokenHash: string | null,
    prevUserTokenHash: string | null,
    prevBtcTokenHash: string | null,
    displayNameOverride?: string,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(
        `SELECT c.id, c.code_hash, c.attempts, p.id AS principal_id, p.role
         FROM btc_login_codes c JOIN btc_principals p ON p.id = c.principal_id
         WHERE p.email = $1 AND p.disabled_at IS NULL AND c.consumed_at IS NULL AND c.expires_at > clock_timestamp()
         ORDER BY c.created_at DESC, c.id DESC LIMIT 1 FOR UPDATE OF c`,
        [email],
      );
      if (!row) return null;
      const principalId = String(row.principal_id);
      if (!matches(principalId, row.code_hash)) {
        await tx.query(
          `UPDATE btc_login_codes SET attempts = attempts + 1,
             consumed_at = CASE WHEN attempts + 1 >= 5 THEN clock_timestamp() ELSE NULL END WHERE id = $1`,
          [row.id],
        );
        return null;
      }
      await tx.query("UPDATE btc_login_codes SET consumed_at = clock_timestamp() WHERE id = $1", [row.id]);
      if (displayNameOverride) {
        await tx.query("UPDATE btc_principals SET display_name = $2 WHERE id = $1", [principalId, displayNameOverride]);
      }
      await tx.query("INSERT INTO user_sessions(token_hash, principal_id) VALUES ($1, $2)", [userTokenHash, principalId]);
      if (prevUserTokenHash) {
        await tx.query("UPDATE user_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
          prevUserTokenHash,
        ]);
      }
      const role = roleOf(row.role);
      const issueBtcCookie = role !== "participant" && Boolean(btcTokenHash);
      if (issueBtcCookie && btcTokenHash) {
        await tx.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [btcTokenHash, principalId]);
        if (prevBtcTokenHash) {
          await tx.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
            prevBtcTokenHash,
          ]);
        }
      }
      const profile = await loadUserProfile(tx, principalId);
      if (!profile) return null;
      return { profile, issueBtcCookie };
    });
  }

  registerWithPassword(
    input: { displayName: string; email: string; passwordHash: string },
    userTokenHash: string,
    prevUserTokenHash: string | null,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(
        `INSERT INTO btc_principals(email, display_name, role, password_hash)
         VALUES ($1, $2, 'participant', $3)
         ON CONFLICT (email) DO NOTHING RETURNING id`,
        [input.email, input.displayName, input.passwordHash],
      );
      if (!row) return "duplicate" as const;
      const principalId = String(row.id);
      await tx.query("INSERT INTO user_sessions(token_hash, principal_id) VALUES ($1, $2)", [userTokenHash, principalId]);
      if (prevUserTokenHash) {
        await tx.query("UPDATE user_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
          prevUserTokenHash,
        ]);
      }
      const profile = await loadUserProfile(tx, principalId);
      if (!profile) return "duplicate" as const;
      return { profile };
    });
  }

  loginWithPassword(
    email: string,
    matchesPassword: (hash: string) => boolean,
    userTokenHash: string,
    btcTokenHash: string,
    prevUserTokenHash: string | null,
    prevBtcTokenHash: string | null,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(
        "SELECT id, role, password_hash, disabled_at FROM btc_principals WHERE email = $1",
        [email],
      );
      if (!row) return { status: "invalid" as const };
      if (row.disabled_at !== null) return { status: "disabled" as const };
      if (!row.password_hash) return { status: "no_password" as const };
      if (!matchesPassword(String(row.password_hash))) return { status: "invalid" as const };

      const principalId = String(row.id);
      await tx.query("INSERT INTO user_sessions(token_hash, principal_id) VALUES ($1, $2)", [userTokenHash, principalId]);
      if (prevUserTokenHash) {
        await tx.query("UPDATE user_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
          prevUserTokenHash,
        ]);
      }
      const role = roleOf(row.role);
      const { rows: [access] } = await tx.query(
        `SELECT (
           EXISTS(SELECT 1 FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id WHERE cm.principal_id = $1 AND c.status = 'active')
           OR EXISTS(SELECT 1 FROM event_memberships em WHERE em.principal_id = $1)
         ) AS ok`,
        [principalId],
      );
      const issueBtcCookie = role !== "participant" || Boolean(access?.ok);
      if (issueBtcCookie) {
        await tx.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [btcTokenHash, principalId]);
        if (prevBtcTokenHash) {
          await tx.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
            prevBtcTokenHash,
          ]);
        }
      }
      const profile = await loadUserProfile(tx, principalId);
      if (!profile) return { status: "invalid" as const };
      return { status: "ok" as const, profile, issueBtcCookie };
    });
  }

  resetPasswordWithOtp(
    email: string,
    matchesOtp: (principalId: string, codeHash: string) => boolean,
    newPasswordHash: string,
    userTokenHash: string,
    btcTokenHash: string,
    prevUserTokenHash: string | null,
    prevBtcTokenHash: string | null,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(
        `SELECT c.id, c.code_hash, c.attempts, p.id AS principal_id, p.role
         FROM btc_login_codes c JOIN btc_principals p ON p.id = c.principal_id
         WHERE p.email = $1 AND p.disabled_at IS NULL AND c.consumed_at IS NULL AND c.expires_at > clock_timestamp()
         ORDER BY c.created_at DESC, c.id DESC LIMIT 1 FOR UPDATE OF c`,
        [email],
      );
      if (!row) return null;
      const principalId = String(row.principal_id);
      if (!matchesOtp(principalId, row.code_hash)) {
        await tx.query(
          `UPDATE btc_login_codes SET attempts = attempts + 1,
             consumed_at = CASE WHEN attempts + 1 >= 5 THEN clock_timestamp() ELSE NULL END WHERE id = $1`,
          [row.id],
        );
        return null;
      }
      await tx.query("UPDATE btc_login_codes SET consumed_at = clock_timestamp() WHERE id = $1", [row.id]);
      await tx.query("UPDATE btc_principals SET password_hash = $2 WHERE id = $1", [principalId, newPasswordHash]);
      await tx.query("INSERT INTO user_sessions(token_hash, principal_id) VALUES ($1, $2)", [userTokenHash, principalId]);
      if (prevUserTokenHash) {
        await tx.query("UPDATE user_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
          prevUserTokenHash,
        ]);
      }
      const role = roleOf(row.role);
      const { rows: [access] } = await tx.query(
        `SELECT (
           EXISTS(SELECT 1 FROM club_memberships cm JOIN clubs c ON c.id = cm.club_id WHERE cm.principal_id = $1 AND c.status = 'active')
           OR EXISTS(SELECT 1 FROM event_memberships em WHERE em.principal_id = $1)
         ) AS ok`,
        [principalId],
      );
      const issueBtcCookie = role !== "participant" || Boolean(access?.ok);
      if (issueBtcCookie) {
        await tx.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [btcTokenHash, principalId]);
        if (prevBtcTokenHash) {
          await tx.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
            prevBtcTokenHash,
          ]);
        }
      }
      const profile = await loadUserProfile(tx, principalId);
      if (!profile) return null;
      return { profile, issueBtcCookie };
    });
  }

  changePassword(
    principalId: string,
    verifyCurrent: (stored: string | null) => boolean,
    newPasswordHash: string,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(
        "SELECT id, password_hash FROM btc_principals WHERE id = $1 AND disabled_at IS NULL FOR UPDATE",
        [principalId],
      );
      if (!row) return "not_found" as const;
      if (!verifyCurrent(row.password_hash ? String(row.password_hash) : null)) {
        return "wrong_password" as const;
      }
      await tx.query("UPDATE btc_principals SET password_hash = $2 WHERE id = $1", [principalId, newPasswordHash]);
      return "ok" as const;
    });
  }

  async getUserByToken(tokenHash: string): Promise<UserProfile | null> {
    const { rows: [row] } = await this.db.query(
      `SELECT p.id FROM user_sessions s JOIN btc_principals p ON p.id = s.principal_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND p.disabled_at IS NULL`,
      [tokenHash],
    );
    if (!row) return null;
    return loadUserProfile(this.db, String(row.id));
  }

  async revokeUserSession(tokenHash: string): Promise<void> {
    await this.db.query("UPDATE user_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [tokenHash]);
  }

  async updateUserProfile(
    principalId: string,
    input: { displayName: string; phone: string; studentId: string; faculty: string; privacyHideEmail?: boolean; interests?: string[] },
  ): Promise<UserProfile | null> {
    await this.db.query(
      `UPDATE btc_principals SET
         display_name = $2, phone = $3, student_id = $4, faculty = $5,
         privacy_hide_email = coalesce($6, privacy_hide_email),
         interests = coalesce($7::text[], interests)
       WHERE id = $1 AND disabled_at IS NULL`,
      [principalId, input.displayName, input.phone, input.studentId, input.faculty, input.privacyHideEmail ?? null, input.interests ?? null],
    );
    return loadUserProfile(this.db, principalId);
  }

  async listMyRegistrations(principalId: string, email: string): Promise<MyRegistrationItem[]> {
    const { rows } = await this.db.query(
      `SELECT r.id, r.name AS attendee_name, r.display_code, r.status, r.version, r.created_at, r.checked_at,
         r.waitlist_position, r.team_name, r.certificate_code,
         r.ticket_email_status, r.ticket_email_sent_at, r.ticket_email_error, r.ticket_email_attempts,
         e.public_code, e.name AS event_name, e.category, e.cover_tone, e.starts_at, e.ends_at, e.timezone,
         e.location, e.address, e.contact_name, e.contact_email, e.contact_phone,
         e.online_url, e.certificate_enabled, e.organizer_name, e.cancelled AS event_cancelled,
         c.name AS club_name,
         (SELECT count(*)::int FROM event_materials m WHERE m.event_id = e.id AND m.published = true AND m.hidden_by_admin = false) AS material_count,
         f.rating AS feedback_rating, f.comment AS feedback_comment
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       LEFT JOIN clubs c ON c.id = e.club_id
       LEFT JOIN event_feedbacks f ON f.registration_id = r.id
       WHERE r.user_id = $1 OR r.normalized_email = $2
       ORDER BY e.starts_at DESC, r.created_at DESC`,
      [principalId, email],
    );
    return rows.map((r) => {
      const active = r.status === "registered" || r.status === "checked";
      return {
        registrationId: String(r.id),
        eventCode: String(r.public_code),
        eventName: String(r.event_name),
        category: String(r.category ?? "Hội thảo"),
        coverTone: Number(r.cover_tone ?? 0),
        startsAt: (r.starts_at as Date).toISOString(),
        endsAt: (r.ends_at as Date).toISOString(),
        timezone: String(r.timezone),
        location: String(r.location),
        displayCode: String(r.display_code),
        status: r.status as BtcRegistrationStatus,
        version: Number(r.version),
        createdAt: (r.created_at as Date).toISOString(),
        checkedAt: r.checked_at ? (r.checked_at as Date).toISOString() : null,
        waitlistPosition: r.waitlist_position !== null ? Number(r.waitlist_position) : null,
        teamName: r.team_name ? String(r.team_name) : null,
        onlineUrl: active && r.online_url ? String(r.online_url) : null,
        feedbackRating: r.feedback_rating !== null ? Number(r.feedback_rating) : null,
        feedbackComment: r.feedback_comment ? String(r.feedback_comment) : null,
        certificateCode: r.certificate_code ? String(r.certificate_code) : null,
        certificateEnabled: r.certificate_enabled !== false,
        attendeeName: String(r.attendee_name),
        clubName: r.club_name ? String(r.club_name) : null,
        organizerName: String(r.organizer_name ?? ""),
        eventCancelled: Boolean(r.event_cancelled),
        address: String(r.address ?? ""),
        contactName: String(r.contact_name ?? ""),
        contactEmail: String(r.contact_email ?? ""),
        contactPhone: String(r.contact_phone ?? ""),
        ticketEmailStatus: (r.ticket_email_status ?? "not_sent") as "not_sent" | "sent" | "failed",
        ticketEmailSentAt: r.ticket_email_sent_at ? (r.ticket_email_sent_at as Date).toISOString() : null,
        ticketEmailError: String(r.ticket_email_error ?? ""),
        ticketEmailAttempts: Number(r.ticket_email_attempts ?? 0),
        materialCount: Number(r.material_count ?? 0),
      };
    });
  }

  async cancelRegistrationByUser(
    principalId: string,
    email: string,
    eventCode: string,
    registrationId: string,
    expectedVersion: number,
    _requestKey: string,
    requestId: string,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [current] } = await tx.query(
        `SELECT r.id, r.event_id, r.status, r.version, e.waitlist_enabled
         FROM registrations r JOIN events e ON e.id = r.event_id
         WHERE r.id = $1 AND e.public_code = $2 AND (r.user_id = $3 OR r.normalized_email = $4)
         FOR UPDATE OF r`,
        [registrationId, eventCode, principalId, email],
      );
      if (!current) throw new AppError("NOT_FOUND", 404, "Không tìm thấy hồ sơ đăng ký của bạn.");
      if (!["registered", "pending_approval", "waitlisted"].includes(current.status) || current.version !== expectedVersion) {
        throw new AppError("STATE_CONFLICT", 409, "Trạng thái hồ sơ đã thay đổi hoặc không còn hủy được.");
      }
      const { rows: [updated] } = await tx.query(
        `UPDATE registrations SET status = 'cancelled', version = version + 1, waitlist_position = NULL
         WHERE id = $1 AND version = $2 RETURNING version`,
        [current.id, expectedVersion],
      );
      if (!updated) throw new AppError("STATE_CONFLICT", 409, "Không thể hủy hồ sơ lúc này.");
      await tx.query(
        `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id)
         VALUES ($1, $2, $3, 'cancel', $4, 'cancelled', $5)`,
        [current.event_id, current.id, `user:${principalId}`, current.status, requestId],
      );

      let promotedRegistrationId: string | null = null;
      let promotedEmail: string | null = null;
      let promotedName: string | null = null;
      let promotedDisplayCode: string | null = null;
      if (current.status === "registered" && current.waitlist_enabled) {
        const { rows: [nextInLine] } = await tx.query(
          `SELECT id, user_id, normalized_email, name, display_code FROM registrations WHERE event_id = $1 AND status = 'waitlisted'
           ORDER BY waitlist_position ASC NULLS LAST, created_at ASC, id ASC LIMIT 1 FOR UPDATE SKIP LOCKED`,
          [current.event_id],
        );
        if (nextInLine) {
          await tx.query("UPDATE registrations SET status = 'registered', version = version + 1, waitlist_position = NULL WHERE id = $1", [
            nextInLine.id,
          ]);
          await tx.query(
            `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id)
             VALUES ($1, $2, 'system:waitlist', 'promote_waitlist', 'waitlisted', 'registered', $3)`,
            [current.event_id, nextInLine.id, requestId],
          );
          if (nextInLine.user_id) {
            await tx.query(
              `INSERT INTO notifications(user_id, kind, title, message, link)
               VALUES ($1, 'success', 'Bạn đã được chuyển vào danh sách chính thức!', 'Có chỗ trống vừa mở từ hàng chờ. Mở mục Của tôi để xem vé QR tham dự.', '/me')`,
              [nextInLine.user_id],
            );
          }
          promotedRegistrationId = String(nextInLine.id);
          promotedEmail = nextInLine.normalized_email ? String(nextInLine.normalized_email) : null;
          promotedName = nextInLine.name ? String(nextInLine.name) : null;
          promotedDisplayCode = nextInLine.display_code ? String(nextInLine.display_code) : null;
        }
      }
      return {
        registrationId,
        status: "cancelled" as const,
        version: Number(updated.version),
        promotedRegistrationId,
        promotedEmail,
        promotedName,
        promotedDisplayCode,
      };
    });
  }

  async saveFeedback(
    principalId: string,
    email: string,
    eventCode: string,
    registrationId: string,
    rating: number,
    comment: string,
  ) {
    const { rows: [reg] } = await this.db.query(
      `SELECT r.id, r.event_id, r.status
       FROM registrations r JOIN events e ON e.id = r.event_id
       WHERE r.id = $1 AND e.public_code = $2 AND (r.user_id = $3 OR r.normalized_email = $4)`,
      [registrationId, eventCode, principalId, email],
    );
    if (!reg) throw new AppError("NOT_FOUND", 404, "Không tìm thấy hồ sơ tham dự.");
    if (reg.status !== "checked") {
      throw new AppError("STATE_CONFLICT", 409, "Chỉ người đã check-in tham dự sự kiện mới gửi được đánh giá.");
    }
    await this.db.query(
      `INSERT INTO event_feedbacks(event_id, registration_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (registration_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment`,
      [reg.event_id, reg.id, principalId, rating, comment],
    );
    return { rating, comment };
  }

  async proposeClub(principalId: string, input: ReturnType<typeof parseClubInput>) {
    const { rows: [row] } = await this.db.query(
      `INSERT INTO clubs(slug, name, tagline, description, category, cover_tone, contact_email, status, verified, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', false, $8)
       ON CONFLICT (slug) DO NOTHING RETURNING slug`,
      [input.slug, input.name, input.tagline, input.description, input.category, input.coverTone, input.contactEmail, principalId],
    );
    return row ? { slug: String(row.slug) } : ("duplicate" as const);
  }

  async getAdminPortal(): Promise<Omit<AdminPortalData, "principal" | "mailer">> {
    const { rows: clubRows } = await this.db.query(`
      SELECT c.id, c.slug, c.name, c.short_name, c.tagline, c.description, c.category, c.cover_tone, c.logo_url, c.cover_image_url, c.contact_email,
        c.status, c.verified, c.review_note, p.display_name AS creator_name, p.email AS creator_email,
        (SELECT count(*)::int FROM events e WHERE e.club_id = c.id) AS event_count,
        (SELECT count(*)::int FROM club_followers f WHERE f.club_id = c.id) AS follower_count
      FROM clubs c
      LEFT JOIN btc_principals p ON p.id = c.created_by
      ORDER BY CASE c.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, c.created_at DESC
    `);
    const clubs: ClubSummary[] = clubRows.map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      shortName: String(r.short_name ?? ""),
      tagline: String(r.tagline ?? ""),
      description: String(r.description ?? ""),
      category: String(r.category ?? "Kỹ năng"),
      coverTone: Number(r.cover_tone ?? 0),
      logoUrl: String(r.logo_url ?? ""),
      coverImageUrl: String(r.cover_image_url ?? ""),
      contactEmail: String(r.contact_email ?? ""),
      eventCount: Number(r.event_count ?? 0),
      followerCount: Number(r.follower_count ?? 0),
      status: (r.status ?? "active") as ClubStatus,
      verified: Boolean(r.verified),
      reviewNote: r.review_note ? String(r.review_note) : null,
      creatorName: r.creator_name ? String(r.creator_name) : null,
      creatorEmail: r.creator_email ? String(r.creator_email) : null,
    }));

    const { rows: eventRows } = await this.db.query(`
      SELECT e.id, e.public_code, e.name, e.starts_at, e.ends_at, e.location, e.format, e.capacity,
        e.published, e.cancelled, e.approval_status, e.approval_note, e.featured, e.hidden_by_admin, e.visibility,
        c.slug AS club_slug, c.name AS club_name, p.email AS creator_email
      FROM events e
      LEFT JOIN clubs c ON c.id = e.club_id
      LEFT JOIN btc_principals p ON p.id = e.created_by
      ORDER BY CASE e.approval_status WHEN 'pending_review' THEN 0 WHEN 'draft' THEN 1 WHEN 'rejected' THEN 2 ELSE 3 END, e.starts_at DESC
      LIMIT 100
    `);

    const events: AdminEventReviewItem[] = eventRows.map((row) => {
      const startMs = (row.starts_at as Date).getTime();
      const endMs = (row.ends_at as Date).getTime();
      const locNorm = String(row.location ?? "").trim().toLowerCase();
      // Cảnh báo tự động nếu trùng địa điểm trực tiếp và giao nhau khung giờ với sự kiện khác
      const conflicts =
        row.format === "online" || !locNorm
          ? []
          : eventRows
              .filter(
                (other) =>
                  other.public_code !== row.public_code &&
                  !other.cancelled &&
                  other.format !== "online" &&
                  String(other.location ?? "").trim().toLowerCase() === locNorm &&
                  (other.starts_at as Date).getTime() < endMs &&
                  (other.ends_at as Date).getTime() > startMs,
              )
              .map((o) => ({
                eventCode: String(o.public_code),
                name: String(o.name),
                startsAt: (o.starts_at as Date).toISOString(),
                endsAt: (o.ends_at as Date).toISOString(),
              }));

      return {
        eventCode: String(row.public_code),
        name: String(row.name),
        clubSlug: row.club_slug ? String(row.club_slug) : null,
        clubName: row.club_name ? String(row.club_name) : null,
        startsAt: (row.starts_at as Date).toISOString(),
        endsAt: (row.ends_at as Date).toISOString(),
        location: String(row.location),
        format: (row.format ?? "offline") as EventFormat,
        capacity: row.capacity === null ? null : Number(row.capacity),
        published: Boolean(row.published),
        cancelled: Boolean(row.cancelled),
        approvalStatus: (row.approval_status ?? "approved") as EventApprovalStatus,
        approvalNote: row.approval_note ? String(row.approval_note) : null,
        creatorEmail: row.creator_email ? String(row.creator_email) : null,
        featured: Boolean(row.featured),
        hiddenByAdmin: Boolean(row.hidden_by_admin),
        visibility: (row.visibility ?? "public") as AdminEventReviewItem["visibility"],
        conflicts,
      };
    });

    const { rows: [counts] } = await this.db.query(`
      SELECT
        (SELECT count(*)::int FROM btc_principals) AS total_users,
        (SELECT count(*)::int FROM registrations WHERE status IN ('registered', 'checked')) AS total_regs,
        (SELECT count(*)::int FROM registrations WHERE status = 'checked') AS checked_in,
        (SELECT count(*)::int FROM event_reports WHERE status = 'open') AS open_reports,
        (SELECT count(*)::int FROM events WHERE published = true AND cancelled = false AND starts_at <= clock_timestamp() AND ends_at >= clock_timestamp()) AS live_events
    `);

    const { rows: reportRows } = await this.db.query(`
      SELECT r.id, r.reporter_email, r.reason, r.status, r.resolution_note, r.created_at,
        e.public_code AS event_code, e.name AS event_name
      FROM event_reports r JOIN events e ON e.id = r.event_id
      ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.created_at DESC LIMIT 50
    `);
    const reports = reportRows.map((r) => ({
      id: String(r.id),
      eventCode: String(r.event_code),
      eventName: String(r.event_name),
      reporterEmail: String(r.reporter_email ?? ""),
      reason: String(r.reason),
      status: r.status as "open" | "resolved" | "dismissed",
      resolutionNote: r.resolution_note ? String(r.resolution_note) : null,
      createdAt: (r.created_at as Date).toISOString(),
    }));

    const { rows: catRows } = await this.db.query(
      "SELECT id, slug, name, icon, active, sort_order FROM event_categories ORDER BY sort_order ASC, name ASC",
    );
    const categories = catRows.map((c) => ({
      id: String(c.id),
      slug: String(c.slug),
      name: String(c.name),
      icon: String(c.icon),
      active: Boolean(c.active),
      sortOrder: Number(c.sort_order),
    }));

    const { rows: fbRows } = await this.db.query(`
      SELECT f.id, f.rating, f.comment, f.hidden, f.created_at,
        e.public_code AS event_code, e.name AS event_name, r.name AS author_name
      FROM event_feedbacks f
      JOIN events e ON e.id = f.event_id
      JOIN registrations r ON r.id = f.registration_id
      ORDER BY f.created_at DESC LIMIT 30
    `);
    const recentFeedbacks = fbRows.map((f) => ({
      id: String(f.id),
      eventCode: String(f.event_code),
      eventName: String(f.event_name),
      authorName: String(f.author_name),
      rating: Number(f.rating),
      comment: String(f.comment ?? ""),
      hidden: Boolean(f.hidden),
      createdAt: (f.created_at as Date).toISOString(),
    }));

    const { rows: topClubRows } = await this.db.query(`
      SELECT c.slug, c.name,
        (SELECT count(*)::int FROM events e WHERE e.club_id = c.id) AS event_count,
        (SELECT count(*)::int FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.club_id = c.id AND r.status IN ('registered', 'checked')) AS total_regs,
        (SELECT round(avg(f.rating)::numeric, 1) FROM event_feedbacks f JOIN events e ON e.id = f.event_id WHERE e.club_id = c.id AND f.hidden = false) AS avg_rating
      FROM clubs c WHERE c.status = 'active'
      ORDER BY total_regs DESC, event_count DESC LIMIT 5
    `);
    const topClubs = topClubRows.map((c) => ({
      slug: String(c.slug),
      name: String(c.name),
      eventCount: Number(c.event_count ?? 0),
      totalRegistrations: Number(c.total_regs ?? 0),
      avgRating: c.avg_rating !== null ? Number(c.avg_rating) : null,
    }));

    const { rows: topEventRows } = await this.db.query(`
      SELECT e.public_code, e.name, e.featured,
        (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status IN ('registered', 'checked')) AS active_count,
        (SELECT count(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status = 'checked') AS checked_count
      FROM events e WHERE e.cancelled = false
      ORDER BY active_count DESC, e.featured DESC LIMIT 5
    `);
    const topEvents = topEventRows.map((e) => ({
      eventCode: String(e.public_code),
      name: String(e.name),
      activeCount: Number(e.active_count ?? 0),
      checkedCount: Number(e.checked_count ?? 0),
      featured: Boolean(e.featured),
    }));

    const { rows: growthRows } = await this.db.query(`
      SELECT to_char(date_trunc('day', d), 'YYYY-MM-DD') AS day_key,
        to_char(date_trunc('day', d), 'DD/MM') AS label,
        coalesce((SELECT count(*)::int FROM btc_principals p WHERE date_trunc('day', p.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = date_trunc('day', d)), 0) AS users,
        coalesce((SELECT count(*)::int FROM registrations r WHERE date_trunc('day', r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = date_trunc('day', d)), 0) AS regs
      FROM generate_series(
        (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - interval '6 days',
        (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
        interval '1 day'
      ) AS d
      ORDER BY d ASC
    `);
    const growthSeries = growthRows.map((g) => ({
      date: String(g.day_key),
      label: String(g.label),
      users: Number(g.users ?? 0),
      registrations: Number(g.regs ?? 0),
    }));

    const { rows: logRows } = await this.db.query(
      "SELECT id, actor_email, action, target_type, target_id, summary, occurred_at FROM system_audit_logs ORDER BY occurred_at DESC, id DESC LIMIT 60",
    );
    const auditLogs: SystemAuditLogItem[] = logRows.map((l) => ({
      id: String(l.id),
      actorEmail: String(l.actor_email),
      action: String(l.action),
      targetType: String(l.target_type),
      targetId: String(l.target_id),
      summary: String(l.summary),
      occurredAt: (l.occurred_at as Date).toISOString(),
    }));

    const materials = await materialsStore.adminList();

    return {
      totals: {
        totalClubs: clubs.length,
        pendingClubs: clubs.filter((c) => c.status === "pending").length,
        activeClubs: clubs.filter((c) => c.status === "active").length,
        pendingEvents: events.filter((e) => e.approvalStatus === "pending_review").length,
        approvedEvents: events.filter((e) => e.approvalStatus === "approved").length,
        totalUsers: Number(counts?.total_users ?? 0),
        totalRegistrations: Number(counts?.total_regs ?? 0),
        checkedIn: Number(counts?.checked_in ?? 0),
        openReports: Number(counts?.open_reports ?? 0),
        liveEvents: Number(counts?.live_events ?? 0),
        totalEvents: events.length,
      },
      clubs,
      events,
      auditLogs,
      reports,
      categories,
      recentFeedbacks,
      topClubs,
      topEvents,
      growthSeries,
      materials,
    };
  }

  async reviewClub(
    actorId: string,
    actorEmail: string,
    slug: string,
    action: "approve" | "reject" | "suspend" | "activate" | "toggle_verify",
    note: string | null,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [club] } = await tx.query(
        `SELECT c.id, c.slug, c.name, c.status, c.verified, c.contact_email, c.created_by, p.email AS creator_email, p.role AS creator_role
         FROM clubs c LEFT JOIN btc_principals p ON p.id = c.created_by
         WHERE c.slug = $1 FOR UPDATE OF c`,
        [slug],
      );
      if (!club) return null;

      let nextStatus = String(club.status);
      let nextVerified = Boolean(club.verified);
      let summary = "";

      if (action === "approve") {
        nextStatus = "active";
        summary = `Phê duyệt CLB “${club.name}” và cấp quyền Chủ nhiệm CLB.`;
        if (club.created_by) {
          if (club.creator_role === "participant" || club.creator_role === "member") {
            await tx.query("UPDATE btc_principals SET role = 'organizer' WHERE id = $1", [club.created_by]);
          }
          await tx.query(
            `INSERT INTO club_memberships(principal_id, club_id, club_role) VALUES ($1, $2, 'lead')
             ON CONFLICT (principal_id, club_id) DO UPDATE SET club_role = 'lead'`,
            [club.created_by, club.id],
          );
        }
      } else if (action === "reject") {
        nextStatus = "suspended";
        summary = `Từ chối đề xuất CLB “${club.name}”${note ? `: ${note}` : ""}.`;
      } else if (action === "suspend") {
        nextStatus = "suspended";
        summary = `Tạm khóa CLB “${club.name}”${note ? ` (${note})` : ""}.`;
      } else if (action === "activate") {
        nextStatus = "active";
        summary = `Mở khóa CLB “${club.name}”.`;
      } else {
        nextVerified = !nextVerified;
        summary = `${nextVerified ? "Cấp" : "Gỡ"} dấu xác minh cho CLB “${club.name}”.`;
      }

      if (club.created_by && (action === "approve" || action === "reject" || action === "suspend")) {
        const notifKind = action === "approve" ? "success" : "warning";
        const notifTitle =
          action === "approve"
            ? `CLB ${club.name} đã được phê duyệt!`
            : action === "reject"
              ? `Đề xuất CLB ${club.name} chưa được duyệt`
              : `CLB ${club.name} đã bị tạm khóa`;
        await tx.query(
          "INSERT INTO notifications(user_id, kind, title, message, link) VALUES ($1, $2, $3, $4, $5)",
          [
            club.created_by,
            notifKind,
            notifTitle,
            note || (action === "approve" ? "Bạn đã được cấp quyền Chủ nhiệm CLB. Vào Không gian CLB để tạo sự kiện." : "Liên hệ Quản trị viên để biết thêm chi tiết."),
            action === "approve" ? "/btc/clubs" : "/me",
          ],
        );
      }

      await tx.query(
        `UPDATE clubs SET status = $2, verified = $3, review_note = $4, reviewed_by = $5, reviewed_at = clock_timestamp()
         WHERE id = $1`,
        [club.id, nextStatus, nextVerified, note ?? club.review_note ?? null, actorId],
      );
      await tx.query(
        `INSERT INTO system_audit_logs(actor_id, actor_email, action, target_type, target_id, summary)
         VALUES ($1, $2, $3, 'club', $4, $5)`,
        [actorId, actorEmail, `club.${action}`, club.slug, summary],
      );

      return {
        slug: String(club.slug),
        name: String(club.name),
        status: nextStatus,
        verified: nextVerified,
        notifyEmail: (club.creator_email || club.contact_email || null) as string | null,
      };
    });
  }

  async reviewEvent(
    actorId: string,
    actorEmail: string,
    eventCode: string,
    decision: "approve" | "reject",
    note: string | null,
  ) {
    return transaction(this.db, async (tx) => {
      const { rows: [ev] } = await tx.query(
        `SELECT e.id, e.public_code, e.name, e.club_id, e.created_by, e.contact_email, p.email AS creator_email
         FROM events e LEFT JOIN btc_principals p ON p.id = e.created_by
         WHERE e.public_code = $1 FOR UPDATE OF e`,
        [eventCode],
      );
      if (!ev) return null;

      const nextStatus = decision === "approve" ? "approved" : "rejected";
      const nextPublished = decision === "approve";
      await tx.query(
        `UPDATE events SET approval_status = $2, published = $3, approval_note = $4, approved_by = $5, approved_at = clock_timestamp()
         WHERE id = $1`,
        [ev.id, nextStatus, nextPublished, note, actorId],
      );
      await tx.query(
        `INSERT INTO system_audit_logs(actor_id, actor_email, action, target_type, target_id, summary)
         VALUES ($1, $2, $3, 'event', $4, $5)`,
        [
          actorId,
          actorEmail,
          `event.${decision}`,
          ev.public_code,
          `${decision === "approve" ? "Duyệt công bố" : "Từ chối"} sự kiện “${ev.name}”${note ? `: ${note}` : ""}.`,
        ],
      );

      if (ev.created_by) {
        await tx.query(
          "INSERT INTO notifications(user_id, kind, title, message, link) VALUES ($1, $2, $3, $4, $5)",
          [
            ev.created_by,
            decision === "approve" ? "success" : "warning",
            decision === "approve" ? `Sự kiện “${ev.name}” đã được công bố!` : `Sự kiện “${ev.name}” cần chỉnh sửa`,
            note || (decision === "approve" ? "Sự kiện đã xuất hiện trên trang chủ Force và sẵn sàng nhận đăng ký." : "Xem góp ý của Quản trị viên trong trang quản lý sự kiện."),
            `/btc/events/${ev.public_code}`,
          ],
        );
      }

      let followerEmails: string[] = [];
      if (decision === "approve" && ev.club_id) {
        const { rows: followers } = await tx.query("SELECT follower_email FROM club_followers WHERE club_id = $1 LIMIT 100", [ev.club_id]);
        followerEmails = followers.map((f) => String(f.follower_email));
      }

      return {
        eventCode: String(ev.public_code),
        name: String(ev.name),
        approvalStatus: nextStatus,
        notifyEmail: (ev.creator_email || ev.contact_email || null) as string | null,
        followerEmails,
      };
    });
  }

  async submitEventForReview(actorId: string, actorEmail: string, eventCode: string) {
    return transaction(this.db, async (tx) => {
      const { rows: [ev] } = await tx.query("SELECT id, public_code, name FROM events WHERE public_code = $1 FOR UPDATE", [eventCode]);
      if (!ev) return null;
      await tx.query("UPDATE events SET approval_status = 'pending_review', published = false, approval_note = NULL WHERE id = $1", [ev.id]);
      await tx.query(
        `INSERT INTO system_audit_logs(actor_id, actor_email, action, target_type, target_id, summary)
         VALUES ($1, $2, 'event.submit_review', 'event', $3, $4)`,
        [actorId, actorEmail, ev.public_code, `Gửi sự kiện “${ev.name}” tới Quản trị viên duyệt công bố.`],
      );
      return { eventCode: String(ev.public_code), name: String(ev.name) };
    });
  }

  async listEventActiveEmails(eventCode: string) {
    const { rows: [ev] } = await this.db.query("SELECT id, name FROM events WHERE public_code = $1", [eventCode]);
    if (!ev) return null;
    const { rows } = await this.db.query(
      "SELECT DISTINCT normalized_email FROM registrations WHERE event_id = $1 AND status IN ('registered', 'checked') ORDER BY normalized_email",
      [ev.id],
    );
    return { eventName: String(ev.name), emails: rows.map((r) => String(r.normalized_email)) };
  }

  async logAudit(entry: { actorId: string; actorEmail: string; action: string; targetType: string; targetId: string; summary: string }) {
    await this.db.query(
      `INSERT INTO system_audit_logs(actor_id, actor_email, action, target_type, target_id, summary)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [entry.actorId, entry.actorEmail, entry.action, entry.targetType, entry.targetId, entry.summary],
    );
  }
}

export const platformStore = new PostgresPlatformStore();
