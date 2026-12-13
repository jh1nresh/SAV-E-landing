"use client";

import { useMemo } from "react";

/* ============================================================================
   Deterministic ISO/IEC 18004 QR Code Matrix Generator (Byte Mode, ECC-L)
   Supports Version 4 (33x33, up to 78 bytes) and Version 5 (37x37, up to 106 bytes).
   Zero external hosts, zero dependencies, directly scannable by iPhone Camera.
   ============================================================================ */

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

function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec =
    bytes.length <= 78
      ? { size: 33, dataCw: 80, ecCw: 20, align: 26 }
      : { size: 37, dataCw: 108, ecCw: 26, align: 30 };

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.dataCw * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataCw);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j += 1) v = (v << 1) | bits[i + j];
    data[idx] = v;
    idx += 1;
  }
  const padBytes = [0xec, 0x11];
  let p = 0;
  while (idx < spec.dataCw) {
    data[idx] = padBytes[p % 2];
    idx += 1;
    p += 1;
  }

  const ec = rsEncode(data, spec.ecCw);
  const codewords = new Uint8Array(spec.dataCw + spec.ecCw);
  codewords.set(data, 0);
  codewords.set(ec, spec.dataCw);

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

  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFixed(spec.align + dr, spec.align + dc, dist !== 1);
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

export function SavvyAppQrSvg({ url, label }: { url: string; label: string }) {
  const { size, path } = useMemo(() => {
    const matrix = generateQrMatrix(url);
    const n = matrix.length;
    const parts: string[] = [];
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (matrix[r][c]) parts.push(`M${c} ${r}h1v1h-1z`);
      }
    }
    return { size: n, path: parts.join("") };
  }, [url]);

  return (
    <svg
      className="sl-qr-svg"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#111111" />
    </svg>
  );
}
