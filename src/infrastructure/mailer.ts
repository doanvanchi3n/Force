import { mkdir, writeFile } from "node:fs/promises";
import { connect, type Socket } from "node:net";
import { connect as tlsConnect, type TLSSocket } from "node:tls";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export type MailAttachment = {
  filename: string;
  contentBase64: string;
  contentType: string;
  /** Optional Content-ID for inline images referenced as `cid:<contentId>`. */
  contentId?: string;
};

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
};

export type MailSendResult = {
  messageId?: string;
};

export interface Mailer {
  send(message: MailMessage): Promise<MailSendResult | void>;
}

export type MailerStatus = {
  mode: "file" | "resend" | "smtp-tls" | "smtp-local";
  label: string;
  realDelivery: boolean;
  from: string;
  host?: string;
};

const encodeHeader = (value: string) => `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
const base64Lines = (value: string) => Buffer.from(value, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n");
const wrapBase64 = (b64: string) => b64.replace(/\s+/g, "").replace(/.{1,76}/g, "$&\r\n");
const address = (value: string) => value.match(/<([^>]+)>/)?.[1] ?? value;

function compose(from: string, message: MailMessage) {
  const name = from.includes("<") ? `${encodeHeader(from.slice(0, from.indexOf("<")).trim())} <${address(from)}>` : from;
  const headers = [
    `From: ${name}`,
    `To: <${message.to}>`,
    `Subject: ${encodeHeader(message.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomUUID()}@force.events>`,
    "MIME-Version: 1.0",
  ];

  const inline = (message.attachments ?? []).filter((a) => Boolean(a.contentId));
  const files = (message.attachments ?? []).filter((a) => !a.contentId);

  const altBoundary = `force-alt-${randomUUID()}`;
  const altPart = [
    `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
    "",
    `--${altBoundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(message.text),
    `--${altBoundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(message.html),
    `--${altBoundary}--`,
  ].join("\r\n");

  if (!inline.length && !files.length) {
    return [...headers, altPart, ""].join("\r\n");
  }

  const relBoundary = `force-rel-${randomUUID()}`;
  const relPart = inline.length
    ? [
        `Content-Type: multipart/related; boundary="${relBoundary}"`,
        "",
        `--${relBoundary}`,
        altPart,
        ...inline.flatMap((a) => [
          `--${relBoundary}`,
          `Content-Type: ${a.contentType}; name="${a.filename}"`,
          "Content-Transfer-Encoding: base64",
          `Content-ID: <${a.contentId}>`,
          `Content-Disposition: inline; filename="${a.filename}"`,
          "",
          wrapBase64(a.contentBase64),
        ]),
        `--${relBoundary}--`,
      ].join("\r\n")
    : altPart;

  if (!files.length) {
    return [...headers, relPart, ""].join("\r\n");
  }

  const mixBoundary = `force-mix-${randomUUID()}`;
  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${mixBoundary}"`,
    "",
    `--${mixBoundary}`,
    relPart,
    ...files.flatMap((a) => [
      `--${mixBoundary}`,
      `Content-Type: ${a.contentType}; name="${a.filename}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${a.filename}"`,
      "",
      wrapBase64(a.contentBase64),
    ]),
    `--${mixBoundary}--`,
    "",
  ].join("\r\n");
}

function readSmtpResponse(sock: Socket | TLSSocket): Promise<{ code: number; lines: string[] }> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const lines: string[] = [];
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const onTimeout = () => {
      cleanup();
      reject(new Error("SMTP timeout"));
    };
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      const parts = buffer.split("\r\n");
      buffer = parts.pop() ?? "";
      for (const line of parts) {
        if (!line) continue;
        lines.push(line);
        if (/^\d{3} /.test(line)) {
          cleanup();
          resolve({ code: Number(line.slice(0, 3)), lines });
          return;
        }
      }
    };
    const cleanup = () => {
      sock.off("data", onData);
      sock.off("error", onError);
      sock.off("timeout", onTimeout);
    };
    sock.on("data", onData);
    sock.on("error", onError);
    sock.on("timeout", onTimeout);
  });
}

async function smtpCommand(sock: Socket | TLSSocket, cmd: string, expectedCodes: number[]) {
  sock.write(`${cmd}\r\n`);
  const res = await readSmtpResponse(sock);
  if (!expectedCodes.includes(res.code)) {
    throw new Error(`SMTP ${res.code}: ${res.lines.at(-1) ?? ""}`);
  }
  return res;
}

/**
 * SMTP chuẩn hỗ trợ gửi mail THẬT qua:
 * - SMTPS (port 465 / SMTP_SECURE=true)
 * - STARTTLS (port 587 — Gmail App Password, Outlook, Brevo, Zoho, Amazon SES)
 * - AUTH PLAIN / AUTH LOGIN khi có SMTP_USER + SMTP_PASS
 * - Multipart inline CID & PDF attachment
 * - Fallback Mailpit cục bộ (127.0.0.1:1025) khi chưa cấu hình SMTP_USER.
 */
class SmtpMailer implements Mailer {
  constructor(
    private host: string,
    private port: number,
    private from: string,
    private user?: string,
    private pass?: string,
    private secure = false,
  ) {}

