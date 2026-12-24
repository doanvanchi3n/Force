// Trình tạo mã QR chuẩn ISO/IEC 18004 (Byte mode, Error Correction M, Version 1–10) bằng TypeScript thuần.
// Hỗ trợ cả mã vé check-in (FORCE|slug|FORCE-001) lẫn URL đầy đủ để quét bằng điện thoại ra thẳng form đăng ký!

export function encodeTicketQrPayload(eventCode: string, displayCode: string): string {
  return `FORCE|${eventCode}|${displayCode}`;
}

export function buildRegistrationUrl(baseUrl: string, eventCode: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/events/${encodeURIComponent(eventCode)}/register`;
}

export function parseTicketQrPayload(raw: string): { eventCode: string | null; query: string } {
  const trimmed = raw.trim();
  if (trimmed.startsWith("FORCE|")) {
    const parts = trimmed.split("|");
    if (parts.length >= 3 && parts[2]) {
      return { eventCode: parts[1] || null, query: parts[2].trim() };
    }
  }
  // Nếu quét URL check-in có query ?code=FORCE-001
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      const code = url.searchParams.get("code");
      const m = url.pathname.match(/\/events\/([^/]+)/);
      if (code) return { eventCode: m?.[1] ?? null, query: code.trim() };
    }
  } catch {
    /* not a URL */
  }
  return { eventCode: null, query: trimmed };
}

type QrVersionSpec = {
  version: number;
  size: number;
  totalData: number;
  blocks: number;
  ecPerBlock: number;
  alignments: number[];
};

// ISO/IEC 18004 Table 9 — Error Correction Level M (Version 1..10, chứa tới ~213 byte UTF-8)
const VERSIONS: QrVersionSpec[] = [
  { version: 1, size: 21, totalData: 16, blocks: 1, ecPerBlock: 10, alignments: [] },
  { version: 2, size: 25, totalData: 28, blocks: 1, ecPerBlock: 16, alignments: [6, 18] },
  { version: 3, size: 29, totalData: 44, blocks: 1, ecPerBlock: 26, alignments: [6, 22] },
  { version: 4, size: 33, totalData: 64, blocks: 2, ecPerBlock: 18, alignments: [6, 26] },
  { version: 5, size: 37, totalData: 86, blocks: 2, ecPerBlock: 24, alignments: [6, 30] },
  { version: 6, size: 41, totalData: 108, blocks: 4, ecPerBlock: 16, alignments: [6, 34] },
  { version: 7, size: 45, totalData: 124, blocks: 4, ecPerBlock: 18, alignments: [6, 22, 38] },
  { version: 8, size: 49, totalData: 154, blocks: 4, ecPerBlock: 22, alignments: [6, 24, 42] },
  { version: 9, size: 53, totalData: 182, blocks: 5, ecPerBlock: 22, alignments: [6, 26, 46] },
  { version: 10, size: 57, totalData: 216, blocks: 5, ecPerBlock: 26, alignments: [6, 28, 50] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const res = [...data, ...new Array(ecLen).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      res[i + j] ^= gfMul(gen[j], factor);
    }
  }
  return res.slice(data.length);
}

function versionInfoBits(version: number): number {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function buildCodewords(bytes: Uint8Array, spec: QrVersionSpec): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = spec.totalData * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    data.push(v);
  }
  const pads = [0xec, 0x11];
  let p = 0;
  while (data.length < spec.totalData) {
    data.push(pads[p % 2]);
    p++;
  }

  const blockSize = Math.floor(spec.totalData / spec.blocks);
  const extra = spec.totalData % spec.blocks;
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks; b++) {
    const len = blockSize + (b >= spec.blocks - extra ? 1 : 0);
    const slice = data.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
  }

  const out: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) out.push(blk[i]);
  }
  return out;
}

function formatBits(mask: number): number {
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function maskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = VERSIONS.find((v) => {
    const headerBits = 4 + (v.version <= 9 ? 8 : 16);
    return v.totalData >= Math.ceil((headerBits + bytes.length * 8) / 8);
  });
  if (!spec) {
    throw new Error("QR payload quá dài (tối đa ~213 byte)");
  }
  const n = spec.size;
  const modules: number[][] = Array.from({ length: n }, () => new Array(n).fill(-1));
  const reserved: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));

  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    modules[r][c] = dark ? 1 : 0;
    reserved[r][c] = true;
  };

  const placeFinder = (row: number, col: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark = inBox && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setFixed(rr, cc, dark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  for (const ar of spec.alignments) {
    for (const ac of spec.alignments) {
      if ((ar <= 8 && ac <= 8) || (ar <= 8 && ac >= n - 9) || (ar >= n - 9 && ac <= 8)) continue;
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          setFixed(ar + r, ac + c, dark);
        }
      }
    }
  }

  setFixed(4 * spec.version + 9, 8, true);

  // Version information for V >= 7 (ISO/IEC 18004)
  if (spec.version >= 7) {
    const vBits = versionInfoBits(spec.version);
    for (let i = 0; i < 18; i++) {
      const dark = Boolean((vBits >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      setFixed(a, b, dark);
      setFixed(b, a, dark);
    }
  }

  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][n - 1 - i] = true;
    reserved[n - 1 - i][8] = true;
  }

  const codewords = buildCodewords(bytes, spec);
  const allBits: number[] = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) allBits.push((cw >>> i) & 1);
  }

  let bitIdx = 0;
  let up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const row = up ? n - 1 - step : step;
      for (const cc of [col, col - 1]) {
        if (!reserved[row][cc]) {
          modules[row][cc] = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
        }
      }
    }
    up = !up;
  }

  let bestPenalty = Infinity;
  let bestGrid: number[][] = modules;

  for (let mask = 0; mask < 8; mask++) {
    const grid = modules.map((row, r) =>
      row.map((val, c) => (reserved[r][c] ? val : val ^ (maskCondition(mask, r, c) ? 1 : 0))),
    );
    const fmt = formatBits(mask);
    const fBit = (k: number) => (fmt >>> k) & 1;
    const topLeftCoords: [number, number][] = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      const [r, c] = topLeftCoords[i];
      grid[r][c] = fBit(14 - i);
    }
    for (let i = 0; i < 7; i++) grid[n - 1 - i][8] = fBit(i);
    for (let i = 7; i < 15; i++) grid[8][n - 15 + i] = fBit(i);

    let penalty = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (grid[r][c] === grid[r][c - 1]) run++;
        else { if (run >= 5) penalty += run - 2; run = 1; }
      }
      if (run >= 5) penalty += run - 2;
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (grid[r][c] === grid[r - 1][c]) run++;
        else { if (run >= 5) penalty += run - 2; run = 1; }
      }
      if (run >= 5) penalty += run - 2;
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const s = grid[r][c] + grid[r + 1][c] + grid[r][c + 1] + grid[r + 1][c + 1];
        if (s === 0 || s === 4) penalty += 3;
      }
    }
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestGrid = grid;
    }
  }

  return bestGrid.map((row) => row.map((v) => v === 1));
}
