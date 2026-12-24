import { deflateSync } from "node:zlib";
import { encodeTicketQrPayload, generateQrMatrix } from "./qr";

// Pure TypeScript CRC32 table for valid PNG chunks (zero external dependencies)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Render a crisp grayscale PNG QR code compatible with Gmail, Outlook, and Apple Mail.
 * Payload must not include sensitive personal data (e.g. `FORCE|<eventCode>|<displayCode>`).
 */
export function renderQrPng(payload: string, scale = 7, margin = 4): Buffer {
  const matrix = generateQrMatrix(payload);
  const modules = matrix.length;
  const size = (modules + margin * 2) * scale;

  // Grayscale 8-bit: filter byte + `size` pixels per scanline
  const stride = 1 + size;
  const raw = Buffer.alloc(stride * size);
  raw.fill(255);

  for (let y = 0; y < size; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0; // filter type None
    const mr = Math.floor(y / scale) - margin;
    if (mr < 0 || mr >= modules) continue;
    for (let x = 0; x < size; x++) {
      const mc = Math.floor(x / scale) - margin;
      if (mc >= 0 && mc < modules && matrix[mr][mc]) {
        raw[rowOffset + 1 + x] = 20; // near-black ink for high contrast + clean look
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // color type: grayscale
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const compressed = deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function pdfAscii(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxLen: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) current = w;
    else if (current.length + 1 + w.length <= maxLen) current += ` ${w}`;
    else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export type TicketPdfParams = {
  eventCode: string;
  eventName: string;
  organizerName: string;
  attendeeName: string;
  teamName?: string | null;
  displayCode: string;
  statusLabel: string;
  whenText: string;
  location: string;
  address?: string;
  contactLine?: string;
};

/**
 * Render an electronic ticket PDF (%PDF-1.4) with crisp vector QR code squares.
 * Uses built-in Helvetica fonts and zero external npm packages.
 */
export function renderTicketPdf(params: TicketPdfParams): Buffer {
  const payload = encodeTicketQrPayload(params.eventCode, params.displayCode);
  const matrix = generateQrMatrix(payload);
  const n = matrix.length;

  const pageW = 595;
  const pageH = 842;
  const ops: string[] = [];

  // Outer card frame
  ops.push("0.98 0.976 0.961 rg 0 0 595 842 re f");
  ops.push("1 1 1 rg 42 120 511 672 re f");
  ops.push("0.88 0.86 0.82 RG 1 w 42 120 511 672 re S");

  // Header band
  ops.push("0.165 0.145 0.816 rg 42 710 511 82 re f");
  ops.push("1 0.42 0.208 rg 42 706 511 4 re f");
  ops.push("1 1 1 rg");
  ops.push("BT /F2 22 Tf 68 754 Td (FORCE  |  VE DIEN TU) Tj ET");
  ops.push(`BT /F1 11 Tf 68 730 Td (${pdfAscii(params.organizerName || "Ban to chuc Force")}) Tj ET`);

  // Event title
  let y = 668;
  ops.push("0.09 0.08 0.12 rg");
  for (const line of wrapText(params.eventName, 44).slice(0, 2)) {
    ops.push(`BT /F2 18 Tf 68 ${y} Td (${pdfAscii(line)}) Tj ET`);
    y -= 24;
  }

  // Ticket code badge
  y -= 10;
  ops.push("0.925 0.922 1 rg 68 " + (y - 36) + " 230 44 re f");
  ops.push("0.165 0.145 0.816 rg");
  ops.push(`BT /F2 22 Tf 84 ${y - 22} Td (${pdfAscii(params.displayCode)}) Tj ET`);
  ops.push("0.32 0.31 0.37 rg");
  ops.push(`BT /F1 10 Tf 314 ${y - 12} Td (TRANG THAI VE) Tj ET`);
  ops.push("0.06 0.48 0.33 rg");
  ops.push(`BT /F2 12 Tf 314 ${y - 28} Td (${pdfAscii(params.statusLabel)}) Tj ET`);

  y -= 66;
  // Divider
  ops.push("0.9 0.88 0.84 RG 0.8 w 68 " + y + " m 527 " + y + " l S");
  y -= 26;

  // Details block (left column)
  const addRow = (label: string, value: string, maxChars = 42) => {
    if (!value) return;
    ops.push("0.42 0.41 0.46 rg");
    ops.push(`BT /F2 9 Tf 68 ${y} Td (${pdfAscii(label.toUpperCase())}) Tj ET`);
    y -= 14;
    ops.push("0.09 0.08 0.12 rg");
    for (const line of wrapText(value, maxChars).slice(0, 2)) {
      ops.push(`BT /F1 12 Tf 68 ${y} Td (${pdfAscii(line)}) Tj ET`);
      y -= 16;
    }
    y -= 6;
  };

  addRow("Nguoi tham gia", params.attendeeName, 36);
  if (params.teamName) addRow("Doi thi", params.teamName, 36);
  addRow("Thoi gian", params.whenText, 38);
  addRow("Dia diem", params.location, 38);
  if (params.address) addRow("Dia chi", params.address, 38);
  if (params.contactLine) addRow("Lien he Ban to chuc", params.contactLine, 38);

  // Vector QR code on right side (clean quiet zone)
  const qrBoxSize = 168;
  const qrQuiet = 12;
  const qrX = 356;
  const qrY = 368;
  ops.push(`1 1 1 rg ${qrX} ${qrY} ${qrBoxSize} ${qrBoxSize} re f`);
  ops.push(`0.85 0.83 0.78 RG 0.8 w ${qrX} ${qrY} ${qrBoxSize} ${qrBoxSize} re S`);

  const cell = (qrBoxSize - qrQuiet * 2) / n;
  ops.push("0.08 0.075 0.11 rg");
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!matrix[r][c]) continue;
      const rx = qrX + qrQuiet + c * cell;
      const ry = qrY + qrBoxSize - qrQuiet - (r + 1) * cell;
      ops.push(`${rx.toFixed(2)} ${ry.toFixed(2)} ${cell.toFixed(2)} ${cell.toFixed(2)} re f`);
    }
  }
  ops.push("0.32 0.31 0.37 rg");
  ops.push(`BT /F1 9 Tf ${qrX + 18} ${qrY - 14} Td (Quet ma QR tai ban check-in) Tj ET`);
  ops.push(`BT /F2 9 Tf ${qrX + 26} ${qrY - 26} Td (${pdfAscii(payload)}) Tj ET`);

  // Check-in instructions box
  const boxY = 174;
  ops.push(`0.96 0.965 1 rg 68 ${boxY} 459 108 re f`);
  ops.push(`0.78 0.79 0.96 RG 0.8 w 68 ${boxY} 459 108 re S`);
  ops.push("0.165 0.145 0.816 rg");
  ops.push(`BT /F2 11 Tf 84 ${boxY + 86} Td (HUONG DAN SU DUNG VE & CHECK-IN) Tj ET`);
  ops.push("0.22 0.21 0.26 rg");
  ops.push(`BT /F1 10 Tf 84 ${boxY + 64} Td (1. Mang theo email nay hoac tep PDF ve tren dien thoai.) Tj ET`);
  ops.push(`BT /F1 10 Tf 84 ${boxY + 46} Td (2. Xuat trinh ma QR hoac doc ma ve ${pdfAscii(params.displayCode)} tai ban don tiep.) Tj ET`);
  ops.push(`BT /F1 10 Tf 84 ${boxY + 28} Td (3. Moi ve co ma duy nhat va chi duoc check-in mot lan duy nhat.) Tj ET`);
  ops.push(`BT /F1 10 Tf 84 ${boxY + 10} Td (4. Khong chia se anh ma QR cho nguoi khac de tranh bi dung mat.) Tj ET`);

  // Footer
  ops.push("0.45 0.44 0.5 rg");
  ops.push("BT /F1 9 Tf 68 142 Td (Force Event Platform - Xac nhan dang ky hop le & duoc cap tu dong.) Tj ET");

  const stream = ops.join("\n");
  const obj1 = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
  const obj2 = "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n";
  const obj3 = `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n`;
  const obj4 = `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream\nendobj\n`;
  const obj5 = "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n";
  const obj6 = "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n";

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of [obj1, obj2, obj3, obj4, obj5, obj6]) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += obj;
  }
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n `).join("\n")}\n`;
  pdf += `trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}