  async send(message: MailMessage): Promise<MailSendResult> {
    let sock: Socket | TLSSocket = this.secure
      ? tlsConnect({ host: this.host, port: this.port, servername: this.host })
      : connect({ host: this.host, port: this.port });

    sock.setTimeout(12_000);
    try {
      const greeting = await readSmtpResponse(sock);
      if (greeting.code !== 220) throw new Error(`SMTP greeting ${greeting.code}`);

      let ehlo = await smtpCommand(sock, "EHLO force.events", [250]);
      const supportsStartTls = ehlo.lines.some((l) => /STARTTLS/i.test(l));

      if (!this.secure && supportsStartTls && (this.user || this.port === 587 || process.env.SMTP_STARTTLS === "true")) {
        await smtpCommand(sock, "STARTTLS", [220]);
        sock = tlsConnect({ socket: sock, servername: this.host });
        sock.setTimeout(12_000);
        ehlo = await smtpCommand(sock, "EHLO force.events", [250]);
      }

      if (this.user && this.pass) {
        const plainToken = Buffer.from(`\0${this.user}\0${this.pass}`, "utf8").toString("base64");
        try {
          await smtpCommand(sock, `AUTH PLAIN ${plainToken}`, [235]);
        } catch {
          await smtpCommand(sock, "AUTH LOGIN", [334]);
          await smtpCommand(sock, Buffer.from(this.user, "utf8").toString("base64"), [334]);
          await smtpCommand(sock, Buffer.from(this.pass, "utf8").toString("base64"), [235]);
        }
      }

      await smtpCommand(sock, `MAIL FROM:<${address(this.from)}>`, [250]);
      await smtpCommand(sock, `RCPT TO:<${message.to}>`, [250, 251]);
      await smtpCommand(sock, "DATA", [354]);
      const body = compose(this.from, message).replace(/\r\n\./g, "\r\n..");
      await smtpCommand(sock, `${body}\r\n.`, [250]);
      try {
        await smtpCommand(sock, "QUIT", [221]);
      } catch {
        /* ignore close race */
      }
      return {};
    } finally {
      sock.destroy();
    }
  }
}

/** Gửi email thật qua Resend HTTP API (không cần phụ thuộc npm ngoài). Hỗ trợ inline CID QR & PDF đính kèm. */
class ResendMailer implements Mailer {
  constructor(
    private apiKey: string,
    private from: string,
  ) {}

  async send(message: MailMessage): Promise<MailSendResult> {
    const payload: Record<string, unknown> = {
      from: this.from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    };
    if (message.attachments?.length) {
      payload.attachments = message.attachments.map((att) => ({
        filename: att.filename,
        content: att.contentBase64,
        content_type: att.contentType,
        ...(att.contentId ? { content_id: att.contentId } : {}),
      }));
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    const data = (await res.json().catch(() => null)) as { id?: string; message?: string; name?: string } | null;
    if (!res.ok) {
      const detail = typeof data?.message === "string" && data.message ? `: ${data.message}` : "";
      throw new Error(`Resend HTTP ${res.status}${detail}`.slice(0, 300));
    }
    return { messageId: typeof data?.id === "string" ? data.id : undefined };
  }
}

/** Ghi mail ra file JSON cho E2E; không gửi đi đâu. */
class FileMailer implements Mailer {
  constructor(private dir: string) {}
  async send(message: MailMessage): Promise<MailSendResult> {
    await mkdir(this.dir, { recursive: true });
    const id = randomUUID();
    const saved = {
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(message.attachments?.length
        ? {
            attachments: message.attachments.map((a) => ({
              filename: a.filename,
              contentType: a.contentType,
              contentId: a.contentId ?? null,
              bytes: Buffer.from(a.contentBase64, "base64").byteLength,
            })),
          }
        : {}),
    };
    await writeFile(join(this.dir, `${Date.now()}-${id}.json`), JSON.stringify(saved));
    return { messageId: `file-${id}` };
  }
}

export function getMailerStatus(): MailerStatus {
  const transport = (process.env.MAIL_TRANSPORT ?? "").trim().toLowerCase();
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const from = process.env.MAIL_FROM?.trim() || (hasResend ? "Force Events <onboarding@resend.dev>" : "Force <no-reply@force.local>");
  if (transport === "file") {
    return { mode: "file", label: "Hộp thư tệp (E2E test)", realDelivery: false, from };
  }
  if (transport !== "smtp" && hasResend) {
    return { mode: "resend", label: "Resend API (Gửi email thật)", realDelivery: true, from };
  }
  const host = process.env.SMTP_HOST ?? "127.0.0.1";
  const port = Number(process.env.SMTP_PORT ?? 1025);
  const user = process.env.SMTP_USER?.trim();
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  if (user || (host !== "127.0.0.1" && host !== "localhost")) {
    return {
      mode: "smtp-tls",
      label: `SMTP thật (${host}:${port}${secure ? " TLS" : " STARTTLS"})`,
      realDelivery: true,
      from,
      host,
    };
  }
  return { mode: "smtp-local", label: `Mailpit cục bộ (${host}:${port})`, realDelivery: false, from, host };
}

export function createMailer(): Mailer {
  const transport = (process.env.MAIL_TRANSPORT ?? "").trim().toLowerCase();
  if (transport === "file") {
    return new FileMailer(process.env.MAIL_OUTBOX_DIR ?? "test-results/mail-outbox");
  }
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim() || (apiKey ? "Force Events <onboarding@resend.dev>" : "Force <no-reply@force.local>");
  if (transport !== "smtp" && apiKey) {
    return new ResendMailer(apiKey, from);
  }
  const host = process.env.SMTP_HOST ?? "127.0.0.1";
  const port = Number(process.env.SMTP_PORT ?? 1025);
  const user = process.env.SMTP_USER?.trim() || undefined;
  const pass = process.env.SMTP_PASS?.trim() || undefined;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  return new SmtpMailer(host, port, from, user, pass, secure);
}

export const mailer = createMailer();
