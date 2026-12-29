"""Safety guardrails preventing destructive actions on Windows or game files."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Tuple

from config.constants import CRITICAL_PROCESS_NAMES, OPTIONAL_BACKGROUND_APPS, PROTECTED_PATH_FRAGMENTS


def is_critical_process(process_name: str, pid: int | None = None) -> bool:
    """Return True if a process must never be terminated or deprioritized."""
    if pid is not None and pid <= 4:
        return True
    normalized = (process_name or "").strip().lower()
    if not normalized:
        return True
    return normalized in CRITICAL_PROCESS_NAMES or any(
        normalized == item.lower() for item in CRITICAL_PROCESS_NAMES
    )


def is_optional_background_app(process_name: str) -> bool:
    """Return True if a process is a common optional background application."""
    normalized = (process_name or "").strip().lower()
    if is_critical_process(normalized):
        return False
    return normalized in {name.lower() for name in OPTIONAL_BACKGROUND_APPS}


def is_safe_cleanup_path(target_path: Path, allowed_roots: Tuple[Path, ...]) -> bool:
    """Validate that a cleanup target resides inside an approved temp root and is unprotected."""
    try:
        resolved = target_path.resolve(strict=False)
    except OSError:
        return False

    lower_str = str(resolved).lower().replace("/", "\\")
    for protected in PROTECTED_PATH_FRAGMENTS:
        if protected in lower_str:
            return False

    for root in allowed_roots:
        try:
            root_resolved = root.resolve(strict=False)
            resolved.relative_to(root_resolved)
            return resolved != root_resolved
        except ValueError:
            continue
    return False


def is_admin() -> bool:
    """Check whether the current process has elevated administrator privileges."""
    if os.name == "nt":
        try:
            import ctypes  # type: ignore

            return bool(ctypes.windll.shell32.IsUserAnAdmin())
        except Exception:
            return False
    try:
        return os.geteuid() == 0
    except AttributeError:
        return False
