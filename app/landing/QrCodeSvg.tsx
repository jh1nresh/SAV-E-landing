"use client";

import { useMemo } from "react";
import { DEFAULT_APP_STORE_URL } from "../site";
import { generateQrMatrix, resolveQrPayload } from "./qr-matrix";

export function SavvyAppQrSvg({ url, label }: { url: string; label: string }) {
  const { size, path } = useMemo(() => {
    const safeUrl = resolveQrPayload(url, DEFAULT_APP_STORE_URL);
    const matrix = generateQrMatrix(safeUrl);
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
