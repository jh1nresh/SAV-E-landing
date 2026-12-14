/* ============================================================================
   Deterministic ISO/IEC 18004 QR Code Matrix Generator (Byte Mode, ECC-L)
   Supports Versions 4–9 (33x33 up to 53x53, up to 230 UTF-8 bytes).
   Zero external hosts, zero dependencies, directly scannable by iPhone Camera.
   ============================================================================ */

export interface QrVersionSpec {
  readonly version: number;
  readonly size: number;
  readonly blocks: number;
  readonly dataCwPerBlock: number;
  readonly ecCwPerBlock: number;
  readonly maxBytes: number;
  readonly alignCenters: readonly number[];
}

export const QR_SPECS: readonly QrVersionSpec[] = [
  { version: 4, size: 33, blocks: 1, dataCwPerBlock: 80, ecCwPerBlock: 20, maxBytes: 78, alignCenters: [6, 26] },
  { version: 5, size: 37, blocks: 1, dataCwPerBlock: 108, ecCwPerBlock: 26, maxBytes: 106, alignCenters: [6, 30] },
  { version: 6, size: 41, blocks: 2, dataCwPerBlock: 68, ecCwPerBlock: 18, maxBytes: 134, alignCenters: [6, 34] },
  { version: 7, size: 45, blocks: 2, dataCwPerBlock: 78, ecCwPerBlock: 20, maxBytes: 154, alignCenters: [6, 22, 38] },
  { version: 8, size: 49, blocks: 2, dataCwPerBlock: 97, ecCwPerBlock: 24, maxBytes: 192, alignCenters: [6, 24, 42] },
  { version: 9, size: 53, blocks: 2, dataCwPerBlock: 116, ecCwPerBlock: 30, maxBytes: 230, alignCenters: [6, 26, 46] },
];

export const MAX_QR_BYTES = QR_SPECS[QR_SPECS.length - 1].maxBytes;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j += 1) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return rem;
}

function bchFormatBits(data5: number): number {
  let rem = data5 << 10;
  const poly = 0x537;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((rem >> bit) & 1) rem ^= poly << (bit - 10);
  }
  return ((data5 << 10) | rem) ^ 0x5412;
}

function bchVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let bit = 17; bit >= 12; bit -= 1) {
    if ((rem >> bit) & 1) rem ^= poly << (bit - 12);
  }
  return (version << 12) | rem;
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function selectQrSpec(byteLength: number): QrVersionSpec | null {
  for (const spec of QR_SPECS) {
    if (byteLength <= spec.maxBytes) return spec;
  }
  return null;
}

/**
 * Ensures the QR payload fits within supported ISO/IEC 18004 capacity (<= 230 UTF-8 bytes)
 * without ever silently truncating a URL into an unscannable QR code.
 */
export function resolveQrPayload(url: string, fallbackUrl: string): string {
  if (utf8ByteLength(url) <= MAX_QR_BYTES) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      const stripped = `${parsed.origin}${parsed.pathname}`;
      if (utf8ByteLength(stripped) <= MAX_QR_BYTES) return stripped;
    }
  } catch {
    // Fall through to fallbackUrl below.
  }
  if (utf8ByteLength(fallbackUrl) <= MAX_QR_BYTES) return fallbackUrl;
  throw new RangeError(`QR payload and fallback exceed maximum capacity (${MAX_QR_BYTES} bytes)`);
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = selectQrSpec(bytes.length);
  if (!spec) {
    throw new RangeError(
      `QR payload length (${bytes.length} bytes) exceeds maximum supported capacity (${MAX_QR_BYTES} bytes)`,
    );
  }

  const totalDataCw = spec.blocks * spec.dataCwPerBlock;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalDataCw * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(totalDataCw);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j += 1) v = (v << 1) | bits[i + j];
    data[idx] = v;
    idx += 1;
  }
  const padBytes = [0xec, 0x11];
  let p = 0;
  while (idx < totalDataCw) {
    data[idx] = padBytes[p % 2];
    idx += 1;
    p += 1;
  }

  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b += 1) {
    const start = b * spec.dataCwPerBlock;
    const block = data.subarray(start, start + spec.dataCwPerBlock);
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecCwPerBlock));
  }

  const totalCodewords = spec.blocks * (spec.dataCwPerBlock + spec.ecCwPerBlock);
  const codewords = new Uint8Array(totalCodewords);
  let out = 0;
  for (let i = 0; i < spec.dataCwPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) {
      codewords[out] = dataBlocks[b][i];
      out += 1;
    }
  }
  for (let i = 0; i < spec.ecCwPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) {
      codewords[out] = ecBlocks[b][i];
      out += 1;
    }
  }

  const n = spec.size;
  const grid: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const reserved: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    grid[r][c] = dark;
    reserved[r][c] = true;
  };

  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFixed(top + r, left + c, inside && (border || core));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  for (const r of spec.alignCenters) {
    for (const c of spec.alignCenters) {
      if ((r <= 8 && c <= 8) || (r <= 8 && c >= n - 8) || (r >= n - 8 && c <= 8)) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFixed(r + dr, c + dc, dist !== 1);
        }
      }
    }
  }

  for (let i = 8; i < n - 8; i += 1) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  setFixed(n - 8, 8, true);

  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][n - 1 - i] = true;
    reserved[n - 1 - i][8] = true;
  }

  if (spec.version >= 7) {
    const verBits = bchVersionBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const dark = Boolean((verBits >> i) & 1);
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      setFixed(a, b, dark);
      setFixed(b, a, dark);
    }
  }

  const totalBits = codewords.length * 8;
  let bitPos = 0;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (reserved[r][c]) continue;
        let bit = false;
        if (bitPos < totalBits) {
          const cw = codewords[bitPos >> 3];
          bit = Boolean((cw >> (7 - (bitPos & 7))) & 1);
          bitPos += 1;
        }
        grid[r][c] = (r + c) % 2 === 0 ? !bit : bit;
      }
    }
    upward = !upward;
  }

  const fmt = bchFormatBits(0b01000);
  const fbit = (i: number) => Boolean((fmt >> i) & 1);

  for (let i = 0; i <= 5; i += 1) grid[8][i] = fbit(14 - i);
  grid[8][7] = fbit(8);
  grid[8][8] = fbit(7);
  grid[7][8] = fbit(6);
  for (let i = 0; i <= 5; i += 1) grid[5 - i][8] = fbit(5 - i);

  for (let i = 0; i < 7; i += 1) grid[n - 1 - i][8] = fbit(14 - i);
  for (let i = 0; i < 8; i += 1) grid[8][n - 8 + i] = fbit(7 - i);

  return grid;
}
