import { describe, expect, it } from "vitest";
import {
  computeJudgeAverage,
  defaultCompetitionConfig,
  deriveParticipationStatus,
  inspectSubmissionLink,
  parseEvaluationInput,
  parseResultInput,
  parseSubmissionInput,
  sanitizeCompetitionConfig,
} from "../../src/domain/competition";
import { MATERIAL_CATEGORIES, MATERIAL_CATEGORY_LABELS } from "../../src/domain/materials";
import { PERMISSION_DEFINITIONS, PERMISSION_PRESETS } from "../../src/domain/rbac";
import { validateAdvancedRegistration } from "../../src/domain/registration";
import type { EventDto } from "../../src/contracts/registration";

describe("competition config flexibility", () => {
  it("supports onsite outdoor competition without submission, judges, or rounds", () => {
    const cfg = sanitizeCompetitionConfig({
      enabled: true,
      participationMode: "individual",
      executionMode: "onsite",
      resultMode: "time",
      submissionEnabled: false,
      useJudges: false,
      multiRound: false,
    });
    expect(cfg).not.toBeNull();
    expect(cfg?.submissionEnabled).toBe(false);
    expect(cfg?.useJudges).toBe(false);
    expect(cfg?.multiRound).toBe(false);
    expect(cfg?.criteria).toEqual([]);
    expect(cfg?.rounds).toEqual([]);
  });

  it("supports team hackathon with submission, judges, and criteria", () => {
    const cfg = sanitizeCompetitionConfig({
      enabled: true,
      participationMode: "team",
      executionMode: "submission",
      resultMode: "score",
      useJudges: true,
      criteria: [
        { id: "tech", name: "Kỹ thuật", maxScore: 60 },
        { id: "ux", name: "Thiết kế", maxScore: 40 },
      ],
      multiRound: false,
    });
    expect(cfg?.submissionEnabled).toBe(true);
    expect(cfg?.useJudges).toBe(true);
    expect(cfg?.criteria?.length).toBe(2);
  });

  it("supports multi-round challenge without forcing submissions", () => {
    const cfg = sanitizeCompetitionConfig({
      enabled: true,
      participationMode: "individual",
      executionMode: "challenge",
      resultMode: "rank",
      useJudges: false,
      multiRound: true,
      rounds: [
        { id: "vong-loai", name: "Vòng loại", order: 1 },
        { id: "chung-ket", name: "Chung kết", order: 2 },
      ],
    });
    expect(cfg?.submissionEnabled).toBe(false);
    expect(cfg?.multiRound).toBe(true);
    expect(cfg?.rounds?.map((r) => r.id)).toEqual(["vong-loai", "chung-ket"]);
  });
});

describe("submission link inspection & validation", () => {
  it("classifies GitHub, Google Drive, and Video links accurately", () => {
    expect(inspectSubmissionLink("https://github.com/org/repo").kind).toBe("github");
    expect(inspectSubmissionLink("https://youtu.be/abc123").kind).toBe("video");
    const drive = inspectSubmissionLink("https://drive.google.com/file/d/abc/view?usp=sharing");
    expect(drive.kind).toBe("drive");
    expect(drive.needsAccessCheck).toBe(true);
    expect(drive.isPrivateDriveRoot).toBe(false);
  });

  it("blocks private Google Drive root links and requires sharing confirmation", () => {
    const cfg = {
      ...defaultCompetitionConfig(),
      enabled: true,
      executionMode: "submission" as const,
      submissionEnabled: true,
    };
    expect(() =>
      parseSubmissionInput(
        {
          title: "Bài thi Drive",
          links: [{ label: "Drive", url: "https://drive.google.com/drive/my-drive" }],
          accessConfirmed: true,
        },
        cfg,
      ),
    ).toThrow(/my-drive/i);

    expect(() =>
      parseSubmissionInput(
        {
          title: "Bài thi Drive",
          links: [{ label: "Drive", url: "https://drive.google.com/file/d/abc/view" }],
          accessConfirmed: false,
        },
        cfg,
      ),
    ).toThrow(/xác nhận/i);

    const parsed = parseSubmissionInput(
      {
        title: "Bài thi hợp lệ",
        links: [{ label: "Drive", url: "https://drive.google.com/file/d/abc/view" }],
        accessConfirmed: true,
      },
      cfg,
    );
    expect(parsed.links[0].kind).toBe("drive");
  });

  it("rejects submissions for competitions where submission is disabled", () => {
    const cfg = {
      ...defaultCompetitionConfig(),
      enabled: true,
      executionMode: "onsite" as const,
      submissionEnabled: false,
    };
    expect(() =>
      parseSubmissionInput(
        { title: "Test", links: [{ url: "https://github.com/a/b" }] },
        cfg,
      ),
    ).toThrow(/không yêu cầu nộp/i);
  });
});

