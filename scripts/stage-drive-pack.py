#!/usr/bin/env python3
"""Stage Drive-backed original slide PNGs into a temporary pack directory for web-sync verification.

Git (`savvy-content-ops`) intentionally omits heavy rendered `.png` slides while storing
their Google Drive `file_id` + byte `size` in `<pack>/publish.json` and SHA-256 digests
in `_assets/_drive_sync_state.json`.

This helper stages a pack into a temporary directory (`<tmp>/<folder>`), downloads all
numbered original slide images (`01.png..NN.png`) from Google Drive (via Service Account
REST API in GitHub Actions, with automatic `gdrive readonly download` CLI fallback in
Antigravity Cloud VMs / local dev), and fails closed on any missing slide, byte-size mismatch,
SHA-256 mismatch, or invalid PNG dimensions before `validate_pack.py` and `metro_preflight.py` run.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import random
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import zlib
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly"
DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token"
DEFAULT_DRIVE_API_BASE = "https://www.googleapis.com/drive/v3"

SLIDE_FILENAME_RE = re.compile(r"^(\d{2,3})\.(png|jpg|jpeg)$", re.IGNORECASE)
DRIVE_FILE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,200}$")
MAX_PATH_ENV_LEN = 1024


class DriveStageError(RuntimeError):
    """Raised when Drive original slide staging or integrity verification fails."""


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _safe_is_existing_file(candidate: str) -> bool:
    if not candidate or len(candidate) > MAX_PATH_ENV_LEN or "\n" in candidate or "\r" in candidate or "\0" in candidate:
        return False
    try:
        return Path(candidate).expanduser().is_file()
    except OSError:
        return False


def load_service_account_optional(env: dict[str, str] | None = None) -> dict[str, Any] | None:
    """Load optional Drive/GSC Google Service Account JSON without ever echoing raw secret values."""
    src = env if env is not None else os.environ
    raw_candidates = [
        ("GDRIVE_SERVICE_ACCOUNT_JSON", (src.get("GDRIVE_SERVICE_ACCOUNT_JSON") or "").strip()),
        ("GSC_SERVICE_ACCOUNT_JSON", (src.get("GSC_SERVICE_ACCOUNT_JSON") or "").strip()),
    ]
    path_str = (src.get("GOOGLE_APPLICATION_CREDENTIALS") or "").strip()

    payload_text = ""
    source_label = ""
    for label, raw_val in raw_candidates:
        if not raw_val:
            continue
        source_label = label
        if raw_val.startswith("{"):
            payload_text = raw_val
        elif _safe_is_existing_file(raw_val):
            payload_text = Path(raw_val).expanduser().read_text(encoding="utf-8")
        else:
            try:
                decoded = base64.b64decode(raw_val, validate=True).decode("utf-8")
            except Exception as exc:
                raise DriveStageError(
                    f"{label} is not valid JSON, base64-encoded JSON, or an existing file path"
                ) from exc
            if not decoded.lstrip().startswith("{"):
                raise DriveStageError(f"{label} base64 payload did not decode to a JSON object")
            payload_text = decoded
        break

    if not payload_text and path_str:
        source_label = "GOOGLE_APPLICATION_CREDENTIALS"
        if not _safe_is_existing_file(path_str):
            raise DriveStageError("GOOGLE_APPLICATION_CREDENTIALS does not point to an existing file")
        payload_text = Path(path_str).expanduser().read_text(encoding="utf-8")

    if not payload_text:
        return None

    try:
        data = json.loads(payload_text)
    except Exception as exc:
        raise DriveStageError(f"{source_label} did not parse as valid JSON") from exc

    if not isinstance(data, dict):
        raise DriveStageError(f"{source_label} must decode to a JSON object")
    for req_field in ("client_email", "private_key"):
        if not str(data.get(req_field) or "").strip():
            raise DriveStageError(f"{source_label} is missing required field: {req_field}")
    return data


def build_jwt_assertion(sa: dict[str, Any], *, token_uri: str, now: int | None = None) -> str:
    iat = int(time.time()) if now is None else int(now)
    header: dict[str, str] = {"alg": "RS256", "typ": "JWT"}
    key_id = str(sa.get("private_key_id") or "").strip()
    if key_id:
        header["kid"] = key_id
    claims = {
        "iss": str(sa["client_email"]).strip(),
        "scope": DRIVE_READONLY_SCOPE,
        "aud": token_uri,
        "iat": iat,
        "exp": iat + 3600,
    }
    signing_input = (
        f"{_b64url(json.dumps(header, separators=(',', ':')).encode('utf-8'))}."
        f"{_b64url(json.dumps(claims, separators=(',', ':')).encode('utf-8'))}"
    ).encode("ascii")

    with tempfile.NamedTemporaryFile("w", suffix=".pem", delete=True) as key_file:
        os.chmod(key_file.name, 0o600)
        key_file.write(str(sa["private_key"]))
        key_file.flush()
        proc = subprocess.run(
            ["openssl", "dgst", "-sha256", "-sign", key_file.name],
            input=signing_input,
            capture_output=True,
            check=False,
        )
    if proc.returncode != 0 or not proc.stdout:
        raise DriveStageError(f"openssl JWT signing failed (rc={proc.returncode})")
    return f"{signing_input.decode('ascii')}.{_b64url(proc.stdout)}"


def fetch_drive_access_token(sa: dict[str, Any], *, env: dict[str, str] | None = None, timeout: int = 20) -> str:
    src = env if env is not None else os.environ
    override_token_uri = (src.get("SAVVY_GOOGLE_TOKEN_URL") or "").strip()
    token_uri = override_token_uri or str(sa.get("token_uri") or DEFAULT_TOKEN_URI).strip()
    assertion = build_jwt_assertion(sa, token_uri=token_uri)
    body = urlencode(
        {
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
            "assertion": assertion,
        }
    ).encode("utf-8")
    req = Request(
        token_uri,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except HTTPError as exc:
        raise DriveStageError(f"Google OAuth2 token exchange failed with HTTP {exc.code}") from exc
    except URLError as exc:
        raise DriveStageError(f"Google OAuth2 token exchange network error: {exc.reason}") from exc

    token = str(payload.get("access_token") or "").strip()
    if not token:
        raise DriveStageError("Google OAuth2 token response did not include access_token")
    return token


def _parse_google_api_error_reasons(raw_body: str) -> tuple[str, list[str]]:
    try:
        err = json.loads(raw_body).get("error") or {}
        status = str(err.get("status") or "")
        reasons = [
            str(item.get("reason"))
            for item in (err.get("errors") or [])
            if isinstance(item, dict) and item.get("reason")
        ]
        return status, reasons
    except Exception:
        return "", []


def download_via_drive_api(
    file_id: str,
    dest: Path,
    access_token: str,
    *,
    api_base: str = DEFAULT_DRIVE_API_BASE,
    max_retries: int = 5,
    timeout: int = 60,
) -> None:
    base = api_base.rstrip("/")
    url = f"{base}/files/{quote(file_id, safe='')}?alt=media&supportsAllDrives=true"
    tmp_dest = dest.with_suffix(dest.suffix + ".part")

    for attempt in range(max_retries):
        req = Request(url, headers={"Authorization": f"Bearer {access_token}"}, method="GET")
        try:
            with urlopen(req, timeout=timeout) as resp, tmp_dest.open("wb") as out_fh:
                shutil.copyfileobj(resp, out_fh)
            os.replace(tmp_dest, dest)
            return
        except HTTPError as exc:
            body = exc.read().decode("utf-8", errors="ignore")
            status, reasons = _parse_google_api_error_reasons(body)
            is_rate_limit = exc.code == 429 or any(
                r in ("rateLimitExceeded", "userRateLimitExceeded", "quotaExceeded")
                for r in reasons
            )
            is_transient = is_rate_limit or exc.code in (500, 502, 503, 504)
            if is_transient and attempt < max_retries - 1:
                time.sleep(min(30.0, (1.8**attempt) + random.uniform(0.2, 1.0)))
                continue
            tmp_dest.unlink(missing_ok=True)
            reason_suffix = f" ({status or 'error'}: {', '.join(reasons)})" if (status or reasons) else ""
            if "accessNotConfigured" in reasons:
                raise DriveStageError(
                    f"Google Drive API HTTP 403{reason_suffix}: enable drive.googleapis.com on the service account GCP project"
                ) from exc
            if exc.code in (403, 404):
                raise DriveStageError(
                    f"Google Drive API HTTP {exc.code}{reason_suffix} for file_id={file_id}: ensure savvy-output folder is shared as reader with the service account"
                ) from exc
            raise DriveStageError(
                f"Google Drive API download failed with HTTP {exc.code}{reason_suffix} for file_id={file_id}"
            ) from exc
        except (URLError, TimeoutError, OSError) as exc:
            tmp_dest.unlink(missing_ok=True)
            if attempt < max_retries - 1:
                time.sleep(min(30.0, (1.8**attempt) + random.uniform(0.2, 1.0)))
                continue
            raise DriveStageError(f"Google Drive API network error for file_id={file_id}: {exc}") from exc


def download_via_gdrive_cli(
    file_id: str,
    dest: Path,
    *,
    gdrive_bin: str = "gdrive",
    max_retries: int = 8,
    timeout: int = 180,
) -> None:
    cmd = [gdrive_bin, "readonly", "download", file_id, "--out", str(dest)]
    for attempt in range(max_retries):
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)
        except subprocess.TimeoutExpired:
            if attempt < max_retries - 1:
                time.sleep(min(45.0, (2.0**attempt) + random.uniform(0.5, 2.0)))
                continue
            raise DriveStageError(f"gdrive readonly download timed out for file_id={file_id}")

        if proc.returncode == 0 and dest.is_file() and dest.stat().st_size > 0:
            return

        err = (proc.stderr or proc.stdout or "").strip()
        is_transient = any(
            tok in err
            for tok in (
                "RATE_LIMIT_EXCEEDED",
                "rateLimitExceeded",
                "userRateLimitExceeded",
                "Quota exceeded",
                "Error 429",
                "Error 500",
                "Error 502",
                "Error 503",
                "Error 504",
                "EOF",
                "connection reset",
                "timeout",
                "TLS handshake",
            )
        )
        if is_transient and attempt < max_retries - 1:
            time.sleep(min(45.0, (2.5 * (1.7**attempt)) + random.uniform(0.5, 2.5)))
            continue
        raise DriveStageError(
            f"gdrive readonly download failed for file_id={file_id} (rc={proc.returncode}): {err[:240]}"
        )


def resolve_expected_canvas(pack_dir: Path) -> tuple[int | None, tuple[int, int] | None]:
    slides_path = pack_dir / "slides.json"
    if not slides_path.is_file():
        return None, None
    data = json.loads(slides_path.read_text(encoding="utf-8"))
    items = data.get("items") or []
    routes = data.get("routes") or []
    has_map_preview = bool(data.get("map_preview"))
    has_cheat = bool(data.get("cheat_sheet"))
    has_cta = bool(data.get("cta") or data.get("native_cta"))
    expected_count = (
        1 + int(has_map_preview) + len(items) + len(routes) + int(has_cheat) + int(has_cta)
    )
    platform = str(data.get("platform") or ("xhs" if pack_dir.name.endswith("-xhs") else "threads")).strip().lower()
    dims = (1080, 1440) if platform == "xhs" else (1080, 1350)
    return expected_count, dims


def resolve_drive_slide_specs(output_dir: Path, pack_dir: Path) -> list[dict[str, Any]]:
    """Resolve ordered Drive slide metadata (order, filename, file_id, size, sha256) for a pack."""
    folder = pack_dir.name
    state_path = output_dir / "_assets" / "_drive_sync_state.json"
    state_uploaded: dict[str, str] = {}
    state_hashes: dict[str, str] = {}
    if state_path.is_file():
        state_doc = json.loads(state_path.read_text(encoding="utf-8"))
        state_uploaded = dict(state_doc.get("uploaded") or {})
        state_hashes = dict(state_doc.get("hashes") or {})

    raw_slides: list[dict[str, Any]] = []
    publish_path = pack_dir / "publish.json"
    if publish_path.is_file():
        pub_doc = json.loads(publish_path.read_text(encoding="utf-8"))
        raw_slides = list((pub_doc.get("drive") or {}).get("slides") or [])

    if not raw_slides:
        sched_path = output_dir / "publish-schedule.json"
        if sched_path.is_file():
            sched_doc = json.loads(sched_path.read_text(encoding="utf-8"))
            for job in sched_doc.get("schedule") or []:
                if job.get("slug") == folder:
                    cand = list((job.get("drive") or {}).get("slides") or [])
                    if cand:
                        raw_slides = cand
                        break

    if not raw_slides and state_uploaded:
        prefix = f"{folder}/"
        inferred: list[tuple[int, str, str]] = []
        for rel_key, fid in state_uploaded.items():
            if not rel_key.startswith(prefix):
                continue
            sub_name = rel_key[len(prefix) :]
            m = SLIDE_FILENAME_RE.match(sub_name)
            if m and fid:
                inferred.append((int(m.group(1)), sub_name, str(fid)))
        inferred.sort(key=lambda item: (item[0], item[1]))
        raw_slides = [
            {"order": idx, "filename": fname, "file_id": fid, "size": None}
            for idx, fname, fid in inferred
        ]

    if not raw_slides:
        raise DriveStageError(
            f"Pack '{folder}' has no local slide PNGs and no Google Drive slide manifest in publish.json or _drive_sync_state.json"
        )

    specs: list[dict[str, Any]] = []
    for entry in sorted(raw_slides, key=lambda s: int(s.get("order") or 0)):
        fname = str(entry.get("filename") or "").strip()
        m = SLIDE_FILENAME_RE.match(fname)
        if not m or Path(fname).name != fname:
            raise DriveStageError(f"Invalid Drive slide filename '{fname}' in pack '{folder}'")
        num_from_name = int(m.group(1))
        order = int(entry.get("order") or num_from_name)
        if order != num_from_name:
            raise DriveStageError(
                f"Drive slide order mismatch in '{folder}': order={order} vs filename='{fname}'"
            )
        file_id = str(entry.get("file_id") or state_uploaded.get(f"{folder}/{fname}") or "").strip()
        if not file_id or not DRIVE_FILE_ID_RE.match(file_id):
            raise DriveStageError(f"Missing or invalid Google Drive file_id for {folder}/{fname}")

        raw_size = entry.get("size")
        expected_size = int(raw_size) if isinstance(raw_size, int) and raw_size > 0 else None
        expected_sha256 = state_hashes.get(f"{folder}/{fname}")
        specs.append(
            {
                "order": order,
                "filename": fname,
                "file_id": file_id,
                "size": expected_size,
                "sha256": str(expected_sha256).strip().lower() if expected_sha256 else None,
            }
        )

    orders = [s["order"] for s in specs]
    expected_orders = list(range(1, len(specs) + 1))
    if orders != expected_orders:
        raise DriveStageError(
            f"Drive slide orders in '{folder}' are not contiguous 1..{len(specs)}: got {orders}"
        )

    expected_count, _ = resolve_expected_canvas(pack_dir)
    if expected_count is not None and len(specs) != expected_count:
        raise DriveStageError(
            f"Drive slide count ({len(specs)}) does not match slides.json expected slide count ({expected_count}) for '{folder}'"
        )

    return specs


PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
PNG_COLOR_CHANNELS: dict[int, tuple[int, set[int]]] = {
    0: (1, {1, 2, 4, 8, 16}),
    2: (3, {8, 16}),
    3: (1, {1, 2, 4, 8}),
    4: (2, {8, 16}),
    6: (4, {8, 16}),
}
ADAM7_PASSES: tuple[tuple[int, int, int, int], ...] = (
    (0, 0, 8, 8),
    (4, 0, 8, 8),
    (0, 4, 4, 8),
    (2, 0, 4, 4),
    (0, 2, 2, 4),
    (1, 0, 2, 2),
    (0, 1, 1, 2),
)
MAX_PNG_DECOMPRESSED_BYTES = 128 * 1024 * 1024


def _expected_png_raw_length(
    width: int,
    height: int,
    bit_depth: int,
    channels: int,
    interlace: int,
    name: str,
) -> int:
    passes = ((0, 0, 1, 1),) if interlace == 0 else ADAM7_PASSES
    total = 0
    for x0, y0, dx, dy in passes:
        pw = (width - x0 + dx - 1) // dx if width > x0 else 0
        ph = (height - y0 + dy - 1) // dy if height > y0 else 0
        if pw <= 0 or ph <= 0:
            continue
        stride = 1 + (pw * channels * bit_depth + 7) // 8
        total += stride * ph
        if total > MAX_PNG_DECOMPRESSED_BYTES:
            raise DriveStageError(
                f"Corrupted or unreadable image downloaded for {name}: PNG decompressed size {total} exceeds limit"
            )
    return total


def _validate_png_filter_bytes(
    raw: bytes,
    width: int,
    height: int,
    bit_depth: int,
    channels: int,
    interlace: int,
    name: str,
) -> None:
    passes = ((0, 0, 1, 1),) if interlace == 0 else ADAM7_PASSES
    offset = 0
    for x0, y0, dx, dy in passes:
        pw = (width - x0 + dx - 1) // dx if width > x0 else 0
        ph = (height - y0 + dy - 1) // dy if height > y0 else 0
        if pw <= 0 or ph <= 0:
            continue
        stride = 1 + (pw * channels * bit_depth + 7) // 8
        for y in range(ph):
            if raw[offset + y * stride] > 4:
                raise DriveStageError(
                    f"Corrupted or unreadable image downloaded for {name}: invalid PNG filter byte"
                )
        offset += stride * ph


def _verify_png_dimensions_stdlib(path: Path) -> tuple[int, int]:
    file_size = path.stat().st_size
    if file_size < len(PNG_SIGNATURE):
        raise DriveStageError(f"Corrupted or unreadable image downloaded for {path.name}: file too short")

    with path.open("rb") as fh:
        sig = fh.read(len(PNG_SIGNATURE))
        if sig != PNG_SIGNATURE:
            raise DriveStageError(
                f"Pillow (PIL) is required to verify non-PNG slide {path.name}"
            )

        pos = len(PNG_SIGNATURE)
        chunk_index = 0
        ihdr: tuple[int, int, int, int, int, int] | None = None
        expected_len = 0
        seen_plte = False
        seen_idat = False
        idat_ended = False
        seen_iend = False
        decomp = zlib.decompressobj()
        raw_parts: list[bytes] = []
        raw_total = 0

        while pos < file_size:
            if pos + 12 > file_size:
                raise DriveStageError(
                    f"Corrupted or unreadable image downloaded for {path.name}: truncated PNG chunk header"
                )
            length_raw = fh.read(4)
            chunk_type = fh.read(4)
            length = struct.unpack(">I", length_raw)[0]
            if pos + 12 + length > file_size:
                raise DriveStageError(
                    f"Corrupted or unreadable image downloaded for {path.name}: truncated PNG chunk payload"
                )
            data = fh.read(length)
            crc_raw = fh.read(4)
            pos += 12 + length

            expected_crc = struct.unpack(">I", crc_raw)[0]
            actual_crc = zlib.crc32(data, zlib.crc32(chunk_type)) & 0xFFFFFFFF
            if actual_crc != expected_crc:
                raise DriveStageError(
                    f"Corrupted or unreadable image downloaded for {path.name}: PNG CRC mismatch in {chunk_type.decode('latin1', errors='replace')}"
                )

            if chunk_index == 0:
                if chunk_type != b"IHDR" or length != 13:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: missing valid IHDR chunk"
                    )
                width, height, bit_depth, color_type, compression, filter_method, interlace = struct.unpack(
                    ">IIBBBBB", data
                )
                if width <= 0 or height <= 0:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: invalid PNG dimensions"
                    )
                if compression != 0 or filter_method != 0 or interlace not in (0, 1):
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: unsupported PNG header flags"
                    )
                spec_info = PNG_COLOR_CHANNELS.get(color_type)
                if spec_info is None or bit_depth not in spec_info[1]:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: invalid PNG color/bit depth"
                    )
                channels = spec_info[0]
                expected_len = _expected_png_raw_length(
                    width, height, bit_depth, channels, interlace, path.name
                )
                ihdr = (width, height, bit_depth, color_type, channels, interlace)
            elif chunk_type == b"IHDR":
                raise DriveStageError(
                    f"Corrupted or unreadable image downloaded for {path.name}: duplicate IHDR chunk"
                )
            elif chunk_type == b"PLTE":
                if seen_idat or length == 0 or length % 3 != 0 or length > 768:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: invalid PLTE chunk"
                    )
                seen_plte = True
            elif chunk_type == b"IDAT":
                if idat_ended:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: non-contiguous IDAT chunks"
                    )
                seen_idat = True
                try:
                    out = decomp.decompress(data, max_length=max(1, expected_len - raw_total + 1))
                except zlib.error as exc:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: invalid PNG IDAT stream ({exc})"
                    ) from exc
                raw_parts.append(out)
                raw_total += len(out)
                if decomp.unconsumed_tail or raw_total > expected_len:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: PNG payload exceeds declared dimensions"
                    )
            elif chunk_type == b"IEND":
                if length != 0:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: invalid IEND chunk"
                    )
                seen_iend = True
                if pos != file_size:
                    raise DriveStageError(
                        f"Corrupted or unreadable image downloaded for {path.name}: trailing bytes after IEND"
                    )
                break
            else:
                if seen_idat:
                    idat_ended = True

            chunk_index += 1

    if ihdr is None or not seen_idat or not seen_iend:
        raise DriveStageError(
            f"Corrupted or unreadable image downloaded for {path.name}: incomplete PNG structure"
        )
    width, height, bit_depth, color_type, channels, interlace = ihdr
    if color_type == 3 and not seen_plte:
        raise DriveStageError(
            f"Corrupted or unreadable image downloaded for {path.name}: indexed PNG missing PLTE chunk"
        )

    try:
        tail = decomp.flush()
    except zlib.error as exc:
        raise DriveStageError(
            f"Corrupted or unreadable image downloaded for {path.name}: invalid PNG zlib trailer ({exc})"
        ) from exc
    if tail:
        raw_parts.append(tail)
        raw_total += len(tail)
    if not decomp.eof or decomp.unused_data or decomp.unconsumed_tail or raw_total != expected_len:
        raise DriveStageError(
            f"Corrupted or unreadable image downloaded for {path.name}: PNG decompressed length mismatch ({raw_total} != {expected_len})"
        )

    raw_bytes = b"".join(raw_parts)
    _validate_png_filter_bytes(raw_bytes, width, height, bit_depth, channels, interlace, path.name)
    return (width, height)


def _read_and_verify_image_dimensions(path: Path) -> tuple[int, int]:
    try:
        from PIL import Image
    except ModuleNotFoundError as exc:
        if exc.name not in ("PIL", "PIL.Image"):
            raise
        return _verify_png_dimensions_stdlib(path)

    try:
        with Image.open(path) as im:
            im.load()
            return im.size
    except Exception as exc:
        raise DriveStageError(f"Corrupted or unreadable image downloaded for {path.name}: {exc}") from exc


def verify_staged_slide(
    path: Path,
    spec: dict[str, Any],
    *,
    expected_dims: tuple[int, int] | None,
) -> None:
    if not path.is_file():
        raise DriveStageError(f"Staged slide file missing after download: {path.name}")
    actual_size = path.stat().st_size
    if actual_size <= 0:
        raise DriveStageError(f"Staged slide file is empty: {path.name}")
    if spec["size"] is not None and actual_size != spec["size"]:
        raise DriveStageError(
            f"Byte size mismatch for Drive slide {path.name}: got {actual_size}, expected {spec['size']}"
        )
    if spec["sha256"]:
        actual_sha = sha256_file(path).lower()
        if actual_sha != spec["sha256"]:
            raise DriveStageError(
                f"SHA-256 mismatch for Drive slide {path.name}: got {actual_sha}, expected {spec['sha256']}"
            )

    actual_dims = _read_and_verify_image_dimensions(path)

    if expected_dims is not None and actual_dims != expected_dims:
        raise DriveStageError(
            f"Drive slide {path.name} dimension {actual_dims} != expected {expected_dims}"
        )


def stage_pack_with_drive_slides(
    output_dir: Path,
    pack_dir: Path,
    stage_dir: Path,
    *,
    env: dict[str, str] | None = None,
) -> dict[str, Any]:
    src_env = env if env is not None else os.environ
    output_dir = output_dir.resolve()
    pack_dir = pack_dir.resolve()
    stage_dir = stage_dir.resolve()

    if not pack_dir.is_dir():
        raise DriveStageError(f"Pack directory does not exist: {pack_dir}")
    if stage_dir == pack_dir:
        raise DriveStageError("stage_dir must be a separate temporary directory, never pack_dir itself")
    if stage_dir.name != pack_dir.name:
        raise DriveStageError(
            f"stage_dir basename ('{stage_dir.name}') must match pack folder ('{pack_dir.name}') so slug checks stay intact"
        )

    stage_dir.mkdir(parents=True, exist_ok=True)
    for item in pack_dir.iterdir():
        if item.name.startswith("."):
            continue
        dst = stage_dir / item.name
        if dst.exists():
            continue
        if item.is_dir():
            shutil.copytree(item, dst)
        elif item.is_file():
            shutil.copy2(item, dst)

    specs = resolve_drive_slide_specs(output_dir, pack_dir)
    _, expected_dims = resolve_expected_canvas(pack_dir)

    sa = load_service_account_optional(src_env)
    api_base = (src_env.get("SAVVY_DRIVE_API_BASE") or DEFAULT_DRIVE_API_BASE).strip()
    gdrive_bin = shutil.which("gdrive") if src_env.get("SAVVY_DISABLE_GDRIVE_CLI") != "1" else None

    access_token: str | None = None
    sa_error: DriveStageError | None = None
    if sa is not None:
        try:
            access_token = fetch_drive_access_token(sa, env=src_env)
        except DriveStageError as exc:
            sa_error = exc
            if not gdrive_bin:
                raise

    if access_token is None and not gdrive_bin:
        if sa_error is not None:
            raise sa_error
        raise DriveStageError(
            "No Google Drive read credential available: set GDRIVE_SERVICE_ACCOUNT_JSON or GSC_SERVICE_ACCOUNT_JSON (or authenticate gdrive CLI)"
        )

    transport_used = "service_account" if access_token else "gdrive_cli"
    downloaded = 0

    for spec in specs:
        target = stage_dir / spec["filename"]
        if not target.is_file():
            if access_token is not None:
                try:
                    download_via_drive_api(spec["file_id"], target, access_token, api_base=api_base)
                except DriveStageError as exc:
                    if gdrive_bin:
                        access_token = None
                        transport_used = "gdrive_cli"
                        download_via_gdrive_cli(spec["file_id"], target, gdrive_bin=gdrive_bin)
                    else:
                        raise exc
            else:
                assert gdrive_bin is not None
                download_via_gdrive_cli(spec["file_id"], target, gdrive_bin=gdrive_bin)
            downloaded += 1

        verify_staged_slide(target, spec, expected_dims=expected_dims)

    return {
        "slug": pack_dir.name,
        "stage_dir": str(stage_dir),
        "slides_verified": len(specs),
        "slides_downloaded": downloaded,
        "transport": transport_used,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Stage Drive original slide PNGs into a temporary pack directory and verify integrity."
    )
    parser.add_argument("--output-dir", required=True, type=Path, help="Path to savvy-content-ops root")
    parser.add_argument("--pack-dir", required=True, type=Path, help="Path to source pack directory")
    parser.add_argument("--stage-dir", required=True, type=Path, help="Path to temporary staged pack directory")
    args = parser.parse_args(argv)

    try:
        summary = stage_pack_with_drive_slides(args.output_dir, args.pack_dir, args.stage_dir)
    except DriveStageError as exc:
        print(f"[DRIVE STAGE ERROR] {exc}", file=sys.stderr)
        return 1

    print(
        f"Staged {summary['slides_verified']}/{summary['slides_verified']} Drive original slides "
        f"for {summary['slug']} via {summary['transport']} (downloaded={summary['slides_downloaded']})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
