import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_QR_BYTES,
  QR_SPECS,
  generateQrMatrix,
  resolveQrPayload,
} from "../../app/landing/qr-matrix.ts";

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
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function gfEval(poly, x) {
  let acc = 0;
  for (const coeff of poly) acc = gfMul(acc, x) ^ coeff;
  return acc;
}

/**
 * Independent ISO/IEC 18004 decoder & Reed-Solomon syndrome verifier for Versions 4-9 (ECC-L, Mask 0).
 */
function decodeAndVerifyQrMatrix(grid) {
  const n = grid.length;
  const spec = QR_SPECS.find((s) => s.size === n);
  assert.ok(spec, `unexpected QR matrix dimension ${n}`);
  for (const row of grid) assert.equal(row.length, n);

  // Verify format info (ECC-L = 01, Mask 0 = 000 -> 0b01000 -> BCH+mask = 0x77c4)
  const expectedFmt = 0x77c4;
  let fmt1 = 0;
  const fmt1Coords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (const [r, c] of fmt1Coords) fmt1 = (fmt1 << 1) | (grid[r][c] ? 1 : 0);
  assert.equal(fmt1, expectedFmt, `primary format bits mismatch on V${spec.version}`);

  // Verify version info blocks on V7-V9 against ISO/IEC 18004 Annex D
  const expectedVersionBits = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99 };
  if (spec.version >= 7) {
    let tr = 0;
    let bl = 0;
    for (let i = 0; i < 18; i += 1) {
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      if (grid[a][b]) tr |= 1 << i;
      if (grid[b][a]) bl |= 1 << i;
    }
    assert.equal(tr, expectedVersionBits[spec.version], `top-right version bits mismatch on V${spec.version}`);
    assert.equal(bl, expectedVersionBits[spec.version], `bottom-left version bits mismatch on V${spec.version}`);
  }

  // Reconstruct reserved function map independently
  const reserved = Array.from({ length: n }, () => Array(n).fill(false));
  const markBox = (r0, c0, r1, c1) => {
    for (let r = Math.max(0, r0); r <= Math.min(n - 1, r1); r += 1) {
      for (let c = Math.max(0, c0); c <= Math.min(n - 1, c1); c += 1) reserved[r][c] = true;
    }
  };
  markBox(0, 0, 8, 8);
  markBox(0, n - 8, 8, n - 1);
  markBox(n - 8, 0, n - 1, 8);
  for (let i = 0; i < n; i += 1) {
    reserved[6][i] = true;
    reserved[i][6] = true;
  }
  for (const r of spec.alignCenters) {
    for (const c of spec.alignCenters) {
      if ((r <= 8 && c <= 8) || (r <= 8 && c >= n - 8) || (r >= n - 8 && c <= 8)) continue;
      markBox(r - 2, c - 2, r + 2, c + 2);
    }
  }
  if (spec.version >= 7) {
    markBox(0, n - 11, 5, n - 9);
    markBox(n - 11, 0, n - 9, 5);
  }

  // Extract unmasked data bits in zigzag order
  const totalCodewords = spec.blocks * (spec.dataCwPerBlock + spec.ecCwPerBlock);
  const codewords = new Uint8Array(totalCodewords);
  let bitPos = 0;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (reserved[r][c]) continue;
        if (bitPos < totalCodewords * 8) {
          const raw = grid[r][c];
          const bit = (r + c) % 2 === 0 ? !raw : raw;
          if (bit) codewords[bitPos >> 3] |= 1 << (7 - (bitPos & 7));
          bitPos += 1;
        }
      }
    }
    upward = !upward;
  }
  assert.equal(bitPos, totalCodewords * 8);

  // De-interleave blocks and verify every block's Reed-Solomon syndromes are identically 0
  const dataBytes = [];
  const dataBlockCount = spec.blocks * spec.dataCwPerBlock;
  for (let b = 0; b < spec.blocks; b += 1) {
    const blockCw = new Uint8Array(spec.dataCwPerBlock + spec.ecCwPerBlock);
    for (let i = 0; i < spec.dataCwPerBlock; i += 1) {
      blockCw[i] = codewords[i * spec.blocks + b];
      dataBytes.push(blockCw[i]);
    }
    for (let i = 0; i < spec.ecCwPerBlock; i += 1) {
      blockCw[spec.dataCwPerBlock + i] = codewords[dataBlockCount + i * spec.blocks + b];
    }
    for (let root = 0; root < spec.ecCwPerBlock; root += 1) {
      assert.equal(
        gfEval(blockCw, GF_EXP[root]),
        0,
        `RS syndrome failed on V${spec.version} block ${b} root ${root}`,
      );
    }
  }

  // Decode Byte mode payload
  const stream = [];
  for (const byte of dataBytes) {
    for (let bit = 7; bit >= 0; bit -= 1) stream.push((byte >> bit) & 1);
  }
  const readBits = (offset, len) => {
    let v = 0;
    for (let i = 0; i < len; i += 1) v = (v << 1) | stream[offset + i];
    return v;
  };
  assert.equal(readBits(0, 4), 0b0100, "mode must be Byte (0100)");
  const byteLen = readBits(4, 8);
  const out = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i += 1) out[i] = readBits(12 + i * 8, 8);
  return { version: spec.version, text: new TextDecoder().decode(out) };
}

