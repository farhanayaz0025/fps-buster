"""Safe temporary file and emulator cache scanner with confirmation gating."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Tuple

from config.constants import SAFE_TEMP_EXTENSIONS
from core.safety import is_safe_cleanup_path


def get_approved_temp_roots() -> Tuple[Path, ...]:
    """Return explicitly safe temporary and cache directories allowed for scanning."""
    roots: List[Path] = []
    temp_dir = Path(tempfile.gettempdir())
    if temp_dir.exists():
        roots.append(temp_dir)

    if os.name == "nt":
        for env_key in ("TEMP", "TMP"):
            val = os.environ.get(env_key)
            if val and Path(val).exists():
                roots.append(Path(val))
        for emu_log in (
            Path(r"C:\ProgramData\BlueStacks_nxt\Logs"),
            Path(r"C:\ProgramData\BlueStacks_msi5\Logs"),
            Path(r"C:\LDPlayer\LDPlayer9\Log"),
            Path(r"C:\TxGameAssistant\Temp"),
        ):
            if emu_log.exists():
                roots.append(emu_log)

    # Deduplicate resolved paths.
    unique: List[Path] = []
    seen = set()
    for root in roots:
        key = str(root.resolve(strict=False)).lower()
        if key not in seen:
            seen.add(key)
            unique.append(root)
    return tuple(unique)


def scan_temp_files(max_files: int = 500) -> Dict[str, Any]:
    """Scan approved temp directories and calculate reclaimable size without deleting anything."""
    roots = get_approved_temp_roots()
    candidates: List[Dict[str, Any]] = []
    total_bytes = 0

    for root in roots:
        try:
            for entry in os.scandir(root):
                if len(candidates) >= max_files:
                    break
                if not entry.is_file(follow_symlinks=False):
                    continue
                path = Path(entry.path)
                if path.suffix.lower() not in SAFE_TEMP_EXTENSIONS:
                    continue
                if not is_safe_cleanup_path(path, roots):
                    continue
                try:
                    stat = entry.stat(follow_symlinks=False)
                except OSError:
                    continue
                total_bytes += stat.st_size
                candidates.append(
                    {
                        "path": str(path),
                        "name": entry.name,
                        "size_bytes": stat.st_size,
                        "category": "Emulator Log" if "bluestacks" in str(root).lower() or "ldplayer" in str(root).lower() else "Windows Temp",
                    }
                )
        except (PermissionError, OSError):
            continue

    return {
        "scanned_roots": [str(r) for r in roots],
        "file_count": len(candidates),
        "total_bytes": total_bytes,
        "total_mb": round(total_bytes / (1024 * 1024), 2),
        "files": candidates,
    }


def delete_confirmed_files(paths: List[str], confirmed: bool = False) -> Dict[str, Any]:
    """Delete ONLY explicitly confirmed files validated against approved temp roots."""
    if not confirmed:
        raise ValueError("User confirmation is required before deleting temporary files.")

    roots = get_approved_temp_roots()
    deleted_count = 0
    freed_bytes = 0
    skipped: List[str] = []

    for raw_path in paths:
        path = Path(raw_path)
        if not is_safe_cleanup_path(path, roots):
            skipped.append(f"Blocked protected path: {raw_path}")
            continue
        if path.suffix.lower() not in SAFE_TEMP_EXTENSIONS:
            skipped.append(f"Skipped disallowed extension: {raw_path}")
            continue
        try:
            size = path.stat().st_size if path.exists() else 0
            path.unlink()
            deleted_count += 1
            freed_bytes += size
        except OSError as exc:
            skipped.append(f"In use or denied ({path.name}): {exc}")

    return {
        "deleted_count": deleted_count,
        "freed_mb": round(freed_bytes / (1024 * 1024), 2),
        "skipped": skipped,
    }
