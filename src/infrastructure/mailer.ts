import { mkdir, writeFile } from "node:fs/promises";
import { connect, type Socket } from "node:net";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export type MailMessage = { to: string; subject: string; text: string; html: string };
export interface Mailer { send(message: MailMessage): Promise<void> }

const encodeHeader = (value: string) => `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
const base64Lines = (value: string) => Buffer.from(value, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n");
const address = (value: string) => value.match(/<([^>]+)>/)?.[1] ?? value;

function compose(from: string, message: MailMessage) {
  const boundary = `force-${randomUUID()}`;
  const name = from.includes("<") ? `${encodeHeader(from.slice(0, from.indexOf("<")).trim())} <${address(from)}>` : from;
  return [`From: ${name}`, `To: <${message.to}>`, `Subject: ${encodeHeader(message.subject)}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomUUID()}@force.local>`, "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`, "",
    `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", base64Lines(message.text),
    `--${boundary}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", base64Lines(message.html),
    `--${boundary}--`, ""].join("\r\n");
}

/** SMTP tối thiểu, không TLS/đăng nhập: chỉ dành cho hộp thư thử Mailpit trên loopback (dev). */
class SmtpMailer implements Mailer {
  constructor(private host: string, private port: number, private from: string) {}
  send(message: MailMessage) {
    return new Promise<void>((resolve, reject) => {
      const socket: Socket = connect({ host: this.host, port: this.port });
      const steps = [`EHLO force.local`, `MAIL FROM:<${address(this.from)}>`, `RCPT TO:<${message.to}>`, "DATA", `${compose(this.from, message)}\r\n.`, "QUIT"];
      const expected = [220, 250, 250, 250, 354, 250, 221];
      let step = 0; let buffer = "";
      const fail = (error: Error) => { socket.destroy(); reject(error); };
      socket.setTimeout(5_000, () => fail(new Error("SMTP timeout")));
      socket.on("error", fail);
      socket.on("data", (chunk) => {
        buffer += chunk.toString("utf8");
        const lines = buffer.split("\r\n"); buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (/^\d{3}-/.test(line)) continue; // phản hồi nhiều dòng
          const code = Number(line.slice(0, 3));
          if (code !== expected[step]) return fail(new Error(`SMTP ${code}`));
          if (step === steps.length) { socket.end(); return resolve(); }
          socket.write(`${steps[step++]}\r\n`);
        }
      });
    });
  }
}
/** Ghi mail ra file JSON cho E2E; không gửi đi đâu. */
class FileMailer implements Mailer {
  constructor(private dir: string) {}
  async send(message: MailMessage) {
    await mkdir(this.dir, { recursive: true });
    await writeFile(join(this.dir, `${Date.now()}-${randomUUID()}.json`), JSON.stringify(message));
  }
}
export function createMailer(): Mailer {
  if (process.env.MAIL_TRANSPORT === "file") return new FileMailer(process.env.MAIL_OUTBOX_DIR ?? "test-results/mail-outbox");
  return new SmtpMailer(process.env.SMTP_HOST ?? "127.0.0.1", Number(process.env.SMTP_PORT ?? 1025), process.env.MAIL_FROM ?? "Force <no-reply@force.local>");
}
export const mailer = createMailer();