test("QR encoder round-trips cleanly with zero RS syndrome across all Versions 4-9 and boundary lengths", () => {
  const boundaryLengths = [
    1, 42, 65, 78, // V4
    79, 106, // V5
    107, 129, 134, // V6
    135, 154, // V7
    155, 192, // V8
    193, 230, // V9
  ];
  for (const len of boundaryLengths) {
    const payload = `https://apps.apple.com/app/savvy/id6769216556?c=${"a".repeat(Math.max(0, len - 48))}`.slice(0, len);
    assert.equal(new TextEncoder().encode(payload).length, len);
    const matrix = generateQrMatrix(payload);
    const decoded = decodeAndVerifyQrMatrix(matrix);
    assert.equal(decoded.text, payload, `round-trip mismatch at ${len} bytes`);
  }
});

test("distinct 129-byte App Store campaign URLs produce distinct, valid, scannable QR matrices (Codex P2 counterexample)", () => {
  const base = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556?pt=123456789&mt=8&ct=web_landing_campaign_2026_suffix_v1";
  const urlA = `${base}alpha1`;
  const urlB = `${base}beta02`;
  assert.equal(new TextEncoder().encode(urlA).length, 129);
  assert.equal(new TextEncoder().encode(urlB).length, 129);

  const matrixA = generateQrMatrix(urlA);
  const matrixB = generateQrMatrix(urlB);
  assert.notDeepEqual(matrixA, matrixB, "distinct 129-byte URLs must not collide");
  assert.equal(decodeAndVerifyQrMatrix(matrixA).text, urlA);
  assert.equal(decodeAndVerifyQrMatrix(matrixB).text, urlB);
});

test("payloads exceeding MAX_QR_BYTES never silently truncate: generateQrMatrix throws and resolveQrPayload falls back cleanly", () => {
  const fallback = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556";
  const hugeCampaignUrl = `${fallback}?pt=123456789&ct=${"campaign_".repeat(30)}`;
  assert.ok(new TextEncoder().encode(hugeCampaignUrl).length > MAX_QR_BYTES);

  assert.throws(() => generateQrMatrix(hugeCampaignUrl), RangeError);

  const resolved = resolveQrPayload(hugeCampaignUrl, fallback);
  assert.equal(resolved, fallback);
  assert.equal(decodeAndVerifyQrMatrix(generateQrMatrix(resolved)).text, fallback);

  const hugePathUrl = `https://example.com/${"x".repeat(300)}`;
  assert.equal(resolveQrPayload(hugePathUrl, fallback), fallback);
});