describe("evaluation, results, statuses, and RBAC", () => {
  it("computes criteria sum and average judge scores", () => {
    const cfg = {
      ...defaultCompetitionConfig(),
      enabled: true,
      useJudges: true,
      criteria: [
        { id: "c1", name: "Ý tưởng", maxScore: 40 },
        { id: "c2", name: "Thực thi", maxScore: 60 },
      ],
    };
    const ev = parseEvaluationInput(
      { registrationId: "12", roundId: "main", criteriaScores: { c1: 35, c2: 52.5 }, comment: "Tốt" },
      cfg,
    );
    expect(ev.score).toBe(87.5);
    expect(ev.status).toBe("scored");
    expect(computeJudgeAverage([{ score: 80 }, { score: 90 }, { score: null }])).toBe(85);
  });

  it("allows time-only or pass/fail results without requiring scores or ranks", () => {
    const cfg = {
      ...defaultCompetitionConfig(),
      enabled: true,
      resultMode: "time" as const,
    };
    const res = parseResultInput(
      { registrationId: "5", roundId: "final", timeMetric: "24:18", completionStatus: "completed" },
      cfg,
    );
    expect(res.score).toBeNull();
    expect(res.rank).toBeNull();
    expect(res.timeMetric).toBe("24:18");
  });

  it("separates participation status from registration status", () => {
    expect(deriveParticipationStatus({ status: "registered", checkedAt: null, checkedOutAt: null })).toBe("not_attended");
    expect(deriveParticipationStatus({ status: "checked", checkedAt: "2026-12-20T01:00:00Z", checkedOutAt: null })).toBe("checked_in");
    expect(deriveParticipationStatus({ status: "checked", checkedAt: "2026-12-20T01:00:00Z", checkedOutAt: "2026-12-20T03:00:00Z" })).toBe("checked_out");
  });

  it("supports policy material category and judge RBAC preset without adding global roles", () => {
    expect(MATERIAL_CATEGORIES).toContain("policy");
    expect(MATERIAL_CATEGORY_LABELS.policy).toContain("Chính sách");
    expect(PERMISSION_DEFINITIONS.judge.requires).toEqual(["read"]);
    const judgePreset = PERMISSION_PRESETS.find((p) => p.id === "judge");
    expect(judgePreset?.permissions).toEqual(["read", "judge"]);
  });

  it("allows individual or optional team registration when participationMode is both", () => {
    const event = {
      id: "1",
      publicCode: "flex",
      name: "Cuộc thi linh hoạt",
      description: "Mô tả dài hơn 10 ký tự",
      startsAt: "2027-01-01T00:00:00Z",
      endsAt: "2027-01-02T00:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Campus",
      acceptingRegistrations: true,
      teamMode: false,
      teamMin: 2,
      teamMax: 4,
      competitionConfig: {
        ...defaultCompetitionConfig(),
        enabled: true,
        participationMode: "both",
      },
    } satisfies EventDto;

    expect(() =>
      validateAdvancedRegistration(event, {
        name: "Nguyễn An",
        email: "an@example.test",
        requestKey: "k1",
        accessSecret: "0".repeat(64),
      }),
    ).not.toThrow();

    try {
      validateAdvancedRegistration(event, {
        name: "Nguyễn An",
        email: "an@example.test",
        requestKey: "k2",
        accessSecret: "0".repeat(64),
        teamName: "Solo Team",
        teamMembers: [],
      });
      expect.unreachable("Should reject incomplete team");
    } catch (err: unknown) {
      const appErr = err as { fieldErrors?: Record<string, string> };
      expect(appErr.fieldErrors?.teamMembers).toMatch(/thành viên/i);
    }
  });
});
